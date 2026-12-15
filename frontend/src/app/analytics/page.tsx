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
import {
  getActivityHistory,
  getWeeklyAnalytics,
  listBriefings,
  markBriefingRead,
  triggerBriefing,
} from "@/lib/api";
import type {
  ActivityHistory,
  Briefing,
  BriefingType,
  LifeDomain,
  WeeklyAnalytics,
} from "@/types/api";

export default function AnalyticsPage() {
  const { user, loading: authLoading } = useAuth();
  const [weekly, setWeekly] = useState<WeeklyAnalytics | null>(null);
  const [activity, setActivity] = useState<ActivityHistory | null>(null);
  const [briefings, setBriefings] = useState<Briefing[]>([]);

  const [loading, setLoading] = useState(true);
  const [triggering, setTriggering] = useState<BriefingType | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [weeklyData, activityData, briefingList] = await Promise.all([
        getWeeklyAnalytics(7),
        getActivityHistory(14),
        listBriefings(),
      ]);
      setWeekly(weeklyData);
      setActivity(activityData);
      setBriefings(briefingList);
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
      subtitle="Behavioral intelligence separating observed facts from hypotheses, plus automated briefings"
    >
      {error && (
        <div className="mb-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}

      {/* 4-Card KPI Strip */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#1C1917]/8 bg-white p-5 shadow-[0_1px_2px_rgba(28,25,23,0.04)]">
          <p className="text-xs text-[#78716C]">Tasks Completed (7d)</p>
          <p className="mt-1 text-2xl font-semibold text-[#1C1917]">
            {weekly?.tasks_completed_7d ?? 0}{" "}
            <span className="text-xs font-normal text-[#78716C]">
              · {weekly?.tasks_pending ?? 0} pending
            </span>
          </p>
        </div>

        <div className="rounded-2xl border border-[#1C1917]/8 bg-white p-5 shadow-[0_1px_2px_rgba(28,25,23,0.04)]">
          <div className="flex items-center justify-between">
            <p className="text-xs text-[#78716C]">Deep Work (7d)</p>
            {weekly?.focus_delta_pct !== null &&
              weekly?.focus_delta_pct !== undefined && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    weekly.focus_delta_pct >= 0
                      ? "bg-emerald-50 text-emerald-800"
                      : "bg-amber-50 text-amber-800"
                  }`}
                >
                  {weekly.focus_delta_pct >= 0 ? "+" : ""}
                  {weekly.focus_delta_pct}%
                </span>
              )}
          </div>
          <p className="mt-1 text-2xl font-semibold text-[#1C1917]">
            {weekly?.focus_mins_7d ?? 0} mins{" "}
            <span className="text-xs font-normal text-[#78716C]">
              · {weekly?.focus_interruptions_7d ?? 0} int.
            </span>
          </p>
        </div>

        <div className="rounded-2xl border border-[#1C1917]/8 bg-white p-5 shadow-[0_1px_2px_rgba(28,25,23,0.04)]">
          <p className="text-xs text-[#78716C]">Morning Consistency</p>
          <p className="mt-1 text-2xl font-semibold text-[#1C1917]">
            {weekly?.morning_routine_consistency_pct !== null &&
            weekly?.morning_routine_consistency_pct !== undefined
              ? `${weekly.morning_routine_consistency_pct}%`
              : "N/A"}
          </p>
        </div>

        <div className="rounded-2xl border border-[#1C1917]/8 bg-white p-5 shadow-[0_1px_2px_rgba(28,25,23,0.04)]">
          <p className="text-xs text-[#78716C]">Reflections (7d)</p>
          <p className="mt-1 text-2xl font-semibold text-[#1C1917]">
            {weekly?.reflections_logged_7d ?? 0}{" "}
            <span className="text-xs font-normal text-[#78716C]">
              {weekly?.avg_mood_7d ? `· avg mood ${weekly.avg_mood_7d}/5` : ""}
            </span>
          </p>
        </div>
      </div>

      {/* Behavioural Intelligence: Facts vs Hypotheses vs Experiments */}
      <div className="mb-6 grid gap-5 lg:grid-cols-3">
        <section className="rounded-2xl border border-[#1C1917]/8 bg-white p-6 shadow-[0_1px_2px_rgba(28,25,23,0.04)]">
          <div className="mb-3 flex items-center gap-2">
            <Activity className="h-4 w-4 text-[#78716C]" />
            <h3 className="text-sm font-semibold text-[#1C1917]">
              Observed Facts
            </h3>
          </div>
          <p className="mb-3 text-[11px] text-[#78716C]">
            Computed deterministically from your logged activity.
          </p>
          {loading && !weekly ? (
            <p className="text-xs text-[#78716C]">Analyzing...</p>
          ) : (
            <ul className="space-y-2">
              {weekly?.observed_facts.map((fact, idx) => (
                <li
                  key={`${fact.category}-${idx}`}
                  className="rounded-xl bg-[#FAF9F6] p-3 text-xs leading-relaxed text-[#1C1917]"
                >
                  {fact.statement}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-[#1C1917]/8 bg-white p-6 shadow-[0_1px_2px_rgba(28,25,23,0.04)]">
          <div className="mb-3 flex items-center gap-2">
            <Lightbulb className="h-4 w-4 text-amber-700" />
            <h3 className="text-sm font-semibold text-[#1C1917]">
              Tentative Hypotheses
            </h3>
          </div>
          <p className="mb-3 text-[11px] text-[#78716C]">
            Testable interpretations — not proven truths.
          </p>
          <div className="space-y-2.5">
            {weekly?.hypotheses.map((hyp, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-amber-200/70 bg-amber-50/50 p-3"
              >
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-amber-800">
                    Hypothesis
                  </span>
                  <span className="text-[10px] font-medium text-amber-900">
                    {Math.round(hyp.confidence * 100)}% conf.
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-[#1C1917]">
                  {hyp.statement}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-[#1C1917]/8 bg-white p-6 shadow-[0_1px_2px_rgba(28,25,23,0.04)]">
          <div className="mb-3 flex items-center gap-2">
            <Beaker className="h-4 w-4 text-emerald-700" />
            <h3 className="text-sm font-semibold text-[#1C1917]">
              7-Day Experiments
            </h3>
          </div>
          <p className="mb-3 text-[11px] text-[#78716C]">
            Practical interventions to test next week.
          </p>
          <div className="space-y-2.5">
            {weekly?.recommended_experiments.map((exp, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-emerald-200/70 bg-emerald-50/50 p-3.5"
              >
                <p className="text-xs font-semibold text-[#1C1917]">
                  {exp.title}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#44403C]">
                  {exp.action}
                </p>
                <p className="mt-2 text-[11px] font-medium text-emerald-900">
                  Track: {exp.metric_to_track} ({exp.duration_days}d)
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Postponed Tasks & Habit Trajectory */}
      <div className="mb-6 grid gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border border-[#1C1917]/8 bg-white p-6 shadow-[0_1px_2px_rgba(28,25,23,0.04)]">
          <h3 className="text-sm font-semibold text-[#1C1917]">
            Repeatedly Postponed Tasks (2+ times)
          </h3>
          {!weekly || weekly.repeatedly_postponed_tasks.length === 0 ? (
            <p className="mt-3 rounded-xl bg-[#FAF9F6] p-4 text-xs text-[#78716C]">
              No repeatedly postponed tasks detected.
            </p>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {weekly.repeatedly_postponed_tasks.map((t) => (
                <li
                  key={t.task_id}
                  className="flex items-center justify-between gap-3 rounded-xl bg-[#FAF9F6] px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[#1C1917]">
                      {t.title}
                    </p>
                    <div className="mt-1">
                      <DomainBadge domain={t.life_domain as LifeDomain} />
                    </div>
                  </div>
                  <span className="shrink-0 rounded-lg bg-amber-100 px-2.5 py-1 text-[11px] font-semibold text-amber-900">
                    {t.postpone_count}× postponed
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-[#1C1917]/8 bg-white p-6 shadow-[0_1px_2px_rgba(28,25,23,0.04)]">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#1C1917]">
              Habit Trajectory (Week-over-Week)
            </h3>
            {activity && (
              <span className="text-[11px] text-[#78716C]">
                {activity.habit_checkins_count} check-ins (14d)
              </span>
            )}
          </div>
          {!weekly || weekly.habit_trends.length === 0 ? (
            <p className="mt-3 rounded-xl bg-[#FAF9F6] p-4 text-xs text-[#78716C]">
              Create habits in Habits &amp; Wellness to track trends.
            </p>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {weekly.habit_trends.map((h) => (
                <li
                  key={h.habit_id}
                  className="flex items-center justify-between gap-3 rounded-xl bg-[#FAF9F6] px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[#1C1917]">
                      {h.name}
                    </p>
                    <p className="text-[11px] text-[#78716C]">
                      Prev 7d: {h.previous_7d} → Current 7d: {h.current_7d}
                      {h.is_morning_routine ? " · Morning routine" : ""}
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium capitalize ${
                      h.trend === "improving"
                        ? "bg-emerald-50 text-emerald-800"
                        : h.trend === "declining"
                          ? "bg-amber-50 text-amber-800"
                          : "bg-stone-200/70 text-stone-700"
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
      <section className="rounded-2xl border border-[#1C1917]/8 bg-white p-6 shadow-[0_1px_2px_rgba(28,25,23,0.04)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1C1917]/8 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#78716C]" />
              <h3 className="text-sm font-semibold text-[#1C1917]">
                Automated Briefings Inbox
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-[#78716C]">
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
                className="rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3 py-1.5 text-xs font-medium capitalize text-[#1C1917] transition hover:bg-stone-200/60 disabled:opacity-50"
              >
                {triggering === t ? `Running ${t}...` : `Run ${t}`}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 space-y-3">
          {briefings.length === 0 ? (
            <p className="rounded-xl bg-[#FAF9F6] p-4 text-xs text-[#78716C]">
              No briefings generated yet. Click <strong>Run morning</strong> or{" "}
              <strong>Run weekly</strong> above to generate one now.
            </p>
          ) : (
            briefings.map((b) => (
              <article
                key={b.id}
                className="rounded-xl border border-[#1C1917]/8 bg-[#FAF9F6] p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-white px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#44403C]">
                      {b.briefing_type}
                    </span>
                    <h4 className="text-xs font-semibold text-[#1C1917]">
                      {b.title}
                    </h4>
                  </div>

                  {b.read_at ? (
                    <span className="text-[11px] text-[#78716C]">Read</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        void markBriefingRead(b.id).then(loadAnalytics)
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-[#1C1917] px-2.5 py-1 text-[11px] font-medium text-white"
                    >
                      <Check className="h-3 w-3" /> Mark read
                    </button>
                  )}
                </div>

                <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-[#44403C]">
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
