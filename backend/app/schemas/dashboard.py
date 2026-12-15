"""Pydantic schemas for the aggregated Dashboard summary endpoint."""

from typing import Any

from pydantic import BaseModel, Field

from app.schemas.goals import GoalResponse
from app.schemas.tasks import TaskResponse


class TaskCounts(BaseModel):
    """Deterministic task breakdown excluding cancelled tasks from total."""

    todo: int = 0
    in_progress: int = 0
    done: int = 0
    total: int = 0
    completion_pct: float = 0.0


class DashboardSummaryResponse(BaseModel):
    """Aggregated home dashboard state returned by GET /api/v1/dashboard/summary."""

    todays_priorities: list[TaskResponse] = Field(default_factory=list)
    upcoming_deadlines: list[TaskResponse] = Field(default_factory=list)
    active_goals: list[GoalResponse] = Field(default_factory=list)
    task_counts: TaskCounts
    active_focus_session: dict[str, Any] | None = None
    latest_briefing: dict[str, Any] | None = None
