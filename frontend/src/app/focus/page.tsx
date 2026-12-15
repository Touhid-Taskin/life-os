"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Play,
  Square,
  Timer,
  XCircle,
} from "lucide-react";

import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import { DomainBadge } from "@/components/DomainBadge";
import { WeeklyFocusChart } from "@/components/charts/LifeCharts";
import {
  AnimatedNumber,
  LayerStage,
  LayerTabs,
  MotionCard,
  SPRING_SNAPPY,
} from "@/components/motion/LifeMotion";
import {
  endFocusSession,
  getFocusStats,
  listFocusSessions,
  listTasks,
  startFocusSession,
} from "@/lib/api";
import {
  LIFE_DOMAINS,
  LIFE_DOMAIN_META,
  type FocusSession,
  type FocusStats,
  type LifeDomain,
  type Task,
} from "@/types/api";

type FocusTab = "timer" | "history";

const PRESET_MINS = [25, 45, 60, 90];

function formatElapsed(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export default function FocusPage() {
  const { user, loading: authLoading } = useAuth();
  const [activeTab, setActiveTab] = useState<FocusTab>("timer");

  const [stats, setStats] = useState<FocusStats | null>(null);
  const [sessions, setSessions] = useState<FocusSession[]>([]);
  const [pendingTasks, setPendingTasks] = useState<Task[]>([]);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const [subject, setSubject] = useState("");
  const [domain, setDomain] = useState<LifeDomain>("academics");
  const [plannedMins, setPlannedMins] = useState(45);
  const [selectedTaskId, setSelectedTaskId] = useState("");

  const [interruptions, setInterruptions] = useState(0);
  const [interruptionNotes, setInterruptionNotes] = useState("");
  const [qualityRating, setQualityRating] = useState<number>(4);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [statsData, sessionList, todo, inProg] = await Promise.all([
        getFocusStats(),
        listFocusSessions(),
        listTasks({ status: "todo" }),
        listTasks({ status: "in_progress" }),
      ]);
      setStats(statsData);
      setSessions(sessionList);
      setPendingTasks([...inProg, ...todo]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load focus tracker."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading && user) {
      void loadData();
    }
  }, [authLoading, loadData, user]);

  const activeSession = stats?.active_session ?? null;
  useEffect(() => {
    if (!activeSession) {
      setElapsedSeconds(0);
      return;
    }

    const startMs = new Date(activeSession.started_at).getTime();
    const updateTick = () => {
      setElapsedSeconds(Math.max(0, Math.floor((Date.now() - startMs) / 1000)));
    };
    updateTick();
    const id = window.setInterval(updateTick, 1000);
    return () => window.clearInterval(id);
  }, [activeSession]);

  function handleSelectTask(taskId: string) {
    setSelectedTaskId(taskId);
    const task = pendingTasks.find((t) => t.id === taskId);
    if (task) {
      setSubject(task.title);
      setDomain(task.life_domain);
      if (task.estimated_mins) {
        setPlannedMins(Math.min(480, Math.max(5, task.estimated_mins)));
      }
    }
  }

  async function handleStart(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!subject.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      await startFocusSession({
        subject: subject.trim(),
        life_domain: domain,
        planned_mins: Number(plannedMins),
        task_id: selectedTaskId || null,
      });
      setSubject("");
      setSelectedTaskId("");
      setInterruptions(0);
      setInterruptionNotes("");
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to start focus session."
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleEnd(endStatus: "completed" | "abandoned") {
    if (!activeSession) return;
    setSubmitting(true);
    setError(null);
    try {
      await endFocusSession(activeSession.id, {
        status: endStatus,
        interruptions_count: interruptions,
        interruption_notes: interruptionNotes.trim() || null,
        quality_rating: endStatus === "completed" ? qualityRating : null,
      });
      setInterruptions(0);
      setInterruptionNotes("");
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to end focus session."
      );
    } finally {
      setSubmitting(false);
    }
  }

  const targetSeconds = activeSession ? activeSession.planned_mins * 60 : 1;
  const progressPct = Math.min(
    100,
    Math.round((elapsedSeconds / targetSeconds) * 100)
  );

  const ringRadius = 74;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc - (progressPct / 100) * ringCirc;

  return (
    <AppShell
      title="Focus Tracker"
      subtitle="Deep-work session timer, interruption tracking, and weekly focus volume"
    >
      {error && (
        <div className="mb-5 flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Layer 1: Compact 4-Stat Strip */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MotionCard index={0} className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Today Deep Work
          </p>
          <p className="mt-1 text-2xl font-semibold text-slate-900 dark:text-white">
            <AnimatedNumber value={stats?.today_mins ?? 0} suffix=" mins" />
          </p>
        </MotionCard>
        <MotionCard index={1} className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Last 7 Days
          </p>
          <p className="mt-1 text-2xl font-semibold text-sky-600 dark:text-sky-300">
            <AnimatedNumber value={stats?.week_mins ?? 0} suffix=" mins" />
          </p>
        </MotionCard>
        <MotionCard index={2} className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Sessions (7d)
          </p>
          <p className="mt-1 text-2xl font-semibold text-slate-900 dark:text-white">
            <AnimatedNumber value={stats?.sessions_completed_7d ?? 0} />{" "}
            <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
              done · {stats?.sessions_abandoned_7d ?? 0} abandoned
            </span>
          </p>
        </MotionCard>
        <MotionCard index={3} className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Interruptions (7d)
          </p>
          <p className="mt-1 text-2xl font-semibold text-slate-900 dark:text-white">
            <AnimatedNumber value={stats?.total_interruptions_7d ?? 0} />{" "}
            <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
              avg {stats?.avg_session_mins_7d ?? 0}m/session
            </span>
          </p>
        </MotionCard>
      </div>

      {/* Layer 2: Segmented Switcher */}
      <div className="mb-6">
        <LayerTabs
          layoutId="focus-tabs"
          activeTab={activeTab}
          onChange={setActiveTab}
          tabs={[
            { id: "timer", label: "Focus Timer", icon: Timer },
            {
              id: "history",
              label: "Volume & History",
              icon: BarChart3,
              count: sessions.length,
            },
          ]}
        />
      </div>

      <LayerStage activeKey={activeTab}>
        {activeTab === "timer" && (
          <div className="mx-auto max-w-2xl">
            <MotionCard
              index={0}
              hover={false}
              className={`p-6 sm:p-8 ${
                activeSession
                  ? "border-emerald-300 shadow-[0_0_40px_-18px_rgba(16,185,129,0.35)] dark:border-emerald-400/30"
                  : ""
              }`}
            >
              <AnimatePresence mode="wait">
                {activeSession ? (
                  <motion.div
                    key="active-timer"
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.98 }}
                    transition={{ duration: 0.25 }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <DomainBadge domain={activeSession.life_domain} />
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-300">
                        <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500 dark:bg-emerald-400" />
                        Session Active
                      </span>
                    </div>

                    <h3 className="mt-4 text-center text-xl font-semibold text-slate-900 dark:text-white">
                      {activeSession.subject}
                    </h3>

                    {/* Animated Circular SVG Countdown Ring */}
                    <div className="relative mx-auto my-6 flex h-48 w-48 items-center justify-center">
                      <svg
                        viewBox="0 0 180 180"
                        className="h-48 w-48 -rotate-90"
                      >
                        <circle
                          cx="90"
                          cy="90"
                          r={ringRadius}
                          fill="none"
                          stroke="var(--chart-grid)"
                          strokeWidth="10"
                        />
                        <motion.circle
                          cx="90"
                          cy="90"
                          r={ringRadius}
                          fill="none"
                          stroke="url(#focusRingGrad)"
                          strokeWidth="10"
                          strokeLinecap="round"
                          strokeDasharray={ringCirc}
                          animate={{ strokeDashoffset: ringOffset }}
                          transition={{ duration: 0.5, ease: "easeOut" }}
                          style={{
                            filter: "drop-shadow(0 0 8px rgba(14,165,233,0.4))",
                          }}
                        />
                        <defs>
                          <linearGradient
                            id="focusRingGrad"
                            x1="0"
                            y1="0"
                            x2="1"
                            y2="1"
                          >
                            <stop offset="0%" stopColor="#10B981" />
                            <stop offset="100%" stopColor="#0EA5E9" />
                          </linearGradient>
                        </defs>
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <p className="font-mono text-4xl font-semibold tracking-tight text-slate-900 dark:text-white">
                          {formatElapsed(elapsedSeconds)}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                          of {activeSession.planned_mins}m goal
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                          Interruptions
                        </label>
                        <button
                          type="button"
                          onClick={() => setInterruptions((c) => c + 1)}
                          className="life-btn-ghost w-full px-3 py-2 text-xs font-medium"
                        >
                          +1 Interruption ({interruptions})
                        </button>
                      </div>

                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                          Focus Quality (1–5)
                        </label>
                        <div className="flex gap-1.5">
                          {[1, 2, 3, 4, 5].map((q) => (
                            <button
                              key={q}
                              type="button"
                              onClick={() => setQualityRating(q)}
                              className={`h-8 flex-1 rounded-lg border text-xs font-semibold transition ${
                                qualityRating === q
                                  ? "border-slate-900 bg-slate-900 text-white dark:border-white/25 dark:bg-white dark:text-slate-900"
                                  : "border-slate-900/10 bg-white/60 text-slate-600 dark:border-white/[0.1] dark:bg-white/[0.04] dark:text-slate-400"
                              }`}
                            >
                              {q}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="mt-4">
                      <input
                        type="text"
                        value={interruptionNotes}
                        onChange={(e) => setInterruptionNotes(e.target.value)}
                        placeholder="Optional: what broke your focus?"
                        className="life-input w-full px-3.5 py-2 text-xs"
                      />
                    </div>

                    <div className="mt-6 flex flex-wrap gap-3">
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => void handleEnd("completed")}
                        className="life-btn-primary inline-flex flex-1 items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Complete Session
                      </button>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => void handleEnd("abandoned")}
                        className="life-btn-ghost inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-medium disabled:opacity-50"
                      >
                        <Square className="h-3.5 w-3.5" />
                        Abandon
                      </button>
                    </div>
                  </motion.div>
                ) : (
                  <motion.form
                    key="start-form"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    onSubmit={handleStart}
                    className="space-y-4"
                  >
                    <div className="flex items-center gap-2">
                      <Timer className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                        Start a Deep-Work Session
                      </h3>
                    </div>

                    {pendingTasks.length > 0 && (
                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                          Link Pending Task (optional)
                        </label>
                        <select
                          value={selectedTaskId}
                          onChange={(e) => handleSelectTask(e.target.value)}
                          className="life-input w-full px-3 py-2 text-sm"
                        >
                          <option value="">Custom focus subject</option>
                          {pendingTasks.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.title}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Subject
                      </label>
                      <input
                        type="text"
                        required
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        placeholder="e.g., Implement Transformer attention block"
                        className="life-input w-full px-3.5 py-2.5 text-sm"
                      />
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                          Life Domain
                        </label>
                        <select
                          value={domain}
                          onChange={(e) =>
                            setDomain(e.target.value as LifeDomain)
                          }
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
                          Duration (minutes)
                        </label>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {PRESET_MINS.map((m) => {
                            const active = plannedMins === m;
                            return (
                              <button
                                key={m}
                                type="button"
                                onClick={() => setPlannedMins(m)}
                                className={`relative rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                                  active
                                    ? "border-transparent text-white dark:text-slate-900"
                                    : "border-slate-900/10 bg-white/60 text-slate-700 dark:border-white/[0.1] dark:bg-white/[0.04] dark:text-slate-300"
                                }`}
                              >
                                {active && (
                                  <motion.span
                                    layoutId="focus-preset"
                                    transition={SPRING_SNAPPY}
                                    className="absolute inset-0 rounded-lg bg-slate-900 dark:bg-white"
                                  />
                                )}
                                <span className="relative z-10">{m}m</span>
                              </button>
                            );
                          })}
                          <input
                            type="number"
                            min={5}
                            max={480}
                            value={plannedMins}
                            onChange={(e) =>
                              setPlannedMins(Number(e.target.value))
                            }
                            className="life-input w-16 px-2 py-1.5 text-xs"
                          />
                        </div>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting || loading}
                      className="life-btn-primary inline-flex w-full items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold disabled:opacity-50"
                    >
                      <Play className="h-4 w-4" />
                      {submitting ? "Starting..." : "Start Focus Session"}
                    </button>
                  </motion.form>
                )}
              </AnimatePresence>
            </MotionCard>
          </div>
        )}

        {activeTab === "history" && (
          <div className="grid gap-6 lg:grid-cols-2">
            <MotionCard index={0} className="p-6">
              <h3 className="mb-2 text-sm font-semibold text-slate-900 dark:text-white">
                7-Day Focus Volume
              </h3>
              <WeeklyFocusChart sessions={sessions} />
            </MotionCard>

            <MotionCard index={1} className="p-6">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Recent Focus Sessions
              </h3>
              <div className="mt-4 space-y-2.5">
                {loading ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Loading sessions...
                  </p>
                ) : sessions.length === 0 ? (
                  <p className="life-subcard rounded-xl p-4 text-xs text-slate-500 dark:text-slate-400">
                    No focus sessions recorded yet.
                  </p>
                ) : (
                  sessions.slice(0, 10).map((s) => (
                    <div key={s.id} className="life-subcard rounded-xl p-3">
                      <div className="flex items-start justify-between gap-2">
                        <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                          {s.subject}
                        </p>
                        {s.status === "abandoned" ? (
                          <XCircle className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                        ) : s.status === "completed" ? (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        ) : null}
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2">
                        <DomainBadge domain={s.life_domain} />
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          {s.actual_mins ?? s.planned_mins}m
                        </span>
                        {s.interruptions_count > 0 && (
                          <span className="text-[11px] text-amber-700 dark:text-amber-300">
                            {s.interruptions_count} int.
                          </span>
                        )}
                        {s.quality_rating && (
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            Q:{s.quality_rating}/5
                          </span>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </MotionCard>
          </div>
        )}
      </LayerStage>
    </AppShell>
  );
}
