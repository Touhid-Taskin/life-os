"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ShieldCheck } from "lucide-react";

import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import { getProfile, updateProfile } from "@/lib/api";

const DAYS_OF_WEEK = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

function trimSeconds(timeStr: string | null | undefined, fallback: string): string {
  if (!timeStr) return fallback;
  return timeStr.slice(0, 5);
}

export default function SettingsPage() {
  const { user, loading: authLoading } = useAuth();
  const [displayName, setDisplayName] = useState("");
  const [timezone, setTimezone] = useState("Asia/Dhaka");
  const [wakeTime, setWakeTime] = useState("06:30");
  const [sleepTime, setSleepTime] = useState("23:00");
  const [focusTarget, setFocusTarget] = useState(180);
  const [morningTime, setMorningTime] = useState("07:00");
  const [eveningTime, setEveningTime] = useState("21:30");
  const [weeklyDay, setWeeklyDay] = useState(0);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading || !user) return;
    getProfile()
      .then((p) => {
        setDisplayName(p.display_name ?? "");
        setTimezone(p.timezone);
        setWakeTime(trimSeconds(p.wake_time, "06:30"));
        setSleepTime(trimSeconds(p.sleep_time, "23:00"));
        setFocusTarget(p.daily_focus_target_mins);
        setMorningTime(trimSeconds(p.morning_briefing_time, "07:00"));
        setEveningTime(trimSeconds(p.evening_reflection_time, "21:30"));
        setWeeklyDay(p.weekly_review_day);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Could not load profile.");
      })
      .finally(() => setLoading(false));
  }, [authLoading, user]);

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setSavedMsg(null);
    try {
      await updateProfile({
        display_name: displayName.trim() || null,
        timezone: timezone.trim(),
        wake_time: wakeTime,
        sleep_time: sleepTime,
        daily_focus_target_mins: Number(focusTarget),
        morning_briefing_time: morningTime,
        evening_reflection_time: eveningTime,
        weekly_review_day: Number(weeklyDay),
      });
      setSavedMsg("Profile preferences saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell
      title="Settings & Memory Management"
      subtitle="Configure your daily rhythm, briefing times, and inspect long-term agent memories"
    >
      <div className="grid gap-6 lg:grid-cols-3">
        <form
          onSubmit={handleSave}
          className="rounded-2xl border border-[#1C1917]/8 bg-white p-6 shadow-[0_1px_2px_rgba(28,25,23,0.04)] lg:col-span-2"
        >
          <h3 className="text-sm font-semibold text-[#1C1917]">
            Profile &amp; Schedule Preferences
          </h3>
          <p className="mt-1 text-xs text-[#78716C]">
            LIFE OS uses these anchors to avoid overloading your daily plan and to schedule briefings in your local timezone.
          </p>

          {loading ? (
            <p className="mt-6 text-xs text-[#78716C]">Loading settings...</p>
          ) : (
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#44403C]">
                  Display Name
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3 py-2 text-sm outline-none focus:border-[#1C1917]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#44403C]">
                  IANA Timezone
                </label>
                <input
                  type="text"
                  required
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  placeholder="Asia/Dhaka"
                  className="w-full rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3 py-2 text-sm outline-none focus:border-[#1C1917]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#44403C]">
                  Wake Time
                </label>
                <input
                  type="time"
                  value={wakeTime}
                  onChange={(e) => setWakeTime(e.target.value)}
                  className="w-full rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3 py-2 text-sm outline-none focus:border-[#1C1917]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#44403C]">
                  Sleep Time
                </label>
                <input
                  type="time"
                  value={sleepTime}
                  onChange={(e) => setSleepTime(e.target.value)}
                  className="w-full rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3 py-2 text-sm outline-none focus:border-[#1C1917]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#44403C]">
                  Daily Focus Target (minutes)
                </label>
                <input
                  type="number"
                  min={15}
                  max={960}
                  value={focusTarget}
                  onChange={(e) => setFocusTarget(Number(e.target.value))}
                  className="w-full rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3 py-2 text-sm outline-none focus:border-[#1C1917]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#44403C]">
                  Weekly Review Day
                </label>
                <select
                  value={weeklyDay}
                  onChange={(e) => setWeeklyDay(Number(e.target.value))}
                  className="w-full rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3 py-2 text-sm outline-none focus:border-[#1C1917]"
                >
                  {DAYS_OF_WEEK.map((day, idx) => (
                    <option key={day} value={idx}>
                      {day}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#44403C]">
                  Morning Briefing Time
                </label>
                <input
                  type="time"
                  value={morningTime}
                  onChange={(e) => setMorningTime(e.target.value)}
                  className="w-full rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3 py-2 text-sm outline-none focus:border-[#1C1917]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#44403C]">
                  Evening Reflection Time
                </label>
                <input
                  type="time"
                  value={eveningTime}
                  onChange={(e) => setEveningTime(e.target.value)}
                  className="w-full rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3 py-2 text-sm outline-none focus:border-[#1C1917]"
                />
              </div>
            </div>
          )}

          {error && (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              {error}
            </div>
          )}

          {savedMsg && (
            <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800">
              {savedMsg}
            </div>
          )}

          <div className="mt-6">
            <button
              type="submit"
              disabled={saving || loading}
              className="rounded-xl bg-[#1C1917] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#292524] disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save preferences"}
            </button>
          </div>
        </form>

        <section className="rounded-2xl border border-[#1C1917]/8 bg-white p-6 shadow-[0_1px_2px_rgba(28,25,23,0.04)]">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#78716C]" />
            <h3 className="text-sm font-semibold text-[#1C1917]">
              Long-Term Memory Inspector
            </h3>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[#78716C]">
            In Phase 3, structured memories stored in{" "}
            <code className="rounded bg-[#FAF9F6] px-1 py-0.5 text-[#1C1917]">
              agent_memories
            </code>{" "}
            will appear here grouped by <strong>preferences</strong>,{" "}
            <strong>goal context</strong>, and{" "}
            <strong>behavioral observations</strong>, complete with provenance,
            confidence scores, and confirm/edit/delete controls.
          </p>
        </section>
      </div>
    </AppShell>
  );
}
