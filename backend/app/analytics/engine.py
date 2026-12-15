"""Deterministic Python analytics computing activity history, behavioral patterns, and learning recommendations."""

from datetime import date, datetime, timedelta, timezone
from typing import Any

from supabase import Client

from app.schemas.analytics import (
    ActivityHistoryResponse,
    BehavioralExperiment,
    BehavioralHypothesis,
    HabitTrendItem,
    LearningRecommendation,
    LearningRoadmapResponse,
    ObservedFact,
    PostponedTaskItem,
    WeeklyAnalyticsResponse,
)


def _parse_utc(value: str | datetime) -> datetime:
    dt = value if isinstance(value, datetime) else datetime.fromisoformat(value)
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _parse_date(value: str | date) -> date:
    if isinstance(value, date) and not isinstance(value, datetime):
        return value
    return date.fromisoformat(str(value)[:10])


def compute_activity_history(
    db: Client, user_id: str, days: int = 14
) -> ActivityHistoryResponse:
    """Aggregate recent tasks, focus sessions, habit check-ins, reflections, and daily plans."""
    now = datetime.now(timezone.utc)
    cutoff_dt = now - timedelta(days=days)
    cutoff_date = (now.date() - timedelta(days=days - 1))

    tasks = (db.table("tasks").select("*").eq("user_id", user_id).execute()).data or []
    sessions = (
        db.table("focus_sessions").select("*").eq("user_id", user_id).execute()
    ).data or []
    habit_logs = (
        db.table("habit_logs").select("*").eq("user_id", user_id).execute()
    ).data or []
    reflections = (
        db.table("reflections").select("*").eq("user_id", user_id).execute()
    ).data or []
    plans = (
        db.table("daily_plans").select("*").eq("user_id", user_id).execute()
    ).data or []

    events: list[dict[str, Any]] = []
    tasks_completed = 0
    tasks_postponed = 0

    for t in tasks:
        completed_at = t.get("completed_at")
        if completed_at and _parse_utc(completed_at) >= cutoff_dt:
            tasks_completed += 1
            events.append(
                {
                    "type": "task_completed",
                    "at": str(completed_at),
                    "title": t.get("title"),
                    "life_domain": t.get("life_domain"),
                }
            )
        if int(t.get("postpone_count") or 0) > 0:
            updated_at = t.get("updated_at") or t.get("created_at")
            if updated_at and _parse_utc(updated_at) >= cutoff_dt:
                tasks_postponed += 1

    focus_count = 0
    focus_mins = 0
    for s in sessions:
        started = _parse_utc(s["started_at"])
        if started >= cutoff_dt and s.get("status") != "active":
            focus_count += 1
            mins = int(s.get("actual_mins") or 0)
            focus_mins += mins
            events.append(
                {
                    "type": f"focus_{s.get('status')}",
                    "at": str(s.get("started_at")),
                    "title": s.get("subject"),
                    "mins": mins,
                    "life_domain": s.get("life_domain"),
                }
            )

    habit_checkins = 0
    for log in habit_logs:
        if not log.get("completed", True):
            continue
        ld = _parse_date(log["logged_date"])
        if ld >= cutoff_date:
            habit_checkins += 1
            events.append(
                {
                    "type": "habit_log",
                    "at": f"{ld.isoformat()}T12:00:00+00:00",
                    "habit_id": log.get("habit_id"),
                    "value_numeric": log.get("value_numeric"),
                }
            )

    reflections_count = 0
    for r in reflections:
        rd = _parse_date(r["reflection_date"])
        if rd >= cutoff_date:
            reflections_count += 1
            events.append(
                {
                    "type": "reflection",
                    "at": f"{rd.isoformat()}T21:30:00+00:00",
                    "mood_score": r.get("mood_score"),
                }
            )

    plans_count = sum(
        1 for p in plans if _parse_date(p["plan_date"]) >= cutoff_date
    )

    events.sort(key=lambda e: str(e.get("at", "")), reverse=True)

    return ActivityHistoryResponse(
        days=days,
        tasks_completed=tasks_completed,
        tasks_postponed=tasks_postponed,
        focus_sessions_count=focus_count,
        focus_total_mins=focus_mins,
        habit_checkins_count=habit_checkins,
        reflections_count=reflections_count,
        daily_plans_count=plans_count,
        recent_events=events[:30],
    )


