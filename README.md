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

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full design, [docs/DATABASE.md](docs/DATABASE.md) for the schema guide, and [docs/PROGRESS.md](docs/PROGRESS.md) for our module-by-module build log.

## Project Structure

```text
life-os/
├── docs/                        # Architecture, schema docs, and build progress
├── supabase/
│   └── migrations/              # Versioned PostgreSQL + RLS migrations
├── backend/                     # FastAPI API, Gemini agent, analytics & scheduler
└── frontend/                    # Next.js web application
```

## Phase Roadmap

- **Phase 1:** Project setup, database schema & RLS, authentication, core CRUD & dashboard
- **Phase 2:** Gemini agent orchestrator, typed tools, approval gate, AI Chat & Daily Planner
- **Phase 3:** Focus tracker, habits & wellness, evening reflections & memory management
- **Phase 4:** Learning roadmap, behavioral analytics engine & scheduled briefings
- **Phase 5:** Automated testing, security hardening & deployment

## Setup (Local Development)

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
