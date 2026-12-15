"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";

import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import { DomainBadge } from "@/components/DomainBadge";
import { PendingActionCard } from "@/components/PendingActionCard";
import {
  approvePendingAction,
  approvePlan,
  getPlanByDate,
  getProfile,
  listPendingActions,
  listTasks,
  rejectPendingAction,
  upsertPlan,
} from "@/lib/api";
import {
  LIFE_DOMAINS,
  LIFE_DOMAIN_META,
  type DailyPlan,
  type LifeDomain,
  type PendingAction,
  type PlanBlock,
  type PlanStatus,
  type Task,
} from "@/types/api";

function getLocalDateStr(offsetDays = 0): string {
  const now = new Date();
  now.setDate(now.getDate() + offsetDays);
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function shiftDate(dateStr: string, delta: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + delta);
  const year = dt.getFullYear();
  const month = String(dt.getMonth() + 1).padStart(2, "0");
  const day = String(dt.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

function minutesToTime(totalMins: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 55, totalMins));
  const h = String(Math.floor(clamped / 60)).padStart(2, "0");
  const m = String(clamped % 60).padStart(2, "0");
  return `${h}:${m}`;
}

const STATUS_BADGE: Record<PlanStatus, string> = {
  draft: "bg-amber-50 text-amber-800 border-amber-200",
  approved: "bg-emerald-50 text-emerald-800 border-emerald-200",
  revised: "bg-sky-50 text-sky-800 border-sky-200",
};

