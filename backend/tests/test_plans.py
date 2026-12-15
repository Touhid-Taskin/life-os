"""Tests for /api/v1/plans Daily Planner CRUD and approval endpoints."""


def test_daily_plan_draft_approve_and_revise_lifecycle(client_with_db) -> None:
    """Create draft plan, approve it, verify approved_at, and mark revised on edit."""
    client, _db, _uid = client_with_db

    # Today returns null initially
    today_res = client.get("/api/v1/plans/today")
    assert today_res.status_code == 200
    assert today_res.json() is None

    # Missing explicit date returns 404
    assert client.get("/api/v1/plans/2026-12-16").status_code == 404

    # Upsert draft plan
    upsert_res = client.put(
        "/api/v1/plans/2026-12-16",
        json={
            "capacity_mins": 180,
            "ai_rationale": "Focused morning block for Algorithms before afternoon lab.",
            "blocks": [
                {
                    "start_time": "08:30",
                    "end_time": "10:00",
                    "title": "Dynamic Programming practice",
                    "life_domain": "academics",
                    "duration_mins": 90,
                },
                {
                    "start_time": "10:30",
                    "end_time": "11:30",
                    "title": "Read Transformer paper notes",
                    "life_domain": "learning_career",
                    "duration_mins": 60,
                },
            ],
        },
    )
    assert upsert_res.status_code == 200
    draft = upsert_res.json()
    assert draft["status"] == "draft"
    assert len(draft["blocks"]) == 2

    # Approve plan
    approve_res = client.post("/api/v1/plans/2026-12-16/approve")
    assert approve_res.status_code == 200
    approved = approve_res.json()
    assert approved["status"] == "approved"
    assert approved["approved_at"] is not None

    # Updating an approved plan transitions status to 'revised'
    revised_res = client.put(
        "/api/v1/plans/2026-12-16",
        json={
            "capacity_mins": 180,
            "blocks": [
                {
                    "start_time": "09:00",
                    "end_time": "10:30",
                    "title": "Updated OS lab prep",
                    "life_domain": "academics",
                    "duration_mins": 90,
                }
            ],
        },
    )
    assert revised_res.status_code == 200
    assert revised_res.json()["status"] == "revised"
