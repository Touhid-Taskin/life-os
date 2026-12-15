-- ============================================================================
-- LIFE OS — Initial PostgreSQL Schema & Row Level Security (RLS)
-- Target: Supabase PostgreSQL 15+
-- ============================================================================

-- Enable cryptographic UUID generation (gen_random_uuid)
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. Shared Trigger Function: automatically keep updated_at fresh on UPDATE
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. Custom ENUM Types (strict domain & status validation at the DB layer)
-- ----------------------------------------------------------------------------
CREATE TYPE public.life_domain AS ENUM (
    'academics',
    'learning_career',
    'physical_health',
    'personal_dev',
    'spiritual',
    'productivity'
);

CREATE TYPE public.goal_horizon AS ENUM ('long_term', 'quarterly', 'monthly');
CREATE TYPE public.goal_status AS ENUM ('active', 'paused', 'completed', 'archived');

CREATE TYPE public.project_type AS ENUM ('course', 'engineering', 'research_paper', 'personal');
CREATE TYPE public.project_status AS ENUM ('active', 'paused', 'completed', 'archived');

CREATE TYPE public.task_status AS ENUM ('todo', 'in_progress', 'done', 'cancelled');
CREATE TYPE public.plan_status AS ENUM ('draft', 'approved', 'revised');

CREATE TYPE public.habit_type AS ENUM ('boolean', 'duration', 'workout', 'prayer', 'reading');
CREATE TYPE public.focus_status AS ENUM ('active', 'completed', 'abandoned');

CREATE TYPE public.memory_category AS ENUM ('preference', 'goal_context', 'behavioral_observation');
CREATE TYPE public.memory_status AS ENUM ('proposed', 'confirmed', 'archived');

CREATE TYPE public.action_status AS ENUM ('pending', 'approved', 'rejected', 'executed', 'failed');
CREATE TYPE public.briefing_type AS ENUM ('morning', 'evening', 'weekly');

-- ----------------------------------------------------------------------------
-- 3. Tables (ordered so every FOREIGN KEY points to an already-created table)
-- ----------------------------------------------------------------------------

-- [1/15] profiles: 1-to-1 extension of auth.users for user preferences & schedule
CREATE TABLE public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    display_name TEXT,
    timezone TEXT NOT NULL DEFAULT 'Asia/Dhaka',
    wake_time TIME DEFAULT '06:30',
    sleep_time TIME DEFAULT '23:00',
    daily_focus_target_mins INTEGER NOT NULL DEFAULT 180
        CHECK (daily_focus_target_mins BETWEEN 15 AND 960),
    morning_briefing_time TIME NOT NULL DEFAULT '07:00',
    evening_reflection_time TIME NOT NULL DEFAULT '21:30',
    weekly_review_day SMALLINT NOT NULL DEFAULT 0
        CHECK (weekly_review_day BETWEEN 0 AND 6), -- 0 = Sunday .. 6 = Saturday
    preferences JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_profiles_updated_at
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Automatically create a profiles row whenever a new user signs up via Supabase Auth.
-- SECURITY DEFINER lets the trigger write to public.profiles safely; SET search_path prevents hijacking.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    INSERT INTO public.profiles (id, display_name)
    VALUES (
        NEW.id,
        COALESCE(NEW.raw_user_meta_data ->> 'full_name', split_part(NEW.email, '@', 1))
    )
    ON CONFLICT (id) DO NOTHING;
    RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- [2/15] goals: long-term, quarterly, and monthly goals across the 6 life domains
CREATE TABLE public.goals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    life_domain public.life_domain NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    horizon public.goal_horizon NOT NULL DEFAULT 'quarterly',
    status public.goal_status NOT NULL DEFAULT 'active',
    priority SMALLINT NOT NULL DEFAULT 3 CHECK (priority BETWEEN 1 AND 5),
    target_date DATE,
    progress_pct SMALLINT NOT NULL DEFAULT 0 CHECK (progress_pct BETWEEN 0 AND 100),
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_goals_user_status ON public.goals (user_id, status);
CREATE INDEX idx_goals_user_domain ON public.goals (user_id, life_domain);

