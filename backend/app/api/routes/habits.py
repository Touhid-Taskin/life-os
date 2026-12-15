"""Habit & Wellness CRUD, structured logs, and deterministic consistency calculations."""

from datetime import date, datetime, timedelta, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from postgrest.exceptions import APIError
from supabase import Client

from app.core.auth import AuthenticatedUser, get_current_user
from app.db.errors import raise_http_for_postgrest_error
from app.db.supabase import get_user_db
from app.schemas.common import LifeDomain
from app.schemas.habits import (
    HabitCreate,
    HabitLogCreate,
    HabitLogResponse,
    HabitResponse,
    HabitUpdate,
    HabitWithStatsResponse,
)

router = APIRouter(prefix="/habits", tags=["habits"])


def _compute_habit_stats(
    habit_row: dict, logs: list[dict], today: date
) -> HabitWithStatsResponse:
    """Compute 7-day consistency percentage and consecutive day streak deterministically."""
    completed_dates: set[date] = set()
    for log in logs:
        if not log.get("completed", True):
            continue
        raw_d = log.get("logged_date")
        d = raw_d if isinstance(raw_d, date) else date.fromisoformat(str(raw_d))
        completed_dates.add(d)

    seven_day_start = today - timedelta(days=6)
    completed_7d = sum(1 for d in completed_dates if seven_day_start <= d <= today)
    target = max(1, int(habit_row.get("target_per_week") or 7))
    consistency_pct = min(100.0, round((completed_7d / target) * 100, 1))

    # Streak starts from today if logged today, else yesterday (grace for current day in progress)
    streak = 0
    cursor = today if today in completed_dates else today - timedelta(days=1)
    while cursor in completed_dates:
        streak += 1
        cursor -= timedelta(days=1)

    return HabitWithStatsResponse(
        **habit_row,
        completed_last_7d=completed_7d,
        consistency_7d_pct=consistency_pct,
        current_streak_days=streak,
        logged_today=today in completed_dates,
    )


@router.get("", response_model=list[HabitWithStatsResponse])
def list_habits(
    life_domain: LifeDomain | None = Query(default=None),
    active_only: bool = Query(default=True),
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
) -> list[HabitWithStatsResponse]:
    """List user habits enriched with deterministic 7-day consistency and streaks."""
    uid = str(current_user.user_id)
    query = db.table("habits").select("*").eq("user_id", uid)
    if life_domain is not None:
        query = query.eq("life_domain", life_domain.value)
    if active_only:
        query = query.eq("is_active", True)

    try:
        habits_res = query.order("created_at", desc=False).execute()
        logs_res = (
            db.table("habit_logs")
            .select("habit_id,logged_date,completed")
            .eq("user_id", uid)
            .order("logged_date", desc=True)
            .limit(500)
            .execute()
        )
    except APIError as exc:
        raise_http_for_postgrest_error(exc)

    logs_by_habit: dict[str, list[dict]] = {}
    for row in logs_res.data or []:
        logs_by_habit.setdefault(str(row["habit_id"]), []).append(row)

    today = datetime.now(timezone.utc).date()
    return [
        _compute_habit_stats(h, logs_by_habit.get(str(h["id"]), []), today)
        for h in (habits_res.data or [])
    ]


@router.post("", response_model=HabitResponse, status_code=status.HTTP_201_CREATED)
def create_habit(
    payload: HabitCreate,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
) -> HabitResponse:
    """Create a recurring habit."""
    record = payload.model_dump(mode="json")
    record["user_id"] = str(current_user.user_id)
    try:
        res = db.table("habits").insert(record).execute()
    except APIError as exc:
        raise_http_for_postgrest_error(exc)

    rows = res.data or []
    if not rows:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to create habit.",
        )
    return HabitResponse.model_validate(rows[0])


@router.patch("/{habit_id}", response_model=HabitResponse)
def update_habit(
    habit_id: UUID,
    payload: HabitUpdate,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
) -> HabitResponse:
    """Update a habit owned by the authenticated user."""
    updates = payload.model_dump(exclude_unset=True, mode="json")
    if not updates:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No habit fields provided to update.",
        )

    try:
        res = (
            db.table("habits")
            .update(updates)
            .eq("id", str(habit_id))
            .eq("user_id", str(current_user.user_id))
            .execute()
        )
    except APIError as exc:
        raise_http_for_postgrest_error(exc)

    rows = res.data or []
    if not rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Habit not found.")
    return HabitResponse.model_validate(rows[0])


@router.delete("/{habit_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_habit(
    habit_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
) -> Response:
    """Delete a habit and its logs."""
    try:
        res = (
            db.table("habits")
            .delete()
            .eq("id", str(habit_id))
            .eq("user_id", str(current_user.user_id))
            .execute()
        )
    except APIError as exc:
        raise_http_for_postgrest_error(exc)

    if not (res.data or []):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Habit not found.")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/logs", response_model=list[HabitLogResponse])
def list_habit_logs(
    habit_id: UUID | None = Query(default=None),
    limit: int = Query(default=60, ge=1, le=200),
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
) -> list[HabitLogResponse]:
    """List recent habit check-ins and structured workout/reading/prayer logs."""
    query = (
        db.table("habit_logs")
        .select("*")
        .eq("user_id", str(current_user.user_id))
    )
    if habit_id is not None:
        query = query.eq("habit_id", str(habit_id))

    try:
        res = (
            query.order("logged_date", desc=True)
            .order("created_at", desc=True)
            .limit(limit)
            .execute()
        )
    except APIError as exc:
        raise_http_for_postgrest_error(exc)

    return [HabitLogResponse.model_validate(row) for row in (res.data or [])]


@router.post("/logs", response_model=HabitLogResponse, status_code=status.HTTP_201_CREATED)
def log_habit_entry(
    payload: HabitLogCreate,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
) -> HabitLogResponse:
    """Record a daily check-in or structured log for an owned habit."""
    uid = str(current_user.user_id)
    try:
        habit_check = (
            db.table("habits")
            .select("id")
            .eq("id", str(payload.habit_id))
            .eq("user_id", uid)
            .limit(1)
            .execute()
        )
        if not (habit_check.data or []):
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Habit not found."
            )

        record = payload.model_dump(mode="json")
        record["user_id"] = uid
        if record.get("logged_date") is None:
            record["logged_date"] = datetime.now(timezone.utc).date().isoformat()

        res = db.table("habit_logs").insert(record).execute()
    except APIError as exc:
        raise_http_for_postgrest_error(exc)

    rows = res.data or []
    if not rows:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to save habit log.",
        )
    return HabitLogResponse.model_validate(rows[0])
