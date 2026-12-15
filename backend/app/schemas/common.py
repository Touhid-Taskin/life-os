"""Shared domain enums and API health schemas."""

from enum import Enum
from pydantic import BaseModel


class LifeDomain(str, Enum):
    """The six core life areas managed by LIFE OS."""

    ACADEMICS = "academics"
    LEARNING_CAREER = "learning_career"
    PHYSICAL_HEALTH = "physical_health"
    PERSONAL_DEV = "personal_dev"
    SPIRITUAL = "spiritual"
    PRODUCTIVITY = "productivity"


class HealthResponse(BaseModel):
    """Non-sensitive service readiness response."""

    status: str
    environment: str
    supabase_configured: bool
    gemini_configured: bool
