"""Idempotent Morning Briefing, Evening Reflection, and Weekly Review workflows."""

from datetime import date, datetime, timedelta, timezone
import time
from typing import Any
from uuid import uuid4

from google import genai
from google.genai import types
from supabase import Client

from app.analytics.engine import compute_weekly_analytics
from app.core.config import Settings
from app.schemas.analytics import BriefingResponse
from app.schemas.common import BriefingType


def _log_workflow_run(
    db: Client,
    user_id: str,
    trigger_type: str,
    model_name: str,
    input_summary: str,
    latency_ms: int,
) -> str:
    """Record an agent_runs audit row for a scheduled or triggered workflow."""
    run_id = str(uuid4())
    res = (
        db.table("agent_runs")
        .insert(
            {
                "id": run_id,
                "user_id": user_id,
                "trigger_type": trigger_type,
                "model_name": model_name,
                "input_summary": input_summary,
                "tools_called": [],
                "token_usage": {},
                "latency_ms": latency_ms,
                "status": "completed",
            }
        )
        .execute()
    )
    rows = res.data or []
    return str(rows[0]["id"]) if rows else run_id


def _upsert_briefing(
    db: Client,
    *,
    user_id: str,
    briefing_type: BriefingType,
    briefing_date: date,
    agent_run_id: str,
    title: str,
    content_markdown: str,
    structured_data: dict[str, Any],
) -> BriefingResponse:
    """Idempotently store or update a briefing for (user_id, briefing_type, briefing_date)."""
    date_str = briefing_date.isoformat()
    existing = (
        db.table("agent_briefings")
        .select("id")
        .eq("user_id", user_id)
        .eq("briefing_type", briefing_type.value)
        .eq("briefing_date", date_str)
        .limit(1)
        .execute()
    )
    payload = {
        "agent_run_id": agent_run_id,
        "title": title,
        "content_markdown": content_markdown,
        "structured_data": structured_data,
    }
    if existing.data:
        res = (
            db.table("agent_briefings")
            .update(payload)
            .eq("id", existing.data[0]["id"])
            .eq("user_id", user_id)
            .execute()
        )
    else:
        res = (
            db.table("agent_briefings")
            .insert(
                {
                    **payload,
                    "user_id": user_id,
                    "briefing_type": briefing_type.value,
                    "briefing_date": date_str,
                }
            )
            .execute()
        )
    return BriefingResponse.model_validate((res.data or [])[0])


def _maybe_synthesize_markdown(
    settings: Settings,
    prompt: str,
    fallback_markdown: str,
    *,
    use_pro: bool = False,
    genai_client: Any | None = None,
) -> tuple[str, str]:
    """Use Gemini when configured to polish coaching prose, falling back cleanly if unavailable."""
    model_name = (
        settings.gemini_pro_model if use_pro else settings.gemini_flash_model
    )
    if genai_client is None and not settings.is_gemini_configured:
        return fallback_markdown, "deterministic-template"

    try:
        client = genai_client or genai.Client(api_key=settings.gemini_api_key)
        resp = client.models.generate_content(
            model=model_name,
            contents=prompt,
            config=types.GenerateContentConfig(temperature=0.3),
        )
        text = getattr(resp, "text", None)
        if isinstance(text, str) and text.strip():
            return text.strip(), model_name
    except Exception:
        pass
    return fallback_markdown, "deterministic-template"


def run_morning_briefing(
    db: Client,
    user_id: str,
    settings: Settings,
    *,
    local_date: date | None = None,
    genai_client: Any | None = None,
) -> BriefingResponse:
    """Generate today's Morning Briefing from daily_plans, priorities, and deadlines."""
    started = time.perf_counter()
    target_date = local_date or datetime.now(timezone.utc).date()
    date_str = target_date.isoformat()

    plan_res = (
        db.table("daily_plans")
        .select("*")
        .eq("user_id", user_id)
        .eq("plan_date", date_str)
        .limit(1)
        .execute()
    )
    tasks_res = db.table("tasks").select("*").eq("user_id", user_id).execute()

    plan = (plan_res.data or [None])[0]
    active_tasks = [
        t
        for t in (tasks_res.data or [])
        if t.get("status") in ("todo", "in_progress")
    ]
    top_priorities = sorted(
        active_tasks, key=lambda t: (-int(t.get("priority") or 3), str(t.get("due_at") or "9999"))
    )[:3]

    blocks = plan.get("blocks", []) if plan else []
    priority_lines = "\n".join(
        f"- [P{t.get('priority', 3)}] {t.get('title')}" for t in top_priorities
    ) or "- No pending priorities yet — add your top task for today."

    plan_line = (
        f"You have {len(blocks)} time block(s) ({plan.get('status')}) scheduled today."
        if plan
        else "No daily plan drafted yet for today."
    )
    fallback = (
        f"**Morning Briefing — {date_str}**\n\n"
        f"{plan_line}\n\n"
        f"**Top Priorities:**\n{priority_lines}"
    )

    prompt = (
        f"Write a concise, motivating 4-line morning briefing for {date_str}.\n"
        f"Plan status: {plan_line}\nTop priorities:\n{priority_lines}\n"
        "Only reference facts listed above."
    )
    markdown, model_used = _maybe_synthesize_markdown(
        settings, prompt, fallback, use_pro=False, genai_client=genai_client
    )

    latency_ms = int((time.perf_counter() - started) * 1000)
    run_id = _log_workflow_run(
        db,
        user_id,
        "morning_briefing",
        model_used,
        f"Morning briefing for {date_str}",
        latency_ms,
    )
    return _upsert_briefing(
        db,
        user_id=user_id,
        briefing_type=BriefingType.MORNING,
        briefing_date=target_date,
        agent_run_id=run_id,
        title=f"Morning Briefing · {date_str}",
        content_markdown=markdown,
        structured_data={
            "has_plan": bool(plan),
            "planned_blocks_count": len(blocks),
            "top_priorities": [t.get("title") for t in top_priorities],
        },
    )


