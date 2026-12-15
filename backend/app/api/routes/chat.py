"""AI Chat thread, message history, synchronous turn, and SSE streaming endpoints."""

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import StreamingResponse
from postgrest.exceptions import APIError
from supabase import Client

from app.agent.orchestrator import LifeOSAgentOrchestrator
from app.core.auth import AuthenticatedUser, get_current_user
from app.core.config import Settings, get_settings
from app.db.errors import raise_http_for_postgrest_error
from app.db.supabase import get_user_db
from app.schemas.agent import (
    AgentChatResponse,
    ChatMessageCreate,
    ChatMessageResponse,
    ChatThreadCreate,
    ChatThreadResponse,
)

router = APIRouter(prefix="/chat", tags=["chat"])


def get_orchestrator(
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
    settings: Settings = Depends(get_settings),
) -> LifeOSAgentOrchestrator:
    """FastAPI dependency creating a per-request LifeOSAgentOrchestrator (overridable in tests)."""
    return LifeOSAgentOrchestrator(
        db=db,
        user_id=current_user.user_id,
        settings=settings,
    )


@router.get("/threads", response_model=list[ChatThreadResponse])
def list_threads(
    limit: int = Query(default=30, ge=1, le=100),
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
) -> list[ChatThreadResponse]:
    """List the user's non-archived AI Chat threads ordered by recent activity."""
    try:
        res = (
            db.table("chat_threads")
            .select("*")
            .eq("user_id", str(current_user.user_id))
            .eq("archived", False)
            .order("updated_at", desc=True)
            .limit(limit)
            .execute()
        )
    except APIError as exc:
        raise_http_for_postgrest_error(exc)

    return [ChatThreadResponse.model_validate(row) for row in (res.data or [])]


@router.post("/threads", response_model=ChatThreadResponse, status_code=status.HTTP_201_CREATED)
def create_thread(
    payload: ChatThreadCreate,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
) -> ChatThreadResponse:
    """Create a new AI Chat thread."""
    try:
        res = (
            db.table("chat_threads")
            .insert({"user_id": str(current_user.user_id), "title": payload.title})
            .execute()
        )
    except APIError as exc:
        raise_http_for_postgrest_error(exc)

    rows = res.data or []
    if not rows:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to create chat thread.",
        )
    return ChatThreadResponse.model_validate(rows[0])


@router.get("/threads/{thread_id}/messages", response_model=list[ChatMessageResponse])
def list_thread_messages(
    thread_id: UUID,
    limit: int = Query(default=100, ge=1, le=300),
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_user_db),
) -> list[ChatMessageResponse]:
    """Fetch ordered messages for a chat thread owned by the authenticated user."""
    uid = str(current_user.user_id)
    try:
        thread_res = (
            db.table("chat_threads")
            .select("id")
            .eq("id", str(thread_id))
            .eq("user_id", uid)
            .limit(1)
            .execute()
        )
        if not (thread_res.data or []):
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Chat thread not found.",
            )
        msg_res = (
            db.table("chat_messages")
            .select("*")
            .eq("thread_id", str(thread_id))
            .eq("user_id", uid)
            .order("created_at", desc=False)
            .limit(limit)
            .execute()
        )
    except APIError as exc:
        raise_http_for_postgrest_error(exc)

    return [ChatMessageResponse.model_validate(row) for row in (msg_res.data or [])]


@router.post("/threads/{thread_id}/messages", response_model=AgentChatResponse)
def send_chat_message(
    thread_id: UUID,
    payload: ChatMessageCreate,
    orchestrator: LifeOSAgentOrchestrator = Depends(get_orchestrator),
) -> AgentChatResponse:
    """Send a message to the LIFE OS agent and wait for the complete turn response."""
    return orchestrator.run_chat_turn(
        thread_id=thread_id,
        content=payload.content,
        use_pro_model=payload.use_pro_model,
    )


@router.post("/threads/{thread_id}/stream")
def stream_chat_message(
    thread_id: UUID,
    payload: ChatMessageCreate,
    orchestrator: LifeOSAgentOrchestrator = Depends(get_orchestrator),
) -> StreamingResponse:
    """Stream tool calls, HITL pending actions, and assistant response via SSE."""
    return StreamingResponse(
        orchestrator.stream_chat_turn(
            thread_id=thread_id,
            content=payload.content,
            use_pro_model=payload.use_pro_model,
        ),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )
