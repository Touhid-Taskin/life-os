export type LifeDomain =
  | "academics"
  | "learning_career"
  | "physical_health"
  | "personal_dev"
  | "spiritual"
  | "productivity";

export type GoalHorizon = "long_term" | "quarterly" | "monthly";
export type GoalStatus = "active" | "paused" | "completed" | "archived";

export type ProjectType = "course" | "engineering" | "research_paper" | "personal";
export type ProjectStatus = "active" | "paused" | "completed" | "archived";

export type TaskStatus = "todo" | "in_progress" | "done" | "cancelled";

export const LIFE_DOMAINS: LifeDomain[] = [
  "academics",
  "learning_career",
  "physical_health",
  "personal_dev",
  "spiritual",
  "productivity",
];

export const LIFE_DOMAIN_META: Record<
  LifeDomain,
  { label: string; badgeClass: string; dotClass: string; color: string }
> = {
  academics: {
    label: "Academics",
    badgeClass:
      "bg-indigo-50 text-indigo-700 border-indigo-200/80 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-400/25",
    dotClass: "bg-indigo-500 dark:bg-indigo-400",
    color: "#6366F1",
  },
  learning_career: {
    label: "Learning & Career",
    badgeClass:
      "bg-sky-50 text-sky-700 border-sky-200/80 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-400/25",
    dotClass: "bg-sky-500 dark:bg-sky-400",
    color: "#0EA5E9",
  },
  physical_health: {
    label: "Physical Health",
    badgeClass:
      "bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/25",
    dotClass: "bg-emerald-500 dark:bg-emerald-400",
    color: "#10B981",
  },
  personal_dev: {
    label: "Personal Dev",
    badgeClass:
      "bg-amber-50 text-amber-800 border-amber-200/80 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-400/25",
    dotClass: "bg-amber-500 dark:bg-amber-400",
    color: "#F59E0B",
  },
  spiritual: {
    label: "Spiritual",
    badgeClass:
      "bg-violet-50 text-violet-700 border-violet-200/80 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-400/25",
    dotClass: "bg-violet-500 dark:bg-violet-400",
    color: "#8B5CF6",
  },
  productivity: {
    label: "Productivity",
    badgeClass:
      "bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200/80 dark:bg-fuchsia-500/15 dark:text-fuchsia-300 dark:border-fuchsia-400/25",
    dotClass: "bg-fuchsia-500 dark:bg-fuchsia-400",
    color: "#D946EF",
  },
};

