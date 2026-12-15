"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  Beaker,
  Check,
  Lightbulb,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from "lucide-react";

import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import { DomainBadge } from "@/components/DomainBadge";
import { HabitHeatmap, WeeklyFocusChart } from "@/components/charts/LifeCharts";
import {
  getActivityHistory,
  getWeeklyAnalytics,
  listBriefings,
  listFocusSessions,
  listHabitLogs,
  markBriefingRead,
  triggerBriefing,
} from "@/lib/api";
import type {
  ActivityHistory,
  Briefing,
  BriefingType,
  FocusSession,
  HabitLog,
  LifeDomain,
  WeeklyAnalytics,
} from "@/types/api";

export default function AnalyticsPage() {
  const { user, loading: authLoading } = useAuth();
  const [weekly, setWeekly] = useState<WeeklyAnalytics | null>(null);
  const [activity, setActivity] = useState<ActivityHistory | null>(null);
  const [briefings, setBriefings] = useState<Briefing[]>([]);
  const [sessions, setSessions] = useState<FocusSession[]>([]);
  const [habitLogs, setHabitLogs] = useState<HabitLog[]>([]);

  const [loading, setLoading] = useState(true);
  const [triggering, setTriggering] = useState<BriefingType | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [weeklyData, activityData, briefingList, sessionList, logList] =
        await Promise.all([
          getWeeklyAnalytics(7),
          getActivityHistory(14),
          listBriefings(),
          listFocusSessions().catch(() => [] as FocusSession[]),
          listHabitLogs().catch(() => [] as HabitLog[]),
        ]);
      setWeekly(weeklyData);
      setActivity(activityData);
      setBriefings(briefingList);
      setSessions(sessionList);
      setHabitLogs(logList);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load analytics."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading && user) {
      void loadAnalytics();
    }
  }, [authLoading, loadAnalytics, user]);

  async function handleTrigger(type: BriefingType) {
    setTriggering(type);
    setError(null);
    try {
      await triggerBriefing(type);
      await loadAnalytics();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : `Failed to run ${type} workflow.`
      );
    } finally {
      setTriggering(null);
    }
  }

  return (
    <AppShell
      title="Weekly Analytics & Briefings"
      subtitle="Behavioral intelligence separating observed facts from hypotheses, visual trends, and automated briefings"
    >
      {error && (
        <div className="mb-5 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* 4-Card KPI Strip */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="life-card p-5">
          <p className="text-xs text-zinc-400">Tasks Completed (7d)</p>
          <p className="mt-1.5 text-2xl font-semibold text-white">
            {weekly?.tasks_completed_7d ?? 0}{" "}
            <span className="text-xs font-normal text-zinc-400">
              · {weekly?.tasks_pending ?? 0} pending
            </span>
          </p>
        </div>

        <div className="life-card p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs text-zinc-400">Deep Work (7d)</p>
            {weekly?.focus_delta_pct !== null &&
              weekly?.focus_delta_pct !== undefined && (
                <span
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                    weekly.focus_delta_pct >= 0
                      ? "border-emerald-400/25 bg-emerald-500/15 text-emerald-300"
                      : "border-amber-400/25 bg-amber-500/15 text-amber-300"
                  }`}
                >
                  {weekly.focus_delta_pct >= 0 ? "+" : ""}
                  {weekly.focus_delta_pct}%
                </span>
              )}
          </div>
          <p className="mt-1.5 text-2xl font-semibold text-white">
            {weekly?.focus_mins_7d ?? 0} mins{" "}
            <span className="text-xs font-normal text-zinc-400">
              · {weekly?.focus_interruptions_7d ?? 0} int.
            </span>
          </p>
        </div>

        <div className="life-card p-5">
          <p className="text-xs text-zinc-400">Morning Consistency</p>
          <p className="mt-1.5 text-2xl font-semibold text-white">
            {weekly?.morning_routine_consistency_pct !== null &&
            weekly?.morning_routine_consistency_pct !== undefined
              ? `${weekly.morning_routine_consistency_pct}%`
              : "N/A"}
          </p>
        </div>

        <div className="life-card p-5">
          <p className="text-xs text-zinc-400">Reflections (7d)</p>
          <p className="mt-1.5 text-2xl font-semibold text-white">
            {weekly?.reflections_logged_7d ?? 0}{" "}
            <span className="text-xs font-normal text-zinc-400">
              {weekly?.avg_mood_7d ? `· avg mood ${weekly.avg_mood_7d}/5` : ""}
            </span>
          </p>
        </div>
      </div>

      {/* Visual Telemetry Charts */}
      <div className="mb-6 grid gap-5 lg:grid-cols-2">
        <section className="life-card p-6">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-white">
                Weekly Deep Work Distribution
              </h3>
              <p className="text-[11px] text-zinc-400">
                Daily focus minutes across the last 7 days
              </p>
            </div>
          </div>
          <WeeklyFocusChart sessions={sessions} />
        </section>

        <section className="life-card p-6">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-white">
                10-Week Habit Consistency
              </h3>
              <p className="text-[11px] text-zinc-400">
                Daily check-in density across all tracked routines
              </p>
            </div>
          </div>
          <HabitHeatmap logs={habitLogs} />
        </section>
      </div>

      {/* Behavioural Intelligence: Facts vs Hypotheses vs Experiments */}
      <div className="mb-6 grid gap-5 lg:grid-cols-3">
        <section className="life-card p-6">
          <div className="mb-2 flex items-center gap-2">
            <Activity className="h-4 w-4 text-sky-300" />
            <h3 className="text-sm font-semibold text-white">Observed Facts</h3>
          </div>
          <p className="mb-3 text-[11px] text-zinc-400">
            Computed deterministically from your logged activity.
          </p>
          {loading && !weekly ? (
            <p className="text-xs text-zinc-400">Analyzing...</p>
          ) : (
            <ul className="space-y-2">
              {weekly?.observed_facts.map((fact, idx) => (
                <li
                  key={`${fact.category}-${idx}`}
                  className="rounded-xl border border-white/[0.06] bg-white/[0.025] p-3 text-xs leading-relaxed text-zinc-200"
                >
                  {fact.statement}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="life-card p-6">
          <div className="mb-2 flex items-center gap-2">
            <Lightbulb className="h-4 w-4 text-amber-300" />
            <h3 className="text-sm font-semibold text-white">
              Tentative Hypotheses
            </h3>
          </div>
          <p className="mb-3 text-[11px] text-zinc-400">
            Testable interpretations — not proven truths.
          </p>
          <div className="space-y-2.5">
            {weekly?.hypotheses.map((hyp, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-amber-400/20 bg-amber-500/[0.07] p-3"
              >
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-amber-300">
                    Hypothesis
                  </span>
                  <span className="text-[10px] font-medium text-amber-200">
                    {Math.round(hyp.confidence * 100)}% conf.
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-zinc-200">
                  {hyp.statement}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="life-card p-6">
          <div className="mb-2 flex items-center gap-2">
            <Beaker className="h-4 w-4 text-emerald-300" />
            <h3 className="text-sm font-semibold text-white">
              7-Day Experiments
            </h3>
          </div>
          <p className="mb-3 text-[11px] text-zinc-400">
            Practical interventions to test next week.
          </p>
          <div className="space-y-2.5">
            {weekly?.recommended_experiments.map((exp, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-emerald-400/20 bg-emerald-500/[0.07] p-3.5"
              >
                <p className="text-xs font-semibold text-white">{exp.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-zinc-300">
                  {exp.action}
                </p>
                <p className="mt-2 text-[11px] font-medium text-emerald-300">
                  Track: {exp.metric_to_track} ({exp.duration_days}d)
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Postponed Tasks & Habit Trajectory */}
      <div className="mb-6 grid gap-5 lg:grid-cols-2">
        <section className="life-card p-6">
          <h3 className="text-sm font-semibold text-white">
            Repeatedly Postponed Tasks (2+ times)
          </h3>
          {!weekly || weekly.repeatedly_postponed_tasks.length === 0 ? (
            <p className="mt-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-xs text-zinc-400">
              No repeatedly postponed tasks detected.
            </p>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {weekly.repeatedly_postponed_tasks.map((t) => (
                <li
                  key={t.task_id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.025] px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-white">
                      {t.title}
                    </p>
                    <div className="mt-1">
                      <DomainBadge domain={t.life_domain as LifeDomain} />
                    </div>
                  </div>
                  <span className="shrink-0 rounded-lg border border-amber-400/25 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-300">
                    {t.postpone_count}× postponed
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="life-card p-6">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">
              Habit Trajectory (Week-over-Week)
            </h3>
            {activity && (
              <span className="text-[11px] text-zinc-400">
                {activity.habit_checkins_count} check-ins (14d)
              </span>
            )}
          </div>
          {!weekly || weekly.habit_trends.length === 0 ? (
            <p className="mt-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-xs text-zinc-400">
              Create habits in Habits &amp; Wellness to track trends.
            </p>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {weekly.habit_trends.map((h) => (
                <li
                  key={h.habit_id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.025] px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-white">
                      {h.name}
                    </p>
                    <p className="text-[11px] text-zinc-400">
                      Prev 7d: {h.previous_7d} → Current 7d: {h.current_7d}
                      {h.is_morning_routine ? " · Morning routine" : ""}
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium capitalize ${
                      h.trend === "improving"
                        ? "border-emerald-400/25 bg-emerald-500/15 text-emerald-300"
                        : h.trend === "declining"
                          ? "border-amber-400/25 bg-amber-500/15 text-amber-300"
                          : "border-white/10 bg-white/[0.05] text-zinc-300"
                    }`}
                  >
                    {h.trend === "improving" && (
                      <TrendingUp className="h-3 w-3" />
                    )}
                    {h.trend === "declining" && (
                      <TrendingDown className="h-3 w-3" />
                    )}
                    {h.trend}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Automated Workflows & Briefings Inbox */}
      <section className="life-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-indigo-300" />
              <h3 className="text-sm font-semibold text-white">
                Automated Briefings Inbox
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-zinc-400">
              Scheduled via APScheduler in your timezone — or run any workflow on
              demand below.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {(["morning", "evening", "weekly"] as BriefingType[]).map((t) => (
              <button
                key={t}
                type="button"
                disabled={triggering !== null}
                onClick={() => void handleTrigger(t)}
                className="life-btn-ghost px-3 py-1.5 text-xs capitalize disabled:opacity-50"
              >
                {triggering === t ? `Running ${t}...` : `Run ${t}`}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 space-y-3">
          {briefings.length === 0 ? (
            <p className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-xs text-zinc-400">
              No briefings generated yet. Click{" "}
              <strong className="text-zinc-200">Run morning</strong> or{" "}
              <strong className="text-zinc-200">Run weekly</strong> above to
              generate one now.
            </p>
          ) : (
            briefings.map((b) => (
              <article
                key={b.id}
                className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md border border-indigo-400/25 bg-indigo-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-indigo-200">
                      {b.briefing_type}
                    </span>
                    <h4 className="text-xs font-semibold text-white">
                      {b.title}
                    </h4>
                  </div>

                  {b.read_at ? (
                    <span className="text-[11px] text-zinc-400">Read</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        void markBriefingRead(b.id).then(loadAnalytics)
                      }
                      className="life-btn-primary inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium"
                    >
                      <Check className="h-3 w-3" /> Mark read
                    </button>
                  )}
                </div>

                <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-zinc-300">
                  {b.content_markdown}
                </p>
              </article>
            ))
          )}
        </div>
      </section>
    </AppShell>
  );
}
