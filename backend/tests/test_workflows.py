"""Tests for APScheduler workflows, idempotent briefings, read receipts, and analytics tools."""

from datetime import datetime, timezone
from uuid import uuid4

from app.agent.tools import ToolExecutor
from app.core.config import Settings
from app.scheduler.runner import check_and_run_due_workflows


def test_trigger_briefings_idempotency_and_mark_read(client_with_db) -> None:
    """Trigger morning, evening, and weekly briefings idempotently and mark as read."""
    client, fake_db, user_id = client_with_db
    uid = str(user_id)

    fake_db.tables["tasks"].append(
        {
            "id": str(uuid4()),
            "user_id": uid,
            "life_domain": "academics",
            "title": "Prepare OS midterm",
            "status": "todo",
            "priority": 5,
        }
    )

    # Trigger morning twice -> updates same row cleanly (no duplicate)
    m1 = client.post("/api/v1/briefings/trigger/morning")
    m2 = client.post("/api/v1/briefings/trigger/morning")
    assert m1.status_code == 200
    assert m2.status_code == 200
    assert m1.json()["id"] == m2.json()["id"]
    assert "Prepare OS midterm" in m2.json()["content_markdown"]

    # Trigger evening & weekly
    ev = client.post("/api/v1/briefings/trigger/evening")
    wk = client.post("/api/v1/briefings/trigger/weekly")
    assert ev.status_code == 200
    assert wk.status_code == 200
    assert len(wk.json()["structured_data"]["observed_facts"]) >= 2

    # List & mark read
    listed = client.get("/api/v1/briefings")
    assert listed.status_code == 200
    assert len(listed.json()) == 3

    briefing_id = m1.json()["id"]
    read_res = client.post(f"/api/v1/briefings/{briefing_id}/read")
    assert read_res.status_code == 200
    assert read_res.json()["read_at"] is not None

    # All 4 trigger executions logged in agent_runs
    assert len(fake_db.tables["agent_runs"]) == 4


def test_scheduler_runner_respects_timezone_and_runs_once_per_day(
    fake_db, test_user_id
) -> None:
    """Verify check_and_run_due_workflows triggers due jobs in user timezone without duplicating."""
    uid = str(test_user_id)
    # 2026-12-20 is a Sunday (pg weekly_review_day = 0).
    # At 16:00 UTC in Asia/Dhaka (+06:00), local time is 22:00 on Sunday 2026-12-20.
    fake_db.tables["profiles"].append(
        {
            "id": uid,
            "display_name": "Arif",
            "timezone": "Asia/Dhaka",
            "morning_briefing_time": "07:00",
            "evening_reflection_time": "21:30",
            "weekly_review_day": 0,
        }
    )

    settings = Settings()
    utc_now = datetime(2026, 12, 20, 16, 0, tzinfo=timezone.utc)

    first_tick = check_and_run_due_workflows(fake_db, settings, now_utc=utc_now)
    types_run = sorted(item["type"] for item in first_tick)
    assert types_run == ["evening", "morning", "weekly"]
    assert all(item["date"] == "2026-12-20" for item in first_tick)

    # Second tick 15 mins later must NOT re-trigger already-generated briefings
    second_tick = check_and_run_due_workflows(
        fake_db, settings, now_utc=datetime(2026, 12, 20, 16, 15, tzinfo=timezone.utc)
    )
    assert second_tick == []


def test_agent_analytics_tools_execution(fake_db, test_user_id) -> None:
    """Verify get_activity_history and analyze_weekly_progress work via ToolExecutor."""
    uid = str(test_user_id)
    executor = ToolExecutor(fake_db, uid)

    hist, pending1 = executor.execute("get_activity_history", {"days": 14})
    weekly, pending2 = executor.execute("analyze_weekly_progress", {"days": 7})

    assert pending1 is None and pending2 is None
    assert hist["days"] == 14
    assert "observed_facts" in weekly
    assert "hypotheses" in weekly