export default function PlannerPage() {
  const { user, loading: authLoading } = useAuth();
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    getLocalDateStr(0)
  );
  const [plan, setPlan] = useState<DailyPlan | null>(null);
  const [blocks, setBlocks] = useState<PlanBlock[]>([]);
  const [capacityMins, setCapacityMins] = useState<number>(180);
  const [aiRationale, setAiRationale] = useState<string>("");
  const [pendingTasks, setPendingTasks] = useState<Task[]>([]);
  const [pendingActions, setPendingActions] = useState<PendingAction[]>([]);

  // Inline Add Block form
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("10:00");
  const [blockTitle, setBlockTitle] = useState("");
  const [blockDomain, setBlockDomain] = useState<LifeDomain>("academics");
  const [blockNotes, setBlockNotes] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadPlannerData = useCallback(async (targetDate: string) => {
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      const [planData, profileData, todoTasks, inProgTasks, actions] =
        await Promise.all([
          getPlanByDate(targetDate),
          getProfile().catch(() => null),
          listTasks({ status: "todo" }),
          listTasks({ status: "in_progress" }),
          listPendingActions(),
        ]);

      const defaultCap = profileData?.daily_focus_target_mins ?? 180;
      setPlan(planData);
      setBlocks(planData?.blocks ?? []);
      setCapacityMins(planData?.capacity_mins ?? defaultCap);
      setAiRationale(planData?.ai_rationale ?? "");
      setPendingTasks([...inProgTasks, ...todoTasks]);
      setPendingActions(
        actions.filter(
          (a) =>
            a.tool_name === "approve_daily_plan" &&
            a.arguments.plan_date === targetDate
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load planner.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading && user) {
      void loadPlannerData(selectedDate);
    }
  }, [authLoading, loadPlannerData, selectedDate, user]);

  function handleAddBlock(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!blockTitle.trim()) return;
    const diff = timeToMinutes(endTime) - timeToMinutes(startTime);
    const duration = diff >= 5 ? diff : 45;

    const nextBlock: PlanBlock = {
      start_time: startTime,
      end_time: diff >= 5 ? endTime : minutesToTime(timeToMinutes(startTime) + 45),
      title: blockTitle.trim(),
      life_domain: blockDomain,
      duration_mins: duration,
      notes: blockNotes.trim() || null,
    };

    const sorted = [...blocks, nextBlock].sort((a, b) =>
      a.start_time.localeCompare(b.start_time)
    );
    setBlocks(sorted);
    setBlockTitle("");
    setBlockNotes("");
    setNotice("Block added locally. Click Save Draft to persist.");
  }

  function handleScheduleTask(task: Task) {
    const duration = Math.max(15, Math.min(240, task.estimated_mins ?? 45));
    const lastEnd =
      blocks.length > 0
        ? timeToMinutes(blocks[blocks.length - 1].end_time) + 15
        : 9 * 60;
    const nextStart = minutesToTime(lastEnd);
    const nextEnd = minutesToTime(lastEnd + duration);

    const newBlock: PlanBlock = {
      start_time: nextStart,
      end_time: nextEnd,
      title: task.title,
      life_domain: task.life_domain,
      task_id: task.id,
      duration_mins: duration,
    };
    setBlocks((prev) =>
      [...prev, newBlock].sort((a, b) => a.start_time.localeCompare(b.start_time))
    );
    setNotice(`Added "${task.title}" (${nextStart}–${nextEnd}). Click Save Draft to persist.`);
  }

  function handleRemoveBlock(idx: number) {
    setBlocks((prev) => prev.filter((_, i) => i !== idx));
    setNotice("Schedule edited locally. Click Save Draft to persist.");
  }

  async function handleSaveDraft() {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const saved = await upsertPlan(selectedDate, {
        blocks,
        capacity_mins: capacityMins,
        ai_rationale: aiRationale.trim() || null,
      });
      setPlan(saved);
      setNotice(`Plan saved as '${saved.status}'.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save plan.");
    } finally {
      setSaving(false);
    }
  }

  async function handleApprovePlan() {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await upsertPlan(selectedDate, {
        blocks,
        capacity_mins: capacityMins,
        ai_rationale: aiRationale.trim() || null,
      });
      const approved = await approvePlan(selectedDate);
      setPlan(approved);
      setNotice("Daily plan approved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to approve plan.");
    } finally {
      setSaving(false);
    }
  }

  const totalPlannedMins = blocks.reduce((acc, b) => acc + b.duration_mins, 0);
  const overloaded = totalPlannedMins > capacityMins;
  const capacityPct = Math.min(
    100,
    capacityMins > 0 ? Math.round((totalPlannedMins / capacityMins) * 100) : 0
  );
  const scheduledTaskIds = new Set(
    blocks.map((b) => b.task_id).filter((id): id is string => Boolean(id))
  );

  return (
    <AppShell
      title="Daily Planner"
      subtitle="Realistic time-blocking grounded in your daily capacity and priorities"
      action={
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveDraft()}
            className="rounded-xl border border-[#1C1917]/12 bg-white px-3.5 py-2 text-xs font-medium text-[#1C1917] transition hover:bg-[#FAF9F6] disabled:opacity-50"
          >
            Save Draft
          </button>
          <button
            type="button"
            disabled={saving || blocks.length === 0}
            onClick={() => void handleApprovePlan()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1C1917] px-3.5 py-2 text-xs font-medium text-white transition hover:bg-[#292524] disabled:opacity-50"
          >
            <Check className="h-3.5 w-3.5" />
            Approve Plan
          </button>
        </div>
      }
    >
      {/* Top Date & Capacity Bar */}
      <div className="mb-6 grid gap-4 lg:grid-cols-3">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#1C1917]/8 bg-white p-4 shadow-[0_1px_2px_rgba(28,25,23,0.04)] lg:col-span-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedDate((d) => shiftDate(d, -1))}
              className="rounded-xl border border-[#1C1917]/10 p-2 text-[#57534E] hover:bg-[#FAF9F6]"
              aria-label="Previous day"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-[#78716C]" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3 py-1.5 text-sm font-medium text-[#1C1917]"
              />
            </div>
            <button
              type="button"
              onClick={() => setSelectedDate((d) => shiftDate(d, 1))}
              className="rounded-xl border border-[#1C1917]/10 p-2 text-[#57534E] hover:bg-[#FAF9F6]"
              aria-label="Next day"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center gap-2.5">
            {plan ? (
              <span
                className={`rounded-full border px-3 py-1 text-xs font-medium capitalize ${STATUS_BADGE[plan.status]}`}
              >
                {plan.status}
              </span>
            ) : (
              <span className="rounded-full border border-[#1C1917]/10 bg-[#FAF9F6] px-3 py-1 text-xs font-medium text-[#78716C]">
                Not Planned
              </span>
            )}
            <Link
              href="/chat"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3 py-1.5 text-xs font-medium text-[#1C1917] hover:bg-stone-100"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Draft with AI
            </Link>
          </div>
        </div>

        {/* Anti-Overload Capacity Meter */}
        <div className="rounded-2xl border border-[#1C1917]/8 bg-white p-4 shadow-[0_1px_2px_rgba(28,25,23,0.04)]">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#1C1917]">Daily Capacity</span>
            <div className="flex items-center gap-1.5">
              <span
                className={`font-semibold ${
                  overloaded ? "text-amber-700" : "text-[#1C1917]"
                }`}
              >
                {totalPlannedMins}m
              </span>
              <span className="text-[#78716C]">/</span>
              <input
                type="number"
                min={15}
                max={960}
                value={capacityMins}
                onChange={(e) => setCapacityMins(Number(e.target.value) || 180)}
                className="w-16 rounded-lg border border-[#1C1917]/12 bg-[#FAF9F6] px-2 py-0.5 text-right text-xs font-medium text-[#1C1917]"
              />
              <span className="text-[#78716C]">m</span>
            </div>
          </div>
          <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-[#F1EFEA]">
            <div
              className={`h-full rounded-full transition-all ${
                overloaded ? "bg-amber-500" : "bg-[#1C1917]"
              }`}
              style={{ width: `${capacityPct}%` }}
            />
          </div>
          {overloaded && (
            <p className="mt-2 flex items-center gap-1 text-[11px] font-medium text-amber-800">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              Schedule exceeds your target capacity by{" "}
              {totalPlannedMins - capacityMins}m.
            </p>
          )}
        </div>
      </div>

      {pendingActions.length > 0 && (
        <div className="mb-6 space-y-2.5">
          {pendingActions.map((action) => (
            <PendingActionCard
              key={action.id}
              action={action}
              onApprove={async (id) => {
                await approvePendingAction(id);
                await loadPlannerData(selectedDate);
              }}
              onReject={async (id) => {
                await rejectPendingAction(id);
                await loadPlannerData(selectedDate);
              }}
            />
          ))}
        </div>
      )}

      {error && (
        <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">
          {error}
        </div>
      )}
      {notice && (
        <div className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800">
          {notice}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Time-Blocked Schedule (2 cols) */}
        <section className="rounded-2xl border border-[#1C1917]/8 bg-white p-6 shadow-[0_1px_2px_rgba(28,25,23,0.04)] lg:col-span-2">
          <h3 className="text-sm font-semibold text-[#1C1917]">
            Time-Blocked Schedule
          </h3>

          {aiRationale && (
            <div className="mt-3 rounded-xl border border-[#1C1917]/8 bg-[#FAF9F6] p-3.5 text-xs leading-relaxed text-[#57534E]">
              <span className="font-semibold text-[#1C1917]">AI Rationale: </span>
              {aiRationale}
            </div>
          )}

          {/* Add Block Inline Form */}
          <form
            onSubmit={handleAddBlock}
            className="mt-4 grid gap-2.5 rounded-xl border border-[#1C1917]/8 bg-[#FAF9F6] p-3.5 sm:grid-cols-2 lg:grid-cols-6"
          >
            <input
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="rounded-lg border border-[#1C1917]/12 bg-white px-2.5 py-1.5 text-xs outline-none"
            />
            <input
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="rounded-lg border border-[#1C1917]/12 bg-white px-2.5 py-1.5 text-xs outline-none"
            />
            <input
              type="text"
              required
              value={blockTitle}
              onChange={(e) => setBlockTitle(e.target.value)}
              placeholder="Focus block title..."
              className="rounded-lg border border-[#1C1917]/12 bg-white px-2.5 py-1.5 text-xs outline-none lg:col-span-2"
            />
            <select
              value={blockDomain}
              onChange={(e) => setBlockDomain(e.target.value as LifeDomain)}
              className="rounded-lg border border-[#1C1917]/12 bg-white px-2 py-1.5 text-xs outline-none"
            >
              {LIFE_DOMAINS.map((d) => (
                <option key={d} value={d}>
                  {LIFE_DOMAIN_META[d].label}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#1C1917] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#292524]"
            >
              <Plus className="h-3.5 w-3.5" /> Add
            </button>
          </form>

          {loading ? (
            <p className="mt-6 text-xs text-[#78716C]">Loading schedule...</p>
          ) : blocks.length === 0 ? (
            <div className="mt-5 rounded-xl border border-dashed border-[#1C1917]/12 bg-[#FAF9F6] p-8 text-center text-xs text-[#78716C]">
              No blocks scheduled for {selectedDate}. Add blocks above, click{" "}
              <strong>+ Schedule</strong> on a pending task, or ask{" "}
              <Link href="/chat" className="font-medium text-[#1C1917] underline">
                AI Chat
              </Link>{" "}
              to draft your day.
            </div>
          ) : (
            <ul className="mt-5 space-y-2.5">
              {blocks.map((block, idx) => (
                <li
                  key={`${block.start_time}-${block.title}-${idx}`}
                  className="flex items-start justify-between gap-3 rounded-xl border border-[#1C1917]/8 bg-[#FAF9F6] p-3.5"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[#1C1917]">
                        <Clock className="h-3 w-3 text-[#78716C]" />
                        {block.start_time} – {block.end_time}
                      </span>
                      <span className="text-[11px] text-[#78716C]">
                        ({block.duration_mins}m)
                      </span>
                      <DomainBadge domain={block.life_domain} />
                    </div>
                    <p className="mt-1.5 text-sm font-medium text-[#1C1917]">
                      {block.title}
                    </p>
                    {block.notes && (
                      <p className="mt-0.5 text-xs text-[#78716C]">
                        {block.notes}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleRemoveBlock(idx)}
                    className="rounded-lg p-1 text-[#A8A29E] hover:text-red-600"
                    aria-label="Remove block"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Unscheduled Pending Tasks */}
        <section className="rounded-2xl border border-[#1C1917]/8 bg-white p-6 shadow-[0_1px_2px_rgba(28,25,23,0.04)]">
          <h3 className="text-sm font-semibold text-[#1C1917]">
            Pending Tasks Queue
          </h3>
          <p className="mt-1 text-xs text-[#78716C]">
            Click + Schedule to place a task into your next open slot.
          </p>

          {pendingTasks.length === 0 ? (
            <p className="mt-5 rounded-xl bg-[#FAF9F6] p-4 text-xs text-[#78716C]">
              All tasks are complete. Add new tasks in{" "}
              <Link href="/goals" className="font-medium text-[#1C1917] underline">
                Goals &amp; Projects
              </Link>
              .
            </p>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {pendingTasks.map((task) => {
                const alreadyScheduled = scheduledTaskIds.has(task.id);
                return (
                  <li
                    key={task.id}
                    className="rounded-xl border border-[#1C1917]/8 bg-[#FAF9F6] p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-[#1C1917]">
                          {task.title}
                        </p>
                        <div className="mt-1 flex items-center gap-2">
                          <DomainBadge domain={task.life_domain} />
                          <span className="text-[11px] text-[#78716C]">
                            P{task.priority} · {task.estimated_mins ?? 45}m
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={alreadyScheduled}
                        onClick={() => handleScheduleTask(task)}
                        className="shrink-0 rounded-lg border border-[#1C1917]/12 bg-white px-2.5 py-1 text-[11px] font-medium text-[#1C1917] transition hover:bg-stone-100 disabled:opacity-40"
                      >
                        {alreadyScheduled ? "Scheduled" : "+ Schedule"}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </AppShell>
  );
}
