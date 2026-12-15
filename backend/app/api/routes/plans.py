"""CRUD and approval endpoints for daily time-blocked schedules."""

from datetime import date, datetime, timezone
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from fastapi import APIRouter, Depends, HTTPException, status
from postgrest.exceptions import APIError
from supabase import Client

from app.core.auth import AuthenticatedUser, get_current_user
from app.db.errors import raise_http_for_postgrest_error
from app.db.supabase import get_user_db
from app.schemas.common import PlanStatus
from app.schemas.plans import DailyPlanResponse, DailyPlanUpsert

router = APIRouter(prefix="/plans", tags=["plans"])


def _resolve_user_today(db: Client, user_id: str) -> date:
    """Resolve today's local date using the user's configured IANA timezone."""
    tz_name = "UTC"
    try:
        prof = (
            db.table("profiles")
            .select("timezone")
            .eq("id", user_id)
            .limit(1)
            .execute()
        )
        if prof.data and prof.data[0].get("timezone"):
            tz_name = str(prof.data[0]["timezone"])
    except APIError:
        pass

    try:
        tz = ZoneInfo(tz_name)
    except ZoneInfoNotFoundError:
        tz = timezone.utc
    return datetime.now(tz).date()


@router.get("/today", response_model=DailyPlanResponse | None)
def get_todays_plan(
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
) -> DailyPlanResponse | None:
    """Return today's plan in the user's local timezone, or null if none exists yet."""
    uid = str(current_user.user_id)
    today_str = _resolve_user_today(db, uid).isoformat()

    try:
        res = (
            db.table("daily_plans")
            .select("*")
            .eq("user_id", uid)
            .eq("plan_date", today_str)
            .limit(1)
            .execute()
        )
    except APIError as exc:
        raise_http_for_postgrest_error(exc)

    rows = res.data or []
    return DailyPlanResponse.model_validate(rows[0]) if rows else None


@router.get("/{plan_date}", response_model=DailyPlanResponse)
def get_plan_by_date(
    plan_date: date,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
) -> DailyPlanResponse:
    """Fetch a daily plan for a specific YYYY-MM-DD date."""
    uid = str(current_user.user_id)
    try:
        res = (
            db.table("daily_plans")
            .select("*")
            .eq("user_id", uid)
            .eq("plan_date", plan_date.isoformat())
            .limit(1)
            .execute()
        )
    except APIError as exc:
        raise_http_for_postgrest_error(exc)

    rows = res.data or []
    if not rows:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No daily plan found for {plan_date.isoformat()}.",
        )
    return DailyPlanResponse.model_validate(rows[0])


@router.put("/{plan_date}", response_model=DailyPlanResponse)
def upsert_plan(
    plan_date: date,
    payload: DailyPlanUpsert,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
) -> DailyPlanResponse:
    """Create or update a daily plan; editing an approved plan marks it 'revised'."""
    uid = str(current_user.user_id)
    date_str = plan_date.isoformat()

    try:
        existing_res = (
            db.table("daily_plans")
            .select("*")
            .eq("user_id", uid)
            .eq("plan_date", date_str)
            .limit(1)
            .execute()
        )
    except APIError as exc:
        raise_http_for_postgrest_error(exc)

    data = payload.model_dump(mode="json")
    existing_rows = existing_res.data or []

    try:
        if existing_rows:
            prev_status = existing_rows[0].get("status")
            next_status = (
                PlanStatus.REVISED.value
                if prev_status in (PlanStatus.APPROVED.value, PlanStatus.REVISED.value)
                else PlanStatus.DRAFT.value
            )
            update_payload = {**data, "status": next_status}
            res = (
                db.table("daily_plans")
                .update(update_payload)
                .eq("id", existing_rows[0]["id"])
                .eq("user_id", uid)
                .execute()
            )
        else:
            insert_payload = {
                **data,
                "user_id": uid,
                "plan_date": date_str,
                "status": PlanStatus.DRAFT.value,
            }
            res = db.table("daily_plans").insert(insert_payload).execute()
    except APIError as exc:
        raise_http_for_postgrest_error(exc)

    rows = res.data or []
    if not rows:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to save daily plan.",
        )
    return DailyPlanResponse.model_validate(rows[0])


@router.post("/{plan_date}/approve", response_model=DailyPlanResponse)
def approve_plan(
    plan_date: date,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
) -> DailyPlanResponse:
    """Mark an existing daily plan as approved and record approved_at."""
    uid = str(current_user.user_id)
    date_str = plan_date.isoformat()

    try:
        res = (
            db.table("daily_plans")
            .update(
                {
                    "status": PlanStatus.APPROVED.value,
                    "approved_at": datetime.now(timezone.utc).isoformat(),
                }
            )
            .eq("user_id", uid)
            .eq("plan_date", date_str)
            .execute()
        )
    except APIError as exc:
        raise_http_for_postgrest_error(exc)

    rows = res.data or []
    if not rows:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No daily plan found for {date_str}.",
        )
    return DailyPlanResponse.model_validate(rows[0])
