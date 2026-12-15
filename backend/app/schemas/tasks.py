"""Pydantic schemas for Tasks CRUD and postponement tracking."""

from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, Field

from app.schemas.common import LifeDomain, TaskStatus


class TaskCreate(BaseModel):
    """Payload for creating a new task."""

    goal_id: UUID | None = None
    project_id: UUID | None = None
    life_domain: LifeDomain
    title: str = Field(min_length=1, max_length=250)
    description: str | None = Field(default=None, max_length=2000)
    status: TaskStatus = TaskStatus.TODO
    priority: int = Field(default=3, ge=1, le=5)
    estimated_mins: int | None = Field(default=None, ge=1, le=1440)
    due_at: datetime | None = None
    metadata: dict[str, Any] = Field(default_factory=dict)


class TaskUpdate(BaseModel):
    """Payload for updating an existing task."""

    goal_id: UUID | None = None
    project_id: UUID | None = None
    life_domain: LifeDomain | None = None
    title: str | None = Field(default=None, min_length=1, max_length=250)
    description: str | None = Field(default=None, max_length=2000)
    status: TaskStatus | None = None
    priority: int | None = Field(default=None, ge=1, le=5)
    estimated_mins: int | None = Field(default=None, ge=1, le=1440)
    due_at: datetime | None = None
    metadata: dict[str, Any] | None = None


class TaskPostponeRequest(BaseModel):
    """Payload for explicitly postponing a task to a later deadline."""

    new_due_at: datetime
    reason: str | None = Field(default=None, max_length=500)


class TaskResponse(BaseModel):
    """Serialized task record."""

    id: UUID
    user_id: UUID
    goal_id: UUID | None = None
    project_id: UUID | None = None
    life_domain: LifeDomain
    title: str
    description: str | None = None
    status: TaskStatus
    priority: int
    estimated_mins: int | None = None
    due_at: datetime | None = None
    completed_at: datetime | None = None
    postpone_count: int = 0
    metadata: dict[str, Any] = Field(default_factory=dict)
    created_at: datetime
    updated_at: datetime
