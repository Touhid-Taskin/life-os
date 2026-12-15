"""Tests for /api/v1/memories persistent memory inspection and management."""

from uuid import uuid4


def test_memories_create_filter_confirm_edit_and_delete(client_with_db) -> None:
    """Verify memory creation, proposed->confirmed transition, filters, edit, and delete."""
    client, fake_db, user_id = client_with_db

    # Seed an agent-proposed memory
    proposed_id = str(uuid4())
    fake_db.tables["agent_memories"].append(
        {
            "id": proposed_id,
            "user_id": str(user_id),
            "category": "behavioral_observation",
            "content": "Often postpones DSA tasks scheduled after 20:00",
            "provenance": "agent_observation",
            "confidence": 0.78,
            "status": "proposed",
            "last_validated_at": None,
            "metadata": {},
            "created_at": "2026-12-15T10:00:00+00:00",
            "updated_at": "2026-12-15T10:00:00+00:00",
        }
    )

    # Create an explicit user preference memory
    created = client.post(
        "/api/v1/memories",
        json={
            "category": "preference",
            "content": "Prefer 90-minute deep work blocks before noon",
        },
    )
    assert created.status_code == 201
    assert created.json()["status"] == "confirmed"
    assert created.json()["last_validated_at"] is not None

    # Filter proposed only
    proposed_list = client.get("/api/v1/memories?status=proposed")
    assert proposed_list.status_code == 200
    assert len(proposed_list.json()) == 1

    # Confirm and refine the proposed memory
    confirmed = client.patch(
        f"/api/v1/memories/{proposed_id}",
        json={
            "status": "confirmed",
            "content": "Schedule DSA practice before 18:00 to avoid postponements",
        },
    )
    assert confirmed.status_code == 200
    assert confirmed.json()["status"] == "confirmed"
    assert confirmed.json()["last_validated_at"] is not None

    # Empty PATCH returns 400
    assert client.patch(f"/api/v1/memories/{proposed_id}", json={}).status_code == 400

    # Delete
    assert client.delete(f"/api/v1/memories/{proposed_id}").status_code == 204
    assert client.delete(f"/api/v1/memories/{proposed_id}").status_code == 404
