"""Pydantic schemas for Habits & Wellness tracking and consistency metrics."""

from datetime import date, datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, Field

from app.schemas.common import HabitType, LifeDomain


class HabitCreate(BaseModel):
    """Payload for creating a recurring habit."""

    life_domain: LifeDomain
    name: str = Field(min_length=1, max_length=160)
    description: str | None = Field(default=None, max_length=1000)
    habit_type: HabitType = HabitType.BOOLEAN
    target_per_week: int = Field(default=7, ge=1, le=7)
    preferred_time: str | None = Field(default=None, max_length=60)
    is_active: bool = True
    metadata: dict[str, Any] = Field(default_factory=dict)


class HabitUpdate(BaseModel):
    """Payload for updating a habit."""

    life_domain: LifeDomain | None = None
    name: str | None = Field(default=None, min_length=1, max_length=160)
    description: str | None = Field(default=None, max_length=1000)
    habit_type: HabitType | None = None
    target_per_week: int | None = Field(default=None, ge=1, le=7)
    preferred_time: str | None = Field(default=None, max_length=60)
    is_active: bool | None = None
    metadata: dict[str, Any] | None = None


class HabitResponse(BaseModel):
    """Serialized habit record."""

    id: UUID
    user_id: UUID
    life_domain: LifeDomain
    name: str
    description: str | None = None
    habit_type: HabitType
    target_per_week: int
    preferred_time: str | None = None
    is_active: bool
    metadata: dict[str, Any] = Field(default_factory=dict)
    created_at: datetime
    updated_at: datetime


class HabitWithStatsResponse(HabitResponse):
    """Habit enriched with deterministic 7-day consistency and streak stats."""

    completed_last_7d: int = 0
    consistency_7d_pct: float = 0.0
    current_streak_days: int = 0
    logged_today: bool = False


class HabitLogCreate(BaseModel):
    """Payload for recording a daily habit check-in or structured workout/reading/prayer log."""

    habit_id: UUID
    logged_date: date | None = None
    completed: bool = True
    value_numeric: float | None = Field(default=None, ge=0)
    notes: str | None = Field(default=None, max_length=1000)
    metadata: dict[str, Any] = Field(default_factory=dict)


class HabitLogResponse(BaseModel):
    """Serialized habit_logs record."""

    id: UUID
    user_id: UUID
    habit_id: UUID
    logged_date: date
    completed: bool
    value_numeric: float | None = None
    notes: str | None = None
    metadata: dict[str, Any] = Field(default_factory=dict)
    created_at: datetime
    updated_at: datetime