export interface Profile {
  id: string;
  display_name: string | null;
  timezone: string;
  wake_time: string | null;
  sleep_time: string | null;
  daily_focus_target_mins: number;
  morning_briefing_time: string;
  evening_reflection_time: string;
  weekly_review_day: number;
  preferences: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface ProfileUpdate {
  display_name?: string | null;
  timezone?: string;
  wake_time?: string | null;
  sleep_time?: string | null;
  daily_focus_target_mins?: number;
  morning_briefing_time?: string;
  evening_reflection_time?: string;
  weekly_review_day?: number;
  preferences?: Record<string, unknown>;
}

export interface Goal {
  id: string;
  user_id: string;
  life_domain: LifeDomain;
  title: string;
  description: string | null;
  horizon: GoalHorizon;
  status: GoalStatus;
  priority: number;
  target_date: string | null;
  progress_pct: number;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface GoalCreate {
  life_domain: LifeDomain;
  title: string;
  description?: string | null;
  horizon?: GoalHorizon;
  status?: GoalStatus;
  priority?: number;
  target_date?: string | null;
  progress_pct?: number;
}

export interface GoalUpdate {
  life_domain?: LifeDomain;
  title?: string;
  description?: string | null;
  horizon?: GoalHorizon;
  status?: GoalStatus;
  priority?: number;
  target_date?: string | null;
  progress_pct?: number;
}

export interface Project {
  id: string;
  user_id: string;
  goal_id: string | null;
  life_domain: LifeDomain;
  title: string;
  description: string | null;
  project_type: ProjectType;
  status: ProjectStatus;
  deadline: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface ProjectCreate {
  goal_id?: string | null;
  life_domain: LifeDomain;
  title: string;
  description?: string | null;
  project_type?: ProjectType;
  status?: ProjectStatus;
  deadline?: string | null;
}

export interface ProjectUpdate {
  goal_id?: string | null;
  life_domain?: LifeDomain;
  title?: string;
  description?: string | null;
  project_type?: ProjectType;
  status?: ProjectStatus;
  deadline?: string | null;
}

export interface Task {
  id: string;
  user_id: string;
  goal_id: string | null;
  project_id: string | null;
  life_domain: LifeDomain;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: number;
  estimated_mins: number | null;
  due_at: string | null;
  completed_at: string | null;
  postpone_count: number;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface TaskCreate {
  goal_id?: string | null;
  project_id?: string | null;
  life_domain: LifeDomain;
  title: string;
  description?: string | null;
  status?: TaskStatus;
  priority?: number;
  estimated_mins?: number | null;
  due_at?: string | null;
}

export interface TaskUpdate {
  goal_id?: string | null;
  project_id?: string | null;
  life_domain?: LifeDomain;
  title?: string;
  description?: string | null;
  status?: TaskStatus;
  priority?: number;
  estimated_mins?: number | null;
  due_at?: string | null;
}

export interface TaskCounts {
  todo: number;
  in_progress: number;
  done: number;
  total: number;
  completion_pct: number;
}

export interface DashboardSummary {
  todays_priorities: Task[];
  upcoming_deadlines: Task[];
  active_goals: Goal[];
  task_counts: TaskCounts;
  active_focus_session: {
    id: string;
    subject: string;
    life_domain: LifeDomain;
    planned_mins: number;
    started_at: string;
  } | null;
  latest_briefing: {
    id: string;
    briefing_type: "morning" | "evening" | "weekly";
    briefing_date: string;
    title: string;
    content_markdown: string;
  } | null;
}

export type PlanStatus = "draft" | "approved" | "revised";
export type ActionStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "executed"
  | "failed";

export interface PlanBlock {
  start_time: string;
  end_time: string;
  title: string;
  life_domain: LifeDomain;
  task_id?: string | null;
  duration_mins: number;
  notes?: string | null;
}

export interface DailyPlan {
  id: string;
  user_id: string;
  plan_date: string;
  status: PlanStatus;
  capacity_mins: number | null;
  blocks: PlanBlock[];
  ai_rationale: string | null;
  approved_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface DailyPlanUpsert {
  blocks: PlanBlock[];
  capacity_mins?: number | null;
  ai_rationale?: string | null;
}

export interface ChatThread {
  id: string;
  user_id: string;
  title: string;
  archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface ChatToolCall {
  tool_name: string;
  arguments: Record<string, unknown>;
  status: "ok" | "error";
}

export interface ChatMessage {
  id: string;
  user_id: string;
  thread_id: string;
  role: "user" | "assistant" | "system" | "tool";
  content: string;
  tool_calls: ChatToolCall[];
  agent_run_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface PendingAction {
  id: string;
  user_id: string;
  agent_run_id: string | null;
  tool_name: string;
  arguments: Record<string, unknown>;
  summary: string;
  reason: string | null;
  status: ActionStatus;
  resolved_at: string | null;
  execution_result: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}

export interface AgentChatResponse {
  thread_id: string;
  user_message: ChatMessage;
  assistant_message: ChatMessage;
  pending_actions: PendingAction[];
  tools_called: ChatToolCall[];
  agent_run_id: string;
}

export interface StreamChatCallbacks {
  onToolStart?: (data: { tool_name: string; arguments: Record<string, unknown> }) => void;
  onToolResult?: (data: {
    tool_name: string;
    status: string;
    pending_action_id?: string | null;
  }) => void;
  onPendingAction?: (action: PendingAction) => void;
  onMessage?: (response: AgentChatResponse) => void;
  onDone?: () => void;
  onError?: (detail: string) => void;
}

export type HabitType = "boolean" | "duration" | "workout" | "prayer" | "reading";
export type FocusStatus = "active" | "completed" | "abandoned";
export type MemoryCategory =
  | "preference"
  | "goal_context"
  | "behavioral_observation";
export type MemoryStatus = "proposed" | "confirmed" | "archived";

export interface FocusSession {
  id: string;
  user_id: string;
  task_id: string | null;
  life_domain: LifeDomain;
  subject: string;
  status: FocusStatus;
  planned_mins: number;
  actual_mins: number | null;
  started_at: string;
  ended_at: string | null;
  interruptions_count: number;
  interruption_notes: string | null;
  quality_rating: number | null;
  created_at: string;
  updated_at: string;
}

export interface FocusSessionStart {
  subject: string;
  life_domain: LifeDomain;
  planned_mins: number;
  task_id?: string | null;
}

export interface FocusSessionEnd {
  status: "completed" | "abandoned";
  actual_mins?: number | null;
  interruptions_count?: number;
  interruption_notes?: string | null;
  quality_rating?: number | null;
}

export interface FocusStats {
  today_mins: number;
  week_mins: number;
  sessions_completed_7d: number;
  sessions_abandoned_7d: number;
  avg_session_mins_7d: number;
  total_interruptions_7d: number;
  active_session: FocusSession | null;
}

export interface HabitWithStats {
  id: string;
  user_id: string;
  life_domain: LifeDomain;
  name: string;
  description: string | null;
  habit_type: HabitType;
  target_per_week: number;
  preferred_time: string | null;
  is_active: boolean;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  completed_last_7d: number;
  consistency_7d_pct: number;
  current_streak_days: number;
  logged_today: boolean;
}

export interface HabitCreate {
  life_domain: LifeDomain;
  name: string;
  description?: string | null;
  habit_type?: HabitType;
  target_per_week?: number;
  preferred_time?: string | null;
}

export interface HabitLog {
  id: string;
  user_id: string;
  habit_id: string;
  logged_date: string;
  completed: boolean;
  value_numeric: number | null;
  notes: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface HabitLogCreate {
  habit_id: string;
  logged_date?: string | null;
  completed?: boolean;
  value_numeric?: number | null;
  notes?: string | null;
  metadata?: Record<string, unknown>;
}

export interface Reflection {
  id: string;
  user_id: string;
  reflection_date: string;
  went_well: string | null;
  went_wrong: string | null;
  learned: string | null;
  gratitude: string[];
  prayer_reflection: string | null;
  mood_score: number | null;
  ai_summary: string | null;
  created_at: string;
  updated_at: string;
}

export interface ReflectionUpsert {
  went_well?: string | null;
  went_wrong?: string | null;
  learned?: string | null;
  gratitude?: string[];
  prayer_reflection?: string | null;
  mood_score?: number | null;
  ai_summary?: string | null;
}

export interface AgentMemory {
  id: string;
  user_id: string;
  category: MemoryCategory;
  content: string;
  provenance: string;
  source_run_id: string | null;
  confidence: number;
  status: MemoryStatus;
  last_validated_at: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface MemoryCreate {
  category: MemoryCategory;
  content: string;
  provenance?: string;
  confidence?: number;
  status?: MemoryStatus;
}

export interface MemoryUpdate {
  category?: MemoryCategory;
  content?: string;
  confidence?: number;
  status?: MemoryStatus;
}

export type BriefingType = "morning" | "evening" | "weekly";

export interface ObservedFact {
  category: string;
  statement: string;
  metric_value: unknown;
}

export interface BehavioralHypothesis {
  statement: string;
  confidence: number;
  supporting_facts: string[];
}

export interface BehavioralExperiment {
  title: string;
  action: string;
  metric_to_track: string;
  duration_days: number;
}

export interface HabitTrendItem {
  habit_id: string;
  name: string;
  life_domain: string;
  current_7d: number;
  previous_7d: number;
  delta: number;
  trend: "improving" | "steady" | "declining";
  is_morning_routine: boolean;
}

export interface PostponedTaskItem {
  task_id: string;
  title: string;
  life_domain: string;
  postpone_count: number;
  status: string;
}

export interface WeeklyAnalytics {
  window_days: number;
  tasks_completed_7d: number;
  tasks_pending: number;
  total_postponements: number;
  repeatedly_postponed_tasks: PostponedTaskItem[];
  focus_mins_7d: number;
  focus_mins_prev_7d: number;
  focus_delta_pct: number | null;
  avg_focus_session_mins: number;
  focus_interruptions_7d: number;
  habit_trends: HabitTrendItem[];
  morning_routine_consistency_pct: number | null;
  reflections_logged_7d: number;
  avg_mood_7d: number | null;
  observed_facts: ObservedFact[];
  hypotheses: BehavioralHypothesis[];
  recommended_experiments: BehavioralExperiment[];
}

export interface ActivityHistory {
  days: number;
  tasks_completed: number;
  tasks_postponed: number;
  focus_sessions_count: number;
  focus_total_mins: number;
  habit_checkins_count: number;
  reflections_count: number;
  daily_plans_count: number;
  recent_events: Array<Record<string, unknown>>;
}

export interface LearningRecommendation {
  item_type: "task" | "research_paper" | "engineering_project" | "course" | "suggestion";
  title: string;
  reason: string;
  project_id: string | null;
  task_id: string | null;
}

export interface LearningRoadmap {
  projects: Project[];
  research_papers: Project[];
  courses: Project[];
  pending_learning_tasks: Task[];
  completed_learning_tasks_7d: number;
  next_recommendation: LearningRecommendation;
}

export interface Briefing {
  id: string;
  user_id: string;
  briefing_type: BriefingType;
  briefing_date: string;
  agent_run_id: string | null;
  title: string;
  content_markdown: string;
  structured_data: Record<string, unknown>;
  read_at: string | null;
  created_at: string;
  updated_at: string;
}
