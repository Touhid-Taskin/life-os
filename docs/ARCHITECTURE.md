# LIFE OS — Technical Architecture

## 1. System Overview

LIFE OS separates **deterministic computation & security** (Python + PostgreSQL) from **probabilistic reasoning & coaching** (Gemini API). Gemini never accesses raw SQL or API credentials directly.

```text
Next.js Frontend (User JWT)
        │  HTTPS / SSE
        ▼
FastAPI Backend (JWT Verification + Pydantic Validation + Rate Limits)
   ├── REST CRUD Routes ──────────────────► Supabase Postgres (User JWT → RLS enforced)
   ├── Gemini Agent Orchestrator
   │     ├── Tool Registry (Tier 1/2/3) ──► Deterministic Python Tools + Audit Log
   │     └── HITL Approval Gate ──────────► pending_actions table
   ├── Deterministic Analytics Engine ────► Python math (streaks, delays, focus trends)
   └── APScheduler Background Jobs ───────► Service-role client (scoped by user_id)
```

## 2. Security Boundary: User JWT vs. Service-Role Key

- **User-triggered requests (API & AI Chat):** FastAPI verifies the user's Supabase JWT and forwards that JWT when querying Supabase. PostgreSQL **Row Level Security (RLS)** enforces `auth.uid() = user_id` on every query.
- **Background scheduled jobs (APScheduler):** No user session is active during 07:00 AM / 09:30 PM automated jobs. Only the scheduler uses `SUPABASE_SERVICE_ROLE_KEY`, strictly filtered by `user_id`.

## 3. Agent Autonomy & 3-Tier Approval Gate

Backend tools are enforced in Python by risk tier—not merely by prompt instructions:

- **Tier 1 (Read-only):** Auto-executed (e.g., `get_user_context`, `get_active_goals`, `get_pending_tasks`, `get_activity_history`, `analyze_weekly_progress`).
- **Tier 2 (Safe additive writes):** Auto-executed and logged in `agent_runs` (e.g., `create_task`, `start_focus_session`, `end_focus_session`, `log_habit`, `save_reflection`, `generate_daily_plan` as `draft`).
- **Tier 3 (Consequential mutations):** Blocked from direct execution. Calling a Tier 3 operation creates a row in `pending_actions` (`status = 'pending'`) and returns an approval card to the UI. Execution happens only after explicit user approval (e.g., deleting records, modifying long-term goals, approving/replacing an active plan via `approve_daily_plan`, external sharing).

## 4. Model Routing & Streaming

- **Fast / interactive model (`GEMINI_FLASH_MODEL`, default `gemini-2.5-flash`):** Daily chat, task creation, focus check-ins, and quick plan adjustments.
- **Reasoning model (`GEMINI_PRO_MODEL`, default `gemini-2.5-pro`):** Deep Weekly Reviews and behavioral hypothesis generation.
- **Streaming:** AI Chat uses Server-Sent Events (SSE) so the UI displays live tool-execution steps and streamed responses.

## 5. Idempotent Scheduled Workflows

APScheduler runs three periodic workflows per user based on their `profiles.timezone`:

1. **Morning Briefing** (`morning_briefing_time`)
2. **Evening Reflection Prompt & Summary** (`evening_reflection_time`)
3. **Weekly Behavioural Review** (`weekly_review_day`)

Each run writes to `agent_briefings` with a unique constraint on `(user_id, briefing_type, briefing_date)`, making retries idempotent and preventing duplicate briefings.
