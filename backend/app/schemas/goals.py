"""Pydantic schemas for Goals CRUD."""

from datetime import date, datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, Field

from app.schemas.common import GoalHorizon, GoalStatus, LifeDomain


class GoalCreate(BaseModel):
    """Payload for creating a new goal."""

    life_domain: LifeDomain
    title: str = Field(min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=2000)
    horizon: GoalHorizon = GoalHorizon.QUARTERLY
    status: GoalStatus = GoalStatus.ACTIVE
    priority: int = Field(default=3, ge=1, le=5)
    target_date: date | None = None
    progress_pct: int = Field(default=0, ge=0, le=100)
    metadata: dict[str, Any] = Field(default_factory=dict)


class GoalUpdate(BaseModel):
    """Payload for updating an existing goal."""

    life_domain: LifeDomain | None = None
    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=2000)
    horizon: GoalHorizon | None = None
    status: GoalStatus | None = None
    priority: int | None = Field(default=None, ge=1, le=5)
    target_date: date | None = None
    progress_pct: int | None = Field(default=None, ge=0, le=100)
    metadata: dict[str, Any] | None = None


class GoalResponse(BaseModel):
    """Serialized goal record."""

    id: UUID
    user_id: UUID
    life_domain: LifeDomain
    title: str
    description: str | None = None
    horizon: GoalHorizon
    status: GoalStatus
    priority: int
    target_date: date | None = None
    progress_pct: int
    metadata: dict[str, Any] = Field(default_factory=dict)
    created_at: datetime
    updated_at: datetime
