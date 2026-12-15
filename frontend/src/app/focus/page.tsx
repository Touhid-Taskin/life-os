"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Play,
  Square,
  Timer,
  XCircle,
} from "lucide-react";

import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import { DomainBadge } from "@/components/DomainBadge";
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

const PRESET_MINS = [25, 45, 60, 90];

function formatElapsed(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export default function FocusPage() {
  const { user, loading: authLoading } = useAuth();
  const [stats, setStats] = useState<FocusStats | null>(null);
  const [sessions, setSessions] = useState<FocusSession[]>([]);
  const [pendingTasks, setPendingTasks] = useState<Task[]>([]);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  // Start session form
  const [subject, setSubject] = useState("");
  const [domain, setDomain] = useState<LifeDomain>("academics");
  const [plannedMins, setPlannedMins] = useState(45);
  const [selectedTaskId, setSelectedTaskId] = useState("");

  // Active session end controls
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

  // Refresh-safe timer derived from server started_at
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

  return (
    <AppShell
      title="Focus Tracker"
      subtitle="Deep-work session timer, interruption tracking, and weekly focus volume"
    >
      {error && (
        <div className="mb-5 flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* 7-Day Stats Strip */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#1C1917]/8 bg-white p-5 shadow-[0_1px_2px_rgba(28,25,23,0.04)]">
          <p className="text-xs text-[#78716C]">Today Deep Work</p>
          <p className="mt-1 text-2xl font-semibold text-[#1C1917]">
            {stats?.today_mins ?? 0} mins
          </p>
        </div>
        <div className="rounded-2xl border border-[#1C1917]/8 bg-white p-5 shadow-[0_1px_2px_rgba(28,25,23,0.04)]">
          <p className="text-xs text-[#78716C]">Last 7 Days</p>
          <p className="mt-1 text-2xl font-semibold text-[#1C1917]">
            {stats?.week_mins ?? 0} mins
          </p>
        </div>
        <div className="rounded-2xl border border-[#1C1917]/8 bg-white p-5 shadow-[0_1px_2px_rgba(28,25,23,0.04)]">
          <p className="text-xs text-[#78716C]">Sessions (7d)</p>
          <p className="mt-1 text-2xl font-semibold text-[#1C1917]">
            {stats?.sessions_completed_7d ?? 0}{" "}
            <span className="text-xs font-normal text-[#78716C]">
              done · {stats?.sessions_abandoned_7d ?? 0} abandoned
            </span>
          </p>
        </div>
        <div className="rounded-2xl border border-[#1C1917]/8 bg-white p-5 shadow-[0_1px_2px_rgba(28,25,23,0.04)]">
          <p className="text-xs text-[#78716C]">Interruptions (7d)</p>
          <p className="mt-1 text-2xl font-semibold text-[#1C1917]">
            {stats?.total_interruptions_7d ?? 0}{" "}
            <span className="text-xs font-normal text-[#78716C]">
              avg {stats?.avg_session_mins_7d ?? 0}m/session
            </span>
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        {/* Timer / Start Card (3 cols) */}
        <section className="rounded-2xl border border-[#1C1917]/8 bg-white p-6 shadow-[0_1px_2px_rgba(28,25,23,0.04)] lg:col-span-3">
          {activeSession ? (
            <div>
              <div className="flex items-center justify-between gap-2">
                <DomainBadge domain={activeSession.life_domain} />
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-600" />
                  Session Active
                </span>
              </div>

              <h3 className="mt-4 text-xl font-semibold text-[#1C1917]">
                {activeSession.subject}
              </h3>

              <div className="mt-6 rounded-2xl bg-[#FAF9F6] p-6 text-center">
                <p className="font-mono text-5xl font-semibold tracking-tight text-[#1C1917]">
                  {formatElapsed(elapsedSeconds)}
                </p>
                <p className="mt-2 text-xs text-[#78716C]">
                  Target: {activeSession.planned_mins} minutes
                </p>
                <div className="mt-4 h-2 overflow-hidden rounded-full bg-[#E7E5E4]">
                  <div
                    className="h-full rounded-full bg-[#1C1917] transition-all duration-500"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#44403C]">
                    Interruptions
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setInterruptions((c) => c + 1)}
                      className="rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3 py-2 text-xs font-medium text-[#1C1917] hover:bg-stone-100"
                    >
                      +1 Interruption ({interruptions})
                    </button>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#44403C]">
                    Focus Quality (1–5)
                  </label>
                  <div className="flex gap-1.5">
                    {[1, 2, 3, 4, 5].map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => setQualityRating(q)}
                        className={`h-8 w-8 rounded-lg border text-xs font-medium transition ${
                          qualityRating === q
                            ? "border-[#1C1917] bg-[#1C1917] text-white"
                            : "border-[#1C1917]/12 bg-[#FAF9F6] text-[#57534E]"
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
                  className="w-full rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3.5 py-2 text-xs text-[#1C1917] outline-none focus:border-[#1C1917]"
                />
              </div>

              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleEnd("completed")}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#1C1917] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#292524] disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Complete Session
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleEnd("abandoned")}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#1C1917]/12 bg-white px-4 py-2.5 text-sm font-medium text-[#57534E] transition hover:bg-stone-100 disabled:opacity-50"
                >
                  <Square className="h-3.5 w-3.5" />
                  Abandon
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleStart} className="space-y-4">
              <div className="flex items-center gap-2">
                <Timer className="h-4 w-4 text-[#78716C]" />
                <h3 className="text-sm font-semibold text-[#1C1917]">
                  Start a Deep-Work Session
                </h3>
              </div>

              {pendingTasks.length > 0 && (
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#44403C]">
                    Link Pending Task (optional)
                  </label>
                  <select
                    value={selectedTaskId}
                    onChange={(e) => handleSelectTask(e.target.value)}
                    className="w-full rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3 py-2 text-sm outline-none focus:border-[#1C1917]"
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
                <label className="mb-1.5 block text-xs font-medium text-[#44403C]">
                  Subject
                </label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g., Implement Transformer attention block"
                  className="w-full rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3.5 py-2.5 text-sm outline-none focus:border-[#1C1917]"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#44403C]">
                    Life Domain
                  </label>
                  <select
                    value={domain}
                    onChange={(e) => setDomain(e.target.value as LifeDomain)}
                    className="w-full rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3 py-2 text-sm outline-none"
                  >
                    {LIFE_DOMAINS.map((d) => (
                      <option key={d} value={d}>
                        {LIFE_DOMAIN_META[d].label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#44403C]">
                    Duration (minutes)
                  </label>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {PRESET_MINS.map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setPlannedMins(m)}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                          plannedMins === m
                            ? "border-[#1C1917] bg-[#1C1917] text-white"
                            : "border-[#1C1917]/12 bg-[#FAF9F6] text-[#57534E]"
                        }`}
                      >
                        {m}m
                      </button>
                    ))}
                    <input
                      type="number"
                      min={5}
                      max={480}
                      value={plannedMins}
                      onChange={(e) => setPlannedMins(Number(e.target.value))}
                      className="w-16 rounded-lg border border-[#1C1917]/12 bg-[#FAF9F6] px-2 py-1.5 text-xs"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || loading}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#1C1917] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#292524] disabled:opacity-50"
              >
                <Play className="h-4 w-4" />
                {submitting ? "Starting..." : "Start Focus Session"}
              </button>
            </form>
          )}
        </section>

        {/* Recent Sessions History (2 cols) */}
        <section className="rounded-2xl border border-[#1C1917]/8 bg-white p-6 shadow-[0_1px_2px_rgba(28,25,23,0.04)] lg:col-span-2">
          <h3 className="text-sm font-semibold text-[#1C1917]">
            Recent Focus Sessions
          </h3>
          <div className="mt-4 space-y-2.5">
            {loading ? (
              <p className="text-xs text-[#78716C]">Loading sessions...</p>
            ) : sessions.length === 0 ? (
              <p className="rounded-xl bg-[#FAF9F6] p-4 text-xs text-[#78716C]">
                No focus sessions recorded yet.
              </p>
            ) : (
              sessions.slice(0, 10).map((s) => (
                <div
                  key={s.id}
                  className="rounded-xl border border-[#1C1917]/8 bg-[#FAF9F6] p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="truncate text-xs font-semibold text-[#1C1917]">
                      {s.subject}
                    </p>
                    {s.status === "abandoned" ? (
                      <XCircle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                    ) : s.status === "completed" ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    ) : null}
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <DomainBadge domain={s.life_domain} />
                    <span className="text-[11px] text-[#78716C]">
                      {s.actual_mins ?? s.planned_mins}m
                    </span>
                    {s.interruptions_count > 0 && (
                      <span className="text-[11px] text-amber-700">
                        {s.interruptions_count} int.
                      </span>
                    )}
                    {s.quality_rating && (
                      <span className="text-[11px] text-[#78716C]">
                        Q:{s.quality_rating}/5
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
