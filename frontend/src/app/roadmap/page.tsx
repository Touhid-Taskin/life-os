"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  ArrowRight,
  BookMarked,
  CheckCircle2,
  Code2,
  Compass,
  GraduationCap,
  ListChecks,
  Plus,
  Trash2,
} from "lucide-react";

import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import {
  LayerStage,
  LayerTabs,
  MotionCard,
  SlideOverDrawer,
} from "@/components/motion/LifeMotion";
import {
  createProject,
  createTask,
  deleteProject,
  getLearningRoadmap,
  updateProject,
  updateTask,
} from "@/lib/api";
import type {
  LearningRoadmap,
  Project,
  ProjectType,
} from "@/types/api";

type RoadmapTab = "tracks" | "tasks";
type TrackFilter = "all" | "research_paper" | "engineering" | "course";
type AddKind = "track" | "task";

export default function RoadmapPage() {
  const { user, loading: authLoading } = useAuth();
  const [activeTab, setActiveTab] = useState<RoadmapTab>("tracks");
  const [trackFilter, setTrackFilter] = useState<TrackFilter>("all");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [addKind, setAddKind] = useState<AddKind>("track");

  const [roadmap, setRoadmap] = useState<LearningRoadmap | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [trackTitle, setTrackTitle] = useState("");
  const [trackType, setTrackType] = useState<ProjectType>("research_paper");

  const [taskTitle, setTaskTitle] = useState("");
  const [taskPriority, setTaskPriority] = useState(4);
  const [taskMins, setTaskMins] = useState("60");

  const loadRoadmap = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getLearningRoadmap();
      setRoadmap(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load learning roadmap."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading && user) {
      void loadRoadmap();
    }
  }, [authLoading, loadRoadmap, user]);

  async function handleAddTrack(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!trackTitle.trim()) return;
    setError(null);
    try {
      await createProject({
        title: trackTitle.trim(),
        project_type: trackType,
        life_domain: trackType === "course" ? "academics" : "learning_career",
      });
      setTrackTitle("");
      setDrawerOpen(false);
      setActiveTab("tracks");
      await loadRoadmap();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add track.");
    }
  }

  async function handleAddLearningTask(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    setError(null);
    try {
      await createTask({
        title: taskTitle.trim(),
        life_domain: "learning_career",
        priority: Number(taskPriority),
        estimated_mins: taskMins ? Number(taskMins) : null,
      });
      setTaskTitle("");
      setDrawerOpen(false);
      setActiveTab("tasks");
      await loadRoadmap();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not add learning task."
      );
    }
  }

  const allTracks: {
    groupTitle: string;
    icon: typeof Code2;
    type: TrackFilter;
    accentClass: string;
    items: Project[];
  }[] = [
    {
      groupTitle: "Research Papers",
      icon: BookMarked,
      type: "research_paper",
      accentClass: "text-violet-600 dark:text-violet-300",
      items: roadmap?.research_papers ?? [],
    },
    {
      groupTitle: "Engineering Projects",
      icon: Code2,
      type: "engineering",
      accentClass: "text-indigo-600 dark:text-indigo-300",
      items: roadmap?.projects ?? [],
    },
    {
      groupTitle: "Courses",
      icon: GraduationCap,
      type: "course",
      accentClass: "text-sky-600 dark:text-sky-300",
      items: roadmap?.courses ?? [],
    },
  ];

  const visibleGroups =
    trackFilter === "all"
      ? allTracks
      : allTracks.filter((g) => g.type === trackFilter);

  const totalTracksCount =
    (roadmap?.research_papers.length ?? 0) +
    (roadmap?.projects.length ?? 0) +
    (roadmap?.courses.length ?? 0);

  return (
    <AppShell
      title="Learning Roadmap"
      subtitle="AI/ML builds, research paper reading tracks, courses, and next-step recommendations"
      action={
        <button
          type="button"
          onClick={() => {
            setAddKind(activeTab === "tasks" ? "task" : "track");
            setDrawerOpen(true);
          }}
          className="life-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold"
        >
          <Plus className="h-3.5 w-3.5" />
          Add
        </button>
      }
    >
      {error && (
        <div className="mb-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">
          {error}
        </div>
      )}

      {/* Layer 1: Recommended Next Hero Card */}
      {roadmap && (
        <MotionCard
          index={0}
          className="relative mb-6 overflow-hidden border-indigo-200/80 bg-gradient-to-br from-indigo-50/90 via-white/90 to-violet-50/80 p-6 dark:border-indigo-400/25 dark:from-indigo-500/[0.14] dark:via-[#162036]/90 dark:to-violet-500/[0.12]"
        >
          <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-indigo-500/15 blur-3xl" />
          <div className="relative flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-indigo-700 dark:border-indigo-400/30 dark:bg-indigo-500/15 dark:text-indigo-200">
                  <Compass className="h-3.5 w-3.5" />
                  Recommended Next (
                  {roadmap.next_recommendation.item_type.replace("_", " ")})
                </span>
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-500/15 dark:text-emerald-300">
                  {roadmap.completed_learning_tasks_7d} learning task(s) done in
                  7d
                </span>
              </div>
              <h3 className="mt-3 text-lg font-semibold text-slate-900 dark:text-white">
                {roadmap.next_recommendation.title}
              </h3>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {roadmap.next_recommendation.reason}
              </p>
            </div>

            <Link
              href="/focus"
              className="life-btn-ai inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium"
            >
              Start Focus Session <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </MotionCard>
      )}

      {/* Layer 2: Segmented Tabs */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <LayerTabs
          layoutId="roadmap-tabs"
          activeTab={activeTab}
          onChange={setActiveTab}
          tabs={[
            {
              id: "tracks",
              label: "Tracks & Papers",
              icon: Compass,
              count: totalTracksCount,
            },
            {
              id: "tasks",
              label: "Learning Tasks",
              icon: ListChecks,
              count: roadmap?.pending_learning_tasks.length ?? 0,
            },
          ]}
        />

        {activeTab === "tracks" && (
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: "all", label: "All" },
                { id: "research_paper", label: "Research Papers" },
                { id: "engineering", label: "Engineering" },
                { id: "course", label: "Courses" },
              ] as { id: TrackFilter; label: string }[]
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setTrackFilter(f.id)}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                  trackFilter === f.id
                    ? "border-slate-900 bg-slate-900 text-white dark:border-white/25 dark:bg-white dark:text-slate-900"
                    : "border-slate-900/10 bg-white/70 text-slate-600 hover:text-slate-900 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-slate-400 dark:hover:text-white"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {loading && !roadmap ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Loading learning roadmap...
        </p>
      ) : (
        <LayerStage activeKey={`${activeTab}-${trackFilter}`}>
          {activeTab === "tracks" && (
            <div
              className={`grid gap-5 ${
                trackFilter === "all" ? "lg:grid-cols-3" : "grid-cols-1"
              }`}
            >
              {visibleGroups.map((group, gIdx) => {
                const Icon = group.icon;
                return (
                  <MotionCard key={group.type} index={gIdx} className="p-5">
                    <div className="mb-3.5 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Icon className={`h-4 w-4 ${group.accentClass}`} />
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                          {group.groupTitle}
                        </h3>
                      </div>
                      <span className="rounded-full border border-slate-900/10 bg-white/70 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-slate-300">
                        {group.items.length}
                      </span>
                    </div>

                    {group.items.length === 0 ? (
                      <p className="life-subcard rounded-xl p-4 text-xs text-slate-500 dark:text-slate-400">
                        No {group.groupTitle.toLowerCase()} added yet.
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {group.items.map((item) => (
                          <div
                            key={item.id}
                            className="life-subcard rounded-xl p-3.5 transition hover:border-slate-900/15 dark:hover:border-white/[0.14]"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-xs font-semibold text-slate-900 dark:text-white">
                                {item.title}
                              </p>
                              <button
                                type="button"
                                onClick={() =>
                                  void deleteProject(item.id).then(loadRoadmap)
                                }
                                className="text-slate-400 transition hover:text-rose-600 dark:text-slate-500 dark:hover:text-rose-400"
                                aria-label="Delete item"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                            <div className="mt-2.5 flex items-center justify-between gap-2">
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-medium capitalize ${
                                  item.status === "completed"
                                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                                    : "bg-slate-900/[0.06] text-slate-600 dark:bg-white/[0.06] dark:text-slate-300"
                                }`}
                              >
                                {item.status}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  void updateProject(item.id, {
                                    status:
                                      item.status === "completed"
                                        ? "active"
                                        : "completed",
                                  }).then(loadRoadmap)
                                }
                                className="life-btn-ghost px-2.5 py-1 text-[11px]"
                              >
                                {item.status === "completed"
                                  ? "Reopen"
                                  : "Complete"}
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </MotionCard>
                );
              })}
            </div>
          )}

          {activeTab === "tasks" && (
            <MotionCard index={0} className="p-6">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Pending Learning &amp; Career Tasks
              </h3>
              {!roadmap || roadmap.pending_learning_tasks.length === 0 ? (
                <p className="life-subcard mt-3 rounded-xl p-4 text-xs text-slate-500 dark:text-slate-400">
                  No pending learning tasks.
                </p>
              ) : (
                <ul className="mt-4 divide-y divide-slate-900/[0.06] dark:divide-white/[0.06]">
                  {roadmap.pending_learning_tasks.map((task) => (
                    <li
                      key={task.id}
                      className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            void updateTask(task.id, { status: "done" }).then(
                              loadRoadmap
                            )
                          }
                          className="text-slate-400 transition hover:text-emerald-600 dark:text-slate-500 dark:hover:text-emerald-400"
                          title="Complete learning task"
                        >
                          <CheckCircle2 className="h-4.5 w-4.5" />
                        </button>
                        <div>
                          <p className="text-sm font-medium text-slate-900 dark:text-white">
                            {task.title}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            P{task.priority}
                            {task.estimated_mins
                              ? ` · ${task.estimated_mins}m`
                              : ""}
                          </p>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </MotionCard>
          )}
        </LayerStage>
      )}

      {/* Slide-Over Add Drawer */}
      <SlideOverDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Add to Roadmap"
        subtitle="Queue a paper, engineering build, course, or learning task."
      >
        <div className="mb-5">
          <LayerTabs
            layoutId="roadmap-add-kind"
            activeTab={addKind}
            onChange={setAddKind}
            tabs={[
              { id: "track", label: "Paper / Project / Course" },
              { id: "task", label: "Learning Task" },
            ]}
          />
        </div>

        {addKind === "track" ? (
          <form onSubmit={handleAddTrack} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Title
              </label>
              <input
                type="text"
                required
                autoFocus
                value={trackTitle}
                onChange={(e) => setTrackTitle(e.target.value)}
                placeholder="e.g., LoRA Paper Notes or PyTorch Transformer..."
                className="life-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Category
              </label>
              <select
                value={trackType}
                onChange={(e) => setTrackType(e.target.value as ProjectType)}
                className="life-input w-full px-3 py-2 text-sm"
              >
                <option value="research_paper">Research Paper</option>
                <option value="engineering">Engineering Build</option>
                <option value="course">Course</option>
              </select>
            </div>

            <button
              type="submit"
              className="life-btn-primary w-full px-4 py-2.5 text-xs font-semibold"
            >
              Add Track
            </button>
          </form>
        ) : (
          <form onSubmit={handleAddLearningTask} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Learning Task
              </label>
              <input
                type="text"
                required
                autoFocus
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="e.g., Implement multi-head attention from scratch"
                className="life-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Priority
                </label>
                <select
                  value={taskPriority}
                  onChange={(e) => setTaskPriority(Number(e.target.value))}
                  className="life-input w-full px-3 py-2 text-sm"
                >
                  {[5, 4, 3, 2, 1].map((p) => (
                    <option key={p} value={p}>
                      P{p}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Estimated Minutes
                </label>
                <input
                  type="number"
                  min={5}
                  max={480}
                  value={taskMins}
                  onChange={(e) => setTaskMins(e.target.value)}
                  className="life-input w-full px-3 py-2 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              className="life-btn-primary w-full px-4 py-2.5 text-xs font-semibold"
            >
              Add Learning Task
            </button>
          </form>
        )}
      </SlideOverDrawer>
    </AppShell>
  );
}
