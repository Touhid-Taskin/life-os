"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { CheckCircle2, Plus, Trash2 } from "lucide-react";

import { AppShell } from "@/components/AppShell";
import { DomainBadge } from "@/components/DomainBadge";
import { useAuth } from "@/components/AuthProvider";
import {
  createGoal,
  createProject,
  createTask,
  deleteGoal,
  deleteProject,
  deleteTask,
  listGoals,
  listProjects,
  listTasks,
  postponeTask,
  updateGoal,
  updateProject,
  updateTask,
} from "@/lib/api";
import {
  LIFE_DOMAINS,
  LIFE_DOMAIN_META,
  type Goal,
  type GoalHorizon,
  type LifeDomain,
  type Project,
  type ProjectType,
  type Task,
} from "@/types/api";

export default function GoalsPage() {
  const { user, loading: authLoading } = useAuth();
  const [domainFilter, setDomainFilter] = useState<LifeDomain | "all">("all");
  const [goals, setGoals] = useState<Goal[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [goalTitle, setGoalTitle] = useState("");
  const [goalDomain, setGoalDomain] = useState<LifeDomain>("learning_career");
  const [goalHorizon, setGoalHorizon] = useState<GoalHorizon>("quarterly");
  const [goalPriority, setGoalPriority] = useState(4);

  const [projTitle, setProjTitle] = useState("");
  const [projDomain, setProjDomain] = useState<LifeDomain>("academics");
  const [projType, setProjType] = useState<ProjectType>("course");
  const [projGoalId, setProjGoalId] = useState("");

  const [taskTitle, setTaskTitle] = useState("");
  const [taskDomain, setTaskDomain] = useState<LifeDomain>("academics");
  const [taskProjectId, setTaskProjectId] = useState("");
  const [taskMins, setTaskMins] = useState("45");

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    const activeDomain = domainFilter === "all" ? undefined : domainFilter;
    try {
      const [g, p, t] = await Promise.all([
        listGoals(activeDomain),
        listProjects(activeDomain),
        listTasks({ life_domain: activeDomain }),
      ]);
      setGoals(g);
      setProjects(p);
      setTasks(t);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load data.");
    } finally {
      setLoading(false);
    }
  }, [domainFilter]);

  useEffect(() => {
    if (!authLoading && user) {
      void loadAll();
    }
  }, [authLoading, loadAll, user]);

  async function handleCreateGoal(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!goalTitle.trim()) return;
    try {
      await createGoal({
        title: goalTitle.trim(),
        life_domain: goalDomain,
        horizon: goalHorizon,
        priority: goalPriority,
      });
      setGoalTitle("");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create goal.");
    }
  }

  async function handleCreateProject(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!projTitle.trim()) return;
    try {
      await createProject({
        title: projTitle.trim(),
        life_domain: projDomain,
        project_type: projType,
        goal_id: projGoalId || null,
      });
      setProjTitle("");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create project.");
    }
  }

  async function handleCreateTask(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    try {
      await createTask({
        title: taskTitle.trim(),
        life_domain: taskDomain,
        project_id: taskProjectId || null,
        estimated_mins: taskMins ? Number(taskMins) : null,
      });
      setTaskTitle("");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create task.");
    }
  }

  return (
    <AppShell
      title="Goals & Projects"
      subtitle="Connect long-term outcomes across your six life domains to concrete projects and tasks"
    >
      {/* Domain filter bar */}
      <div className="mb-6 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setDomainFilter("all")}
          className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
            domainFilter === "all"
              ? "border-white/25 bg-white text-[#07090E]"
              : "border-white/[0.08] bg-white/[0.04] text-zinc-400 hover:text-white"
          }`}
        >
          All Domains
        </button>
        {LIFE_DOMAINS.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => setDomainFilter(d)}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
              domainFilter === d
                ? "border-white/25 bg-white text-[#07090E]"
                : "border-white/[0.08] bg-white/[0.04] text-zinc-400 hover:text-white"
            }`}
          >
            {LIFE_DOMAIN_META[d].label}
          </button>
        ))}
      </div>

      {error && (
        <div className="mb-6 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
          {error}
        </div>
      )}

      <div className="space-y-8">
        {/* Goals */}
        <section className="life-card rounded-2xl p-6">
          <h3 className="text-sm font-semibold text-white">Goals</h3>
          <form
            onSubmit={handleCreateGoal}
            className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5"
          >
            <input
              type="text"
              required
              value={goalTitle}
              onChange={(e) => setGoalTitle(e.target.value)}
              placeholder="New goal title..."
              className="life-input rounded-xl px-3 py-2 text-sm lg:col-span-2"
            />
            <select
              value={goalDomain}
              onChange={(e) => setGoalDomain(e.target.value as LifeDomain)}
              className="life-input rounded-xl px-3 py-2 text-sm"
            >
              {LIFE_DOMAINS.map((d) => (
                <option key={d} value={d}>
                  {LIFE_DOMAIN_META[d].label}
                </option>
              ))}
            </select>
            <select
              value={goalHorizon}
              onChange={(e) => setGoalHorizon(e.target.value as GoalHorizon)}
              className="life-input rounded-xl px-3 py-2 text-sm"
            >
              <option value="long_term">Long-term</option>
              <option value="quarterly">Quarterly</option>
              <option value="monthly">Monthly</option>
            </select>
            <div className="flex gap-2">
              <select
                value={goalPriority}
                onChange={(e) => setGoalPriority(Number(e.target.value))}
                className="life-input w-20 rounded-xl px-2.5 py-2 text-sm"
              >
                {[5, 4, 3, 2, 1].map((p) => (
                  <option key={p} value={p}>
                    P{p}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="life-btn-primary inline-flex flex-1 items-center justify-center gap-1 rounded-xl px-3 py-2 text-xs font-semibold"
              >
                <Plus className="h-3.5 w-3.5" /> Add
              </button>
            </div>
          </form>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {loading && goals.length === 0 ? (
              <p className="text-xs text-zinc-400">Loading goals...</p>
            ) : goals.length === 0 ? (
              <p className="text-xs text-zinc-400">No goals in this view yet.</p>
            ) : (
              goals.map((goal) => {
                const meta =
                  LIFE_DOMAIN_META[goal.life_domain] ??
                  LIFE_DOMAIN_META.productivity;
                return (
                  <div
                    key={goal.id}
                    className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <DomainBadge domain={goal.life_domain} />
                          <span className="text-[11px] text-zinc-400">
                            {goal.horizon.replace("_", " ")} · P{goal.priority}
                          </span>
                        </div>
                        <p className="mt-2 text-sm font-semibold text-white">
                          {goal.title}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void deleteGoal(goal.id).then(loadAll)}
                        className="rounded-lg p-1 text-zinc-500 hover:text-rose-400"
                        aria-label="Delete goal"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-3">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.08]">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${goal.progress_pct}%`,
                            backgroundColor: meta.color,
                          }}
                        />
                      </div>
                      <span className="text-xs font-medium text-zinc-300">
                        {goal.progress_pct}%
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          void updateGoal(goal.id, {
                            progress_pct: Math.min(100, goal.progress_pct + 10),
                            status:
                              goal.progress_pct + 10 >= 100
                                ? "completed"
                                : "active",
                          }).then(loadAll)
                        }
                        className="life-btn-ghost rounded-lg px-2 py-1 text-[11px] font-medium"
                      >
                        +10%
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Projects */}
        <section className="life-card rounded-2xl p-6">
          <h3 className="text-sm font-semibold text-white">
            Projects &amp; Courses
          </h3>
          <form
            onSubmit={handleCreateProject}
            className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5"
          >
            <input
              type="text"
              required
              value={projTitle}
              onChange={(e) => setProjTitle(e.target.value)}
              placeholder="Course, ML project, or paper track..."
              className="life-input rounded-xl px-3 py-2 text-sm lg:col-span-2"
            />
            <select
              value={projDomain}
              onChange={(e) => setProjDomain(e.target.value as LifeDomain)}
              className="life-input rounded-xl px-3 py-2 text-sm"
            >
              {LIFE_DOMAINS.map((d) => (
                <option key={d} value={d}>
                  {LIFE_DOMAIN_META[d].label}
                </option>
              ))}
            </select>
            <select
              value={projType}
              onChange={(e) => setProjType(e.target.value as ProjectType)}
              className="life-input rounded-xl px-3 py-2 text-sm"
            >
              <option value="course">Course</option>
              <option value="engineering">Engineering</option>
              <option value="research_paper">Research Paper</option>
              <option value="personal">Personal</option>
            </select>
            <div className="flex gap-2">
              <select
                value={projGoalId}
                onChange={(e) => setProjGoalId(e.target.value)}
                className="life-input min-w-0 flex-1 rounded-xl px-2.5 py-2 text-xs"
              >
                <option value="">No linked goal</option>
                {goals.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="life-btn-primary inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-semibold"
              >
                <Plus className="h-3.5 w-3.5" /> Add
              </button>
            </div>
          </form>

          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {projects.length === 0 ? (
              <p className="text-xs text-zinc-400">No projects in this view yet.</p>
            ) : (
              projects.map((project) => (
                <div
                  key={project.id}
                  className="flex flex-col justify-between rounded-xl border border-white/[0.07] bg-white/[0.03] p-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <DomainBadge domain={project.life_domain} />
                      <button
                        type="button"
                        onClick={() => void deleteProject(project.id).then(loadAll)}
                        className="text-zinc-500 hover:text-rose-400"
                        aria-label="Delete project"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="mt-2 text-sm font-semibold text-white">
                      {project.title}
                    </p>
                    <p className="mt-0.5 text-[11px] capitalize text-zinc-400">
                      {project.project_type.replace("_", " ")} · {project.status}
                    </p>
                  </div>
                  <div className="mt-3">
                    <button
                      type="button"
                      onClick={() =>
                        void updateProject(project.id, {
                          status:
                            project.status === "completed" ? "active" : "completed",
                        }).then(loadAll)
                      }
                      className="life-btn-ghost rounded-lg px-2.5 py-1 text-[11px] font-medium"
                    >
                      {project.status === "completed" ? "Reopen" : "Mark completed"}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Tasks */}
        <section className="life-card rounded-2xl p-6">
          <h3 className="text-sm font-semibold text-white">Tasks</h3>
          <form
            onSubmit={handleCreateTask}
            className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5"
          >
            <input
              type="text"
              required
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="Concrete next action..."
              className="life-input rounded-xl px-3 py-2 text-sm lg:col-span-2"
            />
            <select
              value={taskDomain}
              onChange={(e) => setTaskDomain(e.target.value as LifeDomain)}
              className="life-input rounded-xl px-3 py-2 text-sm"
            >
              {LIFE_DOMAINS.map((d) => (
                <option key={d} value={d}>
                  {LIFE_DOMAIN_META[d].label}
                </option>
              ))}
            </select>
            <select
              value={taskProjectId}
              onChange={(e) => setTaskProjectId(e.target.value)}
              className="life-input rounded-xl px-3 py-2 text-xs"
            >
              <option value="">No project</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <input
                type="number"
                min={5}
                max={480}
                value={taskMins}
                onChange={(e) => setTaskMins(e.target.value)}
                className="life-input w-20 rounded-xl px-2.5 py-2 text-sm"
              />
              <button
                type="submit"
                className="life-btn-primary inline-flex flex-1 items-center justify-center gap-1 rounded-xl px-3 py-2 text-xs font-semibold"
              >
                <Plus className="h-3.5 w-3.5" /> Add
              </button>
            </div>
          </form>

          <ul className="mt-5 divide-y divide-white/[0.06]">
            {tasks.length === 0 ? (
              <li className="py-3 text-xs text-zinc-400">No tasks in this view yet.</li>
            ) : (
              tasks.map((task) => {
                const isDone = task.status === "done";
                return (
                  <li
                    key={task.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          void updateTask(task.id, {
                            status: isDone ? "todo" : "done",
                          }).then(loadAll)
                        }
                        className={
                          isDone
                            ? "text-emerald-400"
                            : "text-zinc-500 hover:text-emerald-400"
                        }
                        aria-label="Toggle task complete"
                      >
                        <CheckCircle2 className="h-4.5 w-4.5" />
                      </button>
                      <div className="min-w-0">
                        <p
                          className={`truncate text-sm font-medium ${
                            isDone ? "text-zinc-500 line-through" : "text-zinc-100"
                          }`}
                        >
                          {task.title}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-2">
                          <DomainBadge domain={task.life_domain} />
                          {task.estimated_mins && (
                            <span className="text-[11px] text-zinc-400">
                              {task.estimated_mins}m
                            </span>
                          )}
                          {task.postpone_count > 0 && (
                            <span className="text-[11px] text-amber-300">
                              Postponed {task.postpone_count}×
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {!isDone && (
                        <button
                          type="button"
                          onClick={() => {
                            const next = new Date(Date.now() + 86_400_000).toISOString();
                            void postponeTask(task.id, next, "Deferred from Goals page").then(
                              loadAll
                            );
                          }}
                          className="life-btn-ghost rounded-lg px-2.5 py-1 text-[11px] font-medium"
                        >
                          Postpone +1d
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void deleteTask(task.id).then(loadAll)}
                        className="rounded-lg p-1 text-zinc-500 hover:text-rose-400"
                        aria-label="Delete task"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                );
              })
            )}
          </ul>
        </section>
      </div>
    </AppShell>
  );
}
