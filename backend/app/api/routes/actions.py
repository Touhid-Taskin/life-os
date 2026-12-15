"""Endpoints for inspecting, approving, and rejecting Tier 3 HITL pending actions."""

from uuid import UUID

from fastapi import APIRouter, Depends, Query
from supabase import Client

from app.agent.approval import (
    execute_approved_action,
    list_pending_actions,
    reject_pending_action,
)
from app.core.auth import AuthenticatedUser, get_current_user
from app.db.supabase import get_user_db
from app.schemas.agent import PendingActionResponse
from app.schemas.common import ActionStatus

router = APIRouter(prefix="/actions", tags=["actions"])


@router.get("/pending", response_model=list[PendingActionResponse])
def get_pending_actions(
    status_filter: ActionStatus | None = Query(default=ActionStatus.PENDING, alias="status"),
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
) -> list[PendingActionResponse]:
    """List pending (or filtered) Tier 3 actions awaiting user decision."""
    return list_pending_actions(db, str(current_user.user_id), status_filter=status_filter)


@router.post("/{action_id}/approve", response_model=PendingActionResponse)
def approve_action(
    action_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
) -> PendingActionResponse:
    """Approve and execute a pending Tier 3 action."""
    return execute_approved_action(db, str(current_user.user_id), action_id)


@router.post("/{action_id}/reject", response_model=PendingActionResponse)
def reject_action(
    action_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
) -> PendingActionResponse:
    """Reject a pending Tier 3 action without executing any database mutation."""
    return reject_pending_action(db, str(current_user.user_id), action_id)
