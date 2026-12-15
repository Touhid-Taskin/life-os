"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Check, Flame, Plus, Trash2 } from "lucide-react";

import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import { DomainBadge } from "@/components/DomainBadge";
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

const PRAYERS = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha", "Tahajjud"];

export default function HabitsPage() {
  const { user, loading: authLoading } = useAuth();
  const [habits, setHabits] = useState<HabitWithStats[]>([]);
  const [logs, setLogs] = useState<HabitLog[]>([]);

  // Create habit form
  const [name, setName] = useState("");
  const [domain, setDomain] = useState<LifeDomain>("physical_health");
  const [habitType, setHabitType] = useState<HabitType>("workout");
  const [targetPerWeek, setTargetPerWeek] = useState(4);
  const [preferredTime, setPreferredTime] = useState("07:00");

  // Expandable structured log drawer per habit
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
    >
      {error && (
        <div className="mb-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}

      {/* Create Habit Form */}
      <form
        onSubmit={handleCreateHabit}
        className="mb-6 rounded-2xl border border-[#1C1917]/8 bg-white p-5 shadow-[0_1px_2px_rgba(28,25,23,0.04)]"
      >
        <h3 className="text-sm font-semibold text-[#1C1917]">Add a Habit</h3>
        <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Morning 5K Run, Fajr & reflection..."
            className="rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3 py-2 text-sm outline-none focus:border-[#1C1917] lg:col-span-2"
          />
          <select
            value={domain}
            onChange={(e) => setDomain(e.target.value as LifeDomain)}
            className="rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3 py-2 text-sm outline-none"
          >
            {LIFE_DOMAINS.map((d) => (
              <option key={d} value={d}>
                {LIFE_DOMAIN_META[d].label}
              </option>
            ))}
          </select>
          <select
            value={habitType}
            onChange={(e) => setHabitType(e.target.value as HabitType)}
            className="rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3 py-2 text-sm outline-none"
          >
            <option value="workout">Workout / Run</option>
            <option value="prayer">Prayer / Spiritual</option>
            <option value="reading">Reading</option>
            <option value="duration">Timed Routine</option>
            <option value="boolean">Daily Check-in</option>
          </select>
          <div className="flex items-center gap-2">
            <select
              value={targetPerWeek}
              onChange={(e) => setTargetPerWeek(Number(e.target.value))}
              className="flex-1 rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-2.5 py-2 text-xs outline-none"
            >
              {[7, 6, 5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>
                  {n}× / week
                </option>
              ))}
            </select>
            <input
              type="time"
              value={preferredTime}
              onChange={(e) => setPreferredTime(e.target.value)}
              className="rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-2 py-2 text-xs outline-none"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#1C1917] px-3 py-2 text-xs font-medium text-white hover:bg-[#292524]"
          >
            <Plus className="h-3.5 w-3.5" /> Create Habit
          </button>
        </div>
      </form>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Active Habits (2 cols) */}
        <section className="space-y-3 lg:col-span-2">
          {loading ? (
            <p className="text-xs text-[#78716C]">Loading habits...</p>
          ) : habits.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#1C1917]/12 bg-white p-8 text-center text-xs text-[#78716C]">
              No habits created yet. Add your workout, reading, or prayer habits
              above.
            </div>
          ) : (
            habits.map((habit) => {
              const isOpen = loggingHabitId === habit.id;
              return (
                <div
                  key={habit.id}
                  className="rounded-2xl border border-[#1C1917]/8 bg-white p-5 shadow-[0_1px_2px_rgba(28,25,23,0.04)]"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <DomainBadge domain={habit.life_domain} />
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-800">
                          <Flame className="h-3 w-3" />
                          {habit.current_streak_days}d streak
                        </span>
                        {habit.logged_today && (
                          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800">
                            Logged today
                          </span>
                        )}
                      </div>
                      <h4 className="mt-2 text-base font-semibold text-[#1C1917]">
                        {habit.name}
                      </h4>
                      <p className="text-xs text-[#78716C]">
                        {habit.habit_type} · Target {habit.target_per_week}×/week
                        {habit.preferred_time ? ` · ${habit.preferred_time}` : ""}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleQuickLog(habit)}
                        className="inline-flex items-center gap-1 rounded-xl bg-[#1C1917] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#292524]"
                      >
                        <Check className="h-3.5 w-3.5" /> Check in
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setLoggingHabitId(isOpen ? null : habit.id)
                        }
                        className="rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3 py-1.5 text-xs font-medium text-[#44403C]"
                      >
                        {isOpen ? "Close" : "Log details"}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void deleteHabit(habit.id).then(loadAll)
                        }
                        className="rounded-lg p-1.5 text-[#A8A29E] hover:text-red-600"
                        aria-label="Delete habit"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* 7-day consistency bar */}
                  <div className="mt-4">
                    <div className="flex justify-between text-[11px] text-[#78716C]">
                      <span>
                        7-day consistency ({habit.completed_last_7d}/
                        {habit.target_per_week})
                      </span>
                      <span className="font-medium text-[#1C1917]">
                        {habit.consistency_7d_pct}%
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#F1EFEA]">
                      <div
                        className="h-full rounded-full bg-[#1C1917]"
                        style={{ width: `${habit.consistency_7d_pct}%` }}
                      />
                    </div>
                  </div>

                  {/* Structured Log Drawer */}
                  {isOpen && (
                    <form
                      onSubmit={(e) => void handleDetailedLog(e, habit)}
                      className="mt-4 grid gap-2.5 border-t border-[#1C1917]/8 pt-4 sm:grid-cols-3"
                    >
                      {habit.habit_type === "prayer" ? (
                        <select
                          value={prayerName}
                          onChange={(e) => setPrayerName(e.target.value)}
                          className="rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3 py-2 text-xs outline-none"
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
                          className="rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3 py-2 text-xs outline-none"
                        />
                      )}

                      {habit.habit_type === "workout" && (
                        <input
                          type="text"
                          value={extraField}
                          onChange={(e) => setExtraField(e.target.value)}
                          placeholder="e.g., 5:30/km pace or 3x8 squats"
                          className="rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3 py-2 text-xs outline-none"
                        />
                      )}

                      <input
                        type="text"
                        value={logNotes}
                        onChange={(e) => setLogNotes(e.target.value)}
                        placeholder="Optional notes..."
                        className="rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3 py-2 text-xs outline-none"
                      />

                      <button
                        type="submit"
                        className="rounded-xl bg-[#1C1917] px-3 py-2 text-xs font-medium text-white hover:bg-[#292524]"
                      >
                        Save Log
                      </button>
                    </form>
                  )}
                </div>
              );
            })
          )}
        </section>

        {/* Recent Logs Feed */}
        <section className="rounded-2xl border border-[#1C1917]/8 bg-white p-6 shadow-[0_1px_2px_rgba(28,25,23,0.04)]">
          <h3 className="text-sm font-semibold text-[#1C1917]">Recent Logs</h3>
          <div className="mt-4 space-y-2.5">
            {logs.length === 0 ? (
              <p className="rounded-xl bg-[#FAF9F6] p-4 text-xs text-[#78716C]">
                No habit logs recorded yet.
              </p>
            ) : (
              logs.slice(0, 15).map((log) => (
                <div
                  key={log.id}
                  className="rounded-xl border border-[#1C1917]/8 bg-[#FAF9F6] p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-xs font-semibold text-[#1C1917]">
                      {habitNameById.get(log.habit_id) ?? "Habit"}
                    </p>
                    <span className="text-[11px] text-[#78716C]">
                      {log.logged_date}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1.5 text-[11px] text-[#57534E]">
                    {log.value_numeric !== null && (
                      <span className="rounded bg-white px-1.5 py-0.5 font-medium">
                        {log.value_numeric}
                      </span>
                    )}
                    {typeof log.metadata?.prayer_name === "string" && (
                      <span className="rounded bg-white px-1.5 py-0.5">
                        {log.metadata.prayer_name}
                      </span>
                    )}
                    {typeof log.metadata?.detail === "string" && (
                      <span className="rounded bg-white px-1.5 py-0.5">
                        {log.metadata.detail}
                      </span>
                    )}
                  </div>
                  {log.notes && (
                    <p className="mt-1 text-[11px] text-[#78716C]">
                      {log.notes}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