def run_evening_reflection_briefing(
    db: Client,
    user_id: str,
    settings: Settings,
    *,
    local_date: date | None = None,
    genai_client: Any | None = None,
) -> BriefingResponse:
    """Compare planned vs completed work today and prepare context for tomorrow."""
    started = time.perf_counter()
    target_date = local_date or datetime.now(timezone.utc).date()
    date_str = target_date.isoformat()

    plan_res = (
        db.table("daily_plans")
        .select("*")
        .eq("user_id", user_id)
        .eq("plan_date", date_str)
        .limit(1)
        .execute()
    )
    tasks = (db.table("tasks").select("*").eq("user_id", user_id).execute()).data or []
    sessions = (
        db.table("focus_sessions").select("*").eq("user_id", user_id).execute()
    ).data or []

    completed_today = [
        t
        for t in tasks
        if t.get("completed_at") and str(t["completed_at"])[:10] == date_str
    ]
    focus_mins_today = sum(
        int(s.get("actual_mins") or 0)
        for s in sessions
        if s.get("status") in ("completed", "abandoned")
        and str(s.get("started_at", ""))[:10] == date_str
    )
    planned_blocks = len((plan_res.data or [{}])[0].get("blocks", [])) if plan_res.data else 0
    tomorrow_str = (target_date + timedelta(days=1)).isoformat()

    fallback = (
        f"**Evening Reflection Check-In — {date_str}**\n\n"
        f"- Planned blocks today: {planned_blocks}\n"
        f"- Tasks completed today: {len(completed_today)}\n"
        f"- Deep-work logged today: {focus_mins_today} mins\n\n"
        f"Take 3 minutes in Reflection Journal to capture what went well, 3 gratitudes, and set context for {tomorrow_str}."
    )
    prompt = (
        f"Write a calm 4-line evening reflection prompt for {date_str} based strictly on:\n"
        f"Planned blocks: {planned_blocks}, Completed tasks: {len(completed_today)}, Focus mins: {focus_mins_today}.\n"
        f"Invite the user to reflect and prepare for {tomorrow_str}."
    )
    markdown, model_used = _maybe_synthesize_markdown(
        settings, prompt, fallback, use_pro=False, genai_client=genai_client
    )

    latency_ms = int((time.perf_counter() - started) * 1000)
    run_id = _log_workflow_run(
        db,
        user_id,
        "evening_reflection",
        model_used,
        f"Evening reflection for {date_str}",
        latency_ms,
    )
    return _upsert_briefing(
        db,
        user_id=user_id,
        briefing_type=BriefingType.EVENING,
        briefing_date=target_date,
        agent_run_id=run_id,
        title=f"Evening Check-In · {date_str}",
        content_markdown=markdown,
        structured_data={
            "planned_blocks": planned_blocks,
            "completed_today": len(completed_today),
            "focus_mins_today": focus_mins_today,
            "tomorrow_date": tomorrow_str,
        },
    )


def run_weekly_review(
    db: Client,
    user_id: str,
    settings: Settings,
    *,
    local_date: date | None = None,
    genai_client: Any | None = None,
) -> BriefingResponse:
    """Run deterministic weekly analytics, synthesize 1-2 improvements, and store report."""
    started = time.perf_counter()
    target_date = local_date or datetime.now(timezone.utc).date()
    date_str = target_date.isoformat()

    weekly = compute_weekly_analytics(db, user_id, days=7)
    facts_text = "\n".join(f"- {f.statement}" for f in weekly.observed_facts)
    exp_text = "\n".join(
        f"- **{e.title}:** {e.action}" for e in weekly.recommended_experiments
    )
    fallback = (
        f"**Weekly Review — Week Ending {date_str}**\n\n"
        f"**Observed Facts:**\n{facts_text}\n\n"
        f"**Recommended 7-Day Experiment(s):**\n{exp_text}"
    )

    prompt = (
        f"Write a crisp Weekly Review summary for week ending {date_str}.\n"
        f"Observed Facts:\n{facts_text}\n"
        f"Recommended Experiments:\n{exp_text}\n"
        "Clearly separate facts from hypotheses and keep improvements to 1-2 practical steps."
    )
    markdown, model_used = _maybe_synthesize_markdown(
        settings, prompt, fallback, use_pro=True, genai_client=genai_client
    )

    latency_ms = int((time.perf_counter() - started) * 1000)
    run_id = _log_workflow_run(
        db,
        user_id,
        "weekly_review",
        model_used,
        f"Weekly review for {date_str}",
        latency_ms,
    )
    return _upsert_briefing(
        db,
        user_id=user_id,
        briefing_type=BriefingType.WEEKLY,
        briefing_date=target_date,
        agent_run_id=run_id,
        title=f"Weekly Behavioural Review · {date_str}",
        content_markdown=markdown,
        structured_data=weekly.model_dump(mode="json"),
    )
