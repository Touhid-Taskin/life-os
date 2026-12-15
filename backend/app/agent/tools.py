"""Typed backend tools, risk tiers, Gemini FunctionDeclarations, and ToolExecutor."""

from datetime import datetime, timezone
from enum import Enum
from typing import Any
from uuid import UUID

from google.genai import types
from postgrest.exceptions import APIError
from supabase import Client

from app.agent.approval import ALLOWLISTED_DELETE_TABLES, create_pending_action
from app.analytics.engine import compute_activity_history, compute_weekly_analytics
from app.schemas.agent import PendingActionResponse
from app.schemas.common import (
    FocusStatus,
    LifeDomain,
    MemoryCategory,
    MemoryStatus,
    PlanStatus,
    TaskStatus,
)
from app.schemas.focus import FocusSessionEnd, FocusSessionStart
from app.schemas.habits import HabitLogCreate
from app.schemas.plans import PlanBlock
from app.schemas.reflections import ReflectionUpsert
from app.schemas.tasks import TaskCreate, TaskUpdate


class ToolTier(str, Enum):
    """Risk classification enforcing semi-autonomous agent boundaries in code."""

    TIER_1_READ = "tier_1_read"
    TIER_2_SAFE_WRITE = "tier_2_safe_write"
    TIER_3_GATED = "tier_3_gated"


TOOL_TIERS: dict[str, ToolTier] = {
    "get_user_context": ToolTier.TIER_1_READ,
    "get_active_goals": ToolTier.TIER_1_READ,
    "get_pending_tasks": ToolTier.TIER_1_READ,
    "get_daily_plan": ToolTier.TIER_1_READ,
    "get_activity_history": ToolTier.TIER_1_READ,
    "analyze_weekly_progress": ToolTier.TIER_1_READ,
    "create_task": ToolTier.TIER_2_SAFE_WRITE,
    "update_task": ToolTier.TIER_2_SAFE_WRITE,
    "generate_daily_plan": ToolTier.TIER_2_SAFE_WRITE,
    "start_focus_session": ToolTier.TIER_2_SAFE_WRITE,
    "end_focus_session": ToolTier.TIER_2_SAFE_WRITE,
    "log_habit": ToolTier.TIER_2_SAFE_WRITE,
    "save_reflection": ToolTier.TIER_2_SAFE_WRITE,
    "propose_memory": ToolTier.TIER_2_SAFE_WRITE,
    "approve_daily_plan": ToolTier.TIER_3_GATED,
    "propose_adjustment": ToolTier.TIER_3_GATED,
    "update_long_term_goal": ToolTier.TIER_3_GATED,
    "delete_record": ToolTier.TIER_3_GATED,
}


def _parse_utc(value: str | datetime) -> datetime:
    dt = value if isinstance(value, datetime) else datetime.fromisoformat(value)
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def tool_get_user_context(db: Client, user_id: str) -> dict[str, Any]:
    """Return user profile preferences and confirmed long-term agent memories."""
    profile_res = db.table("profiles").select("*").eq("id", user_id).limit(1).execute()
    memories_res = (
        db.table("agent_memories")
        .select("id,category,content,confidence,provenance")
        .eq("user_id", user_id)
        .eq("status", "confirmed")
        .order("confidence", desc=True)
        .limit(20)
        .execute()
    )
    return {
        "profile": (profile_res.data or [None])[0],
        "confirmed_memories": memories_res.data or [],
    }


def tool_get_active_goals(
    db: Client, user_id: str, life_domain: str | None = None
) -> dict[str, Any]:
    """Fetch active goals, optionally filtered by life_domain."""
    query = (
        db.table("goals")
        .select("*")
        .eq("user_id", user_id)
        .eq("status", "active")
    )
    if life_domain:
        query = query.eq("life_domain", LifeDomain(life_domain).value)
    res = query.order("priority", desc=True).limit(25).execute()
    return {"goals": res.data or []}


def tool_get_pending_tasks(
    db: Client, user_id: str, life_domain: str | None = None
) -> dict[str, Any]:
    """Fetch todo and in_progress tasks, optionally filtered by life_domain."""
    query = db.table("tasks").select("*").eq("user_id", user_id)
    if life_domain:
        query = query.eq("life_domain", LifeDomain(life_domain).value)
    res = query.order("priority", desc=True).limit(100).execute()
    pending = [
        row
        for row in (res.data or [])
        if row.get("status") in (TaskStatus.TODO.value, TaskStatus.IN_PROGRESS.value)
    ]
    return {"tasks": pending}


