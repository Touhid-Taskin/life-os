"""Tests for /api/v1/tasks CRUD, completion timestamps, and postponement tracking."""

from uuid import uuid4


def test_tasks_completion_and_postpone_tracking(client_with_db) -> None:
    """Verify completed_at transitions, due_at pushback detection, and /postpone history."""
    client, _db, _uid = client_with_db

    res = client.post(
        "/api/v1/tasks",
        json={
            "life_domain": "academics",
            "title": "Finish OS lab report",
            "priority": 4,
            "estimated_mins": 90,
            "due_at": "2026-12-16T18:00:00Z",
        },
    )
    assert res.status_code == 201
    task = res.json()
    task_id = task["id"]
    assert task["postpone_count"] == 0
    assert task["completed_at"] is None

    # Pushing due_at later via PATCH increments postpone_count automatically
    pushed = client.patch(
        f"/api/v1/tasks/{task_id}",
        json={"due_at": "2026-12-17T18:00:00Z"},
    )
    assert pushed.status_code == 200
    assert pushed.json()["postpone_count"] == 1

    # Moving due_at earlier does NOT increment postpone_count
    pulled_in = client.patch(
        f"/api/v1/tasks/{task_id}",
        json={"due_at": "2026-12-17T10:00:00Z"},
    )
    assert pulled_in.status_code == 200
    assert pulled_in.json()["postpone_count"] == 1

    # Explicit /postpone increments postpone_count and appends postpone_history
    postponed = client.post(
        f"/api/v1/tasks/{task_id}/postpone",
        json={
            "new_due_at": "2026-12-18T18:00:00Z",
            "reason": "Algorithm lab ran over",
        },
    )
    assert postponed.status_code == 200
    postponed_body = postponed.json()
    assert postponed_body["postpone_count"] == 2
    history = postponed_body["metadata"]["postpone_history"]
    assert len(history) == 1
    assert history[0]["reason"] == "Algorithm lab ran over"

    # Marking done sets completed_at; reopening clears completed_at
    done = client.patch(f"/api/v1/tasks/{task_id}", json={"status": "done"})
    assert done.status_code == 200
    assert done.json()["completed_at"] is not None

    reopened = client.patch(f"/api/v1/tasks/{task_id}", json={"status": "todo"})
    assert reopened.status_code == 200
    assert reopened.json()["completed_at"] is None

    # List filter and delete
    todo_list = client.get("/api/v1/tasks?status=todo")
    assert todo_list.status_code == 200
    assert len(todo_list.json()) == 1

    assert client.delete(f"/api/v1/tasks/{task_id}").status_code == 204
    assert client.delete(f"/api/v1/tasks/{task_id}").status_code == 404
    assert client.get(f"/api/v1/tasks/{uuid4()}").status_code == 404


def test_task_validation_rejects_zero_estimated_mins(client_with_db) -> None:
    """estimated_mins must be >= 1."""
    client, _db, _uid = client_with_db

    res = client.post(
        "/api/v1/tasks",
        json={
            "life_domain": "productivity",
            "title": "Invalid task",
            "estimated_mins": 0,
        },
    )
    assert res.status_code == 422
