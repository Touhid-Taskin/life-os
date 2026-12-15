"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  ListChecks,
  Plus,
  Sparkles,
  Target,
  Timer,
} from "lucide-react";

import { AppShell } from "@/components/AppShell";
import { DomainBadge } from "@/components/DomainBadge";
import { useAuth } from "@/components/AuthProvider";
import {
  ApiError,
  createTask,
  getDashboardSummary,
  getProfile,
  postponeTask,
  updateTask,
} from "@/lib/api";
import {
  LIFE_DOMAINS,
  LIFE_DOMAIN_META,
  type DashboardSummary,
  type LifeDomain,
  type Profile,
  type Task,
} from "@/types/api";

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function formatDeadline(iso: string | null): { label: string; overdue: boolean } {
  if (!iso) return { label: "No due date", overdue: false };
  const date = new Date(iso);
  const diffMs = date.getTime() - Date.now();
  const overdue = diffMs < 0;
  const formatted = date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
  return {
    label: overdue ? `Overdue · ${formatted}` : formatted,
    overdue,
  };
}

const PRIORITY_META: Record<number, { label: string; badgeClass: string }> = {
  5: {
    label: "Critical",
    badgeClass: "bg-rose-50 text-rose-700 border-rose-200/80",
  },
  4: {
    label: "High",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200/80",
  },
  3: {
    label: "Normal",
    badgeClass: "bg-stone-100 text-stone-700 border-stone-200/80",
  },
  2: {
    label: "Low",
    badgeClass: "bg-stone-50 text-stone-500 border-stone-200/60",
  },
  1: {
    label: "Optional",
    badgeClass: "bg-stone-50 text-stone-400 border-stone-200/60",
  },
};

function ProgressRing({ pct }: { pct: number }) {
  const clamped = Math.max(0, Math.min(100, pct));
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
      <svg className="-rotate-90 h-16 w-16" viewBox="0 0 64 64" aria-hidden="true">
        <circle
          cx="32"
          cy="32"
          r={radius}
          fill="none"
          stroke="#ECEAE4"
          strokeWidth="6"
        />
        <circle
          cx="32"
          cy="32"
          r={radius}
          fill="none"
          stroke="#1C1917"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-500 ease-out"
        />
      </svg>
      <span className="absolute text-xs font-semibold tracking-tight text-[#1C1917]">
        {Math.round(clamped)}%
      </span>
    </div>
  );
}