def tool_get_daily_plan(
    db: Client, user_id: str, plan_date: str | None = None
) -> dict[str, Any]:
    """Fetch the user's daily plan for a YYYY-MM-DD date (defaults to UTC today)."""
    target_date = plan_date or datetime.now(timezone.utc).date().isoformat()
    res = (
        db.table("daily_plans")
        .select("*")
        .eq("user_id", user_id)
        .eq("plan_date", target_date)
        .limit(1)
        .execute()
    )
    rows = res.data or []
    return {"plan": rows[0] if rows else None, "plan_date": target_date}


def tool_create_task(db: Client, user_id: str, args: dict[str, Any]) -> dict[str, Any]:
    """Create a validated task owned by user_id."""
    payload = TaskCreate.model_validate(args)
    record = payload.model_dump(mode="json")
    record["user_id"] = user_id
    if payload.status == TaskStatus.DONE:
        record["completed_at"] = datetime.now(timezone.utc).isoformat()
    res = db.table("tasks").insert(record).execute()
    rows = res.data or []
    return {"created_task": rows[0] if rows else None}


def tool_update_task(db: Client, user_id: str, args: dict[str, Any]) -> dict[str, Any]:
    """Update a task while enforcing completed_at and postpone_count semantics."""
    task_id = str(UUID(str(args["task_id"])))
    update_fields = {k: v for k, v in args.items() if k != "task_id" and v is not None}
    payload = TaskUpdate.model_validate(update_fields)
    updates = payload.model_dump(exclude_unset=True, mode="json")
    if not updates:
        return {"error": "No fields provided to update."}

    existing_res = (
        db.table("tasks")
        .select("*")
        .eq("id", task_id)
        .eq("user_id", user_id)
        .limit(1)
        .execute()
    )
    if not (existing_res.data or []):
        return {"error": f"Task {task_id} not found."}
    existing = existing_res.data[0]

    if "status" in updates:
        if updates["status"] == TaskStatus.DONE.value and not existing.get("completed_at"):
            updates["completed_at"] = datetime.now(timezone.utc).isoformat()
        elif updates["status"] != TaskStatus.DONE.value:
            updates["completed_at"] = None

    if payload.due_at is not None and existing.get("due_at"):
        if _parse_utc(payload.due_at) > _parse_utc(existing["due_at"]):
            updates["postpone_count"] = int(existing.get("postpone_count", 0)) + 1

    res = (
        db.table("tasks")
        .update(updates)
        .eq("id", task_id)
        .eq("user_id", user_id)
        .execute()
    )
    return {"updated_task": (res.data or [None])[0]}


def tool_generate_daily_plan(
    db: Client, user_id: str, args: dict[str, Any]
) -> dict[str, Any]:
    """Save a draft daily plan and deterministically warn if total minutes exceed capacity."""
    plan_date = str(args["plan_date"])
    blocks = [PlanBlock.model_validate(b).model_dump(mode="json") for b in args.get("blocks", [])]
    ai_rationale = args.get("ai_rationale")

    # Resolve user's daily focus capacity from profile when not explicitly provided
    capacity_mins = args.get("capacity_mins")
    if capacity_mins is None:
        prof = (
            db.table("profiles")
            .select("daily_focus_target_mins")
            .eq("id", user_id)
            .limit(1)
            .execute()
        )
        capacity_mins = (
            int(prof.data[0]["daily_focus_target_mins"])
            if prof.data and prof.data[0].get("daily_focus_target_mins")
            else 180
        )

    total_planned_mins = sum(int(b["duration_mins"]) for b in blocks)
    overload_warning: str | None = None
    if total_planned_mins > int(capacity_mins):
        overload_warning = (
            f"Planned {total_planned_mins} mins exceeds daily capacity of {capacity_mins} mins. "
            "Consider moving lower-priority blocks to tomorrow."
        )

    existing_res = (
        db.table("daily_plans")
        .select("*")
        .eq("user_id", user_id)
        .eq("plan_date", plan_date)
        .limit(1)
        .execute()
    )
    existing_rows = existing_res.data or []
    plan_payload = {
        "blocks": blocks,
        "capacity_mins": int(capacity_mins),
        "ai_rationale": ai_rationale,
        "status": PlanStatus.DRAFT.value,
    }
    if existing_rows:
        res = (
            db.table("daily_plans")
            .update(plan_payload)
            .eq("id", existing_rows[0]["id"])
            .eq("user_id", user_id)
            .execute()
        )
    else:
        res = (
            db.table("daily_plans")
            .insert({**plan_payload, "user_id": user_id, "plan_date": plan_date})
            .execute()
        )

    return {
        "plan": (res.data or [None])[0],
        "total_planned_mins": total_planned_mins,
        "capacity_mins": int(capacity_mins),
        "overload_warning": overload_warning,
    }


