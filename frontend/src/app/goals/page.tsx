"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import {
  CheckCircle2,
  FolderKanban,
  ListChecks,
  Plus,
  Target,
  Trash2,
} from "lucide-react";

import { AppShell } from "@/components/AppShell";
import { DomainBadge } from "@/components/DomainBadge";
import { useAuth } from "@/components/AuthProvider";
import {
  LayerStage,
  LayerTabs,
  MotionCard,
  SlideOverDrawer,
} from "@/components/motion/LifeMotion";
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

type GoalsTab = "goals" | "projects" | "tasks";
type CreateKind = "goal" | "project" | "task";

export default function GoalsPage() {
  const { user, loading: authLoading } = useAuth();
  const [activeTab, setActiveTab] = useState<GoalsTab>("goals");
  const [domainFilter, setDomainFilter] = useState<LifeDomain | "all">("all");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [createKind, setCreateKind] = useState<CreateKind>("goal");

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

  function openCreateForCurrentTab() {
    setCreateKind(
      activeTab === "goals"
        ? "goal"
        : activeTab === "projects"
          ? "project"
          : "task"
    );
    setDrawerOpen(true);
  }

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
      setDrawerOpen(false);
      setActiveTab("goals");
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
      setDrawerOpen(false);
      setActiveTab("projects");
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
      setDrawerOpen(false);
      setActiveTab("tasks");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create task.");
    }
  }

  return (
    <AppShell
      title="Goals & Projects"
      subtitle="Connect long-term outcomes across your six life domains to projects and tasks"
      action={
        <button
          type="button"
          onClick={openCreateForCurrentTab}
          className="life-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold"
        >
          <Plus className="h-3.5 w-3.5" />
          Create
        </button>
      }
    >
      {/* Domain filter pills */}
      <div className="mb-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setDomainFilter("all")}
          className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
            domainFilter === "all"
              ? "border-slate-900 bg-slate-900 text-white dark:border-white/25 dark:bg-white dark:text-slate-900"
              : "border-slate-900/10 bg-white/70 text-slate-600 hover:text-slate-900 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-slate-400 dark:hover:text-white"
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
                ? "border-slate-900 bg-slate-900 text-white dark:border-white/25 dark:bg-white dark:text-slate-900"
                : "border-slate-900/10 bg-white/70 text-slate-600 hover:text-slate-900 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-slate-400 dark:hover:text-white"
            }`}
          >
            {LIFE_DOMAIN_META[d].label}
          </button>
        ))}
      </div>

      {/* Layer Switcher */}
      <div className="mb-6">
        <LayerTabs
          layoutId="goals-tabs"
          activeTab={activeTab}
          onChange={setActiveTab}
          tabs={[
            { id: "goals", label: "Goals", icon: Target, count: goals.length },
            {
              id: "projects",
              label: "Projects & Courses",
              icon: FolderKanban,
              count: projects.length,
            },
            {
              id: "tasks",
              label: "Tasks",
              icon: ListChecks,
              count: tasks.length,
            },
          ]}
        />
      </div>

      {error && (
        <div className="mb-6 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      <LayerStage activeKey={`${activeTab}-${domainFilter}`}>
        {activeTab === "goals" && (
          <div className="grid gap-4 sm:grid-cols-2">
            {loading && goals.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Loading goals...
              </p>
            ) : goals.length === 0 ? (
              <MotionCard index={0} className="p-8 text-center sm:col-span-2">
                <p className="text-sm font-medium text-slate-900 dark:text-white">
                  No goals in this view yet
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Use Create in the top right to define an outcome for this
                  domain.
                </p>
              </MotionCard>
            ) : (
              goals.map((goal, idx) => {
                const meta =
                  LIFE_DOMAIN_META[goal.life_domain] ??
                  LIFE_DOMAIN_META.productivity;
                return (
                  <MotionCard key={goal.id} index={idx} className="p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <DomainBadge domain={goal.life_domain} />
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            {goal.horizon.replace("_", " ")} · P{goal.priority}
                          </span>
                        </div>
                        <p className="mt-2.5 text-sm font-semibold text-slate-900 dark:text-white">
                          {goal.title}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void deleteGoal(goal.id).then(loadAll)}
                        className="rounded-lg p-1 text-slate-400 transition hover:text-rose-600 dark:text-slate-500 dark:hover:text-rose-400"
                        aria-label="Delete goal"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-3">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200/80 dark:bg-white/[0.08]">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${goal.progress_pct}%` }}
                          transition={{
                            duration: 0.65,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                          className="h-full rounded-full"
                          style={{
                            backgroundColor: meta.color,
                            boxShadow: `0 0 10px ${meta.color}55`,
                          }}
                        />
                      </div>
                      <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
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
                        className="life-btn-ghost px-2.5 py-1 text-[11px] font-medium"
                      >
                        +10%
                      </button>
                    </div>
                  </MotionCard>
                );
              })
            )}
          </div>
        )}

        {activeTab === "projects" && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {projects.length === 0 ? (
              <MotionCard
                index={0}
                className="p-8 text-center sm:col-span-2 lg:col-span-3"
              >
                <p className="text-sm font-medium text-slate-900 dark:text-white">
                  No projects in this view yet
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Click Create to add a course, research paper track, or ML
                  build.
                </p>
              </MotionCard>
            ) : (
              projects.map((project, idx) => (
                <MotionCard
                  key={project.id}
                  index={idx}
                  className="flex flex-col justify-between p-5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <DomainBadge domain={project.life_domain} />
                      <button
                        type="button"
                        onClick={() =>
                          void deleteProject(project.id).then(loadAll)
                        }
                        className="text-slate-400 transition hover:text-rose-600 dark:text-slate-500 dark:hover:text-rose-400"
                        aria-label="Delete project"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="mt-2.5 text-sm font-semibold text-slate-900 dark:text-white">
                      {project.title}
                    </p>
                    <p className="mt-0.5 text-[11px] capitalize text-slate-500 dark:text-slate-400">
                      {project.project_type.replace("_", " ")} ·{" "}
                      {project.status}
                    </p>
                  </div>
                  <div className="mt-4">
                    <button
                      type="button"
                      onClick={() =>
                        void updateProject(project.id, {
                          status:
                            project.status === "completed"
                              ? "active"
                              : "completed",
                        }).then(loadAll)
                      }
                      className="life-btn-ghost px-2.5 py-1 text-[11px] font-medium"
                    >
                      {project.status === "completed"
                        ? "Reopen"
                        : "Mark completed"}
                    </button>
                  </div>
                </MotionCard>
              ))
            )}
          </div>
        )}

        {activeTab === "tasks" && (
          <MotionCard index={0} className="p-6">
            <ul className="divide-y divide-slate-900/[0.06] dark:divide-white/[0.06]">
              {tasks.length === 0 ? (
                <li className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  No tasks in this view yet.
                </li>
              ) : (
                tasks.map((task) => {
                  const isDone = task.status === "done";
                  return (
                    <li
                      key={task.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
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
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-slate-400 transition hover:text-emerald-600 dark:text-slate-500 dark:hover:text-emerald-400"
                          }
                          aria-label="Toggle task complete"
                        >
                          <CheckCircle2 className="h-4.5 w-4.5" />
                        </button>
                        <div className="min-w-0">
                          <p
                            className={`truncate text-sm font-medium ${
                              isDone
                                ? "text-slate-400 line-through dark:text-slate-500"
                                : "text-slate-900 dark:text-slate-100"
                            }`}
                          >
                            {task.title}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-2">
                            <DomainBadge domain={task.life_domain} />
                            {task.estimated_mins && (
                              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                {task.estimated_mins}m
                              </span>
                            )}
                            {task.postpone_count > 0 && (
                              <span className="text-[11px] text-amber-700 dark:text-amber-300">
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
                              const next = new Date(
                                Date.now() + 86_400_000
                              ).toISOString();
                              void postponeTask(
                                task.id,
                                next,
                                "Deferred from Goals page"
                              ).then(loadAll);
                            }}
                            className="life-btn-ghost px-2.5 py-1 text-[11px] font-medium"
                          >
                            Postpone +1d
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void deleteTask(task.id).then(loadAll)}
                          className="rounded-lg p-1 text-slate-400 transition hover:text-rose-600 dark:text-slate-500 dark:hover:text-rose-400"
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
          </MotionCard>
        )}
      </LayerStage>

      {/* Slide-Over Creation Drawer */}
      <SlideOverDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Create Item"
        subtitle="Add a new goal, project track, or concrete task."
      >
        <div className="mb-5">
          <LayerTabs
            layoutId="goals-create-kind"
            activeTab={createKind}
            onChange={setCreateKind}
            tabs={[
              { id: "goal", label: "Goal" },
              { id: "project", label: "Project" },
              { id: "task", label: "Task" },
            ]}
          />
        </div>

        {createKind === "goal" && (
          <form onSubmit={handleCreateGoal} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Goal Title
              </label>
              <input
                type="text"
                required
                value={goalTitle}
                onChange={(e) => setGoalTitle(e.target.value)}
                placeholder="New goal title..."
                className="life-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Domain
                </label>
                <select
                  value={goalDomain}
                  onChange={(e) => setGoalDomain(e.target.value as LifeDomain)}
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
                  Horizon
                </label>
                <select
                  value={goalHorizon}
                  onChange={(e) => setGoalHorizon(e.target.value as GoalHorizon)}
                  className="life-input w-full px-3 py-2 text-sm"
                >
                  <option value="long_term">Long-term</option>
                  <option value="quarterly">Quarterly</option>
                  <option value="monthly">Monthly</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Priority
              </label>
              <select
                value={goalPriority}
                onChange={(e) => setGoalPriority(Number(e.target.value))}
                className="life-input w-full px-3 py-2 text-sm"
              >
                {[5, 4, 3, 2, 1].map((p) => (
                  <option key={p} value={p}>
                    P{p}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              className="life-btn-primary w-full px-4 py-2.5 text-xs font-semibold"
            >
              Create Goal
            </button>
          </form>
        )}

        {createKind === "project" && (
          <form onSubmit={handleCreateProject} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Project or Course Title
              </label>
              <input
                type="text"
                required
                value={projTitle}
                onChange={(e) => setProjTitle(e.target.value)}
                placeholder="Course, ML project, or paper track..."
                className="life-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Domain
                </label>
                <select
                  value={projDomain}
                  onChange={(e) => setProjDomain(e.target.value as LifeDomain)}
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
                  Type
                </label>
                <select
                  value={projType}
                  onChange={(e) => setProjType(e.target.value as ProjectType)}
                  className="life-input w-full px-3 py-2 text-sm"
                >
                  <option value="course">Course</option>
                  <option value="engineering">Engineering</option>
                  <option value="research_paper">Research Paper</option>
                  <option value="personal">Personal</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Linked Goal (optional)
              </label>
              <select
                value={projGoalId}
                onChange={(e) => setProjGoalId(e.target.value)}
                className="life-input w-full px-3 py-2 text-xs"
              >
                <option value="">No linked goal</option>
                {goals.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              className="life-btn-primary w-full px-4 py-2.5 text-xs font-semibold"
            >
              Create Project
            </button>
          </form>
        )}

        {createKind === "task" && (
          <form onSubmit={handleCreateTask} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Task Title
              </label>
              <input
                type="text"
                required
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="Concrete next action..."
                className="life-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Domain
                </label>
                <select
                  value={taskDomain}
                  onChange={(e) => setTaskDomain(e.target.value as LifeDomain)}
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
                  Minutes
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

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Linked Project (optional)
              </label>
              <select
                value={taskProjectId}
                onChange={(e) => setTaskProjectId(e.target.value)}
                className="life-input w-full px-3 py-2 text-xs"
              >
                <option value="">No project</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              className="life-btn-primary w-full px-4 py-2.5 text-xs font-semibold"
            >
              Create Task
            </button>
          </form>
        )}
      </SlideOverDrawer>
    </AppShell>
  );
}
