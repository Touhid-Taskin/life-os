"""Behavioural Analytics, Learning Roadmap, and Scheduled Briefings endpoints."""

from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from postgrest.exceptions import APIError
from supabase import Client

from app.analytics.engine import (
    compute_activity_history,
    compute_learning_roadmap,
    compute_weekly_analytics,
)
from app.core.auth import AuthenticatedUser, get_current_user
from app.core.config import Settings, get_settings
from app.db.errors import raise_http_for_postgrest_error
from app.db.supabase import get_user_db
from app.scheduler.workflows import (
    run_evening_reflection_briefing,
    run_morning_briefing,
    run_weekly_review,
)
from app.schemas.analytics import (
    ActivityHistoryResponse,
    BriefingResponse,
    LearningRoadmapResponse,
    WeeklyAnalyticsResponse,
)
from app.schemas.common import BriefingType

router = APIRouter(tags=["analytics", "briefings"])


@router.get("/analytics/weekly", response_model=WeeklyAnalyticsResponse)
def get_weekly_analytics(
    days: int = Query(default=7, ge=3, le=30),
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
) -> WeeklyAnalyticsResponse:
    """Return deterministic weekly behavioral analytics separating facts from hypotheses."""
    try:
        return compute_weekly_analytics(db, str(current_user.user_id), days=days)
    except APIError as exc:
        raise_http_for_postgrest_error(exc)


@router.get("/analytics/activity", response_model=ActivityHistoryResponse)
def get_activity_history(
    days: int = Query(default=14, ge=1, le=90),
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
) -> ActivityHistoryResponse:
    """Return cross-domain activity counts and recent chronological events."""
    try:
        return compute_activity_history(db, str(current_user.user_id), days=days)
    except APIError as exc:
        raise_http_for_postgrest_error(exc)


@router.get("/analytics/learning-roadmap", response_model=LearningRoadmapResponse)
def get_learning_roadmap(
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
) -> LearningRoadmapResponse:
    """Return structured AI/ML projects, papers, courses, and next learning recommendation."""
    try:
        return compute_learning_roadmap(db, str(current_user.user_id))
    except APIError as exc:
        raise_http_for_postgrest_error(exc)


@router.get("/briefings", response_model=list[BriefingResponse])
def list_briefings(
    briefing_type: BriefingType | None = Query(default=None),
    limit: int = Query(default=20, ge=1, le=100),
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
) -> list[BriefingResponse]:
    """List scheduled or triggered morning, evening, and weekly briefings."""
    query = (
        db.table("agent_briefings")
        .select("*")
        .eq("user_id", str(current_user.user_id))
    )
    if briefing_type is not None:
        query = query.eq("briefing_type", briefing_type.value)

    try:
        res = (
            query.order("briefing_date", desc=True)
            .order("created_at", desc=True)
            .limit(limit)
            .execute()
        )
    except APIError as exc:
        raise_http_for_postgrest_error(exc)

    return [BriefingResponse.model_validate(row) for row in (res.data or [])]


@router.post("/briefings/trigger/{briefing_type}", response_model=BriefingResponse)
def trigger_briefing(
    briefing_type: BriefingType,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
    settings: Settings = Depends(get_settings),
) -> BriefingResponse:
    """Run morning, evening, or weekly workflow on-demand and store idempotently."""
    uid = str(current_user.user_id)
    try:
        if briefing_type == BriefingType.MORNING:
            return run_morning_briefing(db, uid, settings)
        if briefing_type == BriefingType.EVENING:
            return run_evening_reflection_briefing(db, uid, settings)
        return run_weekly_review(db, uid, settings)
    except APIError as exc:
        raise_http_for_postgrest_error(exc)


@router.post("/briefings/{briefing_id}/read", response_model=BriefingResponse)
def mark_briefing_read(
    briefing_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
) -> BriefingResponse:
    """Mark an agent_briefings entry as read."""
    try:
        res = (
            db.table("agent_briefings")
            .update({"read_at": datetime.now(timezone.utc).isoformat()})
            .eq("id", str(briefing_id))
            .eq("user_id", str(current_user.user_id))
            .execute()
        )
    except APIError as exc:
        raise_http_for_postgrest_error(exc)

    rows = res.data or []
    if not rows:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Briefing not found."
        )
    return BriefingResponse.model_validate(rows[0])
