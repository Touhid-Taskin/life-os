"""Evening reflection journal routes."""

from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query, status
from postgrest.exceptions import APIError
from supabase import Client

from app.core.auth import AuthenticatedUser, get_current_user
from app.db.errors import raise_http_for_postgrest_error
from app.db.supabase import get_user_db
from app.schemas.reflections import ReflectionResponse, ReflectionUpsert

router = APIRouter(prefix="/reflections", tags=["reflections"])


@router.get("", response_model=list[ReflectionResponse])
def list_reflections(
    limit: int = Query(default=30, ge=1, le=100),
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
) -> list[ReflectionResponse]:
    """List recent evening reflections ordered newest first."""
    try:
        res = (
            db.table("reflections")
            .select("*")
            .eq("user_id", str(current_user.user_id))
            .order("reflection_date", desc=True)
            .limit(limit)
            .execute()
        )
    except APIError as exc:
        raise_http_for_postgrest_error(exc)

    return [ReflectionResponse.model_validate(row) for row in (res.data or [])]


@router.get("/{reflection_date}", response_model=ReflectionResponse)
def get_reflection_by_date(
    reflection_date: date,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
) -> ReflectionResponse:
    """Fetch the reflection for a given YYYY-MM-DD date."""
    try:
        res = (
            db.table("reflections")
            .select("*")
            .eq("user_id", str(current_user.user_id))
            .eq("reflection_date", reflection_date.isoformat())
            .limit(1)
            .execute()
        )
    except APIError as exc:
        raise_http_for_postgrest_error(exc)

    rows = res.data or []
    if not rows:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No reflection found for {reflection_date.isoformat()}.",
        )
    return ReflectionResponse.model_validate(rows[0])


@router.put("/{reflection_date}", response_model=ReflectionResponse)
def upsert_reflection(
    reflection_date: date,
    payload: ReflectionUpsert,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
) -> ReflectionResponse:
    """Create or update the evening reflection for a specific YYYY-MM-DD date."""
    uid = str(current_user.user_id)
    date_str = reflection_date.isoformat()

    try:
        existing_res = (
            db.table("reflections")
            .select("id")
            .eq("user_id", uid)
            .eq("reflection_date", date_str)
            .limit(1)
            .execute()
        )
        data = payload.model_dump(mode="json")
        if existing_res.data:
            res = (
                db.table("reflections")
                .update(data)
                .eq("id", existing_res.data[0]["id"])
                .eq("user_id", uid)
                .execute()
            )
        else:
            res = (
                db.table("reflections")
                .insert({**data, "user_id": uid, "reflection_date": date_str})
                .execute()
            )
    except APIError as exc:
        raise_http_for_postgrest_error(exc)

    rows = res.data or []
    if not rows:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to save reflection.",
        )
    return ReflectionResponse.model_validate(rows[0])
