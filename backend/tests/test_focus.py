"""Tests for /api/v1/focus session lifecycle and deterministic focus stats."""

from datetime import datetime, timedelta, timezone
from uuid import uuid4


def test_focus_session_start_conflict_end_and_stats(client_with_db) -> None:
    """Start session, reject second concurrent active session (409), end, and check stats."""
    client, fake_db, user_id = client_with_db

    # Start a session
    start_res = client.post(
        "/api/v1/focus/sessions/start",
        json={
            "subject": "Neural Network Backprop Lab",
            "life_domain": "academics",
            "planned_mins": 50,
        },
    )
    assert start_res.status_code == 201
    session = start_res.json()
    session_id = session["id"]
    assert session["status"] == "active"

    # Starting a second active session is rejected with 409
    conflict_res = client.post(
        "/api/v1/focus/sessions/start",
        json={
            "subject": "Another session",
            "life_domain": "productivity",
            "planned_mins": 25,
        },
    )
    assert conflict_res.status_code == 409

    # Stats shows active_session while running
    mid_stats = client.get("/api/v1/focus/stats")
    assert mid_stats.status_code == 200
    assert mid_stats.json()["active_session"]["id"] == session_id

    # End session without explicit actual_mins -> auto-computes >= 1 min
    end_res = client.post(
        f"/api/v1/focus/sessions/{session_id}/end",
        json={
            "status": "completed",
            "interruptions_count": 1,
            "interruption_notes": "Phone notification",
            "quality_rating": 4,
        },
    )
    assert end_res.status_code == 200
    ended = end_res.json()
    assert ended["status"] == "completed"
    assert ended["actual_mins"] >= 1
    assert ended["ended_at"] is not None

    # Ending again returns 409
    assert (
        client.post(f"/api/v1/focus/sessions/{session_id}/end", json={}).status_code
        == 409
    )

    # Seed an abandoned session from 2 days ago to verify stats math
    two_days_ago = datetime.now(timezone.utc) - timedelta(days=2)
    fake_db.tables["focus_sessions"].append(
        {
            "id": str(uuid4()),
            "user_id": str(user_id),
            "life_domain": "learning_career",
            "subject": "Paper reading",
            "status": "abandoned",
            "planned_mins": 45,
            "actual_mins": 19,
            "started_at": two_days_ago.isoformat(),
            "ended_at": (two_days_ago + timedelta(minutes=19)).isoformat(),
            "interruptions_count": 3,
            "created_at": two_days_ago.isoformat(),
            "updated_at": two_days_ago.isoformat(),
        }
    )

    stats_res = client.get("/api/v1/focus/stats")
    assert stats_res.status_code == 200
    stats = stats_res.json()
    assert stats["active_session"] is None
    assert stats["sessions_completed_7d"] == 1
    assert stats["sessions_abandoned_7d"] == 1
    assert stats["total_interruptions_7d"] == 4
    assert stats["week_mins"] == ended["actual_mins"] + 19
