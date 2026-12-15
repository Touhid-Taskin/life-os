"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import {
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  History,
  PenLine,
} from "lucide-react";

import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import {
  ExpandableLayer,
  LayerStage,
  LayerTabs,
  MotionCard,
  SPRING_SNAPPY,
} from "@/components/motion/LifeMotion";
import {
  getReflectionByDate,
  listReflections,
  upsertReflection,
} from "@/lib/api";
import type { Reflection } from "@/types/api";

type ReflectionTab = "entry" | "history";

function getLocalDateStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function shiftDate(dateStr: string, delta: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + delta);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
}

export default function ReflectionsPage() {
  const { user, loading: authLoading } = useAuth();
  const [activeTab, setActiveTab] = useState<ReflectionTab>("entry");
  const [showSpiritual, setShowSpiritual] = useState(false);

  const [selectedDate, setSelectedDate] = useState<string>(() =>
    getLocalDateStr()
  );
  const [history, setHistory] = useState<Reflection[]>([]);

  const [wentWell, setWentWell] = useState("");
  const [wentWrong, setWentWrong] = useState("");
  const [learned, setLearned] = useState("");
  const [gratitude1, setGratitude1] = useState("");
  const [gratitude2, setGratitude2] = useState("");
  const [gratitude3, setGratitude3] = useState("");
  const [prayerReflection, setPrayerReflection] = useState("");
  const [moodScore, setMoodScore] = useState<number>(4);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadReflection = useCallback(async (targetDate: string) => {
    setLoading(true);
    setError(null);
    setSavedMsg(null);
    try {
      const [current, past] = await Promise.all([
        getReflectionByDate(targetDate),
        listReflections(),
      ]);
      setHistory(past);
      setWentWell(current?.went_well ?? "");
      setWentWrong(current?.went_wrong ?? "");
      setLearned(current?.learned ?? "");
      setGratitude1(current?.gratitude?.[0] ?? "");
      setGratitude2(current?.gratitude?.[1] ?? "");
      setGratitude3(current?.gratitude?.[2] ?? "");
      setPrayerReflection(current?.prayer_reflection ?? "");
      if (current?.prayer_reflection) {
        setShowSpiritual(true);
      }
      setMoodScore(current?.mood_score ?? 4);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load reflection."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading && user) {
      void loadReflection(selectedDate);
    }
  }, [authLoading, loadReflection, selectedDate, user]);

  async function handleSave(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedMsg(null);

    const gratitude = [gratitude1, gratitude2, gratitude3]
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      await upsertReflection(selectedDate, {
        went_well: wentWell.trim() || null,
        went_wrong: wentWrong.trim() || null,
        learned: learned.trim() || null,
        gratitude,
        prayer_reflection: prayerReflection.trim() || null,
        mood_score: moodScore,
      });
      setSavedMsg(`Reflection saved for ${selectedDate}.`);
      const past = await listReflections();
      setHistory(past);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save reflection."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell
      title="Reflection Journal"
      subtitle="Evening review, lessons learned, three gratitudes, and optional prayer reflection"
    >
      <div className="mb-6">
        <LayerTabs
          layoutId="reflections-tabs"
          activeTab={activeTab}
          onChange={setActiveTab}
          tabs={[
            { id: "entry", label: "Evening Entry", icon: PenLine },
            {
              id: "history",
              label: "Past Reflections",
              icon: History,
              count: history.length,
            },
          ]}
        />
      </div>

      <LayerStage activeKey={activeTab}>
        {activeTab === "entry" && (
          <div className="mx-auto max-w-3xl">
            <MotionCard index={0} hover={false} className="p-6">
              <form onSubmit={handleSave}>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-900/[0.08] pb-4 dark:border-white/[0.08]">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedDate((d) => shiftDate(d, -1))}
                      className="life-btn-ghost p-2"
                      aria-label="Previous day"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <input
                      type="date"
                      value={selectedDate}
                      onChange={(e) => setSelectedDate(e.target.value)}
                      className="life-input px-3 py-1.5 text-sm font-medium"
                    />
                    <button
                      type="button"
                      onClick={() => setSelectedDate((d) => shiftDate(d, 1))}
                      className="life-btn-ghost p-2"
                      aria-label="Next day"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className="mr-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                      Mood
                    </span>
                    {[1, 2, 3, 4, 5].map((m) => {
                      const active = moodScore === m;
                      return (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setMoodScore(m)}
                          className={`relative h-8 w-8 rounded-lg border text-xs font-semibold transition ${
                            active
                              ? "border-transparent text-indigo-700 dark:text-indigo-100"
                              : "border-slate-900/10 bg-white/60 text-slate-500 hover:border-slate-900/20 hover:text-slate-900 dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-slate-400 dark:hover:border-white/20 dark:hover:text-slate-200"
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="mood-pill"
                              transition={SPRING_SNAPPY}
                              className="absolute inset-0 rounded-lg border border-indigo-300 bg-indigo-50 shadow-xs dark:border-indigo-400/50 dark:bg-indigo-500/25 dark:shadow-[0_0_12px_rgba(99,102,241,0.3)]"
                            />
                          )}
                          <span className="relative z-10">{m}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {loading ? (
                  <p className="mt-6 text-xs text-slate-500 dark:text-slate-400">
                    Loading reflection...
                  </p>
                ) : (
                  <div className="mt-5 space-y-4">
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                        What went well today?
                      </label>
                      <textarea
                        rows={2}
                        value={wentWell}
                        onChange={(e) => setWentWell(e.target.value)}
                        placeholder="Wins, progress, or moments of clarity..."
                        className="life-input w-full px-3.5 py-2.5 text-sm"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                        What went wrong or got in the way?
                      </label>
                      <textarea
                        rows={2}
                        value={wentWrong}
                        onChange={(e) => setWentWrong(e.target.value)}
                        placeholder="Friction, distractions, or missed plans..."
                        className="life-input w-full px-3.5 py-2.5 text-sm"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                        What did you learn today?
                      </label>
                      <textarea
                        rows={2}
                        value={learned}
                        onChange={(e) => setLearned(e.target.value)}
                        placeholder="A technical insight, study lesson, or personal observation..."
                        className="life-input w-full px-3.5 py-2.5 text-sm"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Three things I&apos;m grateful for
                      </label>
                      <div className="grid gap-2.5 sm:grid-cols-3">
                        <input
                          type="text"
                          value={gratitude1}
                          onChange={(e) => setGratitude1(e.target.value)}
                          placeholder="1. Gratitude..."
                          className="life-input px-3 py-2 text-xs"
                        />
                        <input
                          type="text"
                          value={gratitude2}
                          onChange={(e) => setGratitude2(e.target.value)}
                          placeholder="2. Gratitude..."
                          className="life-input px-3 py-2 text-xs"
                        />
                        <input
                          type="text"
                          value={gratitude3}
                          onChange={(e) => setGratitude3(e.target.value)}
                          placeholder="3. Gratitude..."
                          className="life-input px-3 py-2 text-xs"
                        />
                      </div>
                    </div>

                    <div className="life-subcard rounded-xl p-3.5">
                      <button
                        type="button"
                        onClick={() => setShowSpiritual((s) => !s)}
                        className="flex w-full items-center justify-between text-xs font-medium text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                      >
                        <span>Prayer &amp; Spiritual Reflection (optional)</span>
                        <ChevronDown
                          className={`h-4 w-4 text-slate-400 transition-transform ${
                            showSpiritual ? "rotate-180" : ""
                          }`}
                        />
                      </button>
                      <ExpandableLayer open={showSpiritual}>
                        <textarea
                          rows={2}
                          value={prayerReflection}
                          onChange={(e) => setPrayerReflection(e.target.value)}
                          placeholder="Reflections on prayer consistency, mindfulness, or spiritual peace..."
                          className="life-input mt-3 w-full px-3.5 py-2.5 text-sm"
                        />
                      </ExpandableLayer>
                    </div>
                  </div>
                )}

                {error && (
                  <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">
                    {error}
                  </div>
                )}
                {savedMsg && (
                  <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
                    {savedMsg}
                  </div>
                )}

                <div className="mt-6">
                  <button
                    type="submit"
                    disabled={saving || loading}
                    className="life-btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium disabled:opacity-50"
                  >
                    <BookOpen className="h-4 w-4" />
                    {saving ? "Saving..." : "Save Reflection"}
                  </button>
                </div>
              </form>
            </MotionCard>
          </div>
        )}

        {activeTab === "history" && (
          <MotionCard index={0} className="p-6">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Past Reflections
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Select any date to review or update its entry.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {history.length === 0 ? (
                <p className="life-subcard rounded-xl p-4 text-xs text-slate-500 dark:text-slate-400 sm:col-span-2 lg:col-span-3">
                  No reflections saved yet.
                </p>
              ) : (
                history.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSelectedDate(item.reflection_date);
                      setActiveTab("entry");
                    }}
                    className={`rounded-xl border p-4 text-left transition ${
                      item.reflection_date === selectedDate
                        ? "border-indigo-300 bg-indigo-50/70 dark:border-indigo-400/40 dark:bg-indigo-500/10"
                        : "life-subcard hover:border-slate-900/15 dark:hover:border-white/15"
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-900 dark:text-white">
                      <span>{item.reflection_date}</span>
                      {item.mood_score && (
                        <span className="rounded-md bg-slate-900/[0.06] px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-white/[0.06] dark:text-slate-300">
                          Mood {item.mood_score}/5
                        </span>
                      )}
                    </div>
                    {(item.learned || item.went_well) && (
                      <p className="mt-2 line-clamp-2 text-xs text-slate-600 dark:text-slate-400">
                        {item.learned || item.went_well}
                      </p>
                    )}
                  </button>
                ))
              )}
            </div>
          </MotionCard>
        )}
      </LayerStage>
    </AppShell>
  );
}
