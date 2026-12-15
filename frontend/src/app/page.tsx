"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  Plus,
  Sparkles,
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

  return (
    <AppShell
      title={`${getGreeting()}, ${displayName}`}
      subtitle={todayLabel}
      action={
        <button
          type="button"
          onClick={() => setShowQuickAdd((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#1C1917] px-3.5 py-2 text-xs font-medium text-white transition hover:bg-[#292524]"
        >
          <Plus className="h-3.5 w-3.5" />
          Quick Task
        </button>
      }
    >
      {showQuickAdd && (
        <form
          onSubmit={handleQuickAdd}
          className="mb-6 rounded-2xl border border-[#1C1917]/10 bg-white p-5 shadow-[0_1px_3px_rgba(28,25,23,0.05)]"
        >
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#1C1917]">
              Add a task to today&apos;s flow
            </h3>
            <button
              type="button"
              onClick={() => setShowQuickAdd(false)}
              className="text-xs text-[#78716C] hover:text-[#1C1917]"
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
              className="rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3 py-2 text-sm outline-none focus:border-[#1C1917] lg:col-span-2"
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
              <option value={5}>P5 · Critical</option>
              <option value={4}>P4 · High</option>
              <option value={3}>P3 · Normal</option>
              <option value={2}>P2 · Low</option>
              <option value={1}>P1 · Optional</option>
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
        <div className="mb-6 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-sm text-amber-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="flex-1">
            <p className="font-medium">{error}</p>
            <p className="mt-1 text-xs text-amber-800/90">
              Ensure FastAPI is running on port 8000 (`uvicorn app.main:app --reload --port 8000`).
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
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-44 animate-pulse rounded-2xl border border-[#1C1917]/8 bg-white/70"
            />
          ))}
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {/* 1. Today's Priorities (spans 2 cols on desktop) */}
          <section className="rounded-2xl border border-[#1C1917]/8 bg-white p-6 shadow-[0_1px_2px_rgba(28,25,23,0.04)] lg:col-span-2">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-[#1C1917]">
                  Today&apos;s Priorities
                </h3>
                <p className="text-xs text-[#78716C]">
                  Top active tasks ranked by priority and deadline
                </p>
              </div>
              <Link
                href="/goals"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#57534E] hover:text-[#1C1917]"
              >
                Manage all <ArrowRight className="h-3 w-3" />
              </Link>
            </div>

            {!summary || summary.todays_priorities.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#1C1917]/12 bg-[#FAF9F6] p-6 text-center text-xs text-[#78716C]">
                No pending tasks yet. Click <strong>Quick Task</strong> above to add your first priority.
              </div>
            ) : (
              <ul className="divide-y divide-[#1C1917]/6">
                {summary.todays_priorities.map((task) => {
                  const busy = busyTaskId === task.id;
                  return (
                    <li
                      key={task.id}
                      className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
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
                          <div className="mt-1 flex flex-wrap items-center gap-2">
                            <DomainBadge domain={task.life_domain} />
                            <span className="text-[11px] font-medium text-[#78716C]">
                              P{task.priority}
                            </span>
                            {task.estimated_mins && (
                              <span className="inline-flex items-center gap-1 text-[11px] text-[#78716C]">
                                <Clock className="h-3 w-3" />
                                {task.estimated_mins}m
                              </span>
                            )}
                            {task.postpone_count > 0 && (
                              <span className="rounded-md bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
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
                        className="shrink-0 rounded-lg border border-[#1C1917]/10 px-2.5 py-1 text-[11px] font-medium text-[#57534E] transition hover:bg-[#F7F6F3] disabled:opacity-40"
                      >
                        +1d
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* 2. Daily Progress */}
          <section className="rounded-2xl border border-[#1C1917]/8 bg-white p-6 shadow-[0_1px_2px_rgba(28,25,23,0.04)]">
            <h3 className="text-sm font-semibold text-[#1C1917]">
              Daily Progress
            </h3>
            <p className="text-xs text-[#78716C]">Overall task completion</p>

            <div className="mt-5">
              <div className="flex items-baseline justify-between">
                <span className="text-3xl font-semibold tracking-tight text-[#1C1917]">
                  {summary?.task_counts.completion_pct ?? 0}%
                </span>
                <span className="text-xs text-[#78716C]">
                  {summary?.task_counts.done ?? 0} of{" "}
                  {summary?.task_counts.total ?? 0} done
                </span>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#F1EFEA]">
                <div
                  className="h-full rounded-full bg-[#1C1917] transition-all duration-300"
                  style={{
                    width: `${Math.min(100, summary?.task_counts.completion_pct ?? 0)}%`,
                  }}
                />
              </div>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-2 border-t border-[#1C1917]/6 pt-4 text-center">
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
          <section className="rounded-2xl border border-[#1C1917]/8 bg-white p-6 shadow-[0_1px_2px_rgba(28,25,23,0.04)]">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#1C1917]">
                Current Focus Session
              </h3>
              <Timer className="h-4 w-4 text-[#78716C]" />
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
              <div className="mt-4 rounded-xl bg-[#FAF9F6] p-4">
                <p className="text-xs font-medium text-[#44403C]">
                  No active deep-work session
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#78716C]">
                  Daily target: {profile?.daily_focus_target_mins ?? 180} mins.
                  Live timer &amp; interruption logging arrives in Phase 3.
                </p>
                <Link
                  href="/focus"
                  className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[#1C1917] underline underline-offset-4"
                >
                  Preview Focus Tracker
                </Link>
              </div>
            )}
          </section>

          {/* 4. Active Goals */}
          <section className="rounded-2xl border border-[#1C1917]/8 bg-white p-6 shadow-[0_1px_2px_rgba(28,25,23,0.04)]">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#1C1917]">
                Active Goals
              </h3>
              <Link
                href="/goals"
                className="text-xs font-medium text-[#57534E] hover:text-[#1C1917]"
              >
                All goals
              </Link>
            </div>

            {!summary || summary.active_goals.length === 0 ? (
              <p className="rounded-xl bg-[#FAF9F6] p-4 text-xs text-[#78716C]">
                No active goals yet. Add your semester, ML, and fitness goals in{" "}
                <Link href="/goals" className="font-medium text-[#1C1917] underline">
                  Goals &amp; Projects
                </Link>
                .
              </p>
            ) : (
              <div className="space-y-3.5">
                {summary.active_goals.slice(0, 4).map((goal) => (
                  <div key={goal.id}>
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-medium text-[#1C1917]">
                        {goal.title}
                      </p>
                      <span className="shrink-0 text-[11px] font-medium text-[#78716C]">
                        {goal.progress_pct}%
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#F1EFEA]">
                      <div
                        className="h-full rounded-full bg-[#44403C]"
                        style={{ width: `${goal.progress_pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 5. Upcoming Deadlines */}
          <section className="rounded-2xl border border-[#1C1917]/8 bg-white p-6 shadow-[0_1px_2px_rgba(28,25,23,0.04)]">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#1C1917]">
                Upcoming Deadlines
              </h3>
              <CalendarClock className="h-4 w-4 text-[#78716C]" />
            </div>

            {!summary || summary.upcoming_deadlines.length === 0 ? (
              <p className="rounded-xl bg-[#FAF9F6] p-4 text-xs text-[#78716C]">
                Nothing due within the next 7 days.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {summary.upcoming_deadlines.slice(0, 5).map((task) => {
                  const dl = formatDeadline(task.due_at);
                  return (
                    <li
                      key={task.id}
                      className="flex items-center justify-between gap-3 rounded-xl bg-[#FAF9F6] px-3 py-2"
                    >
                      <span className="truncate text-xs font-medium text-[#1C1917]">
                        {task.title}
                      </span>
                      <span
                        className={`shrink-0 text-[11px] font-medium ${
                          dl.overdue ? "text-red-600" : "text-[#78716C]"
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
          <section className="rounded-2xl border border-[#1C1917]/8 bg-white p-6 shadow-[0_1px_2px_rgba(28,25,23,0.04)] md:col-span-2 lg:col-span-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#78716C]" />
                <h3 className="text-sm font-semibold text-[#1C1917]">
                  Recent AI Insights
                </h3>
              </div>
              <Link
                href="/chat"
                className="text-xs font-medium text-[#57534E] hover:text-[#1C1917]"
              >
                Open AI Chat
              </Link>
            </div>

            {summary?.latest_briefing ? (
              <div className="mt-3 rounded-xl bg-[#FAF9F6] p-4">
                <p className="text-xs font-semibold text-[#1C1917]">
                  {summary.latest_briefing.title} ·{" "}
                  {summary.latest_briefing.briefing_date}
                </p>
                <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-[#57534E]">
                  {summary.latest_briefing.content_markdown}
                </p>
              </div>
            ) : (
              <p className="mt-3 rounded-xl bg-[#FAF9F6] p-4 text-xs leading-relaxed text-[#78716C]">
                Morning briefings, evening reflection summaries, and weekly
                behavioral experiments will appear here once Phase 2 &amp; Phase 4
                workflows are enabled.
              </p>
            )}
          </section>
        </div>
      )}
    </AppShell>
  );
}
