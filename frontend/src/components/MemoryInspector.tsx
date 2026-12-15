"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Archive, Check, Pencil, Plus, ShieldCheck, Trash2, X } from "lucide-react";

import {
  createMemory,
  deleteMemory,
  listMemories,
  updateMemory,
} from "@/lib/api";
import type {
  AgentMemory,
  MemoryCategory,
  MemoryStatus,
} from "@/types/api";

type FilterKey =
  | "all"
  | "proposed"
  | "confirmed"
  | "preference"
  | "goal_context"
  | "behavioral_observation";

const CATEGORY_LABEL: Record<MemoryCategory, string> = {
  preference: "Preference",
  goal_context: "Goal Context",
  behavioral_observation: "Behavioral",
};

const STATUS_BADGE: Record<MemoryStatus, string> = {
  proposed:
    "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-400/30",
  confirmed:
    "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/30",
  archived:
    "bg-slate-100 text-slate-600 border-slate-200 dark:bg-white/[0.06] dark:text-slate-400 dark:border-white/10",
};

export function MemoryInspector() {
  const [memories, setMemories] = useState<AgentMemory[]>([]);
  const [filter, setFilter] = useState<FilterKey>("all");
  const [newCategory, setNewCategory] = useState<MemoryCategory>("preference");
  const [newContent, setNewContent] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadMemories = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await listMemories();
      setMemories(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load memories."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMemories();
  }, [loadMemories]);

  async function handleAddMemory(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (newContent.trim().length < 3) return;
    setError(null);
    try {
      await createMemory({
        category: newCategory,
        content: newContent.trim(),
        provenance: "user_explicit",
        confidence: 1.0,
        status: "confirmed",
      });
      setNewContent("");
      await loadMemories();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add memory.");
    }
  }

  async function handleSaveEdit(memoryId: string) {
    if (editingText.trim().length < 3) return;
    try {
      await updateMemory(memoryId, { content: editingText.trim() });
      setEditingId(null);
      await loadMemories();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update memory.");
    }
  }

  const proposedCount = memories.filter((m) => m.status === "proposed").length;
  const filtered = memories.filter((m) => {
    if (filter === "all") return true;
    if (filter === "proposed" || filter === "confirmed") {
      return m.status === filter;
    }
    return m.category === filter;
  });

  const filterButtons: { key: FilterKey; label: string }[] = [
    { key: "all", label: "All" },
    {
      key: "proposed",
      label: proposedCount > 0 ? `Proposed (${proposedCount})` : "Proposed",
    },
    { key: "confirmed", label: "Confirmed" },
    { key: "preference", label: "Preferences" },
    { key: "goal_context", label: "Goal Context" },
    { key: "behavioral_observation", label: "Behavioral" },
  ];

  return (
    <section className="life-card rounded-2xl p-6">
      <div className="flex items-center gap-2">
        <ShieldCheck className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
          Persistent Memory Manager
        </h3>
      </div>
      <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
        Inspect, confirm, edit, or delete what LIFE OS remembers about your
        preferences, goals, and behavior. Only{" "}
        <strong className="text-slate-900 dark:text-slate-200">confirmed</strong>{" "}
        memories are sent to Gemini.
      </p>

      {/* Filter pills */}
      <div className="mt-4 flex flex-wrap gap-1.5">
        {filterButtons.map((btn) => (
          <button
            key={btn.key}
            type="button"
            onClick={() => setFilter(btn.key)}
            className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
              filter === btn.key
                ? "border-slate-900 bg-slate-900 text-white dark:border-white/25 dark:bg-white dark:text-slate-900"
                : btn.key === "proposed" && proposedCount > 0
                  ? "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-400/30 dark:bg-amber-500/15 dark:text-amber-300"
                  : "border-slate-900/10 bg-white/60 text-slate-600 hover:text-slate-900 dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-slate-400 dark:hover:text-white"
            }`}
          >
            {btn.label}
          </button>
        ))}
      </div>

      {/* Add explicit memory */}
      <form onSubmit={handleAddMemory} className="mt-4 space-y-2">
        <div className="flex gap-2">
          <select
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value as MemoryCategory)}
            className="life-input rounded-xl px-2.5 py-1.5 text-xs"
          >
            <option value="preference">Preference</option>
            <option value="goal_context">Goal Context</option>
            <option value="behavioral_observation">Behavioral</option>
          </select>
          <button
            type="submit"
            className="life-btn-primary inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold"
          >
            <Plus className="h-3.5 w-3.5" /> Add Memory
          </button>
        </div>
        <input
          type="text"
          value={newContent}
          onChange={(e) => setNewContent(e.target.value)}
          placeholder="e.g., Keep Friday afternoons lighter for weekly review"
          className="life-input w-full rounded-xl px-3 py-2 text-xs"
        />
      </form>

      {error && (
        <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      <div className="mt-4 space-y-2.5">
        {loading ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Loading memories...
          </p>
        ) : filtered.length === 0 ? (
          <p className="life-subcard rounded-xl p-4 text-xs text-slate-500 dark:text-slate-400">
            No memories match this filter yet.
          </p>
        ) : (
          filtered.map((mem) => {
            const isEditing = editingId === mem.id;
            return (
              <div key={mem.id} className="life-subcard rounded-xl p-3">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-md bg-slate-900/[0.06] px-2 py-0.5 text-[10px] font-medium text-slate-700 dark:bg-white/[0.08] dark:text-slate-200">
                      {CATEGORY_LABEL[mem.category]}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-medium capitalize ${STATUS_BADGE[mem.status]}`}
                    >
                      {mem.status}
                    </span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400">
                      {Math.round(mem.confidence * 100)}% · {mem.provenance}
                    </span>
                  </div>

                  <div className="flex items-center gap-1">
                    {mem.status === "proposed" && (
                      <button
                        type="button"
                        onClick={() =>
                          void updateMemory(mem.id, { status: "confirmed" }).then(
                            loadMemories
                          )
                        }
                        title="Confirm memory"
                        className="rounded-lg p-1 text-emerald-600 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-500/15"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(mem.id);
                        setEditingText(mem.content);
                      }}
                      title="Edit memory"
                      className="rounded-lg p-1 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    {mem.status !== "archived" && (
                      <button
                        type="button"
                        onClick={() =>
                          void updateMemory(mem.id, { status: "archived" }).then(
                            loadMemories
                          )
                        }
                        title="Archive memory"
                        className="rounded-lg p-1 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                      >
                        <Archive className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        void deleteMemory(mem.id).then(loadMemories)
                      }
                      title="Delete memory"
                      className="rounded-lg p-1 text-slate-400 hover:text-rose-600 dark:text-slate-500 dark:hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {isEditing ? (
                  <div className="mt-2 flex gap-1.5">
                    <input
                      type="text"
                      value={editingText}
                      onChange={(e) => setEditingText(e.target.value)}
                      className="life-input flex-1 rounded-lg px-2.5 py-1 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => void handleSaveEdit(mem.id)}
                      className="life-btn-primary rounded-lg px-2.5 py-1 text-[11px] font-semibold"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="life-btn-ghost rounded-lg p-1"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                    {mem.content}
                  </p>
                )}
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
