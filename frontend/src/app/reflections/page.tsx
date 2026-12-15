"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { BookOpen, ChevronLeft, ChevronRight, Sparkles } from "lucide-react";

import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import {
  getReflectionByDate,
  listReflections,
  upsertReflection,
} from "@/lib/api";
import type { Reflection } from "@/types/api";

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
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Guided Reflection Form */}
        <form
          onSubmit={handleSave}
          className="rounded-2xl border border-[#1C1917]/8 bg-white p-6 shadow-[0_1px_2px_rgba(28,25,23,0.04)] lg:col-span-2"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1C1917]/8 pb-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedDate((d) => shiftDate(d, -1))}
                className="rounded-xl border border-[#1C1917]/10 p-1.5 text-[#57534E] hover:bg-[#FAF9F6]"
                aria-label="Previous day"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3 py-1.5 text-sm font-medium text-[#1C1917]"
              />
              <button
                type="button"
                onClick={() => setSelectedDate((d) => shiftDate(d, 1))}
                className="rounded-xl border border-[#1C1917]/10 p-1.5 text-[#57534E] hover:bg-[#FAF9F6]"
                aria-label="Next day"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="mr-1 text-xs font-medium text-[#57534E]">
                Mood:
              </span>
              {[1, 2, 3, 4, 5].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMoodScore(m)}
                  className={`h-7 w-7 rounded-lg border text-xs font-medium transition ${
                    moodScore === m
                      ? "border-[#1C1917] bg-[#1C1917] text-white"
                      : "border-[#1C1917]/12 bg-[#FAF9F6] text-[#57534E]"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <p className="mt-6 text-xs text-[#78716C]">
              Loading reflection...
            </p>
          ) : (
            <div className="mt-5 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#44403C]">
                  What went well today?
                </label>
                <textarea
                  rows={2}
                  value={wentWell}
                  onChange={(e) => setWentWell(e.target.value)}
                  placeholder="Wins, progress, or moments of clarity..."
                  className="w-full rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3.5 py-2.5 text-sm outline-none focus:border-[#1C1917]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#44403C]">
                  What went wrong or got in the way?
                </label>
                <textarea
                  rows={2}
                  value={wentWrong}
                  onChange={(e) => setWentWrong(e.target.value)}
                  placeholder="Friction, distractions, or missed plans..."
                  className="w-full rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3.5 py-2.5 text-sm outline-none focus:border-[#1C1917]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#44403C]">
                  What did you learn today?
                </label>
                <textarea
                  rows={2}
                  value={learned}
                  onChange={(e) => setLearned(e.target.value)}
                  placeholder="A technical insight, study lesson, or personal observation..."
                  className="w-full rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3.5 py-2.5 text-sm outline-none focus:border-[#1C1917]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#44403C]">
                  Three things I&apos;m grateful for
                </label>
                <div className="grid gap-2 sm:grid-cols-3">
                  <input
                    type="text"
                    value={gratitude1}
                    onChange={(e) => setGratitude1(e.target.value)}
                    placeholder="1. Gratitude..."
                    className="rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3 py-2 text-xs outline-none focus:border-[#1C1917]"
                  />
                  <input
                    type="text"
                    value={gratitude2}
                    onChange={(e) => setGratitude2(e.target.value)}
                    placeholder="2. Gratitude..."
                    className="rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3 py-2 text-xs outline-none focus:border-[#1C1917]"
                  />
                  <input
                    type="text"
                    value={gratitude3}
                    onChange={(e) => setGratitude3(e.target.value)}
                    placeholder="3. Gratitude..."
                    className="rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3 py-2 text-xs outline-none focus:border-[#1C1917]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#44403C]">
                  Prayer &amp; Spiritual Reflection (optional)
                </label>
                <textarea
                  rows={2}
                  value={prayerReflection}
                  onChange={(e) => setPrayerReflection(e.target.value)}
                  placeholder="Reflections on prayer consistency, mindfulness, or spiritual peace..."
                  className="w-full rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3.5 py-2.5 text-sm outline-none focus:border-[#1C1917]"
                />
              </div>
            </div>
          )}

          {error && (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700">
              {error}
            </div>
          )}
          {savedMsg && (
            <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs text-emerald-800">
              {savedMsg}
            </div>
          )}

          <div className="mt-6">
            <button
              type="submit"
              disabled={saving || loading}
              className="inline-flex items-center gap-2 rounded-xl bg-[#1C1917] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#292524] disabled:opacity-50"
            >
              <BookOpen className="h-4 w-4" />
              {saving ? "Saving..." : "Save Reflection"}
            </button>
          </div>
        </form>

        {/* Past Entries Sidebar */}
        <aside className="rounded-2xl border border-[#1C1917]/8 bg-white p-6 shadow-[0_1px_2px_rgba(28,25,23,0.04)]">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#78716C]" />
            <h3 className="text-sm font-semibold text-[#1C1917]">
              Recent Reflections
            </h3>
          </div>
          <div className="mt-4 space-y-2.5">
            {history.length === 0 ? (
              <p className="rounded-xl bg-[#FAF9F6] p-4 text-xs text-[#78716C]">
                No reflections saved yet.
              </p>
            ) : (
              history.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedDate(item.reflection_date)}
                  className={`w-full rounded-xl border p-3 text-left transition ${
                    item.reflection_date === selectedDate
                      ? "border-[#1C1917] bg-[#FAF9F6]"
                      : "border-[#1C1917]/8 bg-white hover:bg-[#FAF9F6]"
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-semibold text-[#1C1917]">
                    <span>{item.reflection_date}</span>
                    {item.mood_score && (
                      <span className="text-[11px] font-normal text-[#78716C]">
                        Mood {item.mood_score}/5
                      </span>
                    )}
                  </div>
                  {(item.learned || item.went_well) && (
                    <p className="mt-1 truncate text-xs text-[#57534E]">
                      {item.learned || item.went_well}
                    </p>
                  )}
                </button>
              ))
            )}
          </div>
        </aside>
      </div>
    </AppShell>
  );
}