def tool_start_focus_session(db: Client, user_id: str, args: dict[str, Any]) -> dict[str, Any]:
    """Start a deep-work focus session if none is currently active."""
    active_res = (
        db.table("focus_sessions")
        .select("id,subject")
        .eq("user_id", user_id)
        .eq("status", FocusStatus.ACTIVE.value)
        .limit(1)
        .execute()
    )
    if active_res.data:
        return {
            "error": f"Focus session '{active_res.data[0].get('subject')}' is already active. End it first."
        }

    payload = FocusSessionStart.model_validate(args)
    record = payload.model_dump(mode="json")
    record["user_id"] = user_id
    record["status"] = FocusStatus.ACTIVE.value
    record["started_at"] = datetime.now(timezone.utc).isoformat()
    res = db.table("focus_sessions").insert(record).execute()
    return {"started_session": (res.data or [None])[0]}


def tool_end_focus_session(db: Client, user_id: str, args: dict[str, Any]) -> dict[str, Any]:
    """Complete or abandon a focus session; auto-resolves active session if session_id omitted."""
    session_id = args.get("session_id")
    if session_id:
        existing_res = (
            db.table("focus_sessions")
            .select("*")
            .eq("id", str(UUID(str(session_id))))
            .eq("user_id", user_id)
            .limit(1)
            .execute()
        )
    else:
        existing_res = (
            db.table("focus_sessions")
            .select("*")
            .eq("user_id", user_id)
            .eq("status", FocusStatus.ACTIVE.value)
            .order("started_at", desc=True)
            .limit(1)
            .execute()
        )

    rows = existing_res.data or []
    if not rows:
        return {"error": "No matching active focus session found."}
    existing = rows[0]
    if existing.get("status") != FocusStatus.ACTIVE.value:
        return {"error": f"Focus session is already '{existing.get('status')}'."}

    end_payload = FocusSessionEnd.model_validate(
        {k: v for k, v in args.items() if k != "session_id" and v is not None}
    )
    now = datetime.now(timezone.utc)
    started = _parse_utc(existing["started_at"])
    computed_mins = max(1, round((now - started).total_seconds() / 60))
    actual_mins = (
        end_payload.actual_mins if end_payload.actual_mins is not None else computed_mins
    )

    updates = {
        "status": end_payload.status.value,
        "ended_at": now.isoformat(),
        "actual_mins": actual_mins,
        "interruptions_count": end_payload.interruptions_count,
        "interruption_notes": end_payload.interruption_notes,
        "quality_rating": end_payload.quality_rating,
    }
    res = (
        db.table("focus_sessions")
        .update(updates)
        .eq("id", existing["id"])
        .eq("user_id", user_id)
        .execute()
    )
    return {"ended_session": (res.data or [None])[0]}


def tool_log_habit(db: Client, user_id: str, args: dict[str, Any]) -> dict[str, Any]:
    """Record a daily habit check-in or structured wellness log."""
    payload = HabitLogCreate.model_validate(args)
    habit_check = (
        db.table("habits")
        .select("id,name")
        .eq("id", str(payload.habit_id))
        .eq("user_id", user_id)
        .limit(1)
        .execute()
    )
    if not (habit_check.data or []):
        return {"error": f"Habit {payload.habit_id} not found."}

    record = payload.model_dump(mode="json")
    record["user_id"] = user_id
    if record.get("logged_date") is None:
        record["logged_date"] = datetime.now(timezone.utc).date().isoformat()
    res = db.table("habit_logs").insert(record).execute()
    return {
        "habit_name": habit_check.data[0].get("name"),
        "logged_entry": (res.data or [None])[0],
    }


