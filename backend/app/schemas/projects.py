"""Pydantic schemas for Projects CRUD."""

from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, Field

from app.schemas.common import LifeDomain, ProjectStatus, ProjectType


class ProjectCreate(BaseModel):
    """Payload for creating a new project."""

    goal_id: UUID | None = None
    life_domain: LifeDomain
    title: str = Field(min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=2000)
    project_type: ProjectType = ProjectType.PERSONAL
    status: ProjectStatus = ProjectStatus.ACTIVE
    deadline: datetime | None = None
    metadata: dict[str, Any] = Field(default_factory=dict)


class ProjectUpdate(BaseModel):
    """Payload for updating an existing project."""

    goal_id: UUID | None = None
    life_domain: LifeDomain | None = None
    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=2000)
    project_type: ProjectType | None = None
    status: ProjectStatus | None = None
    deadline: datetime | None = None
    metadata: dict[str, Any] | None = None


class ProjectResponse(BaseModel):
    """Serialized project record."""

    id: UUID
    user_id: UUID
    goal_id: UUID | None = None
    life_domain: LifeDomain
    title: str
    description: str | None = None
    project_type: ProjectType
    status: ProjectStatus
    deadline: datetime | None = None
    metadata: dict[str, Any] = Field(default_factory=dict)
    created_at: datetime
    updated_at: datetime
