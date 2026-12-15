"""CRUD endpoints for courses, engineering projects, research tracks, and personal projects."""

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from postgrest.exceptions import APIError
from supabase import Client

from app.core.auth import AuthenticatedUser, get_current_user
from app.db.errors import raise_http_for_postgrest_error
from app.db.supabase import get_user_db
from app.schemas.common import LifeDomain, ProjectStatus, ProjectType
from app.schemas.projects import ProjectCreate, ProjectResponse, ProjectUpdate

router = APIRouter(prefix="/projects", tags=["projects"])


@router.get("", response_model=list[ProjectResponse])
def list_projects(
    status_filter: ProjectStatus | None = Query(default=None, alias="status"),
    life_domain: LifeDomain | None = Query(default=None),
    project_type: ProjectType | None = Query(default=None),
    goal_id: UUID | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
) -> list[ProjectResponse]:
    """List the authenticated user's projects ordered by recency."""
    query = db.table("projects").select("*").eq("user_id", str(current_user.user_id))
    if status_filter is not None:
        query = query.eq("status", status_filter.value)
    if life_domain is not None:
        query = query.eq("life_domain", life_domain.value)
    if project_type is not None:
        query = query.eq("project_type", project_type.value)
    if goal_id is not None:
        query = query.eq("goal_id", str(goal_id))

    try:
        response = query.order("created_at", desc=True).limit(limit).execute()
    except APIError as exc:
        raise_http_for_postgrest_error(exc)

    return [ProjectResponse.model_validate(row) for row in (response.data or [])]


@router.post("", response_model=ProjectResponse, status_code=status.HTTP_201_CREATED)
def create_project(
    payload: ProjectCreate,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
) -> ProjectResponse:
    """Create a new project owned by the authenticated user."""
    record = payload.model_dump(mode="json")
    record["user_id"] = str(current_user.user_id)

    try:
        response = db.table("projects").insert(record).execute()
    except APIError as exc:
        raise_http_for_postgrest_error(exc)

    rows = response.data or []
    if not rows:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to create project.",
        )
    return ProjectResponse.model_validate(rows[0])


@router.get("/{project_id}", response_model=ProjectResponse)
def get_project(
    project_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
) -> ProjectResponse:
    """Fetch a single project owned by the authenticated user."""
    try:
        response = (
            db.table("projects")
            .select("*")
            .eq("id", str(project_id))
            .eq("user_id", str(current_user.user_id))
            .limit(1)
            .execute()
        )
    except APIError as exc:
        raise_http_for_postgrest_error(exc)

    rows = response.data or []
    if not rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")
    return ProjectResponse.model_validate(rows[0])


@router.patch("/{project_id}", response_model=ProjectResponse)
def update_project(
    project_id: UUID,
    payload: ProjectUpdate,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
) -> ProjectResponse:
    """Partially update a project owned by the authenticated user."""
    updates = payload.model_dump(exclude_unset=True, mode="json")
    if not updates:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No project fields provided to update.",
        )

    try:
        response = (
            db.table("projects")
            .update(updates)
            .eq("id", str(project_id))
            .eq("user_id", str(current_user.user_id))
            .execute()
        )
    except APIError as exc:
        raise_http_for_postgrest_error(exc)

    rows = response.data or []
    if not rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")
    return ProjectResponse.model_validate(rows[0])


@router.delete("/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_project(
    project_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
) -> Response:
    """Delete a project owned by the authenticated user."""
    try:
        response = (
            db.table("projects")
            .delete()
            .eq("id", str(project_id))
            .eq("user_id", str(current_user.user_id))
            .execute()
        )
    except APIError as exc:
        raise_http_for_postgrest_error(exc)

    if not (response.data or []):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")
    return Response(status_code=status.HTTP_204_NO_CONTENT)
