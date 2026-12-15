"""Tests for /api/v1/habits CRUD, structured logs, consistency %, and streaks."""

from datetime import datetime, timedelta, timezone
from uuid import uuid4


def test_habits_crud_logs_streak_and_consistency(client_with_db) -> None:
    """Create habits, log multi-day workout/prayer entries, and verify streak/consistency math."""
    client, _db, _uid = client_with_db

    run_habit = client.post(
        "/api/v1/habits",
        json={
            "life_domain": "physical_health",
            "name": "Morning 5K Run",
            "habit_type": "workout",
            "target_per_week": 4,
            "preferred_time": "06:45",
        },
    )
    assert run_habit.status_code == 201
    run_id = run_habit.json()["id"]

    prayer_habit = client.post(
        "/api/v1/habits",
        json={
            "life_domain": "spiritual",
            "name": "Daily Prayers",
            "habit_type": "prayer",
            "target_per_week": 7,
        },
    )
    assert prayer_habit.status_code == 201

    today = datetime.now(timezone.utc).date()
    # Log 3 consecutive days (today, yesterday, 2 days ago) for Morning 5K Run
    for offset in (0, 1, 2):
        log_date = (today - timedelta(days=offset)).isoformat()
        log_res = client.post(
            "/api/v1/habits/logs",
            json={
                "habit_id": run_id,
                "logged_date": log_date,
                "completed": True,
                "value_numeric": 5.0,
                "metadata": {"distance_km": 5.0, "pace_min_per_km": 5.4},
            },
        )
        assert log_res.status_code == 201

    # Unknown habit_id returns 404
    bad_log = client.post(
        "/api/v1/habits/logs",
        json={"habit_id": str(uuid4()), "completed": True},
    )
    assert bad_log.status_code == 404

    # Verify enriched habit stats: 3 of 4 weekly target = 75.0%, streak = 3, logged_today = True
    listed = client.get("/api/v1/habits?life_domain=physical_health")
    assert listed.status_code == 200
    habits = listed.json()
    assert len(habits) == 1
    assert habits[0]["completed_last_7d"] == 3
    assert habits[0]["consistency_7d_pct"] == 75.0
    assert habits[0]["current_streak_days"] == 3
    assert habits[0]["logged_today"] is True

    # Verify logs filter
    logs_res = client.get(f"/api/v1/habits/logs?habit_id={run_id}")
    assert logs_res.status_code == 200
    assert len(logs_res.json()) == 3

    # Patch & delete
    assert (
        client.patch(f"/api/v1/habits/{run_id}", json={"target_per_week": 5}).status_code
        == 200
    )
    assert client.delete(f"/api/v1/habits/{run_id}").status_code == 204
    assert client.delete(f"/api/v1/habits/{run_id}").status_code == 404
