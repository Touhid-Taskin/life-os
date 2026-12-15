"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import { CalendarDays, Check, Flame, Plus, Trash2 } from "lucide-react";

import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import { DomainBadge } from "@/components/DomainBadge";
import { HabitHeatmap } from "@/components/charts/LifeCharts";
import {
  ExpandableLayer,
  LayerStage,
  LayerTabs,
  MotionCard,
  SlideOverDrawer,
} from "@/components/motion/LifeMotion";
import {
  createHabit,
  deleteHabit,
  listHabitLogs,
  listHabits,
  logHabitEntry,
} from "@/lib/api";
import {
  LIFE_DOMAINS,
  LIFE_DOMAIN_META,
  type HabitLog,
  type HabitType,
  type HabitWithStats,
  type LifeDomain,
} from "@/types/api";

type HabitsTab = "today" | "history";

const PRAYERS = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha", "Tahajjud"];

export default function HabitsPage() {
  const { user, loading: authLoading } = useAuth();
  const [activeTab, setActiveTab] = useState<HabitsTab>("today");
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [habits, setHabits] = useState<HabitWithStats[]>([]);
  const [logs, setLogs] = useState<HabitLog[]>([]);

  const [name, setName] = useState("");
  const [domain, setDomain] = useState<LifeDomain>("physical_health");
  const [habitType, setHabitType] = useState<HabitType>("workout");
  const [targetPerWeek, setTargetPerWeek] = useState(4);
  const [preferredTime, setPreferredTime] = useState("07:00");

  const [loggingHabitId, setLoggingHabitId] = useState<string | null>(null);
  const [numericVal, setNumericVal] = useState("");
  const [extraField, setExtraField] = useState("");
  const [prayerName, setPrayerName] = useState("Fajr");
  const [logNotes, setLogNotes] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [h, l] = await Promise.all([listHabits(), listHabitLogs()]);
      setHabits(h);
      setLogs(l);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load habits.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading && user) {
      void loadAll();
    }
  }, [authLoading, loadAll, user]);

  async function handleCreateHabit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!name.trim()) return;
    setError(null);
    try {
      await createHabit({
        name: name.trim(),
        life_domain: domain,
        habit_type: habitType,
        target_per_week: Number(targetPerWeek),
        preferred_time: preferredTime.trim() || null,
      });
      setName("");
      setDrawerOpen(false);
      setActiveTab("today");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create habit.");
    }
  }

  async function handleQuickLog(habit: HabitWithStats) {
    setError(null);
    try {
      await logHabitEntry({ habit_id: habit.id, completed: true });
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to log habit.");
    }
  }

  async function handleDetailedLog(
    e: FormEvent<HTMLFormElement>,
    habit: HabitWithStats
  ) {
    e.preventDefault();
    setError(null);
    const metadata: Record<string, unknown> = {};
    if (habit.habit_type === "workout" && extraField.trim()) {
      metadata.detail = extraField.trim();
    } else if (habit.habit_type === "prayer") {
      metadata.prayer_name = prayerName;
    } else if (habit.habit_type === "reading" && numericVal) {
      metadata.pages = Number(numericVal);
    }

    try {
      await logHabitEntry({
        habit_id: habit.id,
        completed: true,
        value_numeric: numericVal ? Number(numericVal) : null,
        notes: logNotes.trim() || null,
        metadata,
      });
      setLoggingHabitId(null);
      setNumericVal("");
      setExtraField("");
      setLogNotes("");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save log.");
    }
  }

  const habitNameById = new Map(habits.map((h) => [h.id, h.name]));

  return (
    <AppShell
      title="Habits & Wellness"
      subtitle="Build daily consistency across running, strength training, reading, prayer, and routines"
      action={
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="life-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold"
        >
          <Plus className="h-3.5 w-3.5" />
          New Habit
        </button>
      }
    >
      {error && (
        <div className="mb-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      <div className="mb-6">
        <LayerTabs
          layoutId="habits-tabs"
          activeTab={activeTab}
          onChange={setActiveTab}
          tabs={[
            {
              id: "today",
              label: "Today's Habits",
              icon: Flame,
              count: habits.length,
            },
            {
              id: "history",
              label: "Heatmap & Logs",
              icon: CalendarDays,
              count: logs.length,
            },
          ]}
        />
      </div>

      <LayerStage activeKey={activeTab}>
        {activeTab === "today" && (
          <div className="space-y-3.5">
            {loading ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Loading habits...
              </p>
            ) : habits.length === 0 ? (
              <MotionCard index={0} className="p-8 text-center">
                <p className="text-sm font-medium text-slate-900 dark:text-white">
                  No habits created yet
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Click New Habit in the top right to start tracking workout,
                  reading, or prayer streaks.
                </p>
              </MotionCard>
            ) : (
              habits.map((habit, idx) => {
                const isOpen = loggingHabitId === habit.id;
                return (
                  <MotionCard key={habit.id} index={idx} className="p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <DomainBadge domain={habit.life_domain} />
                          <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-800 dark:border-amber-400/25 dark:bg-amber-500/15 dark:text-amber-300">
                            <Flame className="h-3 w-3" />
                            {habit.current_streak_days}d streak
                          </span>
                          {habit.logged_today && (
                            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-500/15 dark:text-emerald-300">
                              Logged today
                            </span>
                          )}
                        </div>
                        <h4 className="mt-2 text-base font-semibold text-slate-900 dark:text-white">
                          {habit.name}
                        </h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {habit.habit_type} · Target {habit.target_per_week}
                          ×/week
                          {habit.preferred_time
                            ? ` · ${habit.preferred_time}`
                            : ""}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleQuickLog(habit)}
                          className="life-btn-primary inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold"
                        >
                          <Check className="h-3.5 w-3.5" /> Check in
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setLoggingHabitId(isOpen ? null : habit.id)
                          }
                          className="life-btn-ghost px-3 py-1.5 text-xs font-medium"
                        >
                          {isOpen ? "Close" : "Log details"}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void deleteHabit(habit.id).then(loadAll)
                          }
                          className="rounded-lg p-1.5 text-slate-400 transition hover:text-rose-600 dark:text-slate-500 dark:hover:text-rose-400"
                          aria-label="Delete habit"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* 7-day consistency bar */}
                    <div className="mt-4">
                      <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
                        <span>
                          7-day consistency ({habit.completed_last_7d}/
                          {habit.target_per_week})
                        </span>
                        <span className="font-medium text-emerald-600 dark:text-emerald-300">
                          {habit.consistency_7d_pct}%
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-200/80 dark:bg-white/[0.08]">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${habit.consistency_7d_pct}%` }}
                          transition={{
                            duration: 0.65,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                          className="h-full rounded-full bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.4)] dark:bg-emerald-400"
                        />
                      </div>
                    </div>

                    {/* Smooth Accordion Structured Log Drawer */}
                    <ExpandableLayer open={isOpen}>
                      <form
                        onSubmit={(e) => void handleDetailedLog(e, habit)}
                        className="mt-4 grid gap-2.5 border-t border-slate-900/[0.07] pt-4 dark:border-white/[0.07] sm:grid-cols-3"
                      >
                        {habit.habit_type === "prayer" ? (
                          <select
                            value={prayerName}
                            onChange={(e) => setPrayerName(e.target.value)}
                            className="life-input px-3 py-2 text-xs"
                          >
                            {PRAYERS.map((p) => (
                              <option key={p} value={p}>
                                {p}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type="number"
                            step="0.1"
                            min={0}
                            value={numericVal}
                            onChange={(e) => setNumericVal(e.target.value)}
                            placeholder={
                              habit.habit_type === "workout"
                                ? "Distance (km) or mins"
                                : habit.habit_type === "reading"
                                  ? "Pages read"
                                  : "Minutes"
                            }
                            className="life-input px-3 py-2 text-xs"
                          />
                        )}

                        {habit.habit_type === "workout" && (
                          <input
                            type="text"
                            value={extraField}
                            onChange={(e) => setExtraField(e.target.value)}
                            placeholder="e.g., 5:30/km pace or 3x8 squats"
                            className="life-input px-3 py-2 text-xs"
                          />
                        )}

                        <input
                          type="text"
                          value={logNotes}
                          onChange={(e) => setLogNotes(e.target.value)}
                          placeholder="Optional notes..."
                          className="life-input px-3 py-2 text-xs"
                        />

                        <button
                          type="submit"
                          className="life-btn-primary px-3 py-2 text-xs font-semibold"
                        >
                          Save Log
                        </button>
                      </form>
                    </ExpandableLayer>
                  </MotionCard>
                );
              })
            )}
          </div>
        )}

        {activeTab === "history" && (
          <div className="grid gap-6 lg:grid-cols-2">
            <MotionCard index={0} className="p-6">
              <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">
                28-Day Heatmap
              </h3>
              <HabitHeatmap logs={logs} />
            </MotionCard>

            <MotionCard index={1} className="p-6">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Recent Logs
              </h3>
              <div className="mt-4 space-y-2.5">
                {logs.length === 0 ? (
                  <p className="life-subcard rounded-xl p-4 text-xs text-slate-500 dark:text-slate-400">
                    No habit logs recorded yet.
                  </p>
                ) : (
                  logs.slice(0, 12).map((log) => (
                    <div key={log.id} className="life-subcard rounded-xl p-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                          {habitNameById.get(log.habit_id) ?? "Habit"}
                        </p>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          {log.logged_date}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap gap-1.5 text-[11px] text-slate-700 dark:text-slate-300">
                        {log.value_numeric !== null && (
                          <span className="rounded bg-slate-900/[0.06] px-1.5 py-0.5 font-medium dark:bg-white/[0.08]">
                            {log.value_numeric}
                          </span>
                        )}
                        {typeof log.metadata?.prayer_name === "string" && (
                          <span className="rounded bg-slate-900/[0.06] px-1.5 py-0.5 dark:bg-white/[0.08]">
                            {log.metadata.prayer_name}
                          </span>
                        )}
                        {typeof log.metadata?.detail === "string" && (
                          <span className="rounded bg-slate-900/[0.06] px-1.5 py-0.5 dark:bg-white/[0.08]">
                            {log.metadata.detail}
                          </span>
                        )}
                      </div>
                      {log.notes && (
                        <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                          {log.notes}
                        </p>
                      )}
                    </div>
                  ))
                )}
              </div>
            </MotionCard>
          </div>
        )}
      </LayerStage>

      {/* Slide-Over Create Habit Drawer */}
      <SlideOverDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="New Habit"
        subtitle="Track workouts, reading, prayer, or recurring routines."
      >
        <form onSubmit={handleCreateHabit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Habit Name
            </label>
            <input
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Morning 5K Run, Fajr & reflection..."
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
                onChange={(e) => setDomain(e.target.value as LifeDomain)}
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
                Habit Type
              </label>
              <select
                value={habitType}
                onChange={(e) => setHabitType(e.target.value as HabitType)}
                className="life-input w-full px-3 py-2 text-sm"
              >
                <option value="workout">Workout / Run</option>
                <option value="prayer">Prayer / Spiritual</option>
                <option value="reading">Reading</option>
                <option value="duration">Timed Routine</option>
                <option value="boolean">Daily Check-in</option>
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Weekly Target
              </label>
              <select
                value={targetPerWeek}
                onChange={(e) => setTargetPerWeek(Number(e.target.value))}
                className="life-input w-full px-3 py-2 text-sm"
              >
                {[7, 6, 5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    {n}× / week
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Preferred Time
              </label>
              <input
                type="time"
                value={preferredTime}
                onChange={(e) => setPreferredTime(e.target.value)}
                className="life-input w-full px-3 py-2 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            className="life-btn-primary w-full px-4 py-2.5 text-xs font-semibold"
          >
            Create Habit
          </button>
        </form>
      </SlideOverDrawer>
    </AppShell>
  );
}
