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
  Plus,
  Trash2,
} from "lucide-react";

import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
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

export default function RoadmapPage() {
  const { user, loading: authLoading } = useAuth();
  const [roadmap, setRoadmap] = useState<LearningRoadmap | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Quick Add Track (Paper / Engineering / Course)
  const [trackTitle, setTrackTitle] = useState("");
  const [trackType, setTrackType] = useState<ProjectType>("research_paper");

  // Quick Add Learning Task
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
      await loadRoadmap();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not add learning task."
      );
    }
  }

  function renderProjectList(
    title: string,
    icon: typeof Code2,
    items: Project[],
    emptyText: string,
    accentClass: string
  ) {
    const Icon = icon;
    return (
      <section className="life-card p-5">
        <div className="mb-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Icon className={`h-4 w-4 ${accentClass}`} />
            <h3 className="text-sm font-semibold text-white">{title}</h3>
          </div>
          <span className="rounded-full border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-[11px] font-medium text-zinc-300">
            {items.length}
          </span>
        </div>
        {items.length === 0 ? (
          <p className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-xs text-zinc-400">
            {emptyText}
          </p>
        ) : (
          <div className="space-y-2.5">
            {items.map((item) => (
              <div
                key={item.id}
                className="life-card-hover rounded-xl border border-white/[0.07] bg-white/[0.025] p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-semibold text-white">
                    {item.title}
                  </p>
                  <button
                    type="button"
                    onClick={() => void deleteProject(item.id).then(loadRoadmap)}
                    className="text-zinc-500 transition hover:text-rose-400"
                    aria-label="Delete item"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-medium capitalize ${
                      item.status === "completed"
                        ? "bg-emerald-500/15 text-emerald-300"
                        : "bg-white/[0.06] text-zinc-300"
                    }`}
                  >
                    {item.status}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      void updateProject(item.id, {
                        status:
                          item.status === "completed" ? "active" : "completed",
                      }).then(loadRoadmap)
                    }
                    className="life-btn-ghost px-2.5 py-1 text-[11px]"
                  >
                    {item.status === "completed" ? "Reopen" : "Complete"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    );
  }

  return (
    <AppShell
      title="Learning Roadmap"
      subtitle="AI/ML builds, research paper reading tracks, courses, and next-step recommendations"
    >
      {error && (
        <div className="mb-5 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* Next Recommended Learning Activity */}
      {roadmap && (
        <section className="life-card relative mb-6 overflow-hidden border-indigo-400/25 p-6">
          <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-indigo-500/15 blur-3xl" />
          <div className="relative flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-400/30 bg-indigo-500/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-indigo-200">
                  <Compass className="h-3.5 w-3.5" />
                  Recommended Next ({roadmap.next_recommendation.item_type.replace("_", " ")})
                </span>
                <span className="rounded-full border border-emerald-400/25 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
                  {roadmap.completed_learning_tasks_7d} learning task(s) done in 7d
                </span>
              </div>
              <h3 className="mt-3 text-lg font-semibold text-white">
                {roadmap.next_recommendation.title}
              </h3>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-zinc-300">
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
        </section>
      )}

      {/* Quick Add Forms */}
      <div className="mb-6 grid gap-4 lg:grid-cols-2">
        <form onSubmit={handleAddTrack} className="life-card p-5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Add Paper, Project, or Course
          </h3>
          <div className="mt-3 flex flex-wrap gap-2">
            <input
              type="text"
              required
              value={trackTitle}
              onChange={(e) => setTrackTitle(e.target.value)}
              placeholder="e.g., LoRA Paper Notes or PyTorch Transformer..."
              className="life-input min-w-[180px] flex-1 px-3 py-2 text-xs"
            />
            <select
              value={trackType}
              onChange={(e) => setTrackType(e.target.value as ProjectType)}
              className="life-input px-3 py-2 text-xs"
            >
              <option value="research_paper">Research Paper</option>
              <option value="engineering">Engineering Build</option>
              <option value="course">Course</option>
            </select>
            <button
              type="submit"
              className="life-btn-primary inline-flex items-center gap-1 px-3.5 py-2 text-xs font-medium"
            >
              <Plus className="h-3.5 w-3.5" /> Add
            </button>
          </div>
        </form>

        <form onSubmit={handleAddLearningTask} className="life-card p-5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Add Learning &amp; Career Task
          </h3>
          <div className="mt-3 flex flex-wrap gap-2">
            <input
              type="text"
              required
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="e.g., Implement multi-head attention from scratch"
              className="life-input min-w-[180px] flex-1 px-3 py-2 text-xs"
            />
            <select
              value={taskPriority}
              onChange={(e) => setTaskPriority(Number(e.target.value))}
              className="life-input px-2.5 py-2 text-xs"
            >
              {[5, 4, 3, 2, 1].map((p) => (
                <option key={p} value={p}>
                  P{p}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={5}
              max={480}
              value={taskMins}
              onChange={(e) => setTaskMins(e.target.value)}
              className="life-input w-16 px-2 py-2 text-xs"
            />
            <button
              type="submit"
              className="life-btn-primary inline-flex items-center gap-1 px-3.5 py-2 text-xs font-medium"
            >
              <Plus className="h-3.5 w-3.5" /> Add
            </button>
          </div>
        </form>
      </div>

      {loading && !roadmap ? (
        <p className="text-xs text-zinc-400">Loading learning roadmap...</p>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-5 lg:grid-cols-3">
            {renderProjectList(
              "Research Papers",
              BookMarked,
              roadmap?.research_papers ?? [],
              "No research papers queued yet.",
              "text-violet-300"
            )}
            {renderProjectList(
              "Engineering Projects",
              Code2,
              roadmap?.projects ?? [],
              "No technical builds added yet.",
              "text-indigo-300"
            )}
            {renderProjectList(
              "Courses",
              GraduationCap,
              roadmap?.courses ?? [],
              "No academic or ML courses added yet.",
              "text-sky-300"
            )}
          </div>

          <section className="life-card p-6">
            <h3 className="text-sm font-semibold text-white">
              Pending Learning &amp; Career Tasks
            </h3>
            {!roadmap || roadmap.pending_learning_tasks.length === 0 ? (
              <p className="mt-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-xs text-zinc-400">
                No pending learning tasks.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-white/[0.06]">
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
                        className="text-zinc-500 transition hover:text-emerald-400"
                        title="Complete learning task"
                      >
                        <CheckCircle2 className="h-4.5 w-4.5" />
                      </button>
                      <div>
                        <p className="text-sm font-medium text-white">
                          {task.title}
                        </p>
                        <p className="text-[11px] text-zinc-400">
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
          </section>
        </div>
      )}
    </AppShell>
  );
}
