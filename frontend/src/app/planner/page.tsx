"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  ListChecks,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";

import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import { DomainBadge } from "@/components/DomainBadge";
import { PendingActionCard } from "@/components/PendingActionCard";
import {
  ExpandableLayer,
  LayerStage,
  LayerTabs,
  MotionCard,
  SlideOverDrawer,
} from "@/components/motion/LifeMotion";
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

type PlannerTab = "schedule" | "queue";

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
  draft:
    "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-400/25",
  approved:
    "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/25",
  revised:
    "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-400/25",
};

export default function PlannerPage() {
  const { user, loading: authLoading } = useAuth();
  const [activeTab, setActiveTab] = useState<PlannerTab>("schedule");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [rationaleOpen, setRationaleOpen] = useState(true);

  const [selectedDate, setSelectedDate] = useState<string>(() =>
    getLocalDateStr(0)
  );
  const [plan, setPlan] = useState<DailyPlan | null>(null);
  const [blocks, setBlocks] = useState<PlanBlock[]>([]);
  const [capacityMins, setCapacityMins] = useState<number>(180);
  const [aiRationale, setAiRationale] = useState<string>("");
  const [pendingTasks, setPendingTasks] = useState<Task[]>([]);
  const [pendingActions, setPendingActions] = useState<PendingAction[]>([]);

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
      end_time:
        diff >= 5 ? endTime : minutesToTime(timeToMinutes(startTime) + 45),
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
    setDrawerOpen(false);
    setActiveTab("schedule");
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
      [...prev, newBlock].sort((a, b) =>
        a.start_time.localeCompare(b.start_time)
      )
    );
    setActiveTab("schedule");
    setNotice(
      `Added "${task.title}" (${nextStart}–${nextEnd}). Click Save Draft to persist.`
    );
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
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="life-btn-ghost inline-flex items-center gap-1 px-3 py-2 text-xs font-medium"
          >
            <Plus className="h-3.5 w-3.5" />
            Block
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveDraft()}
            className="life-btn-ghost px-3 py-2 text-xs font-medium disabled:opacity-50"
          >
            Save Draft
          </button>
          <button
            type="button"
            disabled={saving || blocks.length === 0}
            onClick={() => void handleApprovePlan()}
            className="life-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold disabled:opacity-50"
          >
            <Check className="h-3.5 w-3.5" />
            Approve
          </button>
        </div>
      }
    >
      {/* Layer 1: Date & Spring Capacity Meter */}
      <div className="mb-6 grid gap-4 lg:grid-cols-3">
        <MotionCard
          index={0}
          hover={false}
          className="flex flex-wrap items-center justify-between gap-3 p-4 lg:col-span-2"
        >
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedDate((d) => shiftDate(d, -1))}
              className="life-btn-ghost p-2"
              aria-label="Previous day"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-slate-500 dark:text-slate-400" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="life-input px-3 py-1.5 text-sm font-medium"
              />
            </div>
            <button
              type="button"
              onClick={() => setSelectedDate((d) => shiftDate(d, 1))}
              className="life-btn-ghost p-2"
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
              <span className="rounded-full border border-slate-900/10 bg-white/60 px-3 py-1 text-xs font-medium text-slate-600 dark:border-white/[0.1] dark:bg-white/[0.04] dark:text-slate-400">
                Not Planned
              </span>
            )}
            <Link
              href="/chat"
              className="life-btn-ai inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Draft with AI
            </Link>
          </div>
        </MotionCard>

        <MotionCard index={1} hover={false} className="p-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-900 dark:text-white">
              Daily Capacity
            </span>
            <div className="flex items-center gap-1.5">
              <span
                className={`font-semibold ${
                  overloaded
                    ? "text-amber-600 dark:text-amber-300"
                    : "text-sky-600 dark:text-sky-300"
                }`}
              >
                {totalPlannedMins}m
              </span>
              <span className="text-slate-400">/</span>
              <input
                type="number"
                min={15}
                max={960}
                value={capacityMins}
                onChange={(e) => setCapacityMins(Number(e.target.value) || 180)}
                className="life-input w-16 rounded-lg px-2 py-0.5 text-right text-xs font-medium"
              />
              <span className="text-slate-500 dark:text-slate-400">m</span>
            </div>
          </div>
          <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-slate-200/80 dark:bg-white/[0.08]">
            <motion.div
              animate={{ width: `${capacityPct}%` }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className={`h-full rounded-full ${
                overloaded
                  ? "bg-amber-500 shadow-[0_0_10px_rgba(245,158,11,0.45)] dark:bg-amber-400"
                  : "bg-sky-500 shadow-[0_0_10px_rgba(14,165,233,0.45)] dark:bg-sky-400"
              }`}
            />
          </div>
          {overloaded && (
            <p className="mt-2 flex items-center gap-1 text-[11px] font-medium text-amber-700 dark:text-amber-300">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              Exceeds target capacity by {totalPlannedMins - capacityMins}m.
            </p>
          )}
        </MotionCard>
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
        <div className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}
      {notice && (
        <div className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-300">
          {notice}
        </div>
      )}

      {/* Layer 2: Segmented Switcher */}
      <div className="mb-6">
        <LayerTabs
          layoutId="planner-tabs"
          activeTab={activeTab}
          onChange={setActiveTab}
          tabs={[
            {
              id: "schedule",
              label: "Timeline",
              icon: CalendarDays,
              count: blocks.length,
            },
            {
              id: "queue",
              label: "Task Queue",
              icon: ListChecks,
              count: pendingTasks.length,
            },
          ]}
        />
      </div>

      <LayerStage activeKey={`${activeTab}-${selectedDate}`}>
        {activeTab === "schedule" && (
          <MotionCard index={0} className="p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Time-Blocked Schedule
              </h3>
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="life-btn-ghost inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium"
              >
                <Plus className="h-3.5 w-3.5" /> Add Block
              </button>
            </div>

            {aiRationale && (
              <div className="mt-4 rounded-xl border border-indigo-200 bg-indigo-50/75 p-3.5 dark:border-indigo-400/20 dark:bg-indigo-500/10">
                <button
                  type="button"
                  onClick={() => setRationaleOpen((o) => !o)}
                  className="flex w-full items-center justify-between text-xs font-semibold text-indigo-800 dark:text-indigo-200"
                >
                  <span>AI Rationale</span>
                  <ChevronDown
                    className={`h-4 w-4 transition-transform ${
                      rationaleOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                <ExpandableLayer open={rationaleOpen}>
                  <p className="mt-2 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                    {aiRationale}
                  </p>
                </ExpandableLayer>
              </div>
            )}

            {loading ? (
              <p className="mt-6 text-xs text-slate-500 dark:text-slate-400">
                Loading schedule...
              </p>
            ) : blocks.length === 0 ? (
              <div className="life-subcard mt-5 rounded-xl p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                No blocks scheduled for {selectedDate}. Click{" "}
                <strong className="text-slate-800 dark:text-slate-200">
                  + Add Block
                </strong>
                , pick a task from{" "}
                <strong className="text-slate-800 dark:text-slate-200">
                  Task Queue
                </strong>
                , or ask{" "}
                <Link
                  href="/chat"
                  className="font-medium text-indigo-600 underline dark:text-indigo-300"
                >
                  AI Chat
                </Link>{" "}
                to draft your day.
              </div>
            ) : (
              <ul className="mt-5 space-y-2.5">
                <AnimatePresence initial={false}>
                  {blocks.map((block, idx) => (
                    <motion.li
                      key={`${block.start_time}-${block.title}-${idx}`}
                      layout
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, x: -14 }}
                      transition={{ duration: 0.2 }}
                      className="life-subcard flex items-start justify-between gap-3 rounded-xl p-4 transition hover:border-slate-900/15 dark:hover:border-white/[0.14]"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-sky-600 dark:text-sky-300">
                            <Clock className="h-3 w-3" />
                            {block.start_time} – {block.end_time}
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            ({block.duration_mins}m)
                          </span>
                          <DomainBadge domain={block.life_domain} />
                        </div>
                        <p className="mt-1.5 text-sm font-medium text-slate-900 dark:text-white">
                          {block.title}
                        </p>
                        {block.notes && (
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            {block.notes}
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRemoveBlock(idx)}
                        className="rounded-lg p-1 text-slate-400 transition hover:text-rose-600 dark:text-slate-500 dark:hover:text-rose-400"
                        aria-label="Remove block"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            )}
          </MotionCard>
        )}

        {activeTab === "queue" && (
          <MotionCard index={0} className="p-6">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Pending Tasks Queue
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Click + Schedule to place a task into your next open time slot.
            </p>

            {pendingTasks.length === 0 ? (
              <p className="life-subcard mt-5 rounded-xl p-4 text-xs text-slate-500 dark:text-slate-400">
                All tasks are complete. Add new tasks in{" "}
                <Link
                  href="/goals"
                  className="font-medium text-indigo-600 underline dark:text-indigo-300"
                >
                  Goals &amp; Projects
                </Link>
                .
              </p>
            ) : (
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {pendingTasks.map((task) => {
                  const alreadyScheduled = scheduledTaskIds.has(task.id);
                  return (
                    <li key={task.id} className="life-subcard rounded-xl p-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                            {task.title}
                          </p>
                          <div className="mt-1.5 flex items-center gap-2">
                            <DomainBadge domain={task.life_domain} />
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">
                              P{task.priority} · {task.estimated_mins ?? 45}m
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={alreadyScheduled}
                          onClick={() => handleScheduleTask(task)}
                          className="life-btn-ghost shrink-0 px-2.5 py-1 text-[11px] font-medium disabled:opacity-40"
                        >
                          {alreadyScheduled ? "Scheduled" : "+ Schedule"}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </MotionCard>
        )}
      </LayerStage>

      {/* Slide-Over Add Block Drawer */}
      <SlideOverDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Add Time Block"
        subtitle={`Schedule a focus block for ${selectedDate}.`}
      >
        <form onSubmit={handleAddBlock} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Start Time
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="life-input w-full px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                End Time
              </label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="life-input w-full px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Block Title
            </label>
            <input
              type="text"
              required
              autoFocus
              value={blockTitle}
              onChange={(e) => setBlockTitle(e.target.value)}
              placeholder="Focus block title..."
              className="life-input w-full px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Life Domain
            </label>
            <select
              value={blockDomain}
              onChange={(e) => setBlockDomain(e.target.value as LifeDomain)}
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
              Optional Notes
            </label>
            <input
              type="text"
              value={blockNotes}
              onChange={(e) => setBlockNotes(e.target.value)}
              placeholder="Target outcome for this block..."
              className="life-input w-full px-3.5 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            className="life-btn-primary w-full px-4 py-2.5 text-xs font-semibold"
          >
            Add to Timeline
          </button>
        </form>
      </SlideOverDrawer>
    </AppShell>
  );
}
