"""Deep-work Focus Session routes and deterministic focus statistics."""

from datetime import datetime, timedelta, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from postgrest.exceptions import APIError
from supabase import Client

from app.core.auth import AuthenticatedUser, get_current_user
from app.db.errors import raise_http_for_postgrest_error
from app.db.supabase import get_user_db
from app.schemas.common import FocusStatus
from app.schemas.focus import (
    FocusSessionEnd,
    FocusSessionResponse,
    FocusSessionStart,
    FocusStatsResponse,
)

router = APIRouter(prefix="/focus", tags=["focus"])


def _parse_utc(value: str | datetime) -> datetime:
    dt = value if isinstance(value, datetime) else datetime.fromisoformat(value)
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


@router.get("/sessions", response_model=list[FocusSessionResponse])
def list_focus_sessions(
    status_filter: FocusStatus | None = Query(default=None, alias="status"),
    limit: int = Query(default=50, ge=1, le=200),
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
) -> list[FocusSessionResponse]:
    """List focus sessions ordered by most recent start time."""
    query = (
        db.table("focus_sessions")
        .select("*")
        .eq("user_id", str(current_user.user_id))
    )
    if status_filter is not None:
        query = query.eq("status", status_filter.value)

    try:
        res = query.order("started_at", desc=True).limit(limit).execute()
    except APIError as exc:
        raise_http_for_postgrest_error(exc)

    return [FocusSessionResponse.model_validate(row) for row in (res.data or [])]


@router.get("/stats", response_model=FocusStatsResponse)
def get_focus_stats(
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
) -> FocusStatsResponse:
    """Compute deterministic today and 7-day deep-work totals and interruption metrics."""
    try:
        res = (
            db.table("focus_sessions")
            .select("*")
            .eq("user_id", str(current_user.user_id))
            .order("started_at", desc=True)
            .limit(250)
            .execute()
        )
    except APIError as exc:
        raise_http_for_postgrest_error(exc)

    sessions = [FocusSessionResponse.model_validate(row) for row in (res.data or [])]
    now = datetime.now(timezone.utc)
    today_date = now.date()
    week_cutoff = now - timedelta(days=7)

    today_mins = 0
    week_mins = 0
    completed_7d = 0
    abandoned_7d = 0
    interruptions_7d = 0
    active_session: FocusSessionResponse | None = None

    for s in sessions:
        if s.status == FocusStatus.ACTIVE and active_session is None:
            active_session = s
            continue

        started = _parse_utc(s.started_at)
        mins = s.actual_mins or 0
        if started >= week_cutoff:
            interruptions_7d += s.interruptions_count
            if s.status == FocusStatus.COMPLETED:
                completed_7d += 1
                week_mins += mins
                if started.date() == today_date:
                    today_mins += mins
            elif s.status == FocusStatus.ABANDONED:
                abandoned_7d += 1
                week_mins += mins
                if started.date() == today_date:
                    today_mins += mins

    finished_7d = completed_7d + abandoned_7d
    avg_mins = round(week_mins / finished_7d, 1) if finished_7d > 0 else 0.0

    return FocusStatsResponse(
        today_mins=today_mins,
        week_mins=week_mins,
        sessions_completed_7d=completed_7d,
        sessions_abandoned_7d=abandoned_7d,
        avg_session_mins_7d=avg_mins,
        total_interruptions_7d=interruptions_7d,
        active_session=active_session,
    )


@router.post(
    "/sessions/start",
    response_model=FocusSessionResponse,
    status_code=status.HTTP_201_CREATED,
)
def start_focus_session(
    payload: FocusSessionStart,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
) -> FocusSessionResponse:
    """Start a new active deep-work session if none is currently running."""
    uid = str(current_user.user_id)
    try:
        active_res = (
            db.table("focus_sessions")
            .select("id")
            .eq("user_id", uid)
            .eq("status", FocusStatus.ACTIVE.value)
            .limit(1)
            .execute()
        )
        if active_res.data:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="A focus session is already active. End it before starting a new one.",
            )

        record = payload.model_dump(mode="json")
        record["user_id"] = uid
        record["status"] = FocusStatus.ACTIVE.value
        record["started_at"] = datetime.now(timezone.utc).isoformat()
        res = db.table("focus_sessions").insert(record).execute()
    except APIError as exc:
        raise_http_for_postgrest_error(exc)

    rows = res.data or []
    if not rows:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to start focus session.",
        )
    return FocusSessionResponse.model_validate(rows[0])


@router.post("/sessions/{session_id}/end", response_model=FocusSessionResponse)
def end_focus_session(
    session_id: UUID,
    payload: FocusSessionEnd,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
) -> FocusSessionResponse:
    """Complete or abandon an active focus session and record duration & interruptions."""
    uid = str(current_user.user_id)
    try:
        existing_res = (
            db.table("focus_sessions")
            .select("*")
            .eq("id", str(session_id))
            .eq("user_id", uid)
            .limit(1)
            .execute()
        )
    except APIError as exc:
        raise_http_for_postgrest_error(exc)

    rows = existing_res.data or []
    if not rows:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Focus session not found."
        )

    existing = rows[0]
    if existing.get("status") != FocusStatus.ACTIVE.value:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Focus session is already '{existing.get('status')}'.",
        )

    now = datetime.now(timezone.utc)
    started_at = _parse_utc(existing["started_at"])
    computed_mins = max(1, round((now - started_at).total_seconds() / 60))
    actual_mins = (
        payload.actual_mins if payload.actual_mins is not None else computed_mins
    )

    updates = {
        "status": payload.status.value,
        "ended_at": now.isoformat(),
        "actual_mins": actual_mins,
        "interruptions_count": payload.interruptions_count,
        "interruption_notes": payload.interruption_notes,
        "quality_rating": payload.quality_rating,
    }

    try:
        res = (
            db.table("focus_sessions")
            .update(updates)
            .eq("id", str(session_id))
            .eq("user_id", uid)
            .execute()
        )
    except APIError as exc:
        raise_http_for_postgrest_error(exc)

    return FocusSessionResponse.model_validate((res.data or [])[0])
