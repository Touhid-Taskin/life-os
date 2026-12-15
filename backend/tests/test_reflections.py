"""Tests for /api/v1/reflections evening journal endpoints."""


def test_reflections_upsert_fetch_and_validation(client_with_db) -> None:
    """Create reflection with 3 gratitudes + prayer reflection, update idempotently, and validate."""
    client, _db, _uid = client_with_db

    assert client.get("/api/v1/reflections/2026-12-15").status_code == 404

    created = client.put(
        "/api/v1/reflections/2026-12-15",
        json={
            "went_well": "Finished Phase 2 AI Chat and Daily Planner cleanly.",
            "went_wrong": "Started studying a bit late after lunch.",
            "learned": "Wrapping auth.uid() in SELECT improves RLS speed.",
            "gratitude": [
                "Healthy family",
                "Steady focus this evening",
                "Progress on LIFE OS",
            ],
            "prayer_reflection": "Felt grounded and calm during Maghrib.",
            "mood_score": 4,
        },
    )
    assert created.status_code == 200
    assert len(created.json()["gratitude"]) == 3
    assert created.json()["mood_score"] == 4

    # Updating same date overwrites cleanly without duplicating
    updated = client.put(
        "/api/v1/reflections/2026-12-15",
        json={
            "went_well": "Finished Phase 2 and tested everything.",
            "gratitude": ["Health", "Learning", "Focus"],
            "mood_score": 5,
        },
    )
    assert updated.status_code == 200
    assert updated.json()["mood_score"] == 5

    listed = client.get("/api/v1/reflections")
    assert listed.status_code == 200
    assert len(listed.json()) == 1

    # Invalid mood_score rejected with 422
    bad = client.put(
        "/api/v1/reflections/2026-12-16",
        json={"mood_score": 7},
    )
    assert bad.status_code == 422
