"""Tests for AI Chat orchestrator loop, SSE streaming, audit log, and HITL action routes."""

import json
from types import SimpleNamespace
from typing import Any
from uuid import uuid4

from fastapi.testclient import TestClient

from app.api.routes.chat import get_orchestrator
from app.agent.orchestrator import LifeOSAgentOrchestrator
from app.core.auth import AuthenticatedUser, get_current_user
from app.core.config import Settings
from app.db.supabase import get_user_db
from app.main import app


class FakeGeminiModels:
    """Deterministic multi-turn fake Gemini models client simulating function calling."""

    def __init__(self, responses: list[Any]) -> None:
        self._responses = list(responses)
        self.calls: list[dict[str, Any]] = []

    def generate_content(self, *, model: str, contents: list[Any], config: Any) -> Any:
        self.calls.append({"model": model, "contents_len": len(contents)})
        return self._responses.pop(0)


class FakeGeminiClient:
    def __init__(self, responses: list[Any]) -> None:
        self.models = FakeGeminiModels(responses)


def _response_with_calls(calls: list[tuple[str, dict]], tokens: int = 40) -> SimpleNamespace:
    fc_objs = [SimpleNamespace(name=name, args=args) for name, args in calls]
    parts = [SimpleNamespace(function_call=fc, text=None) for fc in fc_objs]
    return SimpleNamespace(
        function_calls=fc_objs,
        text=None,
        candidates=[SimpleNamespace(content=SimpleNamespace(role="model", parts=parts))],
        usage_metadata=SimpleNamespace(
            prompt_token_count=tokens,
            candidates_token_count=15,
            total_token_count=tokens + 15,
        ),
    )


def _response_with_text(text: str, tokens: int = 30) -> SimpleNamespace:
    return SimpleNamespace(
        function_calls=[],
        text=text,
        candidates=[
            SimpleNamespace(
                content=SimpleNamespace(
                    role="model", parts=[SimpleNamespace(function_call=None, text=text)]
                )
            )
        ],
        usage_metadata=SimpleNamespace(
            prompt_token_count=tokens,
            candidates_token_count=20,
            total_token_count=tokens + 20,
        ),
    )


def test_chat_turn_tool_loop_audit_log_and_action_approval(fake_db) -> None:
    """Verify full agent loop: read context -> draft plan -> queue Tier 3 approval -> approve."""
    user_id = uuid4()
    uid = str(user_id)
    fake_db.tables["profiles"].append(
        {"id": uid, "display_name": "Arif", "timezone": "Asia/Dhaka", "daily_focus_target_mins": 180}
    )

    fake_gemini = FakeGeminiClient(
        [
            _response_with_calls([("get_user_context", {}), ("get_pending_tasks", {})]),
            _response_with_calls(
                [
                    (
                        "generate_daily_plan",
                        {
                            "plan_date": "2026-12-16",
                            "ai_rationale": "Balanced morning focus block.",
                            "blocks": [
                                {
                                    "start_time": "09:00",
                                    "end_time": "10:30",
                                    "title": "Deep ML study",
                                    "life_domain": "learning_career",
                                    "duration_mins": 90,
                                }
                            ],
                        },
                    ),
                    (
                        "approve_daily_plan",
                        {
                            "plan_date": "2026-12-16",
                            "summary": "Approve today's 90-minute ML plan",
                            "reason": "Fits comfortably within your 180m daily target.",
                        },
                    ),
                ]
            ),
            _response_with_text(
                "I drafted your 2026-12-16 schedule and queued an approval card so you can confirm it."
            ),
        ]
    )

    settings = Settings(gemini_api_key="fake-key", gemini_flash_model="gemini-2.5-flash")
    app.dependency_overrides[get_current_user] = lambda: AuthenticatedUser(
        user_id=user_id, email="arif@lifeos.dev", access_token="tok"
    )
    app.dependency_overrides[get_user_db] = lambda: fake_db
    app.dependency_overrides[get_orchestrator] = lambda: LifeOSAgentOrchestrator(
        db=fake_db, user_id=user_id, settings=settings, genai_client=fake_gemini
    )

    try:
        client = TestClient(app)

        # 1. Create thread
        thread_res = client.post("/api/v1/chat/threads", json={})
        assert thread_res.status_code == 201
        thread_id = thread_res.json()["id"]

        # 2. Send chat message
        msg_res = client.post(
            f"/api/v1/chat/threads/{thread_id}/messages",
            json={"content": "Plan my morning around ML study"},
        )
        assert msg_res.status_code == 200
        body = msg_res.json()
        assert len(body["tools_called"]) == 4
        assert len(body["pending_actions"]) == 1
        assert body["pending_actions"][0]["tool_name"] == "approve_daily_plan"
        assert "2026-12-16" in body["assistant_message"]["content"]

        # Thread auto-titled from first prompt and audit log saved
        assert fake_db.tables["chat_threads"][0]["title"] == "Plan my morning around ML study"
        assert len(fake_db.tables["agent_runs"]) == 1
        assert fake_db.tables["agent_runs"][0]["status"] == "completed"
        assert fake_db.tables["daily_plans"][0]["status"] == "draft"

        # 3. Inspect pending actions & approve via REST endpoint
        pending_res = client.get("/api/v1/actions/pending")
        assert pending_res.status_code == 200
        action_id = pending_res.json()[0]["id"]

        approve_res = client.post(f"/api/v1/actions/{action_id}/approve")
        assert approve_res.status_code == 200
        assert approve_res.json()["status"] == "executed"
        assert fake_db.tables["daily_plans"][0]["status"] == "approved"

        # Re-approving an already resolved action returns 409
        assert client.post(f"/api/v1/actions/{action_id}/approve").status_code == 409
    finally:
        app.dependency_overrides.clear()


def test_chat_stream_emits_sse_events(fake_db) -> None:
    """Verify /stream emits tool_start, tool_result, message, and done SSE frames."""
    user_id = uuid4()
    fake_gemini = FakeGeminiClient(
        [
            _response_with_calls([("get_active_goals", {})]),
            _response_with_text("Here are your active goals."),
        ]
    )
    settings = Settings(gemini_api_key="fake-key")
    app.dependency_overrides[get_current_user] = lambda: AuthenticatedUser(
        user_id=user_id, email="arif@lifeos.dev", access_token="tok"
    )
    app.dependency_overrides[get_user_db] = lambda: fake_db
    app.dependency_overrides[get_orchestrator] = lambda: LifeOSAgentOrchestrator(
        db=fake_db, user_id=user_id, settings=settings, genai_client=fake_gemini
    )

    try:
        client = TestClient(app)
        thread_id = client.post("/api/v1/chat/threads", json={"title": "Goals check"}).json()["id"]

        with client.stream(
            "POST",
            f"/api/v1/chat/threads/{thread_id}/stream",
            json={"content": "What are my active goals?"},
        ) as stream_res:
            assert stream_res.status_code == 200
            raw = "".join(stream_res.iter_text())

        assert "event: tool_start" in raw
        assert "event: tool_result" in raw
        assert "event: message" in raw
        assert "event: done" in raw
        # Verify final message payload parses as JSON
        for block in raw.strip().split("\n\n"):
            if block.startswith("event: message"):
                data_line = block.splitlines()[1].removeprefix("data: ")
                parsed = json.loads(data_line)
                assert parsed["assistant_message"]["content"] == "Here are your active goals."
    finally:
        app.dependency_overrides.clear()
