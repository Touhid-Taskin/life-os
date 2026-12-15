# LIFE OS — Database Schema & RLS Guide

Migration files:
- [0001_initial_schema.sql](../supabase/migrations/0001_initial_schema.sql) — Enums, 15 tables, indexes, triggers, and RLS policies
- [0002_supabase_grants.sql](../supabase/migrations/0002_supabase_grants.sql) — Least-privilege table/sequence `GRANT` statements (`authenticated`, `service_role`; zero `anon` access)

## 1. Design Principles

- **UUID primary keys** (`gen_random_uuid()`) across all tables.
- **Two-layer PostgreSQL security (`GRANT` + RLS):** Layer 1 (`0002_supabase_grants.sql`) grants schema/table access only to `authenticated` (with `DELETE` revoked on `profiles`) and `service_role`, leaving `anon` completely blocked (`42501`). Layer 2 (`0001_initial_schema.sql`) enforces Row Level Security (`ENABLE ROW LEVEL SECURITY`) on every personal table.
- **Fast RLS checks:** Policies use `(SELECT auth.uid()) = user_id` so PostgreSQL caches the `auth.uid()` result once per query instead of re-evaluating it for every row.
- **Domain modeling without table bloat:** Instead of creating separate tables for courses, runs, workouts, papers, and prayers, core tables share a `life_domain` enum (`academics`, `learning_career`, `physical_health`, `personal_dev`, `spiritual`, `productivity`) paired with a structured `metadata JSONB` column validated by Pydantic in FastAPI.

## 2. Tables Overview (15 Tables)

### Core User & Life Planning
1. `profiles` — Timezone, wake/sleep schedule, focus target, briefing times, and preferences. Auto-created when a user signs up via `handle_new_user()` trigger.
2. `goals` — Long-term, quarterly, and monthly goals per life domain.
3. `projects` — Courses, engineering projects, research paper tracks, or personal projects linked optionally to goals.
4. `tasks` — Actionable items with priority, `estimated_mins`, `due_at`, and `postpone_count` (used for behavioral postponement analysis).
5. `daily_plans` — One plan per `(user_id, plan_date)` storing time-blocked `blocks JSONB`, capacity, AI rationale, and approval status (`draft`, `approved`, `revised`).

### Tracking & Reflection
6. `habits` — Recurring habits (`boolean`, `duration`, `workout`, `prayer`, `reading`) with weekly target frequency.
7. `habit_logs` — Daily habit completions and structured metrics (distance/pace, sets/reps, pages read, prayer log) in `metadata JSONB`.
8. `focus_sessions` — Deep-work sessions linked optionally to tasks, recording `planned_mins`, `actual_mins`, `interruptions_count`, and `quality_rating`.
9. `reflections` — One evening reflection per `(user_id, reflection_date)` with `went_well`, `went_wrong`, `learned`, `gratitude` (3 items), optional `prayer_reflection`, and `mood_score`.

### AI Agent Audit, Memory & Runtime
10. `agent_runs` — Audit log of every agent execution (`trigger_type`, `model_name`, `tools_called`, `token_usage`, `latency_ms`, `status`). Defined before tables that reference it so foreign keys resolve cleanly.
11. `agent_memories` — Persistent structured memory categorized as `preference`, `goal_context`, or `behavioral_observation`, including `provenance`, `source_run_id`, `confidence` (`0.00–1.00`), and confirmation `status` (`proposed`, `confirmed`, `archived`).
12. `chat_threads` — Conversation threads for the AI Chat interface.
13. `chat_messages` — Ordered messages (`user`, `assistant`, `system`, `tool`) and recorded `tool_calls`.
14. `pending_actions` — Human-in-the-loop (HITL) approval queue for Tier 3 agent actions (`pending`, `approved`, `rejected`, `executed`, `failed`).
15. `agent_briefings` — Stored Morning Briefings, Evening Reflections, and Weekly Reviews (`UNIQUE (user_id, briefing_type, briefing_date)`).
