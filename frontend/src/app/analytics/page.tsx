"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Activity,
  BarChart3,
  Beaker,
  Check,
  ChevronDown,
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
  AnimatedNumber,
  ExpandableLayer,
  LayerStage,
  LayerTabs,
  MotionCard,
} from "@/components/motion/LifeMotion";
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

type AnalyticsTab = "intelligence" | "trends" | "briefings";

export default function AnalyticsPage() {
  const { user, loading: authLoading } = useAuth();
  const [activeTab, setActiveTab] = useState<AnalyticsTab>("intelligence");
  const [expandedBriefingId, setExpandedBriefingId] = useState<string | null>(
    null
  );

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
      if (briefingList.length > 0) {
        setExpandedBriefingId((prev) => prev ?? briefingList[0].id);
      }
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
      const created = await triggerBriefing(type);
      await loadAnalytics();
      setExpandedBriefingId(created.id);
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
      subtitle="Behavioral intelligence separating observed facts from hypotheses, visual trends, and briefings"
    >
      {error && (
        <div className="mb-5 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* Layer 1: Compact 4-Card KPI Strip */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MotionCard index={0} className="p-5">
          <p className="text-xs text-zinc-400">Tasks Completed (7d)</p>
          <p className="mt-1.5 text-2xl font-semibold text-white">
            <AnimatedNumber value={weekly?.tasks_completed_7d ?? 0} />{" "}
            <span className="text-xs font-normal text-zinc-400">
              · {weekly?.tasks_pending ?? 0} pending
            </span>
          </p>
        </MotionCard>

        <MotionCard index={1} className="p-5">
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
            <AnimatedNumber value={weekly?.focus_mins_7d ?? 0} suffix=" mins" />{" "}
            <span className="text-xs font-normal text-zinc-400">
              · {weekly?.focus_interruptions_7d ?? 0} int.
            </span>
          </p>
        </MotionCard>

        <MotionCard index={2} className="p-5">
          <p className="text-xs text-zinc-400">Morning Consistency</p>
          <p className="mt-1.5 text-2xl font-semibold text-white">
            {weekly?.morning_routine_consistency_pct !== null &&
            weekly?.morning_routine_consistency_pct !== undefined ? (
              <AnimatedNumber
                value={weekly.morning_routine_consistency_pct}
                suffix="%"
              />
            ) : (
              "N/A"
            )}
          </p>
        </MotionCard>

        <MotionCard index={3} className="p-5">
          <p className="text-xs text-zinc-400">Reflections (7d)</p>
          <p className="mt-1.5 text-2xl font-semibold text-white">
            <AnimatedNumber value={weekly?.reflections_logged_7d ?? 0} />{" "}
            <span className="text-xs font-normal text-zinc-400">
              {weekly?.avg_mood_7d ? `· avg mood ${weekly.avg_mood_7d}/5` : ""}
            </span>
          </p>
        </MotionCard>
      </div>

      {/* Layer 2: Segmented Layer Switcher */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <LayerTabs
          layoutId="analytics-tabs"
          activeTab={activeTab}
          onChange={setActiveTab}
          tabs={[
            {
              id: "intelligence",
              label: "Behavioural Intelligence",
              icon: Activity,
            },
            { id: "trends", label: "Visual Trends", icon: BarChart3 },
            {
              id: "briefings",
              label: "Automated Briefings",
              icon: Sparkles,
              count: briefings.length,
            },
          ]}
        />
      </div>

      {/* Layer Stage */}
      <LayerStage activeKey={activeTab}>
        {activeTab === "intelligence" && (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            <MotionCard index={0} className="p-6">
              <div className="mb-2 flex items-center gap-2">
                <Activity className="h-4 w-4 text-sky-300" />
                <h3 className="text-sm font-semibold text-white">
                  Observed Facts
                </h3>
              </div>
              <p className="mb-4 text-[11px] text-zinc-400">
                Computed deterministically from your logged activity.
              </p>
              {loading && !weekly ? (
                <p className="text-xs text-zinc-400">Analyzing...</p>
              ) : (
                <ul className="space-y-2.5">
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
            </MotionCard>

            <MotionCard index={1} className="p-6">
              <div className="mb-2 flex items-center gap-2">
                <Lightbulb className="h-4 w-4 text-amber-300" />
                <h3 className="text-sm font-semibold text-white">
                  Tentative Hypotheses
                </h3>
              </div>
              <p className="mb-4 text-[11px] text-zinc-400">
                Testable interpretations — not proven truths.
              </p>
              <div className="space-y-3">
                {weekly?.hypotheses.map((hyp, idx) => {
                  const pct = Math.round(hyp.confidence * 100);
                  return (
                    <div
                      key={idx}
                      className="rounded-xl border border-amber-400/20 bg-amber-500/[0.07] p-3.5"
                    >
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <span className="text-[10px] font-semibold uppercase tracking-wide text-amber-300">
                          Hypothesis
                        </span>
                        <span className="text-[10px] font-medium text-amber-200">
                          {pct}% conf.
                        </span>
                      </div>
                      <div className="mb-2 h-1 overflow-hidden rounded-full bg-amber-500/20">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${pct}%` }}
                          transition={{ duration: 0.6 }}
                          className="h-full rounded-full bg-amber-400"
                        />
                      </div>
                      <p className="text-xs leading-relaxed text-zinc-200">
                        {hyp.statement}
                      </p>
                    </div>
                  );
                })}
              </div>
            </MotionCard>

            <MotionCard
              index={2}
              className="p-6 md:col-span-2 xl:col-span-1"
            >
              <div className="mb-2 flex items-center gap-2">
                <Beaker className="h-4 w-4 text-emerald-300" />
                <h3 className="text-sm font-semibold text-white">
                  7-Day Experiments
                </h3>
              </div>
              <p className="mb-4 text-[11px] text-zinc-400">
                Practical interventions to test next week.
              </p>
              <div className="space-y-3">
                {weekly?.recommended_experiments.map((exp, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-emerald-400/20 bg-emerald-500/[0.07] p-3.5"
                  >
                    <p className="text-xs font-semibold text-white">
                      {exp.title}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-300">
                      {exp.action}
                    </p>
                    <p className="mt-2 text-[11px] font-medium text-emerald-300">
                      Track: {exp.metric_to_track} ({exp.duration_days}d)
                    </p>
                  </div>
                ))}
              </div>
            </MotionCard>
          </div>
        )}

        {activeTab === "trends" && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <MotionCard index={0} className="p-6">
                <div className="mb-2">
                  <h3 className="text-sm font-semibold text-white">
                    Weekly Deep Work Distribution
                  </h3>
                  <p className="text-[11px] text-zinc-400">
                    Daily focus minutes across the last 7 days
                  </p>
                </div>
                <WeeklyFocusChart sessions={sessions} />
              </MotionCard>

              <MotionCard index={1} className="p-6">
                <div className="mb-3">
                  <h3 className="text-sm font-semibold text-white">
                    28-Day Habit Consistency
                  </h3>
                  <p className="text-[11px] text-zinc-400">
                    Daily check-in density across all tracked routines
                  </p>
                </div>
                <HabitHeatmap logs={habitLogs} />
              </MotionCard>
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <MotionCard index={2} className="p-6">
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
              </MotionCard>

              <MotionCard index={3} className="p-6">
                <div className="flex items-center justify-between gap-2">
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
              </MotionCard>
            </div>
          </div>
        )}

        {activeTab === "briefings" && (
          <MotionCard index={0} className="p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-indigo-300" />
                  <h3 className="text-sm font-semibold text-white">
                    Automated Briefings Inbox
                  </h3>
                </div>
                <p className="mt-0.5 text-xs text-zinc-400">
                  Scheduled via APScheduler in your timezone — or run any
                  workflow on demand.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {(["morning", "evening", "weekly"] as BriefingType[]).map(
                  (t) => (
                    <button
                      key={t}
                      type="button"
                      disabled={triggering !== null}
                      onClick={() => void handleTrigger(t)}
                      className="life-btn-ghost px-3 py-1.5 text-xs font-medium capitalize disabled:opacity-50"
                    >
                      {triggering === t ? `Running ${t}...` : `Run ${t}`}
                    </button>
                  )
                )}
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
                briefings.map((b) => {
                  const isOpen = expandedBriefingId === b.id;
                  return (
                    <article
                      key={b.id}
                      className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-4 transition hover:border-white/[0.14]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedBriefingId(isOpen ? null : b.id)
                          }
                          className="flex min-w-0 flex-1 items-center gap-2 text-left"
                        >
                          <span className="shrink-0 rounded-md border border-indigo-400/25 bg-indigo-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-indigo-200">
                            {b.briefing_type}
                          </span>
                          <h4 className="truncate text-xs font-semibold text-white">
                            {b.title}
                          </h4>
                          <span className="shrink-0 text-[11px] text-zinc-500">
                            · {b.briefing_date}
                          </span>
                          <ChevronDown
                            className={`ml-auto h-4 w-4 shrink-0 text-zinc-400 transition-transform ${
                              isOpen ? "rotate-180" : ""
                            }`}
                          />
                        </button>

                        {b.read_at ? (
                          <span className="shrink-0 text-[11px] text-zinc-400">
                            Read
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              void markBriefingRead(b.id).then(loadAnalytics)
                            }
                            className="life-btn-primary inline-flex shrink-0 items-center gap-1 px-2.5 py-1 text-[11px] font-medium"
                          >
                            <Check className="h-3 w-3" /> Mark read
                          </button>
                        )}
                      </div>

                      <ExpandableLayer open={isOpen}>
                        <p className="mt-3 whitespace-pre-wrap border-t border-white/[0.06] pt-3 text-xs leading-relaxed text-zinc-300">
                          {b.content_markdown}
                        </p>
                      </ExpandableLayer>
                    </article>
                  );
                })
              )}
            </div>
          </MotionCard>
        )}
      </LayerStage>
    </AppShell>
  );
}
