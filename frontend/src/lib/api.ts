import { getSupabaseBrowserClient } from "@/lib/supabase";
import type {
  DashboardSummary,
  Goal,
  GoalCreate,
  GoalUpdate,
  LifeDomain,
  Profile,
  ProfileUpdate,
  Project,
  ProjectCreate,
  ProjectUpdate,
  Task,
  TaskCreate,
  TaskStatus,
  TaskUpdate,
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
