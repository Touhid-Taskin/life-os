# LIFE OS — Personal AI Life-Management Agent

LIFE OS is a full-stack, semi-autonomous personal AI system designed to connect long-term goals to daily execution across six areas of life:

1. **Academics** — University courses, exams, assignments, and deadlines.
2. **Learning & Career** — Programming, AI/ML roadmap, research papers, technical projects, and higher-study prep.
3. **Physical Health** — Running, strength training, and exercise consistency.
4. **Personal Development** — Reading, hobbies, and skill development.
5. **Spiritual Life** — Prayer tracking and personal reflection.
6. **Productivity** — Daily planning, deep-work focus sessions, habits, and behavioral consistency.

## Architecture Overview

- **Frontend:** Next.js (App Router), React, TypeScript, Tailwind CSS
- **Backend:** Python 3.13, FastAPI, Pydantic, APScheduler
- **AI Engine:** Gemini API (`google-genai`) with backend-executed function calling
- **Database & Auth:** Supabase PostgreSQL (with Row Level Security) & Supabase Auth

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the technical design, [docs/DATABASE.md](docs/DATABASE.md) for the 15-table PostgreSQL + RLS schema guide, [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for Vercel + Render/Railway deployment, and [docs/PROGRESS.md](docs/PROGRESS.md) for the completed build log.

## Implemented Capabilities

- **10 Responsive Web Pages:** Dashboard (`/`), AI Chat (`/chat` with SSE streaming & HITL approval cards), Daily Planner (`/planner`), Goals & Projects (`/goals`), Focus Tracker (`/focus`), Habits & Wellness (`/habits`), Reflection Journal (`/reflections`), Learning Roadmap (`/roadmap`), Weekly Analytics & Briefings (`/analytics`), and Settings & Persistent Memory (`/settings`).
- **18 Backend-Executed Gemini Tools:** Context/goal/task/plan reads, task & plan generation, focus sessions, habit logging, reflection saving, memory proposals, activity/weekly analytics, and Tier 3 HITL-gated mutations (`approve_daily_plan`, `update_long_term_goal`, `delete_record`, `propose_adjustment`).
- **Deterministic Behavioural Intelligence:** Python-computed postponement patterns, week-over-week focus shifts, habit trajectories, morning consistency, and explicit separation of **Observed Facts**, **Tentative Hypotheses**, and **7-Day Experiments**.
- **Automated Background Workflows:** Timezone-aware, idempotent APScheduler jobs for Morning Briefing, Evening Reflection Check-In, and Weekly Behavioural Review.

## Project Structure

```text
life-os/
├── docs/                        # Architecture, database, deployment, and build progress
├── supabase/
│   └── migrations/              # 0001_initial_schema.sql & 0002_supabase_grants.sql
├── backend/                     # FastAPI API, Gemini agent, analytics, APScheduler, Dockerfile
└── frontend/                    # Next.js 15 App Router web application & vercel.json
```

## Phase Status

- [x] **Phase 1:** Project setup, 15-table PostgreSQL schema + RLS, auth, core CRUD & Dashboard v1
- [x] **Phase 2:** Gemini orchestrator, 11 core tools, Tier 3 HITL gate, streaming AI Chat & Daily Planner
- [x] **Phase 3:** Focus Tracker, Habits & Wellness, Reflection Journal & Persistent Memory Manager
- [x] **Phase 4:** Behavioural Analytics Engine, Learning Roadmap & APScheduler Automated Workflows
- [x] **Phase 5:** Security headers, sliding-window rate limits, Gemini retries, deployment configs & E2E verification

## Setup (Local Development)

### 1-Click Launch (Windows)

Double-click [`start-life-os.bat`](start-life-os.bat) in the project root — it starts both FastAPI (`:8000`) and Next.js (`:3000`) and opens `http://localhost:3000` automatically.

### Manual Setup

1. Apply `supabase/migrations/0001_initial_schema.sql` and `0002_supabase_grants.sql` to your Supabase project.
2. Copy `backend/.env.example` to `backend/.env` and fill in your Supabase and Gemini keys.
3. Copy `frontend/.env.local.example` to `frontend/.env.local` and fill in your public Supabase URL, anon key, and backend API URL.

### Backend (FastAPI)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
uvicorn app.main:app --reload --port 8000
```

Run backend tests:

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```

### Frontend (Next.js)

```powershell
cd frontend
npm install
npm run dev
```

Typecheck and build:

```powershell
cd frontend
npm run typecheck
npm run build
```
