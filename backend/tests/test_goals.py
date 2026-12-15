"""Tests for /api/v1/goals CRUD endpoints."""

from uuid import uuid4


def test_goals_crud_lifecycle_and_filters(client_with_db) -> None:
    """Create, list with filters, fetch, update, and delete goals cleanly."""
    client, _db, user_id = client_with_db

    # Create two goals across different domains and horizons
    g1 = client.post(
        "/api/v1/goals",
        json={
            "life_domain": "learning_career",
            "title": "Master LLM Agent Engineering",
            "horizon": "long_term",
            "priority": 5,
        },
    )
    assert g1.status_code == 201
    goal1 = g1.json()
    assert goal1["user_id"] == str(user_id)
    assert goal1["priority"] == 5

    g2 = client.post(
        "/api/v1/goals",
        json={
            "life_domain": "physical_health",
            "title": "Run a 10K under 55 minutes",
            "horizon": "quarterly",
            "priority": 4,
        },
    )
    assert g2.status_code == 201

    # List & filter by life_domain and horizon
    all_goals = client.get("/api/v1/goals")
    assert all_goals.status_code == 200
    assert len(all_goals.json()) == 2
    assert all_goals.json()[0]["priority"] == 5

    filtered = client.get("/api/v1/goals?life_domain=physical_health&horizon=quarterly")
    assert filtered.status_code == 200
    assert len(filtered.json()) == 1
    assert filtered.json()[0]["title"] == "Run a 10K under 55 minutes"

    # Get single goal (200) and missing goal (404)
    fetched = client.get(f"/api/v1/goals/{goal1['id']}")
    assert fetched.status_code == 200
    assert fetched.json()["title"] == "Master LLM Agent Engineering"

    missing = client.get(f"/api/v1/goals/{uuid4()}")
    assert missing.status_code == 404

    # Update goal progress
    updated = client.patch(
        f"/api/v1/goals/{goal1['id']}",
        json={"progress_pct": 35, "status": "active"},
    )
    assert updated.status_code == 200
    assert updated.json()["progress_pct"] == 35

    # Empty PATCH rejected with 400
    empty_patch = client.patch(f"/api/v1/goals/{goal1['id']}", json={})
    assert empty_patch.status_code == 400

    # Delete goal (204) and verify 404 afterward
    deleted = client.delete(f"/api/v1/goals/{goal1['id']}")
    assert deleted.status_code == 204
    assert client.delete(f"/api/v1/goals/{goal1['id']}").status_code == 404


def test_goal_validation_rejects_invalid_priority_and_progress(client_with_db) -> None:
    """Out-of-range priority or progress_pct fails Pydantic validation with 422."""
    client, _db, _uid = client_with_db

    bad_priority = client.post(
        "/api/v1/goals",
        json={"life_domain": "academics", "title": "Dean's List", "priority": 9},
    )
    bad_progress = client.post(
        "/api/v1/goals",
        json={"life_domain": "academics", "title": "Dean's List", "progress_pct": 120},
    )

    assert bad_priority.status_code == 422
    assert bad_progress.status_code == 422
