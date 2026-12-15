"""Inspect, confirm, edit, and delete persistent structured agent memories."""

from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from postgrest.exceptions import APIError
from supabase import Client

from app.core.auth import AuthenticatedUser, get_current_user
from app.db.errors import raise_http_for_postgrest_error
from app.db.supabase import get_user_db
from app.schemas.common import MemoryCategory, MemoryStatus
from app.schemas.memories import MemoryCreate, MemoryResponse, MemoryUpdate

router = APIRouter(prefix="/memories", tags=["memories"])


@router.get("", response_model=list[MemoryResponse])
def list_memories(
    category: MemoryCategory | None = Query(default=None),
    status_filter: MemoryStatus | None = Query(default=None, alias="status"),
    limit: int = Query(default=100, ge=1, le=200),
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
) -> list[MemoryResponse]:
    """List persistent memories ordered newest first with optional category/status filters."""
    query = (
        db.table("agent_memories")
        .select("*")
        .eq("user_id", str(current_user.user_id))
    )
    if category is not None:
        query = query.eq("category", category.value)
    if status_filter is not None:
        query = query.eq("status", status_filter.value)

    try:
        res = query.order("created_at", desc=True).limit(limit).execute()
    except APIError as exc:
        raise_http_for_postgrest_error(exc)

    return [MemoryResponse.model_validate(row) for row in (res.data or [])]


@router.post("", response_model=MemoryResponse, status_code=status.HTTP_201_CREATED)
def create_memory(
    payload: MemoryCreate,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
) -> MemoryResponse:
    """Explicitly store a new structured memory owned by the authenticated user."""
    record = payload.model_dump(mode="json")
    record["user_id"] = str(current_user.user_id)
    if payload.status == MemoryStatus.CONFIRMED:
        record["last_validated_at"] = datetime.now(timezone.utc).isoformat()

    try:
        res = db.table("agent_memories").insert(record).execute()
    except APIError as exc:
        raise_http_for_postgrest_error(exc)

    rows = res.data or []
    if not rows:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to create memory.",
        )
    return MemoryResponse.model_validate(rows[0])


@router.patch("/{memory_id}", response_model=MemoryResponse)
def update_memory(
    memory_id: UUID,
    payload: MemoryUpdate,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
) -> MemoryResponse:
    """Edit, confirm, or archive a stored memory."""
    updates = payload.model_dump(exclude_unset=True, mode="json")
    if not updates:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No memory fields provided to update.",
        )

    if updates.get("status") == MemoryStatus.CONFIRMED.value:
        updates["last_validated_at"] = datetime.now(timezone.utc).isoformat()

    try:
        res = (
            db.table("agent_memories")
            .update(updates)
            .eq("id", str(memory_id))
            .eq("user_id", str(current_user.user_id))
            .execute()
        )
    except APIError as exc:
        raise_http_for_postgrest_error(exc)

    rows = res.data or []
    if not rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Memory not found.")
    return MemoryResponse.model_validate(rows[0])


@router.delete("/{memory_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_memory(
    memory_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
) -> Response:
    """Permanently delete a memory record."""
    try:
        res = (
            db.table("agent_memories")
            .delete()
            .eq("id", str(memory_id))
            .eq("user_id", str(current_user.user_id))
            .execute()
        )
    except APIError as exc:
        raise_http_for_postgrest_error(exc)

    if not (res.data or []):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Memory not found.")
    return Response(status_code=status.HTTP_204_NO_CONTENT)
