"""Tests for HTTP security headers, sliding-window rate limits, and Gemini retries."""

from types import SimpleNamespace
from unittest.mock import patch
from uuid import uuid4

from fastapi import HTTPException
from fastapi.testclient import TestClient
from google.genai import errors as genai_errors

from app.agent.orchestrator import LifeOSAgentOrchestrator
from app.core.config import Settings
from app.core.security import SlidingWindowRateLimiter
from app.main import app


def test_security_headers_present_on_health_and_api_routes(client_with_db) -> None:
    """Verify baseline security headers and no-store caching on /api/v1/."""
    client, _db, _uid = client_with_db

    health_res = client.get("/health")
    assert health_res.status_code == 200
    assert health_res.headers.get("x-content-type-options") == "nosniff"
    assert health_res.headers.get("x-frame-options") == "DENY"
    assert (
        health_res.headers.get("referrer-policy")
        == "strict-origin-when-cross-origin"
    )

    goals_res = client.get("/api/v1/goals")
    assert goals_res.status_code == 200
    assert goals_res.headers.get("cache-control") == "no-store"
    assert goals_res.headers.get("x-content-type-options") == "nosniff"


def test_sliding_window_rate_limiter_enforces_ai_and_general_buckets() -> None:
    """Rate limiter allows under-limit traffic and returns 429 with Retry-After when exceeded."""
    limiter = SlidingWindowRateLimiter(general_limit=5, ai_limit=2, window_seconds=60)

    # AI bucket allows 2, blocks 3rd
    assert limiter.check("tok:user1", "ai")[0] is True
    assert limiter.check("tok:user1", "ai")[0] is True
    allowed, limit, remaining, retry_after = limiter.check("tok:user1", "ai")
    assert allowed is False
    assert limit == 2
    assert remaining == 0
    assert retry_after >= 1

    # General bucket for same user remains independent
    assert limiter.check("tok:user1", "general")[0] is True

    # Test HTTP 429 through FastAPI middleware directly
    app.state.rate_limiter.ai_limit = 1
    app.state.rate_limiter.reset()
    try:
        client = TestClient(app)
        tid = uuid4()
        r1 = client.post(
            f"/api/v1/chat/threads/{tid}/messages",
            json={"content": "hi"},
            headers={"Authorization": "Bearer fake-token-for-rate-limit-check"},
        )
        # First call passes rate limit (fails auth 401), second hits 429 before auth
        assert r1.status_code == 401
        r2 = client.post(
            f"/api/v1/chat/threads/{tid}/messages",
            json={"content": "hi again"},
            headers={"Authorization": "Bearer fake-token-for-rate-limit-check"},
        )
        assert r2.status_code == 429
        assert int(r2.headers.get("retry-after", "0")) >= 1
    finally:
        app.state.rate_limiter.ai_limit = 20
        app.state.rate_limiter.reset()


def test_orchestrator_retries_transient_503_and_surfaces_429(fake_db) -> None:
    """Transient 503 errors retry cleanly; 429 rate-limit surfaces immediately without retry."""
    attempts = {"count": 0}

    class FlakyModels:
        def generate_content(self, **_kwargs):
            attempts["count"] += 1
            if attempts["count"] == 1:
                raise genai_errors.APIError(503, {"error": {"message": "Unavailable"}})
            return SimpleNamespace(
                function_calls=[],
                text="Recovered after transient error.",
                candidates=[],
                usage_metadata=None,
            )

    orch = LifeOSAgentOrchestrator(
        db=fake_db,
        user_id=uuid4(),
        settings=Settings(gemini_api_key="fake-key"),
        genai_client=SimpleNamespace(models=FlakyModels()),
    )

    with patch("app.agent.orchestrator.time.sleep", return_value=None):
        resp = orch._call_model(orch._get_client(), "gemini-2.5-flash", [])
    assert attempts["count"] == 2
    assert resp.text == "Recovered after transient error."

    # 429 must raise HTTP 429 without retrying
    rate_attempts = {"count": 0}

    class RateLimitedModels:
        def generate_content(self, **_kwargs):
            rate_attempts["count"] += 1
            raise genai_errors.APIError(429, {"error": {"message": "Quota exceeded"}})

    orch_429 = LifeOSAgentOrchestrator(
        db=fake_db,
        user_id=uuid4(),
        settings=Settings(gemini_api_key="fake-key"),
        genai_client=SimpleNamespace(models=RateLimitedModels()),
    )
    try:
        orch_429._call_model(orch_429._get_client(), "gemini-2.5-flash", [])
        raise AssertionError("Expected HTTPException 429")
    except HTTPException as exc:
        assert exc.status_code == 429
        assert rate_attempts["count"] == 1
