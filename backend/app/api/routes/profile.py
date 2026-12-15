"""Authenticated user profile endpoints."""

from fastapi import APIRouter, Depends, HTTPException, status
from supabase import Client

from app.core.auth import AuthenticatedUser, get_current_user
from app.db.supabase import get_user_db
from app.schemas.profile import ProfileResponse, ProfileUpdate

router = APIRouter(tags=["profile"])


@router.get("/me", response_model=ProfileResponse)
def get_my_profile(
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
) -> ProfileResponse:
    """Fetch the authenticated user's profile (enforced by PostgreSQL RLS)."""
    response = (
        db.table("profiles")
        .select("*")
        .eq("id", str(current_user.user_id))
        .limit(1)
        .execute()
    )
    rows = response.data or []
    if not rows:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Profile not found for authenticated user.",
        )
    return ProfileResponse.model_validate(rows[0])


@router.patch("/me", response_model=ProfileResponse)
def update_my_profile(
    payload: ProfileUpdate,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
) -> ProfileResponse:
    """Update the authenticated user's profile settings."""
    updates = payload.model_dump(exclude_unset=True, mode="json")
    if not updates:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No profile fields provided to update.",
        )

    response = (
        db.table("profiles")
        .update(updates)
        .eq("id", str(current_user.user_id))
        .execute()
    )
    rows = response.data or []
    if not rows:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Profile not found for authenticated user.",
        )
    return ProfileResponse.model_validate(rows[0])
