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


class GoalHorizon(str, Enum):
    """Time horizon for a goal."""

    LONG_TERM = "long_term"
    QUARTERLY = "quarterly"
    MONTHLY = "monthly"


class GoalStatus(str, Enum):
    """Lifecycle status of a goal."""

    ACTIVE = "active"
    PAUSED = "paused"
    COMPLETED = "completed"
    ARCHIVED = "archived"


class ProjectType(str, Enum):
    """Category of project across the six life domains."""

    COURSE = "course"
    ENGINEERING = "engineering"
    RESEARCH_PAPER = "research_paper"
    PERSONAL = "personal"


class ProjectStatus(str, Enum):
    """Lifecycle status of a project."""

    ACTIVE = "active"
    PAUSED = "paused"
    COMPLETED = "completed"
    ARCHIVED = "archived"


class TaskStatus(str, Enum):
    """Execution status of a task."""

    TODO = "todo"
    IN_PROGRESS = "in_progress"
    DONE = "done"
    CANCELLED = "cancelled"


class PlanStatus(str, Enum):
    """Approval lifecycle status of a daily plan."""

    DRAFT = "draft"
    APPROVED = "approved"
    REVISED = "revised"


class ActionStatus(str, Enum):
    """Lifecycle status of a Tier 3 HITL pending action."""

    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"
    EXECUTED = "executed"
    FAILED = "failed"


class HabitType(str, Enum):
    """Tracking modality for a recurring habit."""

    BOOLEAN = "boolean"
    DURATION = "duration"
    WORKOUT = "workout"
    PRAYER = "prayer"
    READING = "reading"


class FocusStatus(str, Enum):
    """Execution status of a deep-work focus session."""

    ACTIVE = "active"
    COMPLETED = "completed"
    ABANDONED = "abandoned"


class MemoryCategory(str, Enum):
    """Structured long-term memory bucket."""

    PREFERENCE = "preference"
    GOAL_CONTEXT = "goal_context"
    BEHAVIORAL_OBSERVATION = "behavioral_observation"


class MemoryStatus(str, Enum):
    """Validation status of an agent memory."""

    PROPOSED = "proposed"
    CONFIRMED = "confirmed"
    ARCHIVED = "archived"


class BriefingType(str, Enum):
    """Scheduled automated workflow briefing category."""

    MORNING = "morning"
    EVENING = "evening"
    WEEKLY = "weekly"


class HealthResponse(BaseModel):
    """Non-sensitive service readiness response."""

    status: str
    environment: str
    supabase_configured: bool
    gemini_configured: bool