def compute_weekly_analytics(
    db: Client, user_id: str, days: int = 7
) -> WeeklyAnalyticsResponse:
    """Compare current vs previous window deterministically and separate facts from hypotheses."""
    now = datetime.now(timezone.utc)
    cur_dt_start = now - timedelta(days=days)
    prev_dt_start = now - timedelta(days=days * 2)

    today = now.date()
    cur_date_start = today - timedelta(days=days - 1)
    prev_date_start = today - timedelta(days=days * 2 - 1)

    tasks = (db.table("tasks").select("*").eq("user_id", user_id).execute()).data or []
    sessions = (
        db.table("focus_sessions").select("*").eq("user_id", user_id).execute()
    ).data or []
    habits = (
        db.table("habits")
        .select("*")
        .eq("user_id", user_id)
        .eq("is_active", True)
        .execute()
    ).data or []
    habit_logs = (
        db.table("habit_logs").select("*").eq("user_id", user_id).execute()
    ).data or []
    reflections = (
        db.table("reflections").select("*").eq("user_id", user_id).execute()
    ).data or []

    # 1. Task completion & postponement analysis
    tasks_completed_7d = 0
    tasks_pending = 0
    total_postponements = 0
    repeatedly_postponed: list[PostponedTaskItem] = []

    for t in tasks:
        status = str(t.get("status", "todo"))
        if status in ("todo", "in_progress"):
            tasks_pending += 1
        completed_at = t.get("completed_at")
        if completed_at and _parse_utc(completed_at) >= cur_dt_start:
            tasks_completed_7d += 1

        p_count = int(t.get("postpone_count") or 0)
        total_postponements += p_count
        if p_count >= 2 and status != "cancelled":
            repeatedly_postponed.append(
                PostponedTaskItem(
                    task_id=str(t["id"]),
                    title=str(t["title"]),
                    life_domain=str(t.get("life_domain", "productivity")),
                    postpone_count=p_count,
                    status=status,
                )
            )
    repeatedly_postponed.sort(key=lambda item: item.postpone_count, reverse=True)

    # 2. Focus duration shift (current 7d vs previous 7d)
    focus_mins_7d = 0
    focus_mins_prev_7d = 0
    focus_finished_7d = 0
    focus_interruptions_7d = 0

    for s in sessions:
        if s.get("status") == "active":
            continue
        started = _parse_utc(s["started_at"])
        mins = int(s.get("actual_mins") or 0)
        if started >= cur_dt_start:
            focus_mins_7d += mins
            focus_finished_7d += 1
            focus_interruptions_7d += int(s.get("interruptions_count") or 0)
        elif prev_dt_start <= started < cur_dt_start:
            focus_mins_prev_7d += mins

    focus_delta_pct: float | None = None
    if focus_mins_prev_7d > 0:
        focus_delta_pct = round(
            ((focus_mins_7d - focus_mins_prev_7d) / focus_mins_prev_7d) * 100, 1
        )
    avg_focus_session = (
        round(focus_mins_7d / focus_finished_7d, 1) if focus_finished_7d > 0 else 0.0
    )

    # 3. Habit improvement/decline & morning routine consistency
    logs_by_habit: dict[str, list[date]] = {}
    for log in habit_logs:
        if not log.get("completed", True):
            continue
        logs_by_habit.setdefault(str(log["habit_id"]), []).append(
            _parse_date(log["logged_date"])
        )

    habit_trends: list[HabitTrendItem] = []
    morning_completed = 0
    morning_targets = 0

    for h in habits:
        hid = str(h["id"])
        dates = set(logs_by_habit.get(hid, []))
        cur_count = sum(1 for d in dates if cur_date_start <= d <= today)
        prev_count = sum(1 for d in dates if prev_date_start <= d < cur_date_start)
        delta = cur_count - prev_count
        if delta >= 1:
            trend = "improving"
        elif delta <= -1:
            trend = "declining"
        else:
            trend = "steady"

        pref_time = str(h.get("preferred_time") or "")
        is_morning = bool(pref_time and pref_time < "10:00")
        if is_morning:
            morning_completed += cur_count
            morning_targets += int(h.get("target_per_week") or days)

        habit_trends.append(
            HabitTrendItem(
                habit_id=hid,
                name=str(h["name"]),
                life_domain=str(h.get("life_domain", "productivity")),
                current_7d=cur_count,
                previous_7d=prev_count,
                delta=delta,
                trend=trend,
                is_morning_routine=is_morning,
            )
        )

    morning_consistency = (
        min(100.0, round((morning_completed / morning_targets) * 100, 1))
        if morning_targets > 0
        else None
    )

    # 4. Reflections & mood
    reflections_7d = 0
    moods: list[int] = []
    for r in reflections:
        if _parse_date(r["reflection_date"]) >= cur_date_start:
            reflections_7d += 1
            if r.get("mood_score") is not None:
                moods.append(int(r["mood_score"]))
    avg_mood = round(sum(moods) / len(moods), 2) if moods else None

    # 5. Strictly separate Observed Facts from Tentative Hypotheses & Experiments
    facts: list[ObservedFact] = [
        ObservedFact(
            category="tasks",
            statement=f"Completed {tasks_completed_7d} task(s) in the last {days} days ({tasks_pending} pending).",
            metric_value=tasks_completed_7d,
        ),
        ObservedFact(
            category="focus",
            statement=(
                f"Logged {focus_mins_7d} deep-work minutes across {focus_finished_7d} session(s) "
                f"(previous {days}d: {focus_mins_prev_7d} mins)."
            ),
            metric_value=focus_mins_7d,
        ),
    ]
    if repeatedly_postponed:
        top_postponed = repeatedly_postponed[0]
        facts.append(
            ObservedFact(
                category="postponements",
                statement=(
                    f"{len(repeatedly_postponed)} task(s) were postponed 2+ times; "
                    f"most postponed: '{top_postponed.title}' ({top_postponed.postpone_count}×)."
                ),
                metric_value=top_postponed.postpone_count,
            )
        )
    if morning_consistency is not None:
        facts.append(
            ObservedFact(
                category="morning_routine",
                statement=f"Morning routine consistency was {morning_consistency}% over the last {days} days.",
                metric_value=morning_consistency,
            )
        )

    declining = [h for h in habit_trends if h.trend == "declining"]
    improving = [h for h in habit_trends if h.trend == "improving"]
    if improving:
        facts.append(
            ObservedFact(
                category="habits_improving",
                statement="Improving habit(s): " + ", ".join(h.name for h in improving),
                metric_value=[h.name for h in improving],
            )
        )
    if declining:
        facts.append(
            ObservedFact(
                category="habits_declining",
                statement="Declining habit(s): " + ", ".join(h.name for h in declining),
                metric_value=[h.name for h in declining],
            )
        )

    hypotheses: list[BehavioralHypothesis] = []
    experiments: list[BehavioralExperiment] = []

    if repeatedly_postponed:
        top = repeatedly_postponed[0]
        hypotheses.append(
            BehavioralHypothesis(
                statement=(
                    f"Tasks like '{top.title}' may be scoped too large for a single block or scheduled during low-energy hours."
                ),
                confidence=0.68,
                supporting_facts=[f"'{top.title}' postponed {top.postpone_count} times."],
            )
        )
        experiments.append(
            BehavioralExperiment(
                title="25-Minute First-Step Decomposition",
                action=f"Split '{top.title}' into a concrete 25-minute starter subtask and schedule it before 12:00.",
                metric_to_track="Postponement count on split subtasks over 7 days",
                duration_days=7,
            )
        )

    if morning_consistency is not None and morning_consistency < 70.0:
        hypotheses.append(
            BehavioralHypothesis(
                statement="Morning routines under 70% consistency often indicate friction from an overly tight wake-to-start window.",
                confidence=0.62,
                supporting_facts=[f"Morning consistency measured at {morning_consistency}%."],
            )
        )
        experiments.append(
            BehavioralExperiment(
                title="Minimum-Viable Morning Anchor",
                action="Reduce morning routine scope by 50% on busy academic days (e.g., 10-min walk/stretch instead of full workout) to preserve the daily cue.",
                metric_to_track="Morning routine check-in days out of 7",
                duration_days=7,
            )
        )

    if focus_delta_pct is not None and focus_delta_pct <= -15.0:
        hypotheses.append(
            BehavioralHypothesis(
                statement="Deep-work volume dropped week-over-week; higher interruption load or unblocked calendar gaps may be fragmenting focus.",
                confidence=0.65,
                supporting_facts=[
                    f"Focus fell {abs(focus_delta_pct)}% ({focus_mins_prev_7d}m -> {focus_mins_7d}m).",
                    f"{focus_interruptions_7d} interruptions logged this week.",
                ],
            )
        )
        if len(experiments) < 2:
            experiments.append(
                BehavioralExperiment(
                    title="Protected First-Block Focus",
                    action="Schedule one distraction-free 45-minute block before checking messages or feeds.",
                    metric_to_track="Weekly focus minutes and interruptions per session",
                    duration_days=7,
                )
            )

    if not hypotheses:
        hypotheses.append(
            BehavioralHypothesis(
                statement="Current activity patterns appear steady without major procrastination or routine-drop anomalies.",
                confidence=0.6,
                supporting_facts=[
                    f"{tasks_completed_7d} tasks completed and {focus_mins_7d} focus mins logged."
                ],
            )
        )
        experiments.append(
            BehavioralExperiment(
                title="Evening Reflection Consistency Check",
                action="Log a 2-minute reflection 5 nights this week to calibrate focus quality vs. mood.",
                metric_to_track="Reflections logged per week",
                duration_days=7,
            )
        )

    return WeeklyAnalyticsResponse(
        window_days=days,
        tasks_completed_7d=tasks_completed_7d,
        tasks_pending=tasks_pending,
        total_postponements=total_postponements,
        repeatedly_postponed_tasks=repeatedly_postponed[:10],
        focus_mins_7d=focus_mins_7d,
        focus_mins_prev_7d=focus_mins_prev_7d,
        focus_delta_pct=focus_delta_pct,
        avg_focus_session_mins=avg_focus_session,
        focus_interruptions_7d=focus_interruptions_7d,
        habit_trends=habit_trends,
        morning_routine_consistency_pct=morning_consistency,
        reflections_logged_7d=reflections_7d,
        avg_mood_7d=avg_mood,
        observed_facts=facts,
        hypotheses=hypotheses,
        recommended_experiments=experiments[:2],
    )