CREATE TRIGGER trg_goals_updated_at
    BEFORE UPDATE ON public.goals
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- [3/15] projects: university courses, engineering builds, research papers, personal tracks
CREATE TABLE public.projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    goal_id UUID REFERENCES public.goals(id) ON DELETE SET NULL,
    life_domain public.life_domain NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    project_type public.project_type NOT NULL DEFAULT 'personal',
    status public.project_status NOT NULL DEFAULT 'active',
    deadline TIMESTAMPTZ,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_projects_user_status ON public.projects (user_id, status);
CREATE INDEX idx_projects_goal_id ON public.projects (goal_id);

CREATE TRIGGER trg_projects_updated_at
    BEFORE UPDATE ON public.projects
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- [4/15] tasks: concrete actionable tasks with postponement tracking for behavioral analytics
CREATE TABLE public.tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    goal_id UUID REFERENCES public.goals(id) ON DELETE SET NULL,
    project_id UUID REFERENCES public.projects(id) ON DELETE SET NULL,
    life_domain public.life_domain NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    status public.task_status NOT NULL DEFAULT 'todo',
    priority SMALLINT NOT NULL DEFAULT 3 CHECK (priority BETWEEN 1 AND 5),
    estimated_mins INTEGER CHECK (estimated_mins IS NULL OR estimated_mins > 0),
    due_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    postpone_count INTEGER NOT NULL DEFAULT 0 CHECK (postpone_count >= 0),
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_tasks_user_status ON public.tasks (user_id, status);
CREATE INDEX idx_tasks_user_due ON public.tasks (user_id, due_at);
CREATE INDEX idx_tasks_project_id ON public.tasks (project_id);

CREATE TRIGGER trg_tasks_updated_at
    BEFORE UPDATE ON public.tasks
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- [5/15] daily_plans: AI-generated and user-approved time-blocked daily schedules
CREATE TABLE public.daily_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    plan_date DATE NOT NULL,
    status public.plan_status NOT NULL DEFAULT 'draft',
    capacity_mins INTEGER CHECK (capacity_mins IS NULL OR capacity_mins > 0),
    blocks JSONB NOT NULL DEFAULT '[]'::jsonb,
    ai_rationale TEXT,
    approved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, plan_date)
);

CREATE INDEX idx_daily_plans_user_date ON public.daily_plans (user_id, plan_date DESC);

CREATE TRIGGER trg_daily_plans_updated_at
    BEFORE UPDATE ON public.daily_plans
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- [6/15] habits: recurring routines (exercise, reading, prayer, productivity)
CREATE TABLE public.habits (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    life_domain public.life_domain NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    habit_type public.habit_type NOT NULL DEFAULT 'boolean',
    target_per_week SMALLINT NOT NULL DEFAULT 7 CHECK (target_per_week BETWEEN 1 AND 7),
    preferred_time TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_habits_user_active ON public.habits (user_id, is_active);

CREATE TRIGGER trg_habits_updated_at
    BEFORE UPDATE ON public.habits
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- [7/15] habit_logs: daily habit completions & structured workout/reading/prayer metrics
CREATE TABLE public.habit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    habit_id UUID NOT NULL REFERENCES public.habits(id) ON DELETE CASCADE,
    logged_date DATE NOT NULL,
    completed BOOLEAN NOT NULL DEFAULT TRUE,
    value_numeric NUMERIC(10, 2),
    notes TEXT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_habit_logs_habit_date ON public.habit_logs (habit_id, logged_date DESC);
CREATE INDEX idx_habit_logs_user_date ON public.habit_logs (user_id, logged_date DESC);

CREATE TRIGGER trg_habit_logs_updated_at
    BEFORE UPDATE ON public.habit_logs
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- [8/15] focus_sessions: deep-work sessions, interruptions, and session quality
CREATE TABLE public.focus_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    task_id UUID REFERENCES public.tasks(id) ON DELETE SET NULL,
    life_domain public.life_domain NOT NULL DEFAULT 'productivity',
    subject TEXT NOT NULL,
    status public.focus_status NOT NULL DEFAULT 'active',
    planned_mins INTEGER NOT NULL CHECK (planned_mins > 0),
    actual_mins INTEGER CHECK (actual_mins IS NULL OR actual_mins >= 0),
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ended_at TIMESTAMPTZ,
    interruptions_count INTEGER NOT NULL DEFAULT 0 CHECK (interruptions_count >= 0),
    interruption_notes TEXT,
    quality_rating SMALLINT CHECK (quality_rating IS NULL OR quality_rating BETWEEN 1 AND 5),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_focus_sessions_user_started ON public.focus_sessions (user_id, started_at DESC);
CREATE INDEX idx_focus_sessions_user_status ON public.focus_sessions (user_id, status);

CREATE TRIGGER trg_focus_sessions_updated_at
    BEFORE UPDATE ON public.focus_sessions
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- [9/15] reflections: structured evening reflections (1 per user per date)
CREATE TABLE public.reflections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    reflection_date DATE NOT NULL,
    went_well TEXT,
    went_wrong TEXT,
    learned TEXT,
    gratitude JSONB NOT NULL DEFAULT '[]'::jsonb,
    prayer_reflection TEXT,
    mood_score SMALLINT CHECK (mood_score IS NULL OR mood_score BETWEEN 1 AND 5),
    ai_summary TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, reflection_date)
);

