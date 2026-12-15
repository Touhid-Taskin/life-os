"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  AlertCircle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  Flame,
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
  ActivityRings,
  HabitHeatmap,
  SixDomainRadar,
  WeeklyFocusChart,
} from "@/components/charts/LifeCharts";
import {
  AnimatedNumber,
  LayerStage,
  LayerTabs,
  MotionCard,
  SlideOverDrawer,
} from "@/components/motion/LifeMotion";
import {
  ApiError,
  createTask,
  getDashboardSummary,
  getFocusStats,
  getProfile,
  listFocusSessions,
  listGoals,
  listHabitLogs,
  listHabits,
  postponeTask,
  updateTask,
} from "@/lib/api";
import {
  LIFE_DOMAINS,
  LIFE_DOMAIN_META,
  type DashboardSummary,
  type FocusSession,
  type FocusStats,
  type Goal,
  type HabitLog,
  type HabitWithStats,
  type LifeDomain,
  type Profile,
  type Task,
} from "@/types/api";

type DashboardTab = "today" | "pulse" | "briefing";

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
    badgeClass:
      "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-400/25",
  },
  4: {
    label: "High",
    badgeClass:
      "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-400/25",
  },
  3: {
    label: "Normal",
    badgeClass:
      "bg-slate-100 text-slate-700 border-slate-200 dark:bg-white/[0.06] dark:text-slate-300 dark:border-white/[0.1]",
  },
  2: {
    label: "Low",
    badgeClass:
      "bg-slate-50 text-slate-600 border-slate-200/80 dark:bg-white/[0.04] dark:text-slate-400 dark:border-white/[0.07]",
  },
  1: {
    label: "Optional",
    badgeClass:
      "bg-slate-50 text-slate-500 border-slate-200/60 dark:bg-white/[0.03] dark:text-slate-500 dark:border-white/[0.06]",
  },
};