export default function DashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [quickTitle, setQuickTitle] = useState("");
  const [quickDomain, setQuickDomain] = useState<LifeDomain>("academics");
  const [quickPriority, setQuickPriority] = useState(3);
  const [quickMins, setQuickMins] = useState("45");
  const [quickDue, setQuickDue] = useState("");
  const [savingTask, setSavingTask] = useState(false);
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [summaryData, profileData] = await Promise.all([
        getDashboardSummary(),
        getProfile().catch(() => null),
      ]);
      setSummary(summaryData);
      setProfile(profileData);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to load your dashboard right now."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading && user) {
      void loadDashboard();
    }
  }, [authLoading, loadDashboard, user]);

  async function handleQuickAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!quickTitle.trim()) return;
    setSavingTask(true);
    try {
      await createTask({
        title: quickTitle.trim(),
        life_domain: quickDomain,
        priority: quickPriority,
        estimated_mins: quickMins ? Number(quickMins) : null,
        due_at: quickDue ? new Date(quickDue).toISOString() : null,
      });
      setQuickTitle("");
      setQuickDue("");
      setShowQuickAdd(false);
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create task.");
    } finally {
      setSavingTask(false);
    }
  }

  async function handleCompleteTask(task: Task) {
    setBusyTaskId(task.id);
    try {
      await updateTask(task.id, { status: "done" });
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not complete task.");
    } finally {
      setBusyTaskId(null);
    }
  }

  async function handlePostponeOneDay(task: Task) {
    setBusyTaskId(task.id);
    try {
      const base = task.due_at ? new Date(task.due_at) : new Date();
      const next = new Date(Math.max(base.getTime(), Date.now()) + 86_400_000);
      await postponeTask(task.id, next.toISOString(), "Quick postponed +1 day");
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not postpone task.");
    } finally {
      setBusyTaskId(null);
    }
  }

  const todayLabel = new Date().toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  const displayName = profile?.display_name?.trim() || "there";
  const completionPct = summary?.task_counts.completion_pct ?? 0;

  return (
    <AppShell
      title={`${getGreeting()}, ${displayName}`}
      subtitle={todayLabel}
      action={
        <button
          type="button"
          onClick={() => setShowQuickAdd((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#1C1917] px-3.5 py-2 text-xs font-medium text-white shadow-xs transition hover:bg-[#292524]"
        >
          <Plus className="h-3.5 w-3.5" />
          Quick Task
        </button>
      }
    >
      {showQuickAdd && (
        <form
          onSubmit={handleQuickAdd}
          className="life-card mb-6 rounded-2xl p-5"
        >
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#1C1917]">
              Add a task to today&apos;s flow
            </h3>
            <button
              type="button"
              onClick={() => setShowQuickAdd(false)}
              className="text-xs font-medium text-[#78716C] hover:text-[#1C1917]"
            >
              Cancel
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <input
              type="text"
              required
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              placeholder="What needs to move forward?"
              className="rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3.5 py-2 text-sm outline-none transition focus:border-[#1C1917] focus:bg-white lg:col-span-2"
            />
            <select
              value={quickDomain}
              onChange={(e) => setQuickDomain(e.target.value as LifeDomain)}
              className="rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3 py-2 text-sm outline-none focus:border-[#1C1917]"
            >
              {LIFE_DOMAINS.map((d) => (
                <option key={d} value={d}>
                  {LIFE_DOMAIN_META[d].label}
                </option>
              ))}
            </select>
            <select
              value={quickPriority}
              onChange={(e) => setQuickPriority(Number(e.target.value))}
              className="rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3 py-2 text-sm outline-none focus:border-[#1C1917]"
            >
              <option value={5}>Critical</option>
              <option value={4}>High</option>
              <option value={3}>Normal</option>
              <option value={2}>Low</option>
              <option value={1}>Optional</option>
            </select>
            <div className="flex gap-2">
              <input
                type="number"
                min={5}
                max={480}
                value={quickMins}
                onChange={(e) => setQuickMins(e.target.value)}
                placeholder="Mins"
                className="w-20 rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3 py-2 text-sm outline-none focus:border-[#1C1917]"
              />
              <button
                type="submit"
                disabled={savingTask}
                className="flex-1 rounded-xl bg-[#1C1917] px-3 py-2 text-xs font-medium text-white transition hover:bg-[#292524] disabled:opacity-50"
              >
                {savingTask ? "Adding..." : "Save"}
              </button>
            </div>
          </div>

          <div className="mt-3 flex items-center gap-3 text-xs text-[#78716C]">
            <label htmlFor="quick-due">Optional deadline:</label>
            <input
              id="quick-due"
              type="datetime-local"
              value={quickDue}
              onChange={(e) => setQuickDue(e.target.value)}
              className="rounded-lg border border-[#1C1917]/12 bg-[#FAF9F6] px-2.5 py-1 text-xs text-[#1C1917]"
            />
          </div>
        </form>
      )}

      {error && (
        <div className="mb-6 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 p-4 text-sm text-amber-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="flex-1">
            <p className="font-medium">{error}</p>
            <p className="mt-1 text-xs text-amber-800/90">
              Ensure the FastAPI backend is running on port 8000.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadDashboard()}
            className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-xs font-medium text-amber-900"
          >
            Retry
          </button>
        </div>
      )}

      {loading && !summary ? (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="h-24 animate-pulse rounded-2xl border border-[#1C1917]/6 bg-white/75"
              />
            ))}
          </div>
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-44 animate-pulse rounded-2xl border border-[#1C1917]/6 bg-white/75"
              />
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* 4-Card Overview Strip */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="life-card life-card-hover flex items-center gap-4 rounded-2xl p-4">
              <ProgressRing pct={completionPct} />
              <div>
                <p className="text-xs font-medium text-[#78716C]">
                  Daily Completion
                </p>
                <p className="mt-0.5 text-lg font-semibold tracking-tight text-[#1C1917]">
                  {summary?.task_counts.done ?? 0} /{" "}
                  {summary?.task_counts.total ?? 0} tasks
                </p>
              </div>
            </div>

            <div className="life-card life-card-hover flex items-center gap-3.5 rounded-2xl p-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F5F4F0] text-[#44403C]">
                <Target className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs font-medium text-[#78716C]">
                  Active Goals
                </p>
                <p className="mt-0.5 text-lg font-semibold tracking-tight text-[#1C1917]">
                  {summary?.active_goals.length ?? 0} tracked
                </p>
              </div>
            </div>

            <div className="life-card life-card-hover flex items-center gap-3.5 rounded-2xl p-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F5F4F0] text-[#44403C]">
                <CalendarClock className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs font-medium text-[#78716C]">
                  7-Day Deadlines
                </p>
                <p className="mt-0.5 text-lg font-semibold tracking-tight text-[#1C1917]">
                  {summary?.upcoming_deadlines.length ?? 0} upcoming
                </p>
              </div>
            </div>

            <div className="life-card life-card-hover flex items-center gap-3.5 rounded-2xl p-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F5F4F0] text-[#44403C]">
                <Timer className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs font-medium text-[#78716C]">
                  Focus Target
                </p>
                <p className="mt-0.5 text-lg font-semibold tracking-tight text-[#1C1917]">
                  {profile?.daily_focus_target_mins ?? 180} mins / day
                </p>
              </div>
            </div>
          </div>

          {/* 6-Card Bento Grid */}
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {/* 1. Today's Priorities (2 cols) */}
            <section className="life-card life-card-hover rounded-2xl p-6 lg:col-span-2">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F5F4F0] text-[#1C1917]">
                    <ListChecks className="h-4 w-4" />
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold text-[#1C1917]">
                      Today&apos;s Priorities
                    </h3>
                    <p className="text-xs text-[#78716C]">
                      Top active tasks ranked by priority and deadline
                    </p>
                  </div>
                </div>
                <Link
                  href="/goals"
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-[#57534E] transition hover:bg-[#F5F4F0] hover:text-[#1C1917]"
                >
                  Manage all <ArrowRight className="h-3 w-3" />
                </Link>
              </div>

              {!summary || summary.todays_priorities.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-2xl bg-[#F8F7F4] px-6 py-8 text-center">
                  <p className="text-sm font-medium text-[#1C1917]">
                    Your priority queue is clear
                  </p>
                  <p className="mt-1 max-w-sm text-xs text-[#78716C]">
                    Add your first task with Quick Task above or ask AI Chat to
                    structure today&apos;s priorities.
                  </p>
                  <div className="mt-4 flex gap-2">
                    <button
                      type="button"
                      onClick={() => setShowQuickAdd(true)}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#1C1917] px-3 py-1.5 text-xs font-medium text-white"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add Task
                    </button>
                    <Link
                      href="/chat"
                      className="rounded-xl border border-[#1C1917]/12 bg-white px-3 py-1.5 text-xs font-medium text-[#44403C]"
                    >
                      Open AI Chat
                    </Link>
                  </div>
                </div>
              ) : (
                <ul className="space-y-2">
                  {summary.todays_priorities.map((task) => {
                    const busy = busyTaskId === task.id;
                    const prio = PRIORITY_META[task.priority] ?? PRIORITY_META[3];
                    return (
                      <li
                        key={task.id}
                        className="group flex items-center justify-between gap-3 rounded-xl border border-transparent bg-[#FAF9F6] px-3.5 py-2.5 transition hover:border-[#1C1917]/10 hover:bg-white"
                      >
                        <div className="flex min-w-0 items-start gap-3">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleCompleteTask(task)}
                            title="Mark complete"
                            className="mt-0.5 text-[#A8A29E] transition hover:text-emerald-600 disabled:opacity-40"
                          >
                            <CheckCircle2 className="h-4.5 w-4.5" />
                          </button>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-[#1C1917]">
                              {task.title}
                            </p>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                              <DomainBadge domain={task.life_domain} />
                              <span
                                className={`rounded-full border px-2 py-0.5 text-[10.5px] font-medium ${prio.badgeClass}`}
                              >
                                {prio.label}
                              </span>
                              {task.estimated_mins && (
                                <span className="inline-flex items-center gap-1 text-[11px] text-[#78716C]">
                                  <Clock className="h-3 w-3" />
                                  {task.estimated_mins}m
                                </span>
                              )}
                              {task.postpone_count > 0 && (
                                <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10.5px] font-medium text-amber-800">
                                  Postponed {task.postpone_count}×
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handlePostponeOneDay(task)}
                          className="shrink-0 rounded-lg border border-[#1C1917]/10 bg-white px-2.5 py-1 text-[11px] font-medium text-[#57534E] transition hover:bg-[#F5F4F0] hover:text-[#1C1917] disabled:opacity-40"
                        >
                          +1d
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {/* 2. Daily Progress Breakdown */}
            <section className="life-card life-card-hover flex flex-col justify-between rounded-2xl p-6">
              <div>
                <h3 className="text-sm font-semibold text-[#1C1917]">
                  Task Breakdown
                </h3>
                <p className="text-xs text-[#78716C]">
                  Live distribution across active states
                </p>

                <div className="mt-5">
                  <div className="flex items-baseline justify-between">
                    <span className="text-3xl font-semibold tracking-tight text-[#1C1917]">
                      {completionPct}%
                    </span>
                    <span className="text-xs text-[#78716C]">
                      {summary?.task_counts.done ?? 0} of{" "}
                      {summary?.task_counts.total ?? 0} done
                    </span>
                  </div>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#EFECE6]">
                    <div
                      className="h-full rounded-full bg-[#1C1917] transition-all duration-500"
                      style={{ width: `${Math.min(100, completionPct)}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-3 gap-2 rounded-xl bg-[#F8F7F4] p-3 text-center">
                <div>
                  <p className="text-base font-semibold text-[#1C1917]">
                    {summary?.task_counts.todo ?? 0}
                  </p>
                  <p className="text-[11px] text-[#78716C]">To do</p>
                </div>
                <div>
                  <p className="text-base font-semibold text-[#1C1917]">
                    {summary?.task_counts.in_progress ?? 0}
                  </p>
                  <p className="text-[11px] text-[#78716C]">In progress</p>
                </div>
                <div>
                  <p className="text-base font-semibold text-[#1C1917]">
                    {summary?.task_counts.done ?? 0}
                  </p>
                  <p className="text-[11px] text-[#78716C]">Completed</p>
                </div>
              </div>
            </section>

            {/* 3. Current Focus Session */}
            <section className="life-card life-card-hover rounded-2xl p-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F5F4F0] text-[#1C1917]">
                    <Timer className="h-4 w-4" />
                  </span>
                  <h3 className="text-sm font-semibold text-[#1C1917]">
                    Focus Session
                  </h3>
                </div>
                <Link
                  href="/focus"
                  className="text-xs font-medium text-[#57534E] hover:text-[#1C1917]"
                >
                  Open timer
                </Link>
              </div>

              {summary?.active_focus_session ? (
                <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
                  <DomainBadge domain={summary.active_focus_session.life_domain} />
                  <p className="mt-2 text-sm font-semibold text-[#1C1917]">
                    {summary.active_focus_session.subject}
                  </p>
                  <p className="mt-1 text-xs text-emerald-800">
                    Target: {summary.active_focus_session.planned_mins} mins
                  </p>
                </div>
              ) : (
                <div className="mt-4 rounded-xl bg-[#F8F7F4] p-4">
                  <p className="text-xs font-medium text-[#1C1917]">
                    Ready when you are
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#78716C]">
                    Start a timed deep-work block and log interruptions cleanly.
                  </p>
                  <Link
                    href="/focus"
                    className="mt-3 inline-flex items-center gap-1 rounded-lg bg-[#1C1917] px-3 py-1.5 text-[11px] font-medium text-white"
                  >
                    Start Session <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              )}
            </section>

            {/* 4. Active Goals */}
            <section className="life-card life-card-hover rounded-2xl p-6">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F5F4F0] text-[#1C1917]">
                    <Target className="h-4 w-4" />
                  </span>
                  <h3 className="text-sm font-semibold text-[#1C1917]">
                    Active Goals
                  </h3>
                </div>
                <Link
                  href="/goals"
                  className="text-xs font-medium text-[#57534E] hover:text-[#1C1917]"
                >
                  All goals
                </Link>
              </div>

              {!summary || summary.active_goals.length === 0 ? (
                <div className="rounded-xl bg-[#F8F7F4] p-4">
                  <p className="text-xs text-[#78716C]">
                    Define your semester, AI/ML, fitness, and spiritual goals.
                  </p>
                  <Link
                    href="/goals"
                    className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[#1C1917] underline underline-offset-4"
                  >
                    Add your first goal
                  </Link>
                </div>
              ) : (
                <div className="space-y-3.5">
                  {summary.active_goals.slice(0, 4).map((goal) => (
                    <div key={goal.id}>
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-xs font-medium text-[#1C1917]">
                          {goal.title}
                        </p>
                        <span className="shrink-0 text-[11px] font-semibold text-[#44403C]">
                          {goal.progress_pct}%
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#EFECE6]">
                        <div
                          className="h-full rounded-full bg-[#1C1917] transition-all duration-300"
                          style={{ width: `${goal.progress_pct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* 5. Upcoming Deadlines */}
            <section className="life-card life-card-hover rounded-2xl p-6">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F5F4F0] text-[#1C1917]">
                    <CalendarClock className="h-4 w-4" />
                  </span>
                  <h3 className="text-sm font-semibold text-[#1C1917]">
                    Upcoming Deadlines
                  </h3>
                </div>
              </div>

              {!summary || summary.upcoming_deadlines.length === 0 ? (
                <p className="rounded-xl bg-[#F8F7F4] p-4 text-xs text-[#78716C]">
                  No deadlines in the next 7 days.
                </p>
              ) : (
                <ul className="space-y-2">
                  {summary.upcoming_deadlines.slice(0, 5).map((task) => {
                    const dl = formatDeadline(task.due_at);
                    return (
                      <li
                        key={task.id}
                        className="flex items-center justify-between gap-3 rounded-xl bg-[#F8F7F4] px-3 py-2"
                      >
                        <span className="truncate text-xs font-medium text-[#1C1917]">
                          {task.title}
                        </span>
                        <span
                          className={`shrink-0 text-[11px] font-medium ${
                            dl.overdue ? "text-rose-600" : "text-[#78716C]"
                          }`}
                        >
                          {dl.label}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {/* 6. Recent AI Insights (full width) */}
            <section className="life-card life-card-hover rounded-2xl p-6 md:col-span-2 lg:col-span-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F5F4F0] text-[#1C1917]">
                    <Sparkles className="h-4 w-4" />
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold text-[#1C1917]">
                      Recent AI Insights &amp; Briefings
                    </h3>
                    <p className="text-xs text-[#78716C]">
                      Morning briefings, evening check-ins, and weekly behavioral reviews
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    href="/analytics"
                    className="rounded-xl border border-[#1C1917]/10 bg-[#FAF9F6] px-3 py-1.5 text-xs font-medium text-[#44403C] hover:bg-[#EFECE6]"
                  >
                    Weekly Analytics
                  </Link>
                  <Link
                    href="/chat"
                    className="rounded-xl bg-[#1C1917] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#292524]"
                  >
                    Open AI Chat
                  </Link>
                </div>
              </div>

              {summary?.latest_briefing ? (
                <div className="mt-4 rounded-xl bg-[#F8F7F4] p-4">
                  <p className="text-xs font-semibold text-[#1C1917]">
                    {summary.latest_briefing.title} ·{" "}
                    {summary.latest_briefing.briefing_date}
                  </p>
                  <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-[#57534E]">
                    {summary.latest_briefing.content_markdown}
                  </p>
                </div>
              ) : (
                <p className="mt-4 rounded-xl bg-[#F8F7F4] p-4 text-xs leading-relaxed text-[#78716C]">
                  No briefings generated yet. Visit{" "}
                  <Link
                    href="/analytics"
                    className="font-medium text-[#1C1917] underline underline-offset-4"
                  >
                    Weekly Analytics
                  </Link>{" "}
                  to run your first Morning Briefing or Weekly Behavioural Review.
                </p>
              )}
            </section>
          </div>
        </div>
      )}
    </AppShell>
  );
}
