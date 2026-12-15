"""Pydantic schemas for Persistent Structured Agent Memories."""

from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, Field

from app.schemas.common import MemoryCategory, MemoryStatus


class MemoryCreate(BaseModel):
    """Payload for explicitly adding a structured memory."""

    category: MemoryCategory
    content: str = Field(min_length=3, max_length=1000)
    provenance: str = Field(default="user_explicit", max_length=200)
    confidence: float = Field(default=1.0, ge=0.0, le=1.0)
    status: MemoryStatus = MemoryStatus.CONFIRMED
    metadata: dict[str, Any] = Field(default_factory=dict)


class MemoryUpdate(BaseModel):
    """Payload for inspecting, correcting, or confirming/archiving a memory."""

    category: MemoryCategory | None = None
    content: str | None = Field(default=None, min_length=3, max_length=1000)
    confidence: float | None = Field(default=None, ge=0.0, le=1.0)
    status: MemoryStatus | None = None
    metadata: dict[str, Any] | None = None


class MemoryResponse(BaseModel):
    """Serialized agent_memories record."""

    id: UUID
    user_id: UUID
    category: MemoryCategory
    content: str
    provenance: str
    source_run_id: UUID | None = None
    confidence: float
    status: MemoryStatus
    last_validated_at: datetime | None = None
    metadata: dict[str, Any] = Field(default_factory=dict)
    created_at: datetime
    updated_at: datetime
