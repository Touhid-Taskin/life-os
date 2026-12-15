"""Central Gemini Agent Orchestrator with multi-turn tool calling, audit log, and SSE streaming."""

from collections.abc import Iterator
import json
import time
from typing import Any
from uuid import UUID, uuid4

from fastapi import HTTPException, status
from google import genai
from google.genai import errors as genai_errors
from google.genai import types
from supabase import Client

from app.agent.prompts import LIFE_OS_SYSTEM_PROMPT
from app.agent.tools import GEMINI_TOOL_DECLARATIONS, ToolExecutor
from app.core.config import Settings
from app.schemas.agent import (
    AgentChatResponse,
    ChatMessageResponse,
    PendingActionResponse,
)

MAX_TOOL_TURNS = 6
HISTORY_LIMIT = 12


def _sse_event(event: str, data: dict[str, Any]) -> str:
    """Format a Server-Sent Event frame."""
    return f"event: {event}\ndata: {json.dumps(data, default=str)}\n\n"


def _extract_function_calls(response: Any) -> list[Any]:
    """Extract function calls from either response.function_calls or candidate parts."""
    direct = getattr(response, "function_calls", None)
    if direct:
        return list(direct)

    calls: list[Any] = []
    for cand in getattr(response, "candidates", None) or []:
        content = getattr(cand, "content", None)
        for part in getattr(content, "parts", None) or []:
            fc = getattr(part, "function_call", None)
            if fc is not None:
                calls.append(fc)
    return calls


def _extract_text(response: Any) -> str:
    """Extract assistant text safely without raising if only function calls exist."""
    text = getattr(response, "text", None)
    if isinstance(text, str) and text.strip():
        return text.strip()

    chunks: list[str] = []
    for cand in getattr(response, "candidates", None) or []:
        content = getattr(cand, "content", None)
        for part in getattr(content, "parts", None) or []:
            part_text = getattr(part, "text", None)
            if isinstance(part_text, str) and part_text:
                chunks.append(part_text)
    return "".join(chunks).strip()


def _extract_usage(response: Any) -> dict[str, int]:
    """Capture token counts from Gemini usage_metadata when available."""
    meta = getattr(response, "usage_metadata", None)
    if meta is None:
        return {}
    usage: dict[str, int] = {}
    for key in ("prompt_token_count", "candidates_token_count", "total_token_count"):
        val = getattr(meta, key, None)
        if isinstance(val, int):
            usage[key] = val
    return usage


