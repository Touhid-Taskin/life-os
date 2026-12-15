"""Tests for deterministic Behavioural Analytics Engine and Learning Roadmap endpoints."""

from datetime import datetime, timedelta, timezone
from uuid import uuid4


def test_weekly_analytics_detects_postponements_focus_shifts_and_habit_trends(
    client_with_db,
) -> None:
    """Verify postponement detection, 7d-vs-prev-7d focus delta, habit trends, and facts vs hypotheses."""
    client, fake_db, user_id = client_with_db
    uid = str(user_id)
    now = datetime.now(timezone.utc)
    today = now.date()

    # 1. Repeatedly postponed task + completed task
    fake_db.tables["tasks"].extend(
        [
            {
                "id": str(uuid4()),
                "user_id": uid,
                "life_domain": "academics",
                "title": "Dynamic Programming assignment",
                "status": "todo",
                "priority": 5,
                "postpone_count": 4,
            },
            {
                "id": str(uuid4()),
                "user_id": uid,
                "life_domain": "learning_career",
                "title": "Read LoRA paper",
                "status": "done",
                "priority": 4,
                "postpone_count": 0,
                "completed_at": (now - timedelta(days=1)).isoformat(),
            },
        ]
    )

    # 2. Focus shift: 200m previous 7d -> 100m current 7d (-50.0%)
    fake_db.tables["focus_sessions"].extend(
        [
            {
                "id": str(uuid4()),
                "user_id": uid,
                "life_domain": "learning_career",
                "subject": "Recent study",
                "status": "completed",
                "planned_mins": 100,
                "actual_mins": 100,
                "started_at": (now - timedelta(days=2)).isoformat(),
                "interruptions_count": 4,
            },
            {
                "id": str(uuid4()),
                "user_id": uid,
                "life_domain": "learning_career",
                "subject": "Prior week study",
                "status": "completed",
                "planned_mins": 200,
                "actual_mins": 200,
                "started_at": (now - timedelta(days=10)).isoformat(),
                "interruptions_count": 1,
            },
        ]
    )

    # 3. Habits: morning routine declining (prev 4 -> cur 1), reading improving (prev 1 -> cur 3)
    morning_hid = str(uuid4())
    reading_hid = str(uuid4())
    fake_db.tables["habits"].extend(
        [
            {
                "id": morning_hid,
                "user_id": uid,
                "life_domain": "physical_health",
                "name": "Morning Run",
                "habit_type": "workout",
                "target_per_week": 5,
                "preferred_time": "06:45",
                "is_active": True,
            },
            {
                "id": reading_hid,
                "user_id": uid,
                "life_domain": "personal_dev",
                "name": "Evening Reading",
                "habit_type": "reading",
                "target_per_week": 5,
                "preferred_time": "21:00",
                "is_active": True,
            },
        ]
    )

    for offset in (1,):  # 1 day in current 7d
        fake_db.tables["habit_logs"].append(
            {
                "id": str(uuid4()),
                "user_id": uid,
                "habit_id": morning_hid,
                "logged_date": (today - timedelta(days=offset)).isoformat(),
                "completed": True,
            }
        )
    for offset in (8, 9, 10, 11):  # 4 days in previous 7d
        fake_db.tables["habit_logs"].append(
            {
                "id": str(uuid4()),
                "user_id": uid,
                "habit_id": morning_hid,
                "logged_date": (today - timedelta(days=offset)).isoformat(),
                "completed": True,
            }
        )
    for offset in (0, 1, 2):  # 3 days in current 7d
        fake_db.tables["habit_logs"].append(
            {
                "id": str(uuid4()),
                "user_id": uid,
                "habit_id": reading_hid,
                "logged_date": (today - timedelta(days=offset)).isoformat(),
                "completed": True,
            }
        )

    res = client.get("/api/v1/analytics/weekly")
    assert res.status_code == 200
    body = res.json()

    assert body["tasks_completed_7d"] == 1
    assert body["repeatedly_postponed_tasks"][0]["title"] == "Dynamic Programming assignment"
    assert body["repeatedly_postponed_tasks"][0]["postpone_count"] == 4

    assert body["focus_mins_7d"] == 100
    assert body["focus_mins_prev_7d"] == 200
    assert body["focus_delta_pct"] == -50.0
    assert body["focus_interruptions_7d"] == 4

    trends_by_name = {h["name"]: h for h in body["habit_trends"]}
    assert trends_by_name["Morning Run"]["trend"] == "declining"
    assert trends_by_name["Morning Run"]["is_morning_routine"] is True
    assert trends_by_name["Evening Reading"]["trend"] == "improving"
    assert body["morning_routine_consistency_pct"] == 20.0

    # Facts, hypotheses, and experiments are explicitly separated and non-empty
    assert len(body["observed_facts"]) >= 3
    assert len(body["hypotheses"]) >= 2
    assert 1 <= len(body["recommended_experiments"]) <= 2

    # Activity history endpoint
    act_res = client.get("/api/v1/analytics/activity?days=14")
    assert act_res.status_code == 200
    assert act_res.json()["tasks_completed"] == 1
    assert act_res.json()["focus_total_mins"] == 300


def test_learning_roadmap_organizes_tracks_and_recommends_next_step(
    client_with_db,
) -> None:
    """Verify projects/papers/courses grouping and deterministic next recommendation."""
    client, fake_db, user_id = client_with_db
    uid = str(user_id)

    paper_id = str(uuid4())
    fake_db.tables["projects"].extend(
        [
            {
                "id": str(uuid4()),
                "user_id": uid,
                "life_domain": "learning_career",
                "title": "LIFE OS Agent Platform",
                "project_type": "engineering",
                "status": "active",
            },
            {
                "id": paper_id,
                "user_id": uid,
                "life_domain": "learning_career",
                "title": "ReAct: Synergizing Reasoning and Acting",
                "project_type": "research_paper",
                "status": "active",
            },
            {
                "id": str(uuid4()),
                "user_id": uid,
                "life_domain": "academics",
                "title": "CSE-410 Machine Learning",
                "project_type": "course",
                "status": "active",
            },
        ]
    )
    fake_db.tables["tasks"].append(
        {
            "id": str(uuid4()),
            "user_id": uid,
            "project_id": paper_id,
            "life_domain": "learning_career",
            "title": "Summarize ReAct prompting loop",
            "status": "todo",
            "priority": 5,
        }
    )

    res = client.get("/api/v1/analytics/learning-roadmap")
    assert res.status_code == 200
    body = res.json()
    assert len(body["projects"]) == 1
    assert len(body["research_papers"]) == 1
    assert len(body["courses"]) == 1
    assert body["next_recommendation"]["item_type"] == "task"
    assert body["next_recommendation"]["title"] == "Summarize ReAct prompting loop"
