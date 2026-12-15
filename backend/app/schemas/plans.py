"""Pydantic schemas for AI-assisted Daily Plans."""

from datetime import date, datetime
from uuid import UUID

from pydantic import BaseModel, Field

from app.schemas.common import LifeDomain, PlanStatus


class PlanBlock(BaseModel):
    """A single time-blocked focus or routine block in a daily plan."""

    start_time: str = Field(min_length=4, max_length=10, examples=["09:00"])
    end_time: str = Field(min_length=4, max_length=10, examples=["10:30"])
    title: str = Field(min_length=1, max_length=200)
    life_domain: LifeDomain = LifeDomain.PRODUCTIVITY
    task_id: UUID | None = None
    duration_mins: int = Field(ge=5, le=480)
    notes: str | None = Field(default=None, max_length=500)


class DailyPlanUpsert(BaseModel):
    """Payload for creating or updating a daily plan for a specific date."""

    blocks: list[PlanBlock] = Field(default_factory=list)
    capacity_mins: int | None = Field(default=None, ge=15, le=960)
    ai_rationale: str | None = Field(default=None, max_length=3000)


class DailyPlanResponse(BaseModel):
    """Serialized daily plan record."""

    id: UUID
    user_id: UUID
    plan_date: date
    status: PlanStatus
    capacity_mins: int | None = None
    blocks: list[PlanBlock] = Field(default_factory=list)
    ai_rationale: str | None = None
    approved_at: datetime | None = None
    created_at: datetime
    updated_at: datetime