class LifeOSAgentOrchestrator:
    """Coordinates Gemini reasoning, typed tool execution, audit logging, and persistence."""

    def __init__(
        self,
        db: Client,
        user_id: UUID,
        settings: Settings,
        genai_client: Any | None = None,
    ) -> None:
        self._db = db
        self._user_id = str(user_id)
        self._settings = settings
        self._genai_client = genai_client

    def _get_client(self) -> Any:
        if self._genai_client is not None:
            return self._genai_client
        if not self._settings.is_gemini_configured:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="GEMINI_API_KEY is not configured on the backend.",
            )
        return genai.Client(api_key=self._settings.gemini_api_key)

    def _ensure_thread(self, thread_id: UUID) -> dict[str, Any]:
        res = (
            self._db.table("chat_threads")
            .select("*")
            .eq("id", str(thread_id))
            .eq("user_id", self._user_id)
            .limit(1)
            .execute()
        )
        rows = res.data or []
        if not rows:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Chat thread not found.",
            )
        return rows[0]

    def _load_recent_history(self, thread_id: UUID) -> list[types.Content]:
        res = (
            self._db.table("chat_messages")
            .select("role,content,created_at")
            .eq("thread_id", str(thread_id))
            .eq("user_id", self._user_id)
            .order("created_at", desc=True)
            .limit(HISTORY_LIMIT)
            .execute()
        )
        rows = list(reversed(res.data or []))
        contents: list[types.Content] = []
        for row in rows:
            role = row.get("role")
            if role not in ("user", "assistant"):
                continue
            gemini_role = "model" if role == "assistant" else "user"
            contents.append(
                types.Content(
                    role=gemini_role,
                    parts=[types.Part.from_text(text=str(row.get("content", "")))],
                )
            )
        return contents

    def _call_model(
        self, client: Any, model_name: str, contents: list[Any]
    ) -> Any:
        config = types.GenerateContentConfig(
            system_instruction=LIFE_OS_SYSTEM_PROMPT,
            tools=[types.Tool(function_declarations=GEMINI_TOOL_DECLARATIONS)],
            temperature=0.3,
        )
        transient_codes = {500, 502, 503, 504}
        max_attempts = 3

        for attempt in range(max_attempts):
            try:
                return client.models.generate_content(
                    model=model_name,
                    contents=contents,
                    config=config,
                )
            except genai_errors.APIError as exc:
                code = getattr(exc, "code", None)
                if code == 429:
                    raise HTTPException(
                        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                        detail="Gemini API rate limit reached. Please try again in a moment.",
                    ) from exc
                if code in transient_codes and attempt < max_attempts - 1:
                    time.sleep(0.4 * (2**attempt))
                    continue
                raise HTTPException(
                    status_code=status.HTTP_502_BAD_GATEWAY,
                    detail=f"Gemini API error ({code or 'unknown'}): {exc}",
                ) from exc

    def _create_agent_run(self, model_name: str, input_summary: str) -> str:
        run_id = str(uuid4())
        res = (
            self._db.table("agent_runs")
            .insert(
                {
                    "id": run_id,
                    "user_id": self._user_id,
                    "trigger_type": "chat",
                    "model_name": model_name,
                    "input_summary": input_summary[:240],
                    "tools_called": [],
                    "token_usage": {},
                    "status": "running",
                }
            )
            .execute()
        )
        rows = res.data or []
        return str(rows[0]["id"]) if rows else run_id

    def _finalize_agent_run(
        self,
        run_id: str,
        *,
        tools_called: list[dict[str, Any]],
        token_usage: dict[str, int],
        latency_ms: int,
        run_status: str,
        error_message: str | None = None,
    ) -> None:
        self._db.table("agent_runs").update(
            {
                "tools_called": tools_called,
                "token_usage": token_usage,
                "latency_ms": latency_ms,
                "status": run_status,
                "error_message": error_message,
            }
        ).eq("id", run_id).eq("user_id", self._user_id).execute()

    def _execute_turn_events(
        self, thread_id: UUID, content: str, use_pro_model: bool
    ) -> Iterator[tuple[str, dict[str, Any]]]:
        """Run one agent turn and yield internal structured events for sync or SSE callers."""
        thread = self._ensure_thread(thread_id)
        client = self._get_client()
        model_name = (
            self._settings.gemini_pro_model
            if use_pro_model
            else self._settings.gemini_flash_model
        )

        history = self._load_recent_history(thread_id)
        if thread.get("title") == "New Conversation" and not history:
            short_title = content.strip().splitlines()[0][:60]
            if short_title:
                self._db.table("chat_threads").update({"title": short_title}).eq(
                    "id", str(thread_id)
                ).eq("user_id", self._user_id).execute()

        user_msg_res = (
            self._db.table("chat_messages")
            .insert(
                {
                    "user_id": self._user_id,
                    "thread_id": str(thread_id),
                    "role": "user",
                    "content": content,
                    "tool_calls": [],
                }
            )
            .execute()
        )
        user_message = ChatMessageResponse.model_validate((user_msg_res.data or [])[0])

        run_id = self._create_agent_run(model_name, content)
        executor = ToolExecutor(self._db, self._user_id, agent_run_id=run_id)
        contents: list[Any] = [
            *history,
            types.Content(role="user", parts=[types.Part.from_text(text=content)]),
        ]

        tools_called: list[dict[str, Any]] = []
        pending_actions: list[PendingActionResponse] = []
        total_usage: dict[str, int] = {}
        started = time.perf_counter()
        assistant_text = ""

        try:
            for _turn in range(MAX_TOOL_TURNS):
                response = self._call_model(client, model_name, contents)
                for k, v in _extract_usage(response).items():
                    total_usage[k] = total_usage.get(k, 0) + v

                calls = _extract_function_calls(response)
                if not calls:
                    assistant_text = _extract_text(response)
                    break

                # Preserve model's candidate content when appending tool responses
                candidates = getattr(response, "candidates", None) or []
                if candidates and getattr(candidates[0], "content", None) is not None:
                    contents.append(candidates[0].content)
                else:
                    contents.append(
                        types.Content(
                            role="model",
                            parts=[
                                types.Part.from_function_call(
                                    name=fc.name, args=dict(getattr(fc, "args", {}) or {})
                                )
                                for fc in calls
                            ],
                        )
                    )

                response_parts: list[types.Part] = []
                for fc in calls:
                    fn_name = str(fc.name)
                    fn_args = dict(getattr(fc, "args", {}) or {})
                    yield ("tool_start", {"tool_name": fn_name, "arguments": fn_args})

                    result_dict, pending = executor.execute(fn_name, fn_args)
                    tools_called.append(
                        {
                            "tool_name": fn_name,
                            "arguments": fn_args,
                            "status": "error" if "error" in result_dict else "ok",
                        }
                    )
                    yield (
                        "tool_result",
                        {
                            "tool_name": fn_name,
                            "status": "error" if "error" in result_dict else "ok",
                            "pending_action_id": str(pending.id) if pending else None,
                        },
                    )
                    if pending is not None:
                        pending_actions.append(pending)
                        yield ("pending_action", pending.model_dump(mode="json"))

                    response_parts.append(
                        types.Part.from_function_response(
                            name=fn_name,
                            response=result_dict,
                        )
                    )

                contents.append(types.Content(role="user", parts=response_parts))
            else:
                assistant_text = (
                    "I reached the maximum tool-call steps for this turn. "
                    "Please review the queued updates or ask a narrower follow-up."
                )

            if not assistant_text:
                assistant_text = (
                    "Done. Check the updated items or approval cards above."
                )

            latency_ms = int((time.perf_counter() - started) * 1000)
            self._finalize_agent_run(
                run_id,
                tools_called=tools_called,
                token_usage=total_usage,
                latency_ms=latency_ms,
                run_status="completed",
            )
        except Exception as exc:
            latency_ms = int((time.perf_counter() - started) * 1000)
            self._finalize_agent_run(
                run_id,
                tools_called=tools_called,
                token_usage=total_usage,
                latency_ms=latency_ms,
                run_status="failed",
                error_message=str(exc),
            )
            raise

        assistant_msg_res = (
            self._db.table("chat_messages")
            .insert(
                {
                    "user_id": self._user_id,
                    "thread_id": str(thread_id),
                    "role": "assistant",
                    "content": assistant_text,
                    "tool_calls": tools_called,
                    "agent_run_id": run_id,
                }
            )
            .execute()
        )
        assistant_message = ChatMessageResponse.model_validate(
            (assistant_msg_res.data or [])[0]
        )

        final_payload = AgentChatResponse(
            thread_id=thread_id,
            user_message=user_message,
            assistant_message=assistant_message,
            pending_actions=pending_actions,
            tools_called=tools_called,
            agent_run_id=UUID(run_id),
        )
        yield ("message", final_payload.model_dump(mode="json"))

    def run_chat_turn(
        self, thread_id: UUID, content: str, use_pro_model: bool = False
    ) -> AgentChatResponse:
        """Execute one chat turn synchronously and return the full structured response."""
        final_data: dict[str, Any] | None = None
        for event_name, payload in self._execute_turn_events(
            thread_id, content, use_pro_model
        ):
            if event_name == "message":
                final_data = payload
        assert final_data is not None
        return AgentChatResponse.model_validate(final_data)

    def stream_chat_turn(
        self, thread_id: UUID, content: str, use_pro_model: bool = False
    ) -> Iterator[str]:
        """Yield SSE frames for live tool-call progress, pending actions, and final answer."""
        try:
            for event_name, payload in self._execute_turn_events(
                thread_id, content, use_pro_model
            ):
                yield _sse_event(event_name, payload)
            yield _sse_event("done", {"thread_id": str(thread_id)})
        except HTTPException as exc:
            yield _sse_event("error", {"status": exc.status_code, "detail": exc.detail})
        except Exception as exc:
            yield _sse_event("error", {"status": 500, "detail": str(exc)})
