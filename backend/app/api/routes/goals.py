"""CRUD endpoints for personal goals across the six life domains."""

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from postgrest.exceptions import APIError
from supabase import Client

from app.core.auth import AuthenticatedUser, get_current_user
from app.db.errors import raise_http_for_postgrest_error
from app.db.supabase import get_user_db
from app.schemas.common import GoalHorizon, GoalStatus, LifeDomain
from app.schemas.goals import GoalCreate, GoalResponse, GoalUpdate

router = APIRouter(prefix="/goals", tags=["goals"])


@router.get("", response_model=list[GoalResponse])
def list_goals(
    status_filter: GoalStatus | None = Query(default=None, alias="status"),
    life_domain: LifeDomain | None = Query(default=None),
    horizon: GoalHorizon | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
) -> list[GoalResponse]:
    """List the authenticated user's goals ordered by priority and recency."""
    query = db.table("goals").select("*").eq("user_id", str(current_user.user_id))
    if status_filter is not None:
        query = query.eq("status", status_filter.value)
    if life_domain is not None:
        query = query.eq("life_domain", life_domain.value)
    if horizon is not None:
        query = query.eq("horizon", horizon.value)

    try:
        response = (
            query.order("priority", desc=True)
            .order("created_at", desc=True)
            .limit(limit)
            .execute()
        )
    except APIError as exc:
        raise_http_for_postgrest_error(exc)

    return [GoalResponse.model_validate(row) for row in (response.data or [])]


@router.post("", response_model=GoalResponse, status_code=status.HTTP_201_CREATED)
def create_goal(
    payload: GoalCreate,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
) -> GoalResponse:
    """Create a new goal owned by the authenticated user."""
    record = payload.model_dump(mode="json")
    record["user_id"] = str(current_user.user_id)

    try:
        response = db.table("goals").insert(record).execute()
    except APIError as exc:
        raise_http_for_postgrest_error(exc)

    rows = response.data or []
    if not rows:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to create goal.",
        )
    return GoalResponse.model_validate(rows[0])


@router.get("/{goal_id}", response_model=GoalResponse)
def get_goal(
    goal_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
) -> GoalResponse:
    """Fetch a single goal owned by the authenticated user."""
    try:
        response = (
            db.table("goals")
            .select("*")
            .eq("id", str(goal_id))
            .eq("user_id", str(current_user.user_id))
            .limit(1)
            .execute()
        )
    except APIError as exc:
        raise_http_for_postgrest_error(exc)

    rows = response.data or []
    if not rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Goal not found.")
    return GoalResponse.model_validate(rows[0])


@router.patch("/{goal_id}", response_model=GoalResponse)
def update_goal(
    goal_id: UUID,
    payload: GoalUpdate,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
) -> GoalResponse:
    """Partially update a goal owned by the authenticated user."""
    updates = payload.model_dump(exclude_unset=True, mode="json")
    if not updates:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No goal fields provided to update.",
        )

    try:
        response = (
            db.table("goals")
            .update(updates)
            .eq("id", str(goal_id))
            .eq("user_id", str(current_user.user_id))
            .execute()
        )
    except APIError as exc:
        raise_http_for_postgrest_error(exc)

    rows = response.data or []
    if not rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Goal not found.")
    return GoalResponse.model_validate(rows[0])


@router.delete("/{goal_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_goal(
    goal_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
) -> Response:
    """Delete a goal owned by the authenticated user."""
    try:
        response = (
            db.table("goals")
            .delete()
            .eq("id", str(goal_id))
            .eq("user_id", str(current_user.user_id))
            .execute()
        )
    except APIError as exc:
        raise_http_for_postgrest_error(exc)

    if not (response.data or []):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Goal not found.")
    return Response(status_code=status.HTTP_204_NO_CONTENT)