def tool_save_reflection(db: Client, user_id: str, args: dict[str, Any]) -> dict[str, Any]:
    """Save or update an evening reflection for a YYYY-MM-DD date."""
    date_str = str(
        args.get("reflection_date") or datetime.now(timezone.utc).date().isoformat()
    )
    payload = ReflectionUpsert.model_validate(
        {k: v for k, v in args.items() if k != "reflection_date" and v is not None}
    )
    existing = (
        db.table("reflections")
        .select("id")
        .eq("user_id", user_id)
        .eq("reflection_date", date_str)
        .limit(1)
        .execute()
    )
    data = payload.model_dump(mode="json")
    if existing.data:
        res = (
            db.table("reflections")
            .update(data)
            .eq("id", existing.data[0]["id"])
            .eq("user_id", user_id)
            .execute()
        )
    else:
        res = (
            db.table("reflections")
            .insert({**data, "user_id": user_id, "reflection_date": date_str})
            .execute()
        )
    return {"reflection": (res.data or [None])[0]}


def tool_propose_memory(
    db: Client, user_id: str, agent_run_id: str | None, args: dict[str, Any]
) -> dict[str, Any]:
    """Propose a structured long-term memory for user review and confirmation."""
    category = MemoryCategory(str(args["category"])).value
    content = str(args["content"]).strip()
    if len(content) < 3:
        return {"error": "Memory content must be at least 3 characters."}
    provenance = str(args.get("provenance") or "agent_observation")
    confidence = max(0.0, min(1.0, float(args.get("confidence", 0.75))))

    record: dict[str, Any] = {
        "user_id": user_id,
        "category": category,
        "content": content,
        "provenance": provenance,
        "source_run_id": agent_run_id,
        "confidence": confidence,
        "status": MemoryStatus.PROPOSED.value,
        "metadata": {},
    }
    res = db.table("agent_memories").insert(record).execute()
    return {"proposed_memory": (res.data or [None])[0]}


def _prop(
    t: types.Type,
    desc: str,
    *,
    enum: list[str] | None = None,
    items: types.Schema | None = None,
) -> types.Schema:
    return types.Schema(type=t, description=desc, enum=enum, items=items)


_DOMAIN_ENUM = [d.value for d in LifeDomain]

