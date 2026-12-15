"""Pydantic schemas for deep-work Focus Sessions and deterministic stats."""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field, field_validator

from app.schemas.common import FocusStatus, LifeDomain


class FocusSessionStart(BaseModel):
    """Payload to start a new focus session."""

    subject: str = Field(min_length=1, max_length=200)
    life_domain: LifeDomain = LifeDomain.PRODUCTIVITY
    planned_mins: int = Field(ge=5, le=480)
    task_id: UUID | None = None


class FocusSessionEnd(BaseModel):
    """Payload to complete or abandon an active focus session."""

    status: FocusStatus = FocusStatus.COMPLETED
    actual_mins: int | None = Field(default=None, ge=0, le=960)
    interruptions_count: int = Field(default=0, ge=0, le=100)
    interruption_notes: str | None = Field(default=None, max_length=1000)
    quality_rating: int | None = Field(default=None, ge=1, le=5)

    @field_validator("status")
    @classmethod
    def validate_end_status(cls, value: FocusStatus) -> FocusStatus:
        """Ending a session must transition it to completed or abandoned."""
        if value == FocusStatus.ACTIVE:
            raise ValueError("End status must be 'completed' or 'abandoned'.")
        return value


class FocusSessionResponse(BaseModel):
    """Serialized focus_sessions record."""

    id: UUID
    user_id: UUID
    task_id: UUID | None = None
    life_domain: LifeDomain
    subject: str
    status: FocusStatus
    planned_mins: int
    actual_mins: int | None = None
    started_at: datetime
    ended_at: datetime | None = None
    interruptions_count: int = 0
    interruption_notes: str | None = None
    quality_rating: int | None = None
    created_at: datetime
    updated_at: datetime


class FocusStatsResponse(BaseModel):
    """Deterministic deep-work totals and recovery metrics."""

    today_mins: int = 0
    week_mins: int = 0
    sessions_completed_7d: int = 0
    sessions_abandoned_7d: int = 0
    avg_session_mins_7d: float = 0.0
    total_interruptions_7d: int = 0
    active_session: FocusSessionResponse | None = None
