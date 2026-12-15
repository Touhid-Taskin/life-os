"""Security headers and sliding-window rate-limiting middleware."""

from collections import defaultdict, deque
import hashlib
import threading
import time
from typing import Callable

from fastapi import Request, Response
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.types import ASGIApp

_TRANSIENT_AI_PATHS = ("/api/v1/chat", "/api/v1/briefings/trigger")


class SlidingWindowRateLimiter:
    """Thread-safe in-memory sliding-window rate limiter keyed by client and bucket."""

    def __init__(
        self,
        *,
        general_limit: int = 120,
        ai_limit: int = 20,
        window_seconds: int = 60,
    ) -> None:
        self.general_limit = general_limit
        self.ai_limit = ai_limit
        self.window_seconds = window_seconds
        self._buckets: dict[tuple[str, str], deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def reset(self) -> None:
        """Clear all recorded request timestamps (useful in tests)."""
        with self._lock:
            self._buckets.clear()

    def check(self, client_key: str, bucket: str) -> tuple[bool, int, int, int]:
        """Record a request if under limit.

        Returns (allowed, limit, remaining, retry_after_seconds).
        """
        limit = self.ai_limit if bucket == "ai" else self.general_limit
        now = time.monotonic()
        cutoff = now - self.window_seconds
        key = (client_key, bucket)

        with self._lock:
            q = self._buckets[key]
            while q and q[0] <= cutoff:
                q.popleft()

            if len(q) >= limit:
                retry_after = max(1, int(self.window_seconds - (now - q[0])) + 1)
                return False, limit, 0, retry_after

            q.append(now)
            remaining = max(0, limit - len(q))
            return True, limit, remaining, 0


def _extract_client_key(request: Request) -> str:
    """Derive a per-client rate-limit key without storing raw Bearer tokens."""
    auth = request.headers.get("authorization", "")
    if auth.lower().startswith("bearer ") and len(auth) > 12:
        digest = hashlib.sha256(auth.encode("utf-8")).hexdigest()[:16]
        return f"tok:{digest}"

    forwarded = request.headers.get("x-forwarded-for", "")
    if forwarded:
        return f"ip:{forwarded.split(',')[0].strip()}"

    host = request.client.host if request.client else "unknown"
    return f"ip:{host}"


def _classify_bucket(path: str) -> str | None:
    if not path.startswith("/api/v1/"):
        return None
    if any(path.startswith(prefix) for prefix in _TRANSIENT_AI_PATHS):
        return "ai"
    return "general"


class SecurityAndRateLimitMiddleware(BaseHTTPMiddleware):
    """Apply baseline HTTP security headers and per-bucket API rate limits."""

    def __init__(
        self,
        app: ASGIApp,
        *,
        limiter: SlidingWindowRateLimiter,
        enabled: bool = True,
    ) -> None:
        super().__init__(app)
        self.limiter = limiter
        self.enabled = enabled

    async def dispatch(
        self, request: Request, call_next: Callable[[Request], Response]
    ) -> Response:
        path = request.url.path
        bucket = _classify_bucket(path)
        limit_headers: dict[str, str] = {}

        if self.enabled and bucket is not None and request.method != "OPTIONS":
            client_key = _extract_client_key(request)
            allowed, limit, remaining, retry_after = self.limiter.check(
                client_key, bucket
            )
            limit_headers = {
                "X-RateLimit-Limit": str(limit),
                "X-RateLimit-Remaining": str(remaining),
            }
            if not allowed:
                resp = JSONResponse(
                    status_code=429,
                    content={
                        "detail": "Rate limit exceeded. Please wait before sending more requests."
                    },
                    headers={
                        **limit_headers,
                        "Retry-After": str(retry_after),
                    },
                )
                return self._apply_security_headers(resp, path)

        response = await call_next(request)
        for k, v in limit_headers.items():
            response.headers[k] = v
        return self._apply_security_headers(response, path)

    @staticmethod
    def _apply_security_headers(response: Response, path: str) -> Response:
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault(
            "Referrer-Policy", "strict-origin-when-cross-origin"
        )
        if path.startswith("/api/v1/"):
            response.headers.setdefault("Cache-Control", "no-store")
        return response