GEMINI_TOOL_DECLARATIONS: list[types.FunctionDeclaration] = [
    types.FunctionDeclaration(
        name="get_user_context",
        description="Read the user's profile schedule, focus target, timezone, and confirmed long-term memories.",
        parameters=types.Schema(type=types.Type.OBJECT, properties={}),
    ),
    types.FunctionDeclaration(
        name="get_active_goals",
        description="Read the user's active goals, optionally filtered by life_domain.",
        parameters=types.Schema(
            type=types.Type.OBJECT,
            properties={
                "life_domain": _prop(types.Type.STRING, "Optional life domain filter", enum=_DOMAIN_ENUM),
            },
        ),
    ),
    types.FunctionDeclaration(
        name="get_pending_tasks",
        description="Read all pending (todo or in_progress) tasks, optionally filtered by life_domain.",
        parameters=types.Schema(
            type=types.Type.OBJECT,
            properties={
                "life_domain": _prop(types.Type.STRING, "Optional life domain filter", enum=_DOMAIN_ENUM),
            },
        ),
    ),
    types.FunctionDeclaration(
        name="get_daily_plan",
        description="Read the daily schedule for a given YYYY-MM-DD date (defaults to today).",
        parameters=types.Schema(
            type=types.Type.OBJECT,
            properties={
                "plan_date": _prop(types.Type.STRING, "Date in YYYY-MM-DD format"),
            },
        ),
    ),
    types.FunctionDeclaration(
        name="get_activity_history",
        description="Retrieve deterministic activity counts and recent events across tasks, focus, habits, and reflections.",
        parameters=types.Schema(
            type=types.Type.OBJECT,
            properties={
                "days": _prop(types.Type.INTEGER, "Lookback window in days (1-90, default 14)"),
            },
        ),
    ),
    types.FunctionDeclaration(
        name="analyze_weekly_progress",
        description="Compute deterministic weekly behavioral metrics separating observed facts from tentative hypotheses and 7-day experiments.",
        parameters=types.Schema(
            type=types.Type.OBJECT,
            properties={
                "days": _prop(types.Type.INTEGER, "Analysis window in days (default 7)"),
            },
        ),
    ),
    types.FunctionDeclaration(
        name="create_task",
        description="Create a new concrete task for the user.",
        parameters=types.Schema(
            type=types.Type.OBJECT,
            properties={
                "title": _prop(types.Type.STRING, "Concise task title"),
                "life_domain": _prop(types.Type.STRING, "Life domain", enum=_DOMAIN_ENUM),
                "priority": _prop(types.Type.INTEGER, "Priority 1 (low) to 5 (critical)"),
                "estimated_mins": _prop(types.Type.INTEGER, "Estimated duration in minutes"),
                "due_at": _prop(types.Type.STRING, "Optional ISO-8601 deadline"),
                "goal_id": _prop(types.Type.STRING, "Optional linked goal UUID"),
                "project_id": _prop(types.Type.STRING, "Optional linked project UUID"),
            },
            required=["title", "life_domain"],
        ),
    ),
    types.FunctionDeclaration(
        name="update_task",
        description="Update a task's status, priority, estimated_mins, or due_at.",
        parameters=types.Schema(
            type=types.Type.OBJECT,
            properties={
                "task_id": _prop(types.Type.STRING, "Task UUID"),
                "status": _prop(types.Type.STRING, "New status", enum=[s.value for s in TaskStatus]),
                "priority": _prop(types.Type.INTEGER, "Priority 1..5"),
                "estimated_mins": _prop(types.Type.INTEGER, "Estimated minutes"),
                "due_at": _prop(types.Type.STRING, "Updated ISO-8601 due_at"),
            },
            required=["task_id"],
        ),
    ),
    types.FunctionDeclaration(
        name="generate_daily_plan",
        description="Save a realistic draft daily schedule (status='draft') for YYYY-MM-DD without auto-approving.",
        parameters=types.Schema(
            type=types.Type.OBJECT,
            properties={
                "plan_date": _prop(types.Type.STRING, "Target date YYYY-MM-DD"),
                "ai_rationale": _prop(types.Type.STRING, "Brief explanation of scheduling choices"),
                "capacity_mins": _prop(types.Type.INTEGER, "Optional capacity override in minutes"),
                "blocks": types.Schema(
                    type=types.Type.ARRAY,
                    description="Ordered time blocks for the day",
                    items=types.Schema(
                        type=types.Type.OBJECT,
                        properties={
                            "start_time": _prop(types.Type.STRING, "HH:MM 24h start"),
                            "end_time": _prop(types.Type.STRING, "HH:MM 24h end"),
                            "title": _prop(types.Type.STRING, "Block title"),
                            "life_domain": _prop(types.Type.STRING, "Life domain", enum=_DOMAIN_ENUM),
                            "task_id": _prop(types.Type.STRING, "Optional task UUID"),
                            "duration_mins": _prop(types.Type.INTEGER, "Duration in minutes"),
                            "notes": _prop(types.Type.STRING, "Optional notes"),
                        },
                        required=["start_time", "end_time", "title", "life_domain", "duration_mins"],
                    ),
                ),
            },
            required=["plan_date", "blocks"],
        ),
    ),
    types.FunctionDeclaration(
        name="start_focus_session",
        description="Start an active deep-work focus session.",
        parameters=types.Schema(
            type=types.Type.OBJECT,
            properties={
                "subject": _prop(types.Type.STRING, "Focus subject or study topic"),
                "planned_mins": _prop(types.Type.INTEGER, "Planned duration in minutes (5-480)"),
                "life_domain": _prop(types.Type.STRING, "Life domain", enum=_DOMAIN_ENUM),
                "task_id": _prop(types.Type.STRING, "Optional task UUID"),
            },
            required=["subject", "planned_mins"],
        ),
    ),
    types.FunctionDeclaration(
        name="end_focus_session",
        description="Complete or abandon the current (or specified) active focus session.",
        parameters=types.Schema(
            type=types.Type.OBJECT,
            properties={
                "session_id": _prop(types.Type.STRING, "Optional session UUID; omits to use active session"),
                "status": _prop(types.Type.STRING, "Final status", enum=["completed", "abandoned"]),
                "actual_mins": _prop(types.Type.INTEGER, "Optional duration override in minutes"),
                "interruptions_count": _prop(types.Type.INTEGER, "Number of interruptions"),
                "interruption_notes": _prop(types.Type.STRING, "Notes on what caused interruptions"),
                "quality_rating": _prop(types.Type.INTEGER, "Self-rated focus quality 1..5"),
            },
        ),
    ),
    types.FunctionDeclaration(
        name="log_habit",
        description="Record a daily check-in or structured workout/reading/prayer log for a habit.",
        parameters=types.Schema(
            type=types.Type.OBJECT,
            properties={
                "habit_id": _prop(types.Type.STRING, "Habit UUID"),
                "logged_date": _prop(types.Type.STRING, "Optional YYYY-MM-DD date (defaults to today)"),
                "completed": _prop(types.Type.BOOLEAN, "Whether habit was completed"),
                "value_numeric": _prop(types.Type.NUMBER, "Optional numeric metric (km, pages, mins)"),
                "notes": _prop(types.Type.STRING, "Optional log notes"),
                "metadata": types.Schema(type=types.Type.OBJECT, properties={}),
            },
            required=["habit_id"],
        ),
    ),
    types.FunctionDeclaration(
        name="save_reflection",
        description="Save or update the user's evening reflection with gratitude and optional prayer reflection.",
        parameters=types.Schema(
            type=types.Type.OBJECT,
            properties={
                "reflection_date": _prop(types.Type.STRING, "Date YYYY-MM-DD (defaults to today)"),
                "went_well": _prop(types.Type.STRING, "What went well today"),
                "went_wrong": _prop(types.Type.STRING, "What went wrong or felt difficult"),
                "learned": _prop(types.Type.STRING, "Key takeaway or lesson learned"),
                "gratitude": types.Schema(
                    type=types.Type.ARRAY,
                    description="Up to 3 things the user is grateful for",
                    items=_prop(types.Type.STRING, "Gratitude item"),
                ),
                "prayer_reflection": _prop(types.Type.STRING, "Optional spiritual/prayer reflection"),
                "mood_score": _prop(types.Type.INTEGER, "Mood score 1..5"),
                "ai_summary": _prop(types.Type.STRING, "Concise reflection synthesis"),
            },
        ),
    ),
    types.FunctionDeclaration(
        name="propose_memory",
        description="Propose a persistent structured memory (status='proposed') for user review in Settings & Memory.",
        parameters=types.Schema(
            type=types.Type.OBJECT,
            properties={
                "category": _prop(
                    types.Type.STRING,
                    "Memory category",
                    enum=[c.value for c in MemoryCategory],
                ),
                "content": _prop(types.Type.STRING, "Concise factual or behavioral memory statement"),
                "provenance": _prop(types.Type.STRING, "Where this observation came from"),
                "confidence": _prop(types.Type.NUMBER, "Confidence score 0.0 to 1.0"),
            },
            required=["category", "content", "provenance"],
        ),
    ),
    types.FunctionDeclaration(
        name="approve_daily_plan",
        description="Request user approval to mark a drafted daily plan as approved.",
        parameters=types.Schema(
            type=types.Type.OBJECT,
            properties={
                "plan_date": _prop(types.Type.STRING, "Date YYYY-MM-DD of the plan to approve"),
                "summary": _prop(types.Type.STRING, "Human-readable approval summary"),
                "reason": _prop(types.Type.STRING, "Why this plan is ready"),
            },
            required=["plan_date", "summary"],
        ),
    ),
    types.FunctionDeclaration(
        name="propose_adjustment",
        description="Propose a schedule, habit, or workload adjustment for user confirmation.",
        parameters=types.Schema(
            type=types.Type.OBJECT,
            properties={
                "adjustment_type": _prop(types.Type.STRING, "Category such as schedule, workload, habit"),
                "summary": _prop(types.Type.STRING, "Short summary shown on approval card"),
                "reason": _prop(types.Type.STRING, "Evidence-based rationale"),
                "details": types.Schema(type=types.Type.OBJECT, properties={}),
            },
            required=["adjustment_type", "summary", "reason"],
        ),
    ),
    types.FunctionDeclaration(
        name="update_long_term_goal",
        description="Propose modifying a long-term goal (requires user approval before applying).",
        parameters=types.Schema(
            type=types.Type.OBJECT,
            properties={
                "goal_id": _prop(types.Type.STRING, "Goal UUID"),
                "summary": _prop(types.Type.STRING, "Human-readable summary of change"),
                "reason": _prop(types.Type.STRING, "Why this goal update is recommended"),
                "updates": types.Schema(type=types.Type.OBJECT, properties={}),
            },
            required=["goal_id", "summary", "updates"],
        ),
    ),
    types.FunctionDeclaration(
        name="delete_record",
        description="Propose deleting a record from goals, projects, tasks, habits, or agent_memories (requires user approval).",
        parameters=types.Schema(
            type=types.Type.OBJECT,
            properties={
                "table_name": _prop(
                    types.Type.STRING,
                    "Target table",
                    enum=sorted(ALLOWLISTED_DELETE_TABLES),
                ),
                "record_id": _prop(types.Type.STRING, "Record UUID"),
                "summary": _prop(types.Type.STRING, "What will be deleted"),
                "reason": _prop(types.Type.STRING, "Why deletion is requested"),
            },
            required=["table_name", "record_id", "summary"],
        ),
    ),
]