CREATE INDEX idx_reflections_user_date ON public.reflections (user_id, reflection_date DESC);

CREATE TRIGGER trg_reflections_updated_at
    BEFORE UPDATE ON public.reflections
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- [10/15] agent_runs: audit log of every Gemini agent execution & tool invocation
-- Defined before agent_memories, chat_messages, and pending_actions so FKs resolve cleanly.
CREATE TABLE public.agent_runs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    trigger_type TEXT NOT NULL, -- 'chat', 'morning_briefing', 'evening_reflection', 'weekly_review'
    model_name TEXT NOT NULL,
    input_summary TEXT,
    tools_called JSONB NOT NULL DEFAULT '[]'::jsonb,
    token_usage JSONB NOT NULL DEFAULT '{}'::jsonb,
    latency_ms INTEGER CHECK (latency_ms IS NULL OR latency_ms >= 0),
    status TEXT NOT NULL DEFAULT 'completed', -- 'running', 'completed', 'failed'
    error_message TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_agent_runs_user_created ON public.agent_runs (user_id, created_at DESC);

CREATE TRIGGER trg_agent_runs_updated_at
    BEFORE UPDATE ON public.agent_runs
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- [11/15] agent_memories: persistent, inspectable long-term memory with provenance & confidence
CREATE TABLE public.agent_memories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    category public.memory_category NOT NULL,
    content TEXT NOT NULL,
    provenance TEXT NOT NULL, -- e.g. 'evening_reflection:2026-12-15' or 'user_explicit'
    source_run_id UUID REFERENCES public.agent_runs(id) ON DELETE SET NULL,
    confidence NUMERIC(3, 2) NOT NULL DEFAULT 0.70 CHECK (confidence BETWEEN 0.00 AND 1.00),
    status public.memory_status NOT NULL DEFAULT 'proposed',
    last_validated_at TIMESTAMPTZ,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_agent_memories_user_cat_status ON public.agent_memories (user_id, category, status);

