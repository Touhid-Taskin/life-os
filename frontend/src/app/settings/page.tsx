"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Brain, Sliders } from "lucide-react";

import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import { MemoryInspector } from "@/components/MemoryInspector";
import {
  LayerStage,
  LayerTabs,
  MotionCard,
} from "@/components/motion/LifeMotion";
import { getProfile, updateProfile } from "@/lib/api";

type SettingsTab = "preferences" | "memory";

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
  const [activeTab, setActiveTab] = useState<SettingsTab>("preferences");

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
      <div className="mb-6">
        <LayerTabs
          layoutId="settings-tabs"
          activeTab={activeTab}
          onChange={setActiveTab}
          tabs={[
            { id: "preferences", label: "Schedule & Rhythm", icon: Sliders },
            { id: "memory", label: "Agent Memory", icon: Brain },
          ]}
        />
      </div>

      <LayerStage activeKey={activeTab}>
        {activeTab === "preferences" && (
          <div className="mx-auto max-w-3xl">
            <MotionCard index={0} hover={false} className="p-6">
              <form onSubmit={handleSave}>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Profile &amp; Schedule Preferences
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  LIFE OS uses these anchors to avoid overloading your daily plan
                  and to schedule briefings in your local timezone.
                </p>

                {loading ? (
                  <p className="mt-6 text-xs text-slate-500 dark:text-slate-400">
                    Loading settings...
                  </p>
                ) : (
                  <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Display Name
                      </label>
                      <input
                        type="text"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        className="life-input w-full px-3 py-2 text-sm"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                        IANA Timezone
                      </label>
                      <input
                        type="text"
                        required
                        value={timezone}
                        onChange={(e) => setTimezone(e.target.value)}
                        placeholder="Asia/Dhaka"
                        className="life-input w-full px-3 py-2 text-sm"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Wake Time
                      </label>
                      <input
                        type="time"
                        value={wakeTime}
                        onChange={(e) => setWakeTime(e.target.value)}
                        className="life-input w-full px-3 py-2 text-sm"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Sleep Time
                      </label>
                      <input
                        type="time"
                        value={sleepTime}
                        onChange={(e) => setSleepTime(e.target.value)}
                        className="life-input w-full px-3 py-2 text-sm"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Daily Focus Target (minutes)
                      </label>
                      <input
                        type="number"
                        min={15}
                        max={960}
                        value={focusTarget}
                        onChange={(e) => setFocusTarget(Number(e.target.value))}
                        className="life-input w-full px-3 py-2 text-sm"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Weekly Review Day
                      </label>
                      <select
                        value={weeklyDay}
                        onChange={(e) => setWeeklyDay(Number(e.target.value))}
                        className="life-input w-full px-3 py-2 text-sm"
                      >
                        {DAYS_OF_WEEK.map((day, idx) => (
                          <option key={day} value={idx}>
                            {day}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Morning Briefing Time
                      </label>
                      <input
                        type="time"
                        value={morningTime}
                        onChange={(e) => setMorningTime(e.target.value)}
                        className="life-input w-full px-3 py-2 text-sm"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Evening Reflection Time
                      </label>
                      <input
                        type="time"
                        value={eveningTime}
                        onChange={(e) => setEveningTime(e.target.value)}
                        className="life-input w-full px-3 py-2 text-sm"
                      />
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
                    className="life-btn-primary px-4 py-2.5 text-sm font-medium disabled:opacity-50"
                  >
                    {saving ? "Saving..." : "Save preferences"}
                  </button>
                </div>
              </form>
            </MotionCard>
          </div>
        )}

        {activeTab === "memory" && (
          <div className="mx-auto max-w-4xl">
            <MemoryInspector />
          </div>
        )}
      </LayerStage>
    </AppShell>
  );
}
