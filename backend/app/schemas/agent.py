"""Pydantic schemas for AI Chat threads, messages, and HITL pending actions."""

from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, Field

from app.schemas.common import ActionStatus


class ChatThreadCreate(BaseModel):
    """Payload for starting a new AI Chat thread."""

    title: str = Field(default="New Conversation", min_length=1, max_length=160)


class ChatThreadResponse(BaseModel):
    """Serialized AI Chat thread."""

    id: UUID
    user_id: UUID
    title: str
    archived: bool = False
    created_at: datetime
    updated_at: datetime


class ChatMessageCreate(BaseModel):
    """User message sent to the LIFE OS AI Agent."""

    content: str = Field(min_length=1, max_length=4000)
    use_pro_model: bool = False


class ChatMessageResponse(BaseModel):
    """Persisted message in chat_messages."""

    id: UUID
    user_id: UUID
    thread_id: UUID
    role: str
    content: str
    tool_calls: list[dict[str, Any]] = Field(default_factory=list)
    agent_run_id: UUID | None = None
    created_at: datetime
    updated_at: datetime


class PendingActionResponse(BaseModel):
    """Tier 3 agent proposal waiting for or resolved by user approval."""

    id: UUID
    user_id: UUID
    agent_run_id: UUID | None = None
    tool_name: str
    arguments: dict[str, Any] = Field(default_factory=dict)
    summary: str
    reason: str | None = None
    status: ActionStatus
    resolved_at: datetime | None = None
    execution_result: dict[str, Any] | None = None
    created_at: datetime
    updated_at: datetime


class AgentChatResponse(BaseModel):
    """Complete synchronous response for one AI Chat turn."""

    thread_id: UUID
    user_message: ChatMessageResponse
    assistant_message: ChatMessageResponse
    pending_actions: list[PendingActionResponse] = Field(default_factory=list)
    tools_called: list[dict[str, Any]] = Field(default_factory=list)
    agent_run_id: UUID