CREATE TRIGGER trg_agent_memories_updated_at
    BEFORE UPDATE ON public.agent_memories
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- [12/15] chat_threads: conversation containers for AI Chat
CREATE TABLE public.chat_threads (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    title TEXT NOT NULL DEFAULT 'New Conversation',
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_chat_threads_user_updated ON public.chat_threads (user_id, updated_at DESC);

CREATE TRIGGER trg_chat_threads_updated_at
    BEFORE UPDATE ON public.chat_threads
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- [13/15] chat_messages: ordered chat history with linked tool calls and agent run audit ID
CREATE TABLE public.chat_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    thread_id UUID NOT NULL REFERENCES public.chat_threads(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system', 'tool')),
    content TEXT NOT NULL,
    tool_calls JSONB NOT NULL DEFAULT '[]'::jsonb,
    agent_run_id UUID REFERENCES public.agent_runs(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_chat_messages_thread_created ON public.chat_messages (thread_id, created_at ASC);
CREATE INDEX idx_chat_messages_user_id ON public.chat_messages (user_id);

CREATE TRIGGER trg_chat_messages_updated_at
    BEFORE UPDATE ON public.chat_messages
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- [14/15] pending_actions: Human-in-the-Loop (HITL) approval queue for Tier 3 agent actions
CREATE TABLE public.pending_actions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    agent_run_id UUID REFERENCES public.agent_runs(id) ON DELETE SET NULL,
    tool_name TEXT NOT NULL,
    arguments JSONB NOT NULL DEFAULT '{}'::jsonb,
    summary TEXT NOT NULL,
    reason TEXT,
    status public.action_status NOT NULL DEFAULT 'pending',
    resolved_at TIMESTAMPTZ,
    execution_result JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_pending_actions_user_status ON public.pending_actions (user_id, status, created_at DESC);

CREATE TRIGGER trg_pending_actions_updated_at
    BEFORE UPDATE ON public.pending_actions
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- [15/15] agent_briefings: idempotent storage for morning, evening, and weekly briefings
CREATE TABLE public.agent_briefings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    briefing_type public.briefing_type NOT NULL,
    briefing_date DATE NOT NULL,
    agent_run_id UUID REFERENCES public.agent_runs(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    content_markdown TEXT NOT NULL,
    structured_data JSONB NOT NULL DEFAULT '{}'::jsonb,
    read_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, briefing_type, briefing_date)
);

CREATE INDEX idx_agent_briefings_user_date ON public.agent_briefings (user_id, briefing_date DESC);

CREATE TRIGGER trg_agent_briefings_updated_at
    BEFORE UPDATE ON public.agent_briefings
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. Row Level Security (RLS) Policies — Enforce strict per-user isolation
-- ----------------------------------------------------------------------------

-- profiles uses `id = auth.uid()` (deletion cascades from auth.users, so no direct DELETE policy)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "profiles_select_own" ON public.profiles
    FOR SELECT USING ((SELECT auth.uid()) = id);
CREATE POLICY "profiles_insert_own" ON public.profiles
    FOR INSERT WITH CHECK ((SELECT auth.uid()) = id);
CREATE POLICY "profiles_update_own" ON public.profiles
    FOR UPDATE USING ((SELECT auth.uid()) = id) WITH CHECK ((SELECT auth.uid()) = id);

-- Helper macro pattern applied explicitly to every user-owned table:
-- goals
ALTER TABLE public.goals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "goals_select_own" ON public.goals FOR SELECT USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "goals_insert_own" ON public.goals FOR INSERT WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "goals_update_own" ON public.goals FOR UPDATE USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "goals_delete_own" ON public.goals FOR DELETE USING ((SELECT auth.uid()) = user_id);

-- projects
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
CREATE POLICY "projects_select_own" ON public.projects FOR SELECT USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "projects_insert_own" ON public.projects FOR INSERT WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "projects_update_own" ON public.projects FOR UPDATE USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "projects_delete_own" ON public.projects FOR DELETE USING ((SELECT auth.uid()) = user_id);

-- tasks
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tasks_select_own" ON public.tasks FOR SELECT USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "tasks_insert_own" ON public.tasks FOR INSERT WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "tasks_update_own" ON public.tasks FOR UPDATE USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "tasks_delete_own" ON public.tasks FOR DELETE USING ((SELECT auth.uid()) = user_id);

-- daily_plans
ALTER TABLE public.daily_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "daily_plans_select_own" ON public.daily_plans FOR SELECT USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "daily_plans_insert_own" ON public.daily_plans FOR INSERT WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "daily_plans_update_own" ON public.daily_plans FOR UPDATE USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "daily_plans_delete_own" ON public.daily_plans FOR DELETE USING ((SELECT auth.uid()) = user_id);

-- habits
ALTER TABLE public.habits ENABLE ROW LEVEL SECURITY;
CREATE POLICY "habits_select_own" ON public.habits FOR SELECT USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "habits_insert_own" ON public.habits FOR INSERT WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "habits_update_own" ON public.habits FOR UPDATE USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "habits_delete_own" ON public.habits FOR DELETE USING ((SELECT auth.uid()) = user_id);

-- habit_logs
ALTER TABLE public.habit_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "habit_logs_select_own" ON public.habit_logs FOR SELECT USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "habit_logs_insert_own" ON public.habit_logs FOR INSERT WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "habit_logs_update_own" ON public.habit_logs FOR UPDATE USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "habit_logs_delete_own" ON public.habit_logs FOR DELETE USING ((SELECT auth.uid()) = user_id);

-- focus_sessions
ALTER TABLE public.focus_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "focus_sessions_select_own" ON public.focus_sessions FOR SELECT USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "focus_sessions_insert_own" ON public.focus_sessions FOR INSERT WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "focus_sessions_update_own" ON public.focus_sessions FOR UPDATE USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "focus_sessions_delete_own" ON public.focus_sessions FOR DELETE USING ((SELECT auth.uid()) = user_id);

-- reflections
ALTER TABLE public.reflections ENABLE ROW LEVEL SECURITY;
CREATE POLICY "reflections_select_own" ON public.reflections FOR SELECT USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "reflections_insert_own" ON public.reflections FOR INSERT WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "reflections_update_own" ON public.reflections FOR UPDATE USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "reflections_delete_own" ON public.reflections FOR DELETE USING ((SELECT auth.uid()) = user_id);

-- agent_runs
ALTER TABLE public.agent_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "agent_runs_select_own" ON public.agent_runs FOR SELECT USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "agent_runs_insert_own" ON public.agent_runs FOR INSERT WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "agent_runs_update_own" ON public.agent_runs FOR UPDATE USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "agent_runs_delete_own" ON public.agent_runs FOR DELETE USING ((SELECT auth.uid()) = user_id);

-- agent_memories
ALTER TABLE public.agent_memories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "agent_memories_select_own" ON public.agent_memories FOR SELECT USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "agent_memories_insert_own" ON public.agent_memories FOR INSERT WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "agent_memories_update_own" ON public.agent_memories FOR UPDATE USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "agent_memories_delete_own" ON public.agent_memories FOR DELETE USING ((SELECT auth.uid()) = user_id);

-- chat_threads
ALTER TABLE public.chat_threads ENABLE ROW LEVEL SECURITY;
CREATE POLICY "chat_threads_select_own" ON public.chat_threads FOR SELECT USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "chat_threads_insert_own" ON public.chat_threads FOR INSERT WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "chat_threads_update_own" ON public.chat_threads FOR UPDATE USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "chat_threads_delete_own" ON public.chat_threads FOR DELETE USING ((SELECT auth.uid()) = user_id);

-- chat_messages
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "chat_messages_select_own" ON public.chat_messages FOR SELECT USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "chat_messages_insert_own" ON public.chat_messages FOR INSERT WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "chat_messages_update_own" ON public.chat_messages FOR UPDATE USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "chat_messages_delete_own" ON public.chat_messages FOR DELETE USING ((SELECT auth.uid()) = user_id);

-- pending_actions
ALTER TABLE public.pending_actions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "pending_actions_select_own" ON public.pending_actions FOR SELECT USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "pending_actions_insert_own" ON public.pending_actions FOR INSERT WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "pending_actions_update_own" ON public.pending_actions FOR UPDATE USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "pending_actions_delete_own" ON public.pending_actions FOR DELETE USING ((SELECT auth.uid()) = user_id);

-- agent_briefings
ALTER TABLE public.agent_briefings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "agent_briefings_select_own" ON public.agent_briefings FOR SELECT USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "agent_briefings_insert_own" ON public.agent_briefings FOR INSERT WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "agent_briefings_update_own" ON public.agent_briefings FOR UPDATE USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "agent_briefings_delete_own" ON public.agent_briefings FOR DELETE USING ((SELECT auth.uid()) = user_id);
