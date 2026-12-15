"""Shared pytest fixtures and an in-memory Supabase query builder for offline API tests."""

from copy import deepcopy
from datetime import datetime, timedelta, timezone
from typing import Any
from uuid import UUID, uuid4

import pytest
from fastapi.testclient import TestClient

from app.core.auth import AuthenticatedUser, get_current_user
from app.db.supabase import get_user_db
from app.main import app

_TABLE_DEFAULTS: dict[str, dict[str, Any]] = {
    "goals": {
        "horizon": "quarterly",
        "status": "active",
        "priority": 3,
        "progress_pct": 0,
        "metadata": {},
    },
    "projects": {
        "project_type": "personal",
        "status": "active",
        "metadata": {},
    },
    "tasks": {
        "status": "todo",
        "priority": 3,
        "postpone_count": 0,
        "metadata": {},
    },
    "daily_plans": {
        "status": "draft",
        "blocks": [],
    },
    "agent_runs": {
        "tools_called": [],
        "token_usage": {},
        "status": "completed",
    },
    "agent_memories": {
        "status": "proposed",
        "confidence": 0.70,
        "metadata": {},
    },
    "chat_threads": {
        "title": "New Conversation",
        "archived": False,
    },
    "chat_messages": {
        "tool_calls": [],
    },
    "pending_actions": {
        "arguments": {},
        "status": "pending",
    },
    "focus_sessions": {
        "status": "active",
        "interruptions_count": 0,
    },
    "habits": {
        "habit_type": "boolean",
        "target_per_week": 7,
        "is_active": True,
        "metadata": {},
    },
    "habit_logs": {
        "completed": True,
        "metadata": {},
    },
    "reflections": {
        "gratitude": [],
    },
}


class FakeExecuteResult:
    """Mimics PostgREST execute() result."""

    def __init__(self, data: list[dict[str, Any]]) -> None:
        self.data = data


class InMemoryTableQuery:
    """In-memory query builder supporting select, insert, update, delete, eq, order, limit."""

    def __init__(self, table_name: str, rows: list[dict[str, Any]], clock_ref: list[int]) -> None:
        self._table = table_name
        self._rows = rows
        self._clock_ref = clock_ref
        self._op = "select"
        self._payload: dict[str, Any] = {}
        self._filters: list[tuple[str, Any]] = []
        self._orders: list[tuple[str, bool]] = []
        self._limit: int | None = None

    def _next_timestamp(self) -> str:
        self._clock_ref[0] += 1
        dt = datetime(2026, 12, 15, 12, 0, 0, tzinfo=timezone.utc) + timedelta(
            seconds=self._clock_ref[0]
        )
        return dt.isoformat()

    def select(self, _columns: str = "*") -> "InMemoryTableQuery":
        self._op = "select"
        return self

    def insert(self, values: dict[str, Any]) -> "InMemoryTableQuery":
        self._op = "insert"
        self._payload = deepcopy(values)
        return self

    def update(self, values: dict[str, Any]) -> "InMemoryTableQuery":
        self._op = "update"
        self._payload = deepcopy(values)
        return self

    def delete(self) -> "InMemoryTableQuery":
        self._op = "delete"
        return self

    def eq(self, column: str, value: Any) -> "InMemoryTableQuery":
        self._filters.append((column, value))
        return self

    def order(self, column: str, *, desc: bool = False) -> "InMemoryTableQuery":
        self._orders.append((column, desc))
        return self

    def limit(self, count: int) -> "InMemoryTableQuery":
        self._limit = count
        return self

    def _matches(self, row: dict[str, Any]) -> bool:
        return all(row.get(col) == val for col, val in self._filters)

    def execute(self) -> FakeExecuteResult:
        if self._op == "insert":
            now = self._next_timestamp()
            record = deepcopy(_TABLE_DEFAULTS.get(self._table, {}))
            record.update(self._payload)
            record.setdefault("id", str(uuid4()))
            record.setdefault("created_at", now)
            record.setdefault("updated_at", now)
            self._rows.append(record)
            return FakeExecuteResult([deepcopy(record)])

        if self._op == "update":
            updated: list[dict[str, Any]] = []
            now = self._next_timestamp()
            for row in self._rows:
                if self._matches(row):
                    row.update(deepcopy(self._payload))
                    row["updated_at"] = now
                    updated.append(deepcopy(row))
            return FakeExecuteResult(updated)

        if self._op == "delete":
            kept: list[dict[str, Any]] = []
            deleted: list[dict[str, Any]] = []
            for row in self._rows:
                if self._matches(row):
                    deleted.append(deepcopy(row))
                else:
                    kept.append(row)
            self._rows[:] = kept
            return FakeExecuteResult(deleted)

        matched = [deepcopy(row) for row in self._rows if self._matches(row)]
        for col, desc in reversed(self._orders):
            matched.sort(key=lambda r: (r.get(col) is not None, r.get(col) or ""), reverse=desc)
        if self._limit is not None:
            matched = matched[: self._limit]
        return FakeExecuteResult(matched)


class InMemorySupabaseClient:
    """Multi-table in-memory Supabase client for testing routes deterministically."""

    def __init__(self) -> None:
        self.tables: dict[str, list[dict[str, Any]]] = {
            "profiles": [],
            "goals": [],
            "projects": [],
            "tasks": [],
            "daily_plans": [],
            "habits": [],
            "habit_logs": [],
            "focus_sessions": [],
            "reflections": [],
            "agent_runs": [],
            "agent_memories": [],
            "chat_threads": [],
            "chat_messages": [],
            "pending_actions": [],
            "agent_briefings": [],
        }
        self._clock_ref = [0]

    def table(self, name: str) -> InMemoryTableQuery:
        if name not in self.tables:
            self.tables[name] = []
        return InMemoryTableQuery(name, self.tables[name], self._clock_ref)


@pytest.fixture
def test_user_id() -> UUID:
    """Fixed UUID for the primary authenticated test user."""
    return uuid4()


@pytest.fixture
def fake_db() -> InMemorySupabaseClient:
    """Fresh in-memory Supabase client per test."""
    return InMemorySupabaseClient()


@pytest.fixture
def client_with_db(
    test_user_id: UUID, fake_db: InMemorySupabaseClient
) -> tuple[TestClient, InMemorySupabaseClient, UUID]:
    """Provide a FastAPI TestClient wired to fake_db and authenticated as test_user_id."""
    app.dependency_overrides[get_current_user] = lambda: AuthenticatedUser(
        user_id=test_user_id, email="cse@lifeos.dev", access_token="test-token"
    )
    app.dependency_overrides[get_user_db] = lambda: fake_db
    try:
        yield TestClient(app), fake_db, test_user_id
    finally:
        app.dependency_overrides.clear()
