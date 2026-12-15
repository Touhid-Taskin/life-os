"""Aggregated dashboard summary endpoint combining tasks, goals, focus, and briefings."""

from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends
from postgrest.exceptions import APIError
from supabase import Client

from app.core.auth import AuthenticatedUser, get_current_user
from app.db.errors import raise_http_for_postgrest_error
from app.db.supabase import get_user_db
from app.schemas.common import GoalStatus, TaskStatus
from app.schemas.dashboard import DashboardSummaryResponse, TaskCounts
from app.schemas.goals import GoalResponse
from app.schemas.tasks import TaskResponse

router = APIRouter(prefix="/dashboard", tags=["dashboard"])

_MAX_SORT_DT = datetime.max.replace(tzinfo=timezone.utc)
_ACTIVE_TASK_STATUSES = frozenset({TaskStatus.TODO.value, TaskStatus.IN_PROGRESS.value})


def _to_utc(dt: datetime | None) -> datetime:
    """Normalize optional datetimes to UTC for deterministic sorting and window checks."""
    if dt is None:
        return _MAX_SORT_DT
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _build_task_counts(tasks: list[TaskResponse]) -> TaskCounts:
    """Compute deterministic task counts excluding cancelled tasks from total."""
    todo = sum(1 for t in tasks if t.status == TaskStatus.TODO)
    in_progress = sum(1 for t in tasks if t.status == TaskStatus.IN_PROGRESS)
    done = sum(1 for t in tasks if t.status == TaskStatus.DONE)
    total = todo + in_progress + done
    completion_pct = round((done / total) * 100, 1) if total > 0 else 0.0
    return TaskCounts(
        todo=todo,
        in_progress=in_progress,
        done=done,
        total=total,
        completion_pct=completion_pct,
    )


@router.get("/summary", response_model=DashboardSummaryResponse)
def get_dashboard_summary(
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
) -> DashboardSummaryResponse:
    """Return today's priorities, upcoming deadlines, active goals, counts, and AI status."""
    uid = str(current_user.user_id)

    try:
        tasks_res = db.table("tasks").select("*").eq("user_id", uid).execute()
        goals_res = (
            db.table("goals")
            .select("*")
            .eq("user_id", uid)
            .eq("status", GoalStatus.ACTIVE.value)
            .order("priority", desc=True)
            .order("created_at", desc=True)
            .limit(10)
            .execute()
        )
        focus_res = (
            db.table("focus_sessions")
            .select("*")
            .eq("user_id", uid)
            .eq("status", "active")
            .order("started_at", desc=True)
            .limit(1)
            .execute()
        )
        briefing_res = (
            db.table("agent_briefings")
            .select("*")
            .eq("user_id", uid)
            .order("briefing_date", desc=True)
            .order("created_at", desc=True)
            .limit(1)
            .execute()
        )
    except APIError as exc:
        raise_http_for_postgrest_error(exc)

    all_tasks = [TaskResponse.model_validate(row) for row in (tasks_res.data or [])]
    active_goals = [GoalResponse.model_validate(row) for row in (goals_res.data or [])]

    active_tasks = [t for t in all_tasks if t.status.value in _ACTIVE_TASK_STATUSES]

    todays_priorities = sorted(
        active_tasks,
        key=lambda t: (-t.priority, _to_utc(t.due_at), _to_utc(t.created_at)),
    )[:5]

    deadline_cutoff = datetime.now(timezone.utc) + timedelta(days=7)
    upcoming_deadlines = sorted(
        [t for t in active_tasks if t.due_at is not None and _to_utc(t.due_at) <= deadline_cutoff],
        key=lambda t: _to_utc(t.due_at),
    )[:10]

    focus_rows = focus_res.data or []
    briefing_rows = briefing_res.data or []

    return DashboardSummaryResponse(
        todays_priorities=todays_priorities,
        upcoming_deadlines=upcoming_deadlines,
        active_goals=active_goals,
        task_counts=_build_task_counts(all_tasks),
        active_focus_session=focus_rows[0] if focus_rows else None,
        latest_briefing=briefing_rows[0] if briefing_rows else None,
    )
