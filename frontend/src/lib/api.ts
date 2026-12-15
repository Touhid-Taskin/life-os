import { getSupabaseBrowserClient } from "@/lib/supabase";
import type {
  ActivityHistory,
  AgentChatResponse,
  AgentMemory,
  Briefing,
  BriefingType,
  ChatMessage,
  ChatThread,
  DailyPlan,
  DailyPlanUpsert,
  DashboardSummary,
  FocusSession,
  FocusSessionEnd,
  FocusSessionStart,
  FocusStats,
  Goal,
  GoalCreate,
  GoalUpdate,
  HabitCreate,
  HabitLog,
  HabitLogCreate,
  HabitWithStats,
  LearningRoadmap,
  LifeDomain,
  MemoryCategory,
  MemoryCreate,
  MemoryStatus,
  MemoryUpdate,
  PendingAction,
  Profile,
  ProfileUpdate,
  Project,
  ProjectCreate,
  ProjectUpdate,
  Reflection,
  ReflectionUpsert,
  StreamChatCallbacks,
  Task,
  TaskCreate,
  TaskStatus,
  TaskUpdate,
  WeeklyAnalytics,
} from "@/types/api";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000"
).replace(/\/$/, "");

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const supabase = getSupabaseBrowserClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.access_token) {
    throw new ApiError(401, "Your session has expired. Please sign in again.");
  }

  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${session.access_token}`);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers,
    });
  } catch {
    throw new ApiError(
      0,
      `Cannot reach FastAPI backend at ${API_BASE_URL}. Make sure uvicorn is running.`
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get("content-type") ?? "";
  const isJson = contentType.includes("application/json");
  const body = isJson ? await response.json() : await response.text();

  if (!response.ok) {
    const detail =
      typeof body === "object" && body !== null && "detail" in body
        ? String((body as { detail: unknown }).detail)
        : `Request failed with status ${response.status}`;
    throw new ApiError(response.status, detail);
  }

  return body as T;
}

// Profile
export const getProfile = (): Promise<Profile> => apiFetch<Profile>("/api/v1/me");
export const updateProfile = (payload: ProfileUpdate): Promise<Profile> =>
  apiFetch<Profile>("/api/v1/me", {
    method: "PATCH",
    body: JSON.stringify(payload),
  });

// Dashboard
export const getDashboardSummary = (): Promise<DashboardSummary> =>
  apiFetch<DashboardSummary>("/api/v1/dashboard/summary");

// Goals
export const listGoals = (domain?: LifeDomain): Promise<Goal[]> => {
  const qs = domain ? `?life_domain=${encodeURIComponent(domain)}` : "";
  return apiFetch<Goal[]>(`/api/v1/goals${qs}`);
};
export const createGoal = (payload: GoalCreate): Promise<Goal> =>
  apiFetch<Goal>("/api/v1/goals", {
    method: "POST",
    body: JSON.stringify(payload),
  });
export const updateGoal = (goalId: string, payload: GoalUpdate): Promise<Goal> =>
  apiFetch<Goal>(`/api/v1/goals/${goalId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
export const deleteGoal = (goalId: string): Promise<void> =>
  apiFetch<void>(`/api/v1/goals/${goalId}`, { method: "DELETE" });

// Projects
export const listProjects = (domain?: LifeDomain): Promise<Project[]> => {
  const qs = domain ? `?life_domain=${encodeURIComponent(domain)}` : "";
  return apiFetch<Project[]>(`/api/v1/projects${qs}`);
};
export const createProject = (payload: ProjectCreate): Promise<Project> =>
  apiFetch<Project>("/api/v1/projects", {
    method: "POST",
    body: JSON.stringify(payload),
  });
export const updateProject = (
  projectId: string,
  payload: ProjectUpdate
): Promise<Project> =>
  apiFetch<Project>(`/api/v1/projects/${projectId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
export const deleteProject = (projectId: string): Promise<void> =>
  apiFetch<void>(`/api/v1/projects/${projectId}`, { method: "DELETE" });

// Tasks
export const listTasks = (params?: {
  life_domain?: LifeDomain;
  status?: TaskStatus;
}): Promise<Task[]> => {
  const sp = new URLSearchParams();
  if (params?.life_domain) sp.set("life_domain", params.life_domain);
  if (params?.status) sp.set("status", params.status);
  const qs = sp.toString() ? `?${sp.toString()}` : "";
  return apiFetch<Task[]>(`/api/v1/tasks${qs}`);
};
export const createTask = (payload: TaskCreate): Promise<Task> =>
  apiFetch<Task>("/api/v1/tasks", {
    method: "POST",
    body: JSON.stringify(payload),
  });
export const updateTask = (taskId: string, payload: TaskUpdate): Promise<Task> =>
  apiFetch<Task>(`/api/v1/tasks/${taskId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
export const postponeTask = (
  taskId: string,
  newDueAt: string,
  reason?: string
): Promise<Task> =>
  apiFetch<Task>(`/api/v1/tasks/${taskId}/postpone`, {
    method: "POST",
    body: JSON.stringify({ new_due_at: newDueAt, reason }),
  });
export const deleteTask = (taskId: string): Promise<void> =>
  apiFetch<void>(`/api/v1/tasks/${taskId}`, { method: "DELETE" });

// Daily Plans
export const getTodaysPlan = (): Promise<DailyPlan | null> =>
  apiFetch<DailyPlan | null>("/api/v1/plans/today");

export const getPlanByDate = async (
  planDate: string
): Promise<DailyPlan | null> => {
  try {
    return await apiFetch<DailyPlan>(`/api/v1/plans/${planDate}`);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) {
      return null;
    }
    throw err;
  }
};

export const upsertPlan = (
  planDate: string,
  payload: DailyPlanUpsert
): Promise<DailyPlan> =>
  apiFetch<DailyPlan>(`/api/v1/plans/${planDate}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });

export const approvePlan = (planDate: string): Promise<DailyPlan> =>
  apiFetch<DailyPlan>(`/api/v1/plans/${planDate}/approve`, {
    method: "POST",
  });

// AI Chat & HITL Pending Actions
export const listChatThreads = (): Promise<ChatThread[]> =>
  apiFetch<ChatThread[]>("/api/v1/chat/threads");

export const createChatThread = (title = "New Conversation"): Promise<ChatThread> =>
  apiFetch<ChatThread>("/api/v1/chat/threads", {
    method: "POST",
    body: JSON.stringify({ title }),
  });

export const listChatMessages = (threadId: string): Promise<ChatMessage[]> =>
  apiFetch<ChatMessage[]>(`/api/v1/chat/threads/${threadId}/messages`);

export const sendChatMessage = (
  threadId: string,
  content: string,
  useProModel = false
): Promise<AgentChatResponse> =>
  apiFetch<AgentChatResponse>(`/api/v1/chat/threads/${threadId}/messages`, {
    method: "POST",
    body: JSON.stringify({ content, use_pro_model: useProModel }),
  });

export async function streamChatMessage(
  threadId: string,
  content: string,
  useProModel: boolean,
  callbacks: StreamChatCallbacks
): Promise<void> {
  const supabase = getSupabaseBrowserClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.access_token) {
    throw new ApiError(401, "Your session has expired. Please sign in again.");
  }

  let response: Response;
  try {
    response = await fetch(
      `${API_BASE_URL}/api/v1/chat/threads/${threadId}/stream`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ content, use_pro_model: useProModel }),
      }
    );
  } catch {
    throw new ApiError(
      0,
      `Cannot reach FastAPI backend at ${API_BASE_URL}. Make sure uvicorn is running.`
    );
  }

  if (!response.ok || !response.body) {
    const text = await response.text();
    throw new ApiError(response.status, text || `Stream failed (${response.status})`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  const dispatchFrame = (rawFrame: string) => {
    const lines = rawFrame.split("\n");
    let eventName = "message";
    const dataLines: string[] = [];

    for (const line of lines) {
      if (line.startsWith("event:")) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith("data:")) {
        dataLines.push(line.slice(5).trim());
      }
    }

    if (dataLines.length === 0) return;
    const payload = JSON.parse(dataLines.join("\n")) as Record<string, unknown>;

    if (eventName === "tool_start") {
      callbacks.onToolStart?.(
        payload as { tool_name: string; arguments: Record<string, unknown> }
      );
    } else if (eventName === "tool_result") {
      callbacks.onToolResult?.(
        payload as {
          tool_name: string;
          status: string;
          pending_action_id?: string | null;
        }
      );
    } else if (eventName === "pending_action") {
      callbacks.onPendingAction?.(payload as unknown as PendingAction);
    } else if (eventName === "message") {
      callbacks.onMessage?.(payload as unknown as AgentChatResponse);
    } else if (eventName === "done") {
      callbacks.onDone?.();
    } else if (eventName === "error") {
      callbacks.onError?.(
        String(payload.detail ?? "Streaming agent turn failed.")
      );
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, "\n");

    let sepIndex = buffer.indexOf("\n\n");
    while (sepIndex !== -1) {
      const frame = buffer.slice(0, sepIndex).trim();
      buffer = buffer.slice(sepIndex + 2);
      if (frame) dispatchFrame(frame);
      sepIndex = buffer.indexOf("\n\n");
    }
  }

  const trailing = buffer.trim();
  if (trailing) dispatchFrame(trailing);
}

export const listPendingActions = (): Promise<PendingAction[]> =>
  apiFetch<PendingAction[]>("/api/v1/actions/pending");

export const approvePendingAction = (actionId: string): Promise<PendingAction> =>
  apiFetch<PendingAction>(`/api/v1/actions/${actionId}/approve`, {
    method: "POST",
  });

export const rejectPendingAction = (actionId: string): Promise<PendingAction> =>
  apiFetch<PendingAction>(`/api/v1/actions/${actionId}/reject`, {
    method: "POST",
  });

// Focus Tracker
export const listFocusSessions = (): Promise<FocusSession[]> =>
  apiFetch<FocusSession[]>("/api/v1/focus/sessions");

export const getFocusStats = (): Promise<FocusStats> =>
  apiFetch<FocusStats>("/api/v1/focus/stats");

export const startFocusSession = (
  payload: FocusSessionStart
): Promise<FocusSession> =>
  apiFetch<FocusSession>("/api/v1/focus/sessions/start", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const endFocusSession = (
  sessionId: string,
  payload: FocusSessionEnd
): Promise<FocusSession> =>
  apiFetch<FocusSession>(`/api/v1/focus/sessions/${sessionId}/end`, {
    method: "POST",
    body: JSON.stringify(payload),
  });

// Habits & Wellness
export const listHabits = (domain?: LifeDomain): Promise<HabitWithStats[]> => {
  const qs = domain ? `?life_domain=${encodeURIComponent(domain)}` : "";
  return apiFetch<HabitWithStats[]>(`/api/v1/habits${qs}`);
};

export const createHabit = (payload: HabitCreate): Promise<HabitWithStats> =>
  apiFetch<HabitWithStats>("/api/v1/habits", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const deleteHabit = (habitId: string): Promise<void> =>
  apiFetch<void>(`/api/v1/habits/${habitId}`, { method: "DELETE" });

export const listHabitLogs = (habitId?: string): Promise<HabitLog[]> => {
  const qs = habitId ? `?habit_id=${encodeURIComponent(habitId)}` : "";
  return apiFetch<HabitLog[]>(`/api/v1/habits/logs${qs}`);
};

export const logHabitEntry = (payload: HabitLogCreate): Promise<HabitLog> =>
  apiFetch<HabitLog>("/api/v1/habits/logs", {
    method: "POST",
    body: JSON.stringify(payload),
  });

// Reflections
export const listReflections = (): Promise<Reflection[]> =>
  apiFetch<Reflection[]>("/api/v1/reflections");

export const getReflectionByDate = async (
  reflectionDate: string
): Promise<Reflection | null> => {
  try {
    return await apiFetch<Reflection>(`/api/v1/reflections/${reflectionDate}`);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) {
      return null;
    }
    throw err;
  }
};

export const upsertReflection = (
  reflectionDate: string,
  payload: ReflectionUpsert
): Promise<Reflection> =>
  apiFetch<Reflection>(`/api/v1/reflections/${reflectionDate}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });

// Persistent Memories
export const listMemories = (params?: {
  category?: MemoryCategory;
  status?: MemoryStatus;
}): Promise<AgentMemory[]> => {
  const sp = new URLSearchParams();
  if (params?.category) sp.set("category", params.category);
  if (params?.status) sp.set("status", params.status);
  const qs = sp.toString() ? `?${sp.toString()}` : "";
  return apiFetch<AgentMemory[]>(`/api/v1/memories${qs}`);
};

export const createMemory = (payload: MemoryCreate): Promise<AgentMemory> =>
  apiFetch<AgentMemory>("/api/v1/memories", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const updateMemory = (
  memoryId: string,
  payload: MemoryUpdate
): Promise<AgentMemory> =>
  apiFetch<AgentMemory>(`/api/v1/memories/${memoryId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });

export const deleteMemory = (memoryId: string): Promise<void> =>
  apiFetch<void>(`/api/v1/memories/${memoryId}`, { method: "DELETE" });

// Behavioural Analytics, Learning Roadmap & Briefings
export const getWeeklyAnalytics = (days = 7): Promise<WeeklyAnalytics> =>
  apiFetch<WeeklyAnalytics>(`/api/v1/analytics/weekly?days=${days}`);

export const getActivityHistory = (days = 14): Promise<ActivityHistory> =>
  apiFetch<ActivityHistory>(`/api/v1/analytics/activity?days=${days}`);

export const getLearningRoadmap = (): Promise<LearningRoadmap> =>
  apiFetch<LearningRoadmap>("/api/v1/analytics/learning-roadmap");

export const listBriefings = (briefingType?: BriefingType): Promise<Briefing[]> => {
  const qs = briefingType ? `?briefing_type=${encodeURIComponent(briefingType)}` : "";
  return apiFetch<Briefing[]>(`/api/v1/briefings${qs}`);
};

export const triggerBriefing = (briefingType: BriefingType): Promise<Briefing> =>
  apiFetch<Briefing>(`/api/v1/briefings/trigger/${briefingType}`, {
    method: "POST",
  });

export const markBriefingRead = (briefingId: string): Promise<Briefing> =>
  apiFetch<Briefing>(`/api/v1/briefings/${briefingId}/read`, {
    method: "POST",
  });
