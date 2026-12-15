# LIFE OS — Production Deployment Guide

## 1. Database & Auth (Supabase)
Your Supabase project (`life-os`) already has both migrations applied:
- [0001_initial_schema.sql](../supabase/migrations/0001_initial_schema.sql) — 15 tables, enums, indexes, triggers, and RLS policies
- [0002_supabase_grants.sql](../supabase/migrations/0002_supabase_grants.sql) — Least-privilege grants (`authenticated`, `service_role`; zero `anon` access)

Before going live in production:
1. In **Supabase Dashboard → Authentication → URL Configuration**, set **Site URL** to your production Vercel URL (`https://your-app.vercel.app`) and add it to **Redirect URLs**.
2. Verify **Email Confirmations** are enabled as desired under **Authentication → Providers → Email**.

## 2. Backend Hosting (Render / Railway / Fly.io)
Deployment artifacts are ready in [backend/Dockerfile](../backend/Dockerfile), [backend/Procfile](../backend/Procfile), and [render.yaml](../render.yaml):

1. Connect the `life-os` GitHub repository in Render (New → Blueprint → select `render.yaml`) or Railway (root directory `backend/`).
2. Set the secret environment variables in the host dashboard (never in Git):
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` *(used only by APScheduler background jobs)*
   - `GEMINI_API_KEY` *(from Google AI Studio)*
   - `FRONTEND_URL` *(comma-separated allowed origins, e.g. `https://your-app.vercel.app`)*
   - `ENVIRONMENT=production`
3. Keep `--workers 1` (already configured in `Dockerfile` and `Procfile`) so the in-process APScheduler runs once per tick instead of duplicating across multiple worker processes.
4. Confirm `/health` returns `{"status": "ok", "supabase_configured": true, "gemini_configured": true}`.

## 3. Frontend Hosting (Vercel)
1. Import the `life-os` repository in Vercel and set **Root Directory** to `frontend`.
2. Add the public environment variables in Vercel Project Settings:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_API_BASE_URL` *(your deployed FastAPI URL, e.g. `https://life-os-api.onrender.com`)*
3. Vercel automatically picks up [frontend/vercel.json](../frontend/vercel.json) security headers.

## 4. Security Checklist
- [x] `GEMINI_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY` exist only on the backend.
- [x] User-triggered routes run with the user's Supabase JWT so PostgreSQL RLS enforces `auth.uid() = user_id`.
- [x] Tier 3 destructive or high-impact agent actions require explicit approval in `pending_actions`.
- [x] Security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Cache-Control: no-store`) and sliding-window rate limits are active.
