"""Tests for GET /api/v1/dashboard/summary aggregation endpoint."""

from datetime import datetime, timedelta, timezone
from uuid import uuid4


def test_dashboard_summary_aggregates_priorities_deadlines_and_counts(client_with_db) -> None:
    """Verify priority sorting, 7-day + overdue deadlines, counts, focus, and briefing."""
    client, fake_db, user_id = client_with_db
    now = datetime.now(timezone.utc)

    # Create active and paused goals
    client.post(
        "/api/v1/goals",
        json={"life_domain": "learning_career", "title": "Publish ML project", "priority": 5},
    )
    client.post(
        "/api/v1/goals",
        json={
            "life_domain": "personal_dev",
            "title": "Paused hobby goal",
            "status": "paused",
            "priority": 1,
        },
    )

    # Create tasks across statuses & due windows
    tasks_to_create = [
        {
            "life_domain": "academics",
            "title": "Overdue problem set",
            "status": "todo",
            "priority": 4,
            "due_at": (now - timedelta(days=1)).isoformat(),
        },
        {
            "life_domain": "learning_career",
            "title": "Top priority AI agent task",
            "status": "in_progress",
            "priority": 5,
            "due_at": (now + timedelta(days=2)).isoformat(),
        },
        {
            "life_domain": "physical_health",
            "title": "Far future marathon prep",
            "status": "todo",
            "priority": 3,
            "due_at": (now + timedelta(days=20)).isoformat(),
        },
        {
            "life_domain": "spiritual",
            "title": "Completed reflection",
            "status": "done",
            "priority": 3,
        },
        {
            "life_domain": "productivity",
            "title": "Cancelled old task",
            "status": "cancelled",
            "priority": 2,
        },
    ]
    for item in tasks_to_create:
        res = client.post("/api/v1/tasks", json=item)
        assert res.status_code == 201

    # Seed one active focus session and one latest briefing
    fake_db.tables["focus_sessions"].append(
        {
            "id": str(uuid4()),
            "user_id": str(user_id),
            "life_domain": "learning_career",
            "subject": "FastAPI Architecture",
            "status": "active",
            "planned_mins": 50,
            "started_at": now.isoformat(),
        }
    )
    fake_db.tables["agent_briefings"].append(
        {
            "id": str(uuid4()),
            "user_id": str(user_id),
            "briefing_type": "morning",
            "briefing_date": now.date().isoformat(),
            "title": "Morning Briefing",
            "content_markdown": "Focus on your top priority AI agent task.",
        }
    )

    summary_res = client.get("/api/v1/dashboard/summary")
    assert summary_res.status_code == 200
    body = summary_res.json()

    # Only the 1 active goal should appear
    assert len(body["active_goals"]) == 1
    assert body["active_goals"][0]["title"] == "Publish ML project"

    # Counts exclude the cancelled task: 2 todo + 1 in_progress + 1 done = 4 total (25.0%)
    assert body["task_counts"] == {
        "todo": 2,
        "in_progress": 1,
        "done": 1,
        "total": 4,
        "completion_pct": 25.0,
    }

    # Highest priority task first in todays_priorities
    assert len(body["todays_priorities"]) == 3
    assert body["todays_priorities"][0]["title"] == "Top priority AI agent task"

    # Upcoming deadlines include overdue + within 7 days, excluding +20 days task
    deadline_titles = [t["title"] for t in body["upcoming_deadlines"]]
    assert deadline_titles == ["Overdue problem set", "Top priority AI agent task"]

    assert body["active_focus_session"]["subject"] == "FastAPI Architecture"
    assert body["latest_briefing"]["title"] == "Morning Briefing"
