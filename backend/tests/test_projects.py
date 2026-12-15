"""Tests for /api/v1/projects CRUD endpoints."""

from uuid import uuid4


def test_projects_crud_and_filters(client_with_db) -> None:
    """Create linked to goal, filter by type/goal, update, and delete projects."""
    client, _db, _uid = client_with_db

    goal_res = client.post(
        "/api/v1/goals",
        json={"life_domain": "academics", "title": "Ace Fall Semester"},
    )
    goal_id = goal_res.json()["id"]

    p1 = client.post(
        "/api/v1/projects",
        json={
            "goal_id": goal_id,
            "life_domain": "academics",
            "title": "CSE-321 Operating Systems",
            "project_type": "course",
        },
    )
    assert p1.status_code == 201
    proj1 = p1.json()
    assert proj1["goal_id"] == goal_id

    p2 = client.post(
        "/api/v1/projects",
        json={
            "life_domain": "learning_career",
            "title": "Attention Is All You Need Notes",
            "project_type": "research_paper",
        },
    )
    assert p2.status_code == 201

    by_goal = client.get(f"/api/v1/projects?goal_id={goal_id}")
    assert by_goal.status_code == 200
    assert len(by_goal.json()) == 1
    assert by_goal.json()[0]["title"] == "CSE-321 Operating Systems"

    by_type = client.get("/api/v1/projects?project_type=research_paper")
    assert by_type.status_code == 200
    assert len(by_type.json()) == 1

    fetched = client.get(f"/api/v1/projects/{proj1['id']}")
    assert fetched.status_code == 200
    assert client.get(f"/api/v1/projects/{uuid4()}").status_code == 404

    updated = client.patch(
        f"/api/v1/projects/{proj1['id']}",
        json={"status": "completed"},
    )
    assert updated.status_code == 200
    assert updated.json()["status"] == "completed"
    assert client.patch(f"/api/v1/projects/{proj1['id']}", json={}).status_code == 400

    assert client.delete(f"/api/v1/projects/{proj1['id']}").status_code == 204
    assert client.delete(f"/api/v1/projects/{proj1['id']}").status_code == 404