def compute_learning_roadmap(db: Client, user_id: str) -> LearningRoadmapResponse:
    """Organize AI/ML builds, research papers, and courses, and recommend the next activity."""
    all_projects = (
        db.table("projects").select("*").eq("user_id", user_id).execute()
    ).data or []
    all_tasks = (
        db.table("tasks").select("*").eq("user_id", user_id).execute()
    ).data or []

    engineering_projects = [
        p
        for p in all_projects
        if p.get("project_type") == "engineering"
        or (p.get("life_domain") == "learning_career" and p.get("project_type") == "personal")
    ]
    research_papers = [
        p for p in all_projects if p.get("project_type") == "research_paper"
    ]
    courses = [p for p in all_projects if p.get("project_type") == "course"]

    learning_tasks = [
        t for t in all_tasks if t.get("life_domain") == "learning_career"
    ]
    pending_learning_tasks = sorted(
        [t for t in learning_tasks if t.get("status") in ("todo", "in_progress")],
        key=lambda t: (-int(t.get("priority") or 3), str(t.get("due_at") or "9999")),
    )

    week_cutoff = datetime.now(timezone.utc) - timedelta(days=7)
    completed_7d = sum(
        1
        for t in learning_tasks
        if t.get("completed_at") and _parse_utc(t["completed_at"]) >= week_cutoff
    )

    # Deterministic priority recommendation
    if pending_learning_tasks:
        top_task = pending_learning_tasks[0]
        rec = LearningRecommendation(
            item_type="task",
            title=str(top_task["title"]),
            reason=f"Highest-priority pending Learning & Career task (P{top_task.get('priority', 3)}).",
            task_id=str(top_task["id"]),
            project_id=str(top_task["project_id"]) if top_task.get("project_id") else None,
        )
    elif any(p.get("status") == "active" for p in research_papers):
        paper = next(p for p in research_papers if p.get("status") == "active")
        rec = LearningRecommendation(
            item_type="research_paper",
            title=str(paper["title"]),
            reason="Active research paper track waiting for your next reading & synthesis block.",
            project_id=str(paper["id"]),
        )
    elif any(p.get("status") == "active" for p in engineering_projects):
        proj = next(p for p in engineering_projects if p.get("status") == "active")
        rec = LearningRecommendation(
            item_type="engineering_project",
            title=str(proj["title"]),
            reason="Active technical project — define a concrete 45-minute coding milestone.",
            project_id=str(proj["id"]),
        )
    elif any(p.get("status") == "active" for p in courses):
        course = next(p for p in courses if p.get("status") == "active")
        rec = LearningRecommendation(
            item_type="course",
            title=str(course["title"]),
            reason="Active course track — review upcoming lectures or assignments.",
            project_id=str(course["id"]),
        )
    else:
        rec = LearningRecommendation(
            item_type="suggestion",
            title="Add your next AI/ML paper or engineering project",
            reason="Create a Research Paper or Engineering project so LIFE OS can schedule steady weekly progress.",
        )

    return LearningRoadmapResponse(
        projects=engineering_projects,
        research_papers=research_papers,
        courses=courses,
        pending_learning_tasks=pending_learning_tasks,
        completed_learning_tasks_7d=completed_7d,
        next_recommendation=rec,
    )
