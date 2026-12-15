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

  // Create Goal form state
  const [goalTitle, setGoalTitle] = useState("");
  const [goalDomain, setGoalDomain] = useState<LifeDomain>("learning_career");
  const [goalHorizon, setGoalHorizon] = useState<GoalHorizon>("quarterly");
  const [goalPriority, setGoalPriority] = useState(4);

  // Create Project form state
  const [projTitle, setProjTitle] = useState("");
  const [projDomain, setProjDomain] = useState<LifeDomain>("academics");
  const [projType, setProjType] = useState<ProjectType>("course");
  const [projGoalId, setProjGoalId] = useState("");

  // Create Task form state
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
              ? "border-[#1C1917] bg-[#1C1917] text-white"
              : "border-[#1C1917]/10 bg-white text-[#57534E] hover:text-[#1C1917]"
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
                ? "border-[#1C1917] bg-[#1C1917] text-white"
                : "border-[#1C1917]/10 bg-white text-[#57534E] hover:text-[#1C1917]"
            }`}
          >
            {LIFE_DOMAIN_META[d].label}
          </button>
        ))}
      </div>

      {error && (
        <div className="mb-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}

      <div className="space-y-8">
        {/* Section 1: Goals */}
        <section className="rounded-2xl border border-[#1C1917]/8 bg-white p-6 shadow-[0_1px_2px_rgba(28,25,23,0.04)]">
          <h3 className="text-sm font-semibold text-[#1C1917]">Goals</h3>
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
              className="rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3 py-2 text-sm outline-none focus:border-[#1C1917] lg:col-span-2"
            />
            <select
              value={goalDomain}
              onChange={(e) => setGoalDomain(e.target.value as LifeDomain)}
              className="rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3 py-2 text-sm outline-none"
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
              className="rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3 py-2 text-sm outline-none"
            >
              <option value="long_term">Long-term</option>
              <option value="quarterly">Quarterly</option>
              <option value="monthly">Monthly</option>
            </select>
            <div className="flex gap-2">
              <select
                value={goalPriority}
                onChange={(e) => setGoalPriority(Number(e.target.value))}
                className="w-20 rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-2.5 py-2 text-sm outline-none"
              >
                {[5, 4, 3, 2, 1].map((p) => (
                  <option key={p} value={p}>
                    P{p}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-[#1C1917] px-3 py-2 text-xs font-medium text-white hover:bg-[#292524]"
              >
                <Plus className="h-3.5 w-3.5" /> Add
              </button>
            </div>
          </form>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {loading && goals.length === 0 ? (
              <p className="text-xs text-[#78716C]">Loading goals...</p>
            ) : goals.length === 0 ? (
              <p className="text-xs text-[#78716C]">No goals in this view yet.</p>
            ) : (
              goals.map((goal) => (
                <div
                  key={goal.id}
                  className="rounded-xl border border-[#1C1917]/8 bg-[#FAF9F6] p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <DomainBadge domain={goal.life_domain} />
                        <span className="text-[11px] text-[#78716C]">
                          {goal.horizon.replace("_", " ")} · P{goal.priority}
                        </span>
                      </div>
                      <p className="mt-2 text-sm font-semibold text-[#1C1917]">
                        {goal.title}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void deleteGoal(goal.id).then(loadAll)}
                      className="rounded-lg p-1 text-[#A8A29E] hover:text-red-600"
                      aria-label="Delete goal"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-3">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#E7E5E4]">
                      <div
                        className="h-full rounded-full bg-[#1C1917]"
                        style={{ width: `${goal.progress_pct}%` }}
                      />
                    </div>
                    <span className="text-xs font-medium text-[#44403C]">
                      {goal.progress_pct}%
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        void updateGoal(goal.id, {
                          progress_pct: Math.min(100, goal.progress_pct + 10),
                          status:
                            goal.progress_pct + 10 >= 100 ? "completed" : "active",
                        }).then(loadAll)
                      }
                      className="rounded-lg border border-[#1C1917]/12 bg-white px-2 py-1 text-[11px] font-medium text-[#1C1917] hover:bg-[#F5F5F4]"
                    >
                      +10%
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Section 2: Projects */}
        <section className="rounded-2xl border border-[#1C1917]/8 bg-white p-6 shadow-[0_1px_2px_rgba(28,25,23,0.04)]">
          <h3 className="text-sm font-semibold text-[#1C1917]">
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
              className="rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3 py-2 text-sm outline-none focus:border-[#1C1917] lg:col-span-2"
            />
            <select
              value={projDomain}
              onChange={(e) => setProjDomain(e.target.value as LifeDomain)}
              className="rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3 py-2 text-sm outline-none"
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
              className="rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3 py-2 text-sm outline-none"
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
                className="min-w-0 flex-1 rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-2.5 py-2 text-xs outline-none"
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
                className="inline-flex items-center gap-1 rounded-xl bg-[#1C1917] px-3 py-2 text-xs font-medium text-white hover:bg-[#292524]"
              >
                <Plus className="h-3.5 w-3.5" /> Add
              </button>
            </div>
          </form>

          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {projects.length === 0 ? (
              <p className="text-xs text-[#78716C]">No projects in this view yet.</p>
            ) : (
              projects.map((project) => (
                <div
                  key={project.id}
                  className="flex flex-col justify-between rounded-xl border border-[#1C1917]/8 bg-[#FAF9F6] p-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <DomainBadge domain={project.life_domain} />
                      <button
                        type="button"
                        onClick={() => void deleteProject(project.id).then(loadAll)}
                        className="text-[#A8A29E] hover:text-red-600"
                        aria-label="Delete project"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="mt-2 text-sm font-semibold text-[#1C1917]">
                      {project.title}
                    </p>
                    <p className="mt-0.5 text-[11px] capitalize text-[#78716C]">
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
                      className="rounded-lg border border-[#1C1917]/12 bg-white px-2.5 py-1 text-[11px] font-medium text-[#44403C]"
                    >
                      {project.status === "completed" ? "Reopen" : "Mark completed"}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Section 3: Tasks */}
        <section className="rounded-2xl border border-[#1C1917]/8 bg-white p-6 shadow-[0_1px_2px_rgba(28,25,23,0.04)]">
          <h3 className="text-sm font-semibold text-[#1C1917]">Tasks</h3>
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
              className="rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3 py-2 text-sm outline-none focus:border-[#1C1917] lg:col-span-2"
            />
            <select
              value={taskDomain}
              onChange={(e) => setTaskDomain(e.target.value as LifeDomain)}
              className="rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3 py-2 text-sm outline-none"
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
              className="rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3 py-2 text-xs outline-none"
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
                className="w-20 rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-2.5 py-2 text-sm outline-none"
              />
              <button
                type="submit"
                className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-[#1C1917] px-3 py-2 text-xs font-medium text-white hover:bg-[#292524]"
              >
                <Plus className="h-3.5 w-3.5" /> Add
              </button>
            </div>
          </form>

          <ul className="mt-5 divide-y divide-[#1C1917]/6">
            {tasks.length === 0 ? (
              <li className="py-3 text-xs text-[#78716C]">No tasks in this view yet.</li>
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
                            ? "text-emerald-600"
                            : "text-[#A8A29E] hover:text-emerald-600"
                        }
                        aria-label="Toggle task complete"
                      >
                        <CheckCircle2 className="h-4.5 w-4.5" />
                      </button>
                      <div className="min-w-0">
                        <p
                          className={`truncate text-sm font-medium ${
                            isDone ? "text-[#A8A29E] line-through" : "text-[#1C1917]"
                          }`}
                        >
                          {task.title}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-2">
                          <DomainBadge domain={task.life_domain} />
                          {task.estimated_mins && (
                            <span className="text-[11px] text-[#78716C]">
                              {task.estimated_mins}m
                            </span>
                          )}
                          {task.postpone_count > 0 && (
                            <span className="text-[11px] text-amber-700">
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
                          className="rounded-lg border border-[#1C1917]/10 px-2.5 py-1 text-[11px] font-medium text-[#57534E] hover:bg-[#F7F6F3]"
                        >
                          Postpone +1d
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void deleteTask(task.id).then(loadAll)}
                        className="rounded-lg p-1 text-[#A8A29E] hover:text-red-600"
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
