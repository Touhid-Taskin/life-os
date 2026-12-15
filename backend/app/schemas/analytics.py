"""Pydantic schemas for Behavioural Analytics, Learning Roadmap, and Agent Briefings."""

from datetime import date, datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, Field

from app.schemas.common import BriefingType


class ObservedFact(BaseModel):
    """Deterministic factual metric observed directly in user activity logs."""

    category: str
    statement: str
    metric_value: Any


class BehavioralHypothesis(BaseModel):
    """Tentative behavioral interpretation grounded in supporting facts."""

    statement: str
    confidence: float = Field(ge=0.0, le=1.0)
    supporting_facts: list[str] = Field(default_factory=list)


class BehavioralExperiment(BaseModel):
    """Concrete, time-boxed 7-day behavioral improvement experiment."""

    title: str
    action: str
    metric_to_track: str
    duration_days: int = 7


class HabitTrendItem(BaseModel):
    """Week-over-week trend for an active habit."""

    habit_id: str
    name: str
    life_domain: str
    current_7d: int
    previous_7d: int
    delta: int
    trend: str  # 'improving' | 'steady' | 'declining'
    is_morning_routine: bool = False


class PostponedTaskItem(BaseModel):
    """Task repeatedly postponed by the user."""

    task_id: str
    title: str
    life_domain: str
    postpone_count: int
    status: str


class WeeklyAnalyticsResponse(BaseModel):
    """Deterministic weekly behavioral report separating facts from hypotheses."""

    window_days: int = 7
    tasks_completed_7d: int = 0
    tasks_pending: int = 0
    total_postponements: int = 0
    repeatedly_postponed_tasks: list[PostponedTaskItem] = Field(default_factory=list)
    focus_mins_7d: int = 0
    focus_mins_prev_7d: int = 0
    focus_delta_pct: float | None = None
    avg_focus_session_mins: float = 0.0
    focus_interruptions_7d: int = 0
    habit_trends: list[HabitTrendItem] = Field(default_factory=list)
    morning_routine_consistency_pct: float | None = None
    reflections_logged_7d: int = 0
    avg_mood_7d: float | None = None
    observed_facts: list[ObservedFact] = Field(default_factory=list)
    hypotheses: list[BehavioralHypothesis] = Field(default_factory=list)
    recommended_experiments: list[BehavioralExperiment] = Field(default_factory=list)


class ActivityHistoryResponse(BaseModel):
    """Summary and recent chronological events across tasks, focus, habits, and reflections."""

    days: int
    tasks_completed: int = 0
    tasks_postponed: int = 0
    focus_sessions_count: int = 0
    focus_total_mins: int = 0
    habit_checkins_count: int = 0
    reflections_count: int = 0
    daily_plans_count: int = 0
    recent_events: list[dict[str, Any]] = Field(default_factory=list)


class LearningRecommendation(BaseModel):
    """Next recommended AI/ML or academic learning activity."""

    item_type: str  # 'task' | 'research_paper' | 'engineering_project' | 'course' | 'suggestion'
    title: str
    reason: str
    project_id: str | None = None
    task_id: str | None = None


class LearningRoadmapResponse(BaseModel):
    """Structured overview of engineering builds, papers, courses, and next recommendation."""

    projects: list[dict[str, Any]] = Field(default_factory=list)
    research_papers: list[dict[str, Any]] = Field(default_factory=list)
    courses: list[dict[str, Any]] = Field(default_factory=list)
    pending_learning_tasks: list[dict[str, Any]] = Field(default_factory=list)
    completed_learning_tasks_7d: int = 0
    next_recommendation: LearningRecommendation


class BriefingResponse(BaseModel):
    """Serialized agent_briefings row."""

    id: UUID
    user_id: UUID
    briefing_type: BriefingType
    briefing_date: date
    agent_run_id: UUID | None = None
    title: str
    content_markdown: str
    structured_data: dict[str, Any] = Field(default_factory=dict)
    read_at: datetime | None = None
    created_at: datetime
    updated_at: datetime
