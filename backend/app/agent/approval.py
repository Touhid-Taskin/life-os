"""Human-in-the-Loop (HITL) approval queue for Tier 3 consequential agent actions."""

from datetime import datetime, timezone
from typing import Any
from uuid import UUID

from fastapi import HTTPException, status
from postgrest.exceptions import APIError
from supabase import Client

from app.db.errors import raise_http_for_postgrest_error
from app.schemas.common import ActionStatus, PlanStatus
from app.schemas.goals import GoalUpdate
from app.schemas.agent import PendingActionResponse

ALLOWLISTED_DELETE_TABLES = frozenset(
    {"goals", "projects", "tasks", "habits", "agent_memories"}
)


def create_pending_action(
    db: Client,
    user_id: str,
    agent_run_id: str | None,
    tool_name: str,
    arguments: dict[str, Any],
    summary: str,
    reason: str | None = None,
) -> PendingActionResponse:
    """Persist a Tier 3 proposal in pending_actions without mutating target tables."""
    payload: dict[str, Any] = {
        "user_id": user_id,
        "agent_run_id": agent_run_id,
        "tool_name": tool_name,
        "arguments": arguments,
        "summary": summary,
        "reason": reason,
        "status": ActionStatus.PENDING.value,
    }
    try:
        res = db.table("pending_actions").insert(payload).execute()
    except APIError as exc:
        raise_http_for_postgrest_error(exc)

    rows = res.data or []
    if not rows:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to create pending action.",
        )
    return PendingActionResponse.model_validate(rows[0])


def list_pending_actions(
    db: Client,
    user_id: str,
    status_filter: ActionStatus | None = ActionStatus.PENDING,
) -> list[PendingActionResponse]:
    """List pending or resolved Tier 3 actions owned by user_id."""
    query = db.table("pending_actions").select("*").eq("user_id", user_id)
    if status_filter is not None:
        query = query.eq("status", status_filter.value)
    try:
        res = query.order("created_at", desc=True).limit(50).execute()
    except APIError as exc:
        raise_http_for_postgrest_error(exc)
    return [PendingActionResponse.model_validate(row) for row in (res.data or [])]


def _run_tier3_mutation(
    db: Client, user_id: str, tool_name: str, arguments: dict[str, Any]
) -> dict[str, Any]:
    """Execute a verified Tier 3 action strictly after explicit user approval."""
    if tool_name == "approve_daily_plan":
        plan_date = str(arguments["plan_date"])
        now_iso = datetime.now(timezone.utc).isoformat()
        res = (
            db.table("daily_plans")
            .update({"status": PlanStatus.APPROVED.value, "approved_at": now_iso})
            .eq("user_id", user_id)
            .eq("plan_date", plan_date)
            .execute()
        )
        rows = res.data or []
        if not rows:
            raise ValueError(f"No daily plan found for {plan_date}.")
        return {"approved_plan_id": rows[0]["id"], "plan_date": plan_date}

    if tool_name == "update_long_term_goal":
        goal_id = str(arguments["goal_id"])
        raw_updates = dict(arguments.get("updates") or {})
        validated = GoalUpdate.model_validate(raw_updates).model_dump(
            exclude_unset=True, mode="json"
        )
        if not validated:
            raise ValueError("No valid goal fields provided in approved update.")
        res = (
            db.table("goals")
            .update(validated)
            .eq("id", goal_id)
            .eq("user_id", user_id)
            .execute()
        )
        rows = res.data or []
        if not rows:
            raise ValueError(f"Goal {goal_id} not found.")
        return {"updated_goal_id": goal_id, "fields": list(validated.keys())}

    if tool_name == "delete_record":
        table_name = str(arguments["table_name"])
        record_id = str(arguments["record_id"])
        if table_name not in ALLOWLISTED_DELETE_TABLES:
            raise ValueError(f"Table '{table_name}' is not deletable via agent actions.")
        res = (
            db.table(table_name)
            .delete()
            .eq("id", record_id)
            .eq("user_id", user_id)
            .execute()
        )
        rows = res.data or []
        if not rows:
            raise ValueError(f"Record {record_id} not found in {table_name}.")
        return {"deleted_table": table_name, "deleted_id": record_id}

    if tool_name == "propose_adjustment":
        return {
            "accepted": True,
            "adjustment_type": arguments.get("adjustment_type", "general"),
            "details": arguments.get("details", {}),
        }

    raise ValueError(f"Unsupported Tier 3 tool: {tool_name}")


def execute_approved_action(
    db: Client, user_id: str, action_id: UUID
) -> PendingActionResponse:
    """Approve and execute a pending Tier 3 action atomically."""
    try:
        res = (
            db.table("pending_actions")
            .select("*")
            .eq("id", str(action_id))
            .eq("user_id", user_id)
            .limit(1)
            .execute()
        )
    except APIError as exc:
        raise_http_for_postgrest_error(exc)

    rows = res.data or []
    if not rows:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Pending action not found.",
        )

    action = rows[0]
    if action.get("status") != ActionStatus.PENDING.value:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Action is already '{action.get('status')}'.",
        )

    now_iso = datetime.now(timezone.utc).isoformat()
    try:
        result = _run_tier3_mutation(
            db, user_id, str(action["tool_name"]), dict(action.get("arguments") or {})
        )
        final_status = ActionStatus.EXECUTED.value
    except Exception as exc:
        result = {"error": str(exc)}
        final_status = ActionStatus.FAILED.value

    try:
        updated = (
            db.table("pending_actions")
            .update(
                {
                    "status": final_status,
                    "resolved_at": now_iso,
                    "execution_result": result,
                }
            )
            .eq("id", str(action_id))
            .eq("user_id", user_id)
            .execute()
        )
    except APIError as exc:
        raise_http_for_postgrest_error(exc)

    updated_rows = updated.data or []
    if not updated_rows:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to update action status.",
        )
    return PendingActionResponse.model_validate(updated_rows[0])


def reject_pending_action(
    db: Client, user_id: str, action_id: UUID
) -> PendingActionResponse:
    """Reject a pending Tier 3 action without running any mutation."""
    try:
        res = (
            db.table("pending_actions")
            .select("*")
            .eq("id", str(action_id))
            .eq("user_id", user_id)
            .limit(1)
            .execute()
        )
    except APIError as exc:
        raise_http_for_postgrest_error(exc)

    rows = res.data or []
    if not rows:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Pending action not found.",
        )

    action = rows[0]
    if action.get("status") != ActionStatus.PENDING.value:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Action is already '{action.get('status')}'.",
        )

    now_iso = datetime.now(timezone.utc).isoformat()
    try:
        updated = (
            db.table("pending_actions")
            .update({"status": ActionStatus.REJECTED.value, "resolved_at": now_iso})
            .eq("id", str(action_id))
            .eq("user_id", user_id)
            .execute()
        )
    except APIError as exc:
        raise_http_for_postgrest_error(exc)

    return PendingActionResponse.model_validate((updated.data or [action])[0])
