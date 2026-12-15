"""CRUD endpoints and postponement tracking for user tasks."""

from datetime import datetime, timezone
from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from postgrest.exceptions import APIError
from supabase import Client

from app.core.auth import AuthenticatedUser, get_current_user
from app.db.errors import raise_http_for_postgrest_error
from app.db.supabase import get_user_db
from app.schemas.common import LifeDomain, TaskStatus
from app.schemas.tasks import TaskCreate, TaskPostponeRequest, TaskResponse, TaskUpdate

router = APIRouter(prefix="/tasks", tags=["tasks"])


def _parse_utc_datetime(value: str | datetime) -> datetime:
    """Normalize an ISO string or datetime to an aware UTC datetime for safe comparison."""
    dt = value if isinstance(value, datetime) else datetime.fromisoformat(value)
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _fetch_owned_task(db: Client, task_id: UUID, user_id: UUID) -> dict[str, Any]:
    """Fetch an existing task owned by user_id or raise 404."""
    try:
        response = (
            db.table("tasks")
            .select("*")
            .eq("id", str(task_id))
            .eq("user_id", str(user_id))
            .limit(1)
            .execute()
        )
    except APIError as exc:
        raise_http_for_postgrest_error(exc)

    rows = response.data or []
    if not rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found.")
    return rows[0]


@router.get("", response_model=list[TaskResponse])
def list_tasks(
    status_filter: TaskStatus | None = Query(default=None, alias="status"),
    life_domain: LifeDomain | None = Query(default=None),
    project_id: UUID | None = Query(default=None),
    goal_id: UUID | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
) -> list[TaskResponse]:
    """List the authenticated user's tasks ordered by priority and recency."""
    query = db.table("tasks").select("*").eq("user_id", str(current_user.user_id))
    if status_filter is not None:
        query = query.eq("status", status_filter.value)
    if life_domain is not None:
        query = query.eq("life_domain", life_domain.value)
    if project_id is not None:
        query = query.eq("project_id", str(project_id))
    if goal_id is not None:
        query = query.eq("goal_id", str(goal_id))

    try:
        response = (
            query.order("priority", desc=True)
            .order("created_at", desc=True)
            .limit(limit)
            .execute()
        )
    except APIError as exc:
        raise_http_for_postgrest_error(exc)

    return [TaskResponse.model_validate(row) for row in (response.data or [])]


@router.post("", response_model=TaskResponse, status_code=status.HTTP_201_CREATED)
def create_task(
    payload: TaskCreate,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
) -> TaskResponse:
    """Create a new task owned by the authenticated user."""
    record = payload.model_dump(mode="json")
    record["user_id"] = str(current_user.user_id)
    if payload.status == TaskStatus.DONE:
        record["completed_at"] = datetime.now(timezone.utc).isoformat()

    try:
        response = db.table("tasks").insert(record).execute()
    except APIError as exc:
        raise_http_for_postgrest_error(exc)

    rows = response.data or []
    if not rows:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to create task.",
        )
    return TaskResponse.model_validate(rows[0])


@router.get("/{task_id}", response_model=TaskResponse)
def get_task(
    task_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
) -> TaskResponse:
    """Fetch a single task owned by the authenticated user."""
    row = _fetch_owned_task(db, task_id, current_user.user_id)
    return TaskResponse.model_validate(row)


@router.patch("/{task_id}", response_model=TaskResponse)
def update_task(
    task_id: UUID,
    payload: TaskUpdate,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
) -> TaskResponse:
    """Update a task while maintaining completed_at and automatic postpone_count tracking."""
    updates = payload.model_dump(exclude_unset=True, mode="json")
    if not updates:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No task fields provided to update.",
        )

    existing = _fetch_owned_task(db, task_id, current_user.user_id)

    if "status" in updates:
        if updates["status"] == TaskStatus.DONE.value and not existing.get("completed_at"):
            updates["completed_at"] = datetime.now(timezone.utc).isoformat()
        elif updates["status"] != TaskStatus.DONE.value:
            updates["completed_at"] = None

    # Record behavioral postponement automatically whenever due_at is pushed later.
    if payload.due_at is not None and existing.get("due_at"):
        old_due = _parse_utc_datetime(existing["due_at"])
        new_due = _parse_utc_datetime(payload.due_at)
        if new_due > old_due:
            updates["postpone_count"] = int(existing.get("postpone_count", 0)) + 1

    try:
        response = (
            db.table("tasks")
            .update(updates)
            .eq("id", str(task_id))
            .eq("user_id", str(current_user.user_id))
            .execute()
        )
    except APIError as exc:
        raise_http_for_postgrest_error(exc)

    rows = response.data or []
    if not rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found.")
    return TaskResponse.model_validate(rows[0])


@router.post("/{task_id}/postpone", response_model=TaskResponse)
def postpone_task(
    task_id: UUID,
    payload: TaskPostponeRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
) -> TaskResponse:
    """Explicitly postpone a task, incrementing postpone_count and logging history."""
    existing = _fetch_owned_task(db, task_id, current_user.user_id)
    now_iso = datetime.now(timezone.utc).isoformat()
    new_due_iso = _parse_utc_datetime(payload.new_due_at).isoformat()

    metadata = dict(existing.get("metadata") or {})
    history = list(metadata.get("postpone_history") or [])
    history.append(
        {
            "at": now_iso,
            "old_due_at": existing.get("due_at"),
            "new_due_at": new_due_iso,
            "reason": payload.reason,
        }
    )
    metadata["postpone_history"] = history

    updates = {
        "due_at": new_due_iso,
        "postpone_count": int(existing.get("postpone_count", 0)) + 1,
        "metadata": metadata,
    }

    try:
        response = (
            db.table("tasks")
            .update(updates)
            .eq("id", str(task_id))
            .eq("user_id", str(current_user.user_id))
            .execute()
        )
    except APIError as exc:
        raise_http_for_postgrest_error(exc)

    rows = response.data or []
    if not rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found.")
    return TaskResponse.model_validate(rows[0])


@router.delete("/{task_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_task(
    task_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
) -> Response:
    """Delete a task owned by the authenticated user."""
    try:
        response = (
            db.table("tasks")
            .delete()
            .eq("id", str(task_id))
            .eq("user_id", str(current_user.user_id))
            .execute()
        )
    except APIError as exc:
        raise_http_for_postgrest_error(exc)

    if not (response.data or []):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found.")
    return Response(status_code=status.HTTP_204_NO_CONTENT)