class ToolExecutor:
    """Dispatches Gemini function calls through Python validation and Tier 3 HITL gating."""

    def __init__(self, db: Client, user_id: str, agent_run_id: str | None = None) -> None:
        self._db = db
        self._user_id = user_id
        self._agent_run_id = agent_run_id

    def execute(
        self, tool_name: str, raw_args: dict[str, Any] | None
    ) -> tuple[dict[str, Any], PendingActionResponse | None]:
        """Run a tool safely and return (result_dict, optional_pending_action)."""
        args = dict(raw_args or {})
        tier = TOOL_TIERS.get(tool_name)
        if tier is None:
            return {"error": f"Unknown tool: '{tool_name}'"}, None

        try:
            if tier == ToolTier.TIER_3_GATED:
                return self._gate_tier3(tool_name, args)

            if tool_name == "get_user_context":
                return tool_get_user_context(self._db, self._user_id), None
            if tool_name == "get_active_goals":
                return tool_get_active_goals(self._db, self._user_id, args.get("life_domain")), None
            if tool_name == "get_pending_tasks":
                return tool_get_pending_tasks(self._db, self._user_id, args.get("life_domain")), None
            if tool_name == "get_daily_plan":
                return tool_get_daily_plan(self._db, self._user_id, args.get("plan_date")), None
            if tool_name == "get_activity_history":
                days = max(1, min(90, int(args.get("days") or 14)))
                return compute_activity_history(self._db, self._user_id, days=days).model_dump(mode="json"), None
            if tool_name == "analyze_weekly_progress":
                days = max(3, min(30, int(args.get("days") or 7)))
                return compute_weekly_analytics(self._db, self._user_id, days=days).model_dump(mode="json"), None
            if tool_name == "create_task":
                return tool_create_task(self._db, self._user_id, args), None
            if tool_name == "update_task":
                return tool_update_task(self._db, self._user_id, args), None
            if tool_name == "generate_daily_plan":
                return tool_generate_daily_plan(self._db, self._user_id, args), None
            if tool_name == "start_focus_session":
                return tool_start_focus_session(self._db, self._user_id, args), None
            if tool_name == "end_focus_session":
                return tool_end_focus_session(self._db, self._user_id, args), None
            if tool_name == "log_habit":
                return tool_log_habit(self._db, self._user_id, args), None
            if tool_name == "save_reflection":
                return tool_save_reflection(self._db, self._user_id, args), None
            if tool_name == "propose_memory":
                return tool_propose_memory(self._db, self._user_id, self._agent_run_id, args), None
        except (APIError, ValueError, KeyError) as exc:
            return {"error": str(exc)}, None

        return {"error": f"Unhandled tool: '{tool_name}'"}, None

    def _gate_tier3(
        self, tool_name: str, args: dict[str, Any]
    ) -> tuple[dict[str, Any], PendingActionResponse | None]:
        """Convert Tier 3 mutations into pending_actions rows instead of executing them."""
        if tool_name == "delete_record":
            table_name = str(args.get("table_name", ""))
            if table_name not in ALLOWLISTED_DELETE_TABLES:
                return {"error": f"Table '{table_name}' cannot be deleted."}, None

        summary = str(args.get("summary") or f"Confirm {tool_name}")
        reason = args.get("reason")
        pending = create_pending_action(
            db=self._db,
            user_id=self._user_id,
            agent_run_id=self._agent_run_id,
            tool_name=tool_name,
            arguments=args,
            summary=summary,
            reason=str(reason) if reason is not None else None,
        )
        return {
            "status": "pending_approval",
            "pending_action_id": str(pending.id),
            "summary": pending.summary,
            "message": "Queued for explicit user approval. Do not treat as executed yet.",
        }, pending
