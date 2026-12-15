-- ============================================================================
-- LIFE OS — Least-Privilege PostgreSQL Grants for Supabase PostgREST Roles
-- Defense-in-depth: Layer 1 (GRANT table privileges) + Layer 2 (RLS policies)
-- ============================================================================

-- Grant schema usage to authenticated users and backend service_role only.
-- Intentionally grant NOTHING to `anon` so unauthenticated requests are rejected
-- at the Postgres privilege layer before RLS is even evaluated.
GRANT USAGE ON SCHEMA public TO authenticated, service_role;

-- Authenticated users get standard CRUD on personal tables; RLS still enforces
-- (SELECT auth.uid()) = user_id on every row.
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;

-- Profiles cannot be directly deleted by authenticated users (deletion cascades from auth.users).
REVOKE DELETE ON public.profiles FROM authenticated;

-- Background APScheduler jobs use service_role (strictly scoped by user_id in Python).
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;

-- Sequence usage for any future identity/serial columns
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated, service_role;

-- Ensure future tables/sequences created by `postgres` inherit these same grants
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO authenticated;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
    GRANT ALL PRIVILEGES ON TABLES TO service_role;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
    GRANT USAGE, SELECT ON SEQUENCES TO authenticated, service_role;
