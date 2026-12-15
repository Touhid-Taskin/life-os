"""Pydantic schemas for user profile reads and updates."""

from datetime import datetime, time
from typing import Any
from uuid import UUID
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from pydantic import BaseModel, Field, field_validator


class ProfileResponse(BaseModel):
    """Serialized user profile returned by /api/v1/me."""

    id: UUID
    display_name: str | None = None
    timezone: str
    wake_time: time | None = None
    sleep_time: time | None = None
    daily_focus_target_mins: int
    morning_briefing_time: time
    evening_reflection_time: time
    weekly_review_day: int
    preferences: dict[str, Any] = Field(default_factory=dict)
    created_at: datetime
    updated_at: datetime


class ProfileUpdate(BaseModel):
    """Validated fields a user can update on their profile."""

    display_name: str | None = Field(default=None, max_length=100)
    timezone: str | None = None
    wake_time: time | None = None
    sleep_time: time | None = None
    daily_focus_target_mins: int | None = Field(default=None, ge=15, le=960)
    morning_briefing_time: time | None = None
    evening_reflection_time: time | None = None
    weekly_review_day: int | None = Field(default=None, ge=0, le=6)
    preferences: dict[str, Any] | None = None

    @field_validator("timezone")
    @classmethod
    def validate_timezone(cls, value: str | None) -> str | None:
        """Ensure provided timezone is a valid IANA timezone identifier."""
        if value is None:
            return None
        cleaned = value.strip()
        try:
            ZoneInfo(cleaned)
        except (ZoneInfoNotFoundError, ValueError) as exc:
            raise ValueError(f"Invalid IANA timezone: '{value}'") from exc
        return cleaned
