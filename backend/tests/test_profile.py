"""Tests for /api/v1/me profile read and update endpoints."""

from copy import deepcopy
from datetime import datetime, timezone
from typing import Any
from uuid import uuid4

from fastapi.testclient import TestClient

from app.core.auth import AuthenticatedUser, get_current_user
from app.db.supabase import get_user_db
from app.main import app


class FakeExecuteResult:
    """Mimics Supabase PostgREST execute() result object."""

    def __init__(self, data: list[dict[str, Any]]) -> None:
        self.data = data


class FakeProfileQuery:
    """Minimal in-memory query builder for testing profile routes."""

    def __init__(self, store: dict[str, dict[str, Any]]) -> None:
        self._store = store
        self._op: str = "select"
        self._updates: dict[str, Any] = {}
        self._filter_id: str | None = None

    def select(self, _columns: str) -> "FakeProfileQuery":
        self._op = "select"
        return self

    def update(self, values: dict[str, Any]) -> "FakeProfileQuery":
        self._op = "update"
        self._updates = values
        return self

    def eq(self, column: str, value: str) -> "FakeProfileQuery":
        if column == "id":
            self._filter_id = value
        return self

    def limit(self, _count: int) -> "FakeProfileQuery":
        return self

    def execute(self) -> FakeExecuteResult:
        if self._filter_id is None or self._filter_id not in self._store:
            return FakeExecuteResult([])
        if self._op == "update":
            self._store[self._filter_id].update(self._updates)
            self._store[self._filter_id]["updated_at"] = datetime.now(timezone.utc).isoformat()
        return FakeExecuteResult([deepcopy(self._store[self._filter_id])])


class FakeSupabaseClient:
    """Fake Supabase client exposing .table()."""

    def __init__(self, store: dict[str, dict[str, Any]]) -> None:
        self._store = store

    def table(self, name: str) -> FakeProfileQuery:
        assert name == "profiles"
        return FakeProfileQuery(self._store)


def _sample_profile(user_id: str) -> dict[str, Any]:
    now = datetime.now(timezone.utc).isoformat()
    return {
        "id": user_id,
        "display_name": "CSE Student",
        "timezone": "Asia/Dhaka",
        "wake_time": "06:30:00",
        "sleep_time": "23:00:00",
        "daily_focus_target_mins": 180,
        "morning_briefing_time": "07:00:00",
        "evening_reflection_time": "21:30:00",
        "weekly_review_day": 0,
        "preferences": {},
        "created_at": now,
        "updated_at": now,
    }


def test_get_my_profile_returns_200() -> None:
    """GET /api/v1/me returns the authenticated user's profile."""
    user_id = uuid4()
    store = {str(user_id): _sample_profile(str(user_id))}

    app.dependency_overrides[get_current_user] = lambda: AuthenticatedUser(
        user_id=user_id, email="student@example.com", access_token="tok"
    )
    app.dependency_overrides[get_user_db] = lambda: FakeSupabaseClient(store)
    try:
        client = TestClient(app)
        response = client.get("/api/v1/me")
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    data = response.json()
    assert data["id"] == str(user_id)
    assert data["timezone"] == "Asia/Dhaka"
    assert data["daily_focus_target_mins"] == 180


def test_get_my_profile_returns_404_when_missing() -> None:
    """GET /api/v1/me returns 404 if profile row does not exist."""
    user_id = uuid4()
    app.dependency_overrides[get_current_user] = lambda: AuthenticatedUser(
        user_id=user_id, email="student@example.com", access_token="tok"
    )
    app.dependency_overrides[get_user_db] = lambda: FakeSupabaseClient({})
    try:
        client = TestClient(app)
        response = client.get("/api/v1/me")
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 404


def test_patch_my_profile_updates_valid_fields() -> None:
    """PATCH /api/v1/me updates validated fields and returns updated profile."""
    user_id = uuid4()
    store = {str(user_id): _sample_profile(str(user_id))}

    app.dependency_overrides[get_current_user] = lambda: AuthenticatedUser(
        user_id=user_id, email="student@example.com", access_token="tok"
    )
    app.dependency_overrides[get_user_db] = lambda: FakeSupabaseClient(store)
    try:
        client = TestClient(app)
        response = client.patch(
            "/api/v1/me",
            json={
                "display_name": "Arif",
                "timezone": "Asia/Dhaka",
                "daily_focus_target_mins": 240,
            },
        )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    data = response.json()
    assert data["display_name"] == "Arif"
    assert data["daily_focus_target_mins"] == 240


def test_patch_my_profile_rejects_empty_payload_with_400() -> None:
    """PATCH /api/v1/me rejects empty updates with 400."""
    user_id = uuid4()
    store = {str(user_id): _sample_profile(str(user_id))}

    app.dependency_overrides[get_current_user] = lambda: AuthenticatedUser(
        user_id=user_id, access_token="tok"
    )
    app.dependency_overrides[get_user_db] = lambda: FakeSupabaseClient(store)
    try:
        client = TestClient(app)
        response = client.patch("/api/v1/me", json={})
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 400


def test_patch_my_profile_rejects_invalid_timezone_and_bounds_with_422() -> None:
    """PATCH /api/v1/me validates IANA timezones and focus target bounds."""
    user_id = uuid4()
    store = {str(user_id): _sample_profile(str(user_id))}

    app.dependency_overrides[get_current_user] = lambda: AuthenticatedUser(
        user_id=user_id, access_token="tok"
    )
    app.dependency_overrides[get_user_db] = lambda: FakeSupabaseClient(store)
    try:
        client = TestClient(app)
        bad_tz = client.patch("/api/v1/me", json={"timezone": "Mars/Olympus"})
        bad_mins = client.patch("/api/v1/me", json={"daily_focus_target_mins": 5})
    finally:
        app.dependency_overrides.clear()

    assert bad_tz.status_code == 422
    assert bad_mins.status_code == 422