export default function DashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const [activeTab, setActiveTab] = useState<DashboardTab>("today");

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [focusStats, setFocusStats] = useState<FocusStats | null>(null);
  const [sessions, setSessions] = useState<FocusSession[]>([]);
  const [habits, setHabits] = useState<HabitWithStats[]>([]);
  const [habitLogs, setHabitLogs] = useState<HabitLog[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);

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
      const [
        summaryData,
        profileData,
        statsData,
        sessionData,
        habitData,
        logData,
        goalData,
      ] = await Promise.all([
        getDashboardSummary(),
        getProfile().catch(() => null),
        getFocusStats().catch(() => null),
        listFocusSessions().catch(() => []),
        listHabits().catch(() => []),
        listHabitLogs().catch(() => []),
        listGoals().catch(() => []),
      ]);
      setSummary(summaryData);
      setProfile(profileData);
      setFocusStats(statsData);
      setSessions(sessionData);
      setHabits(habitData);
      setHabitLogs(logData);
      setGoals(goalData);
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
  const focusTarget = profile?.daily_focus_target_mins ?? 180;
  const todayFocusMins = focusStats?.today_mins ?? 0;
  const focusPct =
    focusTarget > 0
      ? Math.min(100, Math.round((todayFocusMins / focusTarget) * 100))
      : 0;

  const habitsLoggedToday = habits.filter((h) => h.logged_today).length;
  const habitsPct =
    habits.length > 0
      ? Math.round((habitsLoggedToday / habits.length) * 100)
      : 0;

  const allKnownTasks = [
    ...(summary?.todays_priorities ?? []),
    ...(summary?.upcoming_deadlines ?? []),
  ];

  const prioritiesCount = summary?.todays_priorities.length ?? 0;

  return (
    <AppShell
      title={`${getGreeting()}, ${displayName}`}
      subtitle={todayLabel}
      action={
        <button
          type="button"
          onClick={() => setShowQuickAdd(true)}
          className="life-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold"
        >
          <Plus className="h-3.5 w-3.5" />
          Quick Task
        </button>
      }
    >
      {error && (
        <div className="mb-6 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <div className="flex-1">
            <p className="font-medium">{error}</p>
            <p className="mt-1 text-xs opacity-80">
              Ensure the FastAPI backend is running on port 8000.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadDashboard()}
            className="life-btn-ghost px-2.5 py-1 text-xs font-medium"
          >
            Retry
          </button>
        </div>
      )}

      {loading && !summary ? (
        <div className="space-y-5">
          <div className="h-44 animate-pulse rounded-2xl border border-slate-900/[0.06] bg-white/60 dark:border-white/[0.06] dark:bg-white/[0.04]" />
          <div className="h-10 w-80 animate-pulse rounded-2xl bg-slate-200/70 dark:bg-white/[0.04]" />
          <div className="grid gap-5 lg:grid-cols-3">
            <div className="h-64 animate-pulse rounded-2xl border border-slate-900/[0.06] bg-white/60 dark:border-white/[0.06] dark:bg-white/[0.04] lg:col-span-2" />
            <div className="h-64 animate-pulse rounded-2xl border border-slate-900/[0.06] bg-white/60 dark:border-white/[0.06] dark:bg-white/[0.04]" />
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Layer 1: Hero Daily Pulse Strip */}
          <MotionCard index={0} hover={false} className="p-6">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0 lg:w-[320px]">
                <ActivityRings
                  tasksPct={summary?.task_counts.completion_pct ?? 0}
                  tasksLabel={`${summary?.task_counts.done ?? 0}/${summary?.task_counts.total ?? 0}`}
                  focusPct={focusPct}
                  focusLabel={`${todayFocusMins}/${focusTarget}m`}
                  habitsPct={habitsPct}
                  habitsLabel={`${habitsLoggedToday}/${habits.length}`}
                />
              </div>

              <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="life-subcard rounded-2xl p-4">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Tasks Done Today
                  </p>
                  <p className="mt-1.5 text-2xl font-semibold text-slate-900 dark:text-white">
                    <AnimatedNumber value={summary?.task_counts.done ?? 0} />{" "}
                    <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                      / {summary?.task_counts.total ?? 0}
                    </span>
                  </p>
                </div>

                <div className="life-subcard rounded-2xl p-4">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Deep Work Minutes
                  </p>
                  <p className="mt-1.5 text-2xl font-semibold text-sky-600 dark:text-sky-300">
                    <AnimatedNumber value={todayFocusMins} suffix="m" />{" "}
                    <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                      / {focusTarget}m
                    </span>
                  </p>
                </div>

                <div className="life-subcard rounded-2xl p-4">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Habits Logged
                  </p>
                  <p className="mt-1.5 text-2xl font-semibold text-emerald-600 dark:text-emerald-300">
                    <AnimatedNumber value={habitsLoggedToday} />{" "}
                    <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                      / {habits.length}
                    </span>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 lg:flex-col lg:items-stretch">
                <Link
                  href="/focus"
                  className="life-btn-ghost inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium"
                >
                  <Timer className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                  Start Focus
                </Link>
                <Link
                  href="/chat"
                  className="life-btn-ai inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Ask LIFE OS
                </Link>
              </div>
            </div>
          </MotionCard>

          {/* Layer 2: Segmented Layer Navigation */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <LayerTabs
              layoutId="dashboard-tabs"
              activeTab={activeTab}
              onChange={setActiveTab}
              tabs={[
                {
                  id: "today",
                  label: "Today's Flow",
                  icon: ListChecks,
                  count: prioritiesCount,
                },
                { id: "pulse", label: "Visual Pulse", icon: Activity },
                {
                  id: "briefing",
                  label: "Goals & AI Brief",
                  icon: Sparkles,
                  count: summary?.active_goals.length ?? 0,
                },
              ]}
            />
          </div>

          {/* Layer Stage */}
          <LayerStage activeKey={activeTab}>
            {activeTab === "today" && (
              <div className="grid gap-5 lg:grid-cols-3">
                <MotionCard index={1} className="p-6 lg:col-span-2">
                  <div className="mb-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-400 dark:ring-indigo-400/20">
                        <ListChecks className="h-4 w-4" />
                      </span>
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                          Today&apos;s Priorities
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Top active tasks ranked by priority and deadline
                        </p>
                      </div>
                    </div>
                    <Link
                      href="/goals"
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-500 transition hover:bg-slate-900/[0.05] hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.06] dark:hover:text-white"
                    >
                      Manage all <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>

                  {!summary || summary.todays_priorities.length === 0 ? (
                    <div className="life-subcard flex flex-col items-center justify-center rounded-2xl px-6 py-10 text-center">
                      <p className="text-sm font-medium text-slate-900 dark:text-white">
                        Your priority queue is clear
                      </p>
                      <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
                        Add a priority task or ask LIFE OS to draft today&apos;s
                        schedule from your goals.
                      </p>
                      <div className="mt-4 flex gap-2">
                        <button
                          type="button"
                          onClick={() => setShowQuickAdd(true)}
                          className="life-btn-primary inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold"
                        >
                          <Plus className="h-3.5 w-3.5" /> Add Task
                        </button>
                        <Link
                          href="/chat"
                          className="life-btn-ai inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold"
                        >
                          <Sparkles className="h-3.5 w-3.5" /> Plan with AI
                        </Link>
                      </div>
                    </div>
                  ) : (
                    <ul className="space-y-2.5">
                      <AnimatePresence initial={false}>
                        {summary.todays_priorities.map((task) => {
                          const busy = busyTaskId === task.id;
                          const prio =
                            PRIORITY_META[task.priority] ?? PRIORITY_META[3];
                          return (
                            <motion.li
                              key={task.id}
                              layout
                              initial={{ opacity: 0, y: 6 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, x: -12 }}
                              transition={{ duration: 0.2 }}
                              className="life-subcard group flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 transition hover:border-slate-900/15 dark:hover:border-white/[0.16]"
                            >
                              <div className="flex min-w-0 items-start gap-3">
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handleCompleteTask(task)}
                                  title="Mark complete"
                                  className="mt-0.5 text-slate-400 transition hover:text-emerald-600 disabled:opacity-40 dark:text-slate-500 dark:hover:text-emerald-400"
                                >
                                  <CheckCircle2 className="h-4.5 w-4.5" />
                                </button>
                                <div className="min-w-0">
                                  <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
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
                                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                                        <Clock className="h-3 w-3" />
                                        {task.estimated_mins}m
                                      </span>
                                    )}
                                    {task.postpone_count > 0 && (
                                      <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10.5px] font-medium text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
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
                                className="life-btn-ghost shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-medium disabled:opacity-40"
                              >
                                +1d
                              </button>
                            </motion.li>
                          );
                        })}
                      </AnimatePresence>
                    </ul>
                  )}
                </MotionCard>

                {/* Compact Side Column: Focus Status + Deadlines */}
                <div className="space-y-5">
                  <MotionCard index={2} className="p-6">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-600 ring-1 ring-sky-200 dark:bg-sky-500/15 dark:text-sky-400 dark:ring-sky-400/20">
                          <Timer className="h-4 w-4" />
                        </span>
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                          Focus Session
                        </h3>
                      </div>
                      <Link
                        href="/focus"
                        className="text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                      >
                        Open timer
                      </Link>
                    </div>

                    {summary?.active_focus_session ? (
                      <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-400/30 dark:bg-emerald-500/10">
                        <DomainBadge
                          domain={summary.active_focus_session.life_domain}
                        />
                        <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-white">
                          {summary.active_focus_session.subject}
                        </p>
                        <p className="mt-1 text-xs text-emerald-700 dark:text-emerald-300">
                          Target: {summary.active_focus_session.planned_mins} mins
                        </p>
                      </div>
                    ) : (
                      <div className="life-subcard mt-4 rounded-xl p-4">
                        <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
                          Ready for deep work
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                          Start a timed session and log interruptions cleanly.
                        </p>
                        <Link
                          href="/focus"
                          className="life-btn-primary mt-3 inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-[11px] font-semibold"
                        >
                          Start Session <ArrowRight className="h-3 w-3" />
                        </Link>
                      </div>
                    )}
                  </MotionCard>

                  <MotionCard index={3} className="p-6">
                    <div className="mb-4 flex items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600 ring-1 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-400 dark:ring-amber-400/20">
                        <CalendarClock className="h-4 w-4" />
                      </span>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                        Upcoming Deadlines
                      </h3>
                    </div>

                    {!summary || summary.upcoming_deadlines.length === 0 ? (
                      <p className="life-subcard rounded-xl p-4 text-xs text-slate-500 dark:text-slate-400">
                        No deadlines in the next 7 days.
                      </p>
                    ) : (
                      <ul className="space-y-2">
                        {summary.upcoming_deadlines.slice(0, 5).map((task) => {
                          const dl = formatDeadline(task.due_at);
                          return (
                            <li
                              key={task.id}
                              className="life-subcard flex items-center justify-between gap-3 rounded-xl px-3 py-2"
                            >
                              <span className="truncate text-xs font-medium text-slate-800 dark:text-slate-100">
                                {task.title}
                              </span>
                              <span
                                className={`shrink-0 text-[11px] font-medium ${
                                  dl.overdue
                                    ? "text-rose-600 dark:text-rose-400"
                                    : "text-slate-500 dark:text-slate-400"
                                }`}
                              >
                                {dl.label}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </MotionCard>
                </div>
              </div>
            )}

            {activeTab === "pulse" && (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                <MotionCard index={0} className="p-6">
                  <div className="mb-2 flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                        7-Day Focus Trend
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Deep-work minutes per day
                      </p>
                    </div>
                    <Link
                      href="/focus"
                      className="text-xs font-medium text-sky-600 hover:text-sky-700 dark:text-sky-400 dark:hover:text-sky-300"
                    >
                      Timer
                    </Link>
                  </div>
                  <WeeklyFocusChart
                    sessions={sessions}
                    targetMins={focusTarget}
                  />
                </MotionCard>

                <MotionCard index={1} className="p-6">
                  <div className="mb-1 flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                        6-Domain Balance
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Momentum across all life areas
                      </p>
                    </div>
                    <Link
                      href="/goals"
                      className="text-xs font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300"
                    >
                      Goals
                    </Link>
                  </div>
                  <SixDomainRadar
                    goals={goals}
                    tasks={allKnownTasks}
                    sessions={sessions}
                    habits={habits}
                  />
                </MotionCard>

                <MotionCard
                  index={2}
                  className="p-6 md:col-span-2 lg:col-span-1"
                >
                  <div className="mb-4 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-400 dark:ring-emerald-400/20">
                        <Flame className="h-4 w-4" />
                      </span>
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                          Habit Consistency
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Last 28 days
                        </p>
                      </div>
                    </div>
                    <Link
                      href="/habits"
                      className="text-xs font-medium text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 dark:hover:text-emerald-300"
                    >
                      Log
                    </Link>
                  </div>
                  <HabitHeatmap logs={habitLogs} />
                </MotionCard>
              </div>
            )}

            {activeTab === "briefing" && (
              <div className="grid gap-5 lg:grid-cols-2">
                <MotionCard index={0} className="p-6">
                  <div className="mb-4 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-violet-50 text-violet-600 ring-1 ring-violet-200 dark:bg-violet-500/15 dark:text-violet-400 dark:ring-violet-400/20">
                        <Target className="h-4 w-4" />
                      </span>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                        Active Goals
                      </h3>
                    </div>
                    <Link
                      href="/goals"
                      className="text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                    >
                      All goals
                    </Link>
                  </div>

                  {!summary || summary.active_goals.length === 0 ? (
                    <div className="life-subcard rounded-xl p-4">
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Define your semester, AI/ML, fitness, and spiritual
                        goals.
                      </p>
                      <Link
                        href="/goals"
                        className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-indigo-600 underline underline-offset-4 dark:text-indigo-300"
                      >
                        Add your first goal
                      </Link>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {summary.active_goals.slice(0, 5).map((goal) => {
                        const meta =
                          LIFE_DOMAIN_META[goal.life_domain] ??
                          LIFE_DOMAIN_META.productivity;
                        return (
                          <div key={goal.id}>
                            <div className="flex items-center justify-between gap-2">
                              <p className="truncate text-xs font-medium text-slate-800 dark:text-slate-100">
                                {goal.title}
                              </p>
                              <span className="shrink-0 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                                {goal.progress_pct}%
                              </span>
                            </div>
                            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-200/80 dark:bg-white/[0.08]">
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: `${goal.progress_pct}%` }}
                                transition={{
                                  duration: 0.7,
                                  ease: [0.22, 1, 0.36, 1],
                                }}
                                className="h-full rounded-full"
                                style={{
                                  backgroundColor: meta.color,
                                  boxShadow: `0 0 10px ${meta.color}55`,
                                }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </MotionCard>

                <MotionCard
                  index={1}
                  className="border-indigo-200/80 bg-gradient-to-br from-indigo-50/90 via-white/90 to-violet-50/80 p-6 dark:border-indigo-400/25 dark:from-indigo-500/[0.14] dark:via-[#162036]/90 dark:to-violet-500/[0.12]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600 ring-1 ring-indigo-200 dark:bg-indigo-500/20 dark:text-indigo-300 dark:ring-indigo-400/30">
                        <Sparkles className="h-4 w-4" />
                      </span>
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                          AI Intelligence &amp; Briefings
                        </h3>
                        <p className="text-xs text-slate-600 dark:text-slate-300">
                          Morning plans, observations &amp; weekly reviews
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Link
                        href="/analytics"
                        className="life-btn-ghost px-3 py-1.5 text-xs font-medium"
                      >
                        Analytics
                      </Link>
                      <Link
                        href="/chat"
                        className="life-btn-ai px-3.5 py-1.5 text-xs font-semibold"
                      >
                        Open Chat
                      </Link>
                    </div>
                  </div>

                  {summary?.latest_briefing ? (
                    <div className="life-subcard mt-4 rounded-xl p-4">
                      <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-200">
                        {summary.latest_briefing.title} ·{" "}
                        {summary.latest_briefing.briefing_date}
                      </p>
                      <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                        {summary.latest_briefing.content_markdown}
                      </p>
                    </div>
                  ) : (
                    <p className="life-subcard mt-4 rounded-xl p-4 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      No briefings generated yet. Visit{" "}
                      <Link
                        href="/analytics"
                        className="font-medium text-indigo-600 underline underline-offset-4 dark:text-indigo-300"
                      >
                        Weekly Analytics
                      </Link>{" "}
                      to trigger your first Morning Briefing or Weekly Review.
                    </p>
                  )}
                </MotionCard>
              </div>
            )}
          </LayerStage>
        </div>
      )}

      {/* Quick Task Slide-Over Drawer */}
      <SlideOverDrawer
        open={showQuickAdd}
        onClose={() => setShowQuickAdd(false)}
        title="Add Quick Task"
        subtitle="Drop a concrete task directly into your priority flow."
      >
        <form onSubmit={handleQuickAdd} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Task Title
            </label>
            <input
              type="text"
              required
              autoFocus
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              placeholder="What needs to move forward?"
              className="life-input w-full px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Life Domain
              </label>
              <select
                value={quickDomain}
                onChange={(e) => setQuickDomain(e.target.value as LifeDomain)}
                className="life-input w-full px-3 py-2 text-sm"
              >
                {LIFE_DOMAINS.map((d) => (
                  <option key={d} value={d}>
                    {LIFE_DOMAIN_META[d].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Priority
              </label>
              <select
                value={quickPriority}
                onChange={(e) => setQuickPriority(Number(e.target.value))}
                className="life-input w-full px-3 py-2 text-sm"
              >
                <option value={5}>Critical</option>
                <option value={4}>High</option>
                <option value={3}>Normal</option>
                <option value={2}>Low</option>
                <option value={1}>Optional</option>
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Estimated Minutes
              </label>
              <input
                type="number"
                min={5}
                max={480}
                value={quickMins}
                onChange={(e) => setQuickMins(e.target.value)}
                className="life-input w-full px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Optional Deadline
              </label>
              <input
                type="datetime-local"
                value={quickDue}
                onChange={(e) => setQuickDue(e.target.value)}
                className="life-input w-full px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setShowQuickAdd(false)}
              className="life-btn-ghost flex-1 px-4 py-2.5 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingTask}
              className="life-btn-primary flex-1 px-4 py-2.5 text-xs font-semibold disabled:opacity-50"
            >
              {savingTask ? "Saving..." : "Save Task"}
            </button>
          </div>
        </form>
      </SlideOverDrawer>
    </AppShell>
  );
}
