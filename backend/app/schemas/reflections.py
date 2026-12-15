"""Pydantic schemas for Evening Reflections and Gratitude logs."""

from datetime import date, datetime
from uuid import UUID

from pydantic import BaseModel, Field


class ReflectionUpsert(BaseModel):
    """Payload for creating or updating an evening reflection for a date."""

    went_well: str | None = Field(default=None, max_length=3000)
    went_wrong: str | None = Field(default=None, max_length=3000)
    learned: str | None = Field(default=None, max_length=3000)
    gratitude: list[str] = Field(default_factory=list, max_length=5)
    prayer_reflection: str | None = Field(default=None, max_length=3000)
    mood_score: int | None = Field(default=None, ge=1, le=5)
    ai_summary: str | None = Field(default=None, max_length=3000)


class ReflectionResponse(BaseModel):
    """Serialized reflections record."""

    id: UUID
    user_id: UUID
    reflection_date: date
    went_well: str | None = None
    went_wrong: str | None = None
    learned: str | None = None
    gratitude: list[str] = Field(default_factory=list)
    prayer_reflection: str | None = None
    mood_score: int | None = None
    ai_summary: str | None = None
    created_at: datetime
    updated_at: datetime
