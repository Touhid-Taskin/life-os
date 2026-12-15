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
  proposed: "bg-amber-50 text-amber-800 border-amber-200",
  confirmed: "bg-emerald-50 text-emerald-800 border-emerald-200",
  archived: "bg-stone-100 text-stone-600 border-stone-200",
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
    <section className="rounded-2xl border border-[#1C1917]/8 bg-white p-6 shadow-[0_1px_2px_rgba(28,25,23,0.04)]">
      <div className="flex items-center gap-2">
        <ShieldCheck className="h-4 w-4 text-[#78716C]" />
        <h3 className="text-sm font-semibold text-[#1C1917]">
          Persistent Memory Manager
        </h3>
      </div>
      <p className="mt-1 text-xs leading-relaxed text-[#78716C]">
        Inspect, confirm, edit, or delete what LIFE OS remembers about your
        preferences, long-term goals, and behavior. Only{" "}
        <strong>confirmed</strong> memories are sent to Gemini.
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
                ? "border-[#1C1917] bg-[#1C1917] text-white"
                : btn.key === "proposed" && proposedCount > 0
                  ? "border-amber-300 bg-amber-50 text-amber-800"
                  : "border-[#1C1917]/10 bg-[#FAF9F6] text-[#57534E]"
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
            className="rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-2.5 py-1.5 text-xs outline-none"
          >
            <option value="preference">Preference</option>
            <option value="goal_context">Goal Context</option>
            <option value="behavioral_observation">Behavioral</option>
          </select>
          <button
            type="submit"
            className="inline-flex items-center gap-1 rounded-xl bg-[#1C1917] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#292524]"
          >
            <Plus className="h-3.5 w-3.5" /> Add Memory
          </button>
        </div>
        <input
          type="text"
          value={newContent}
          onChange={(e) => setNewContent(e.target.value)}
          placeholder="e.g., Keep Friday afternoons lighter for weekly review"
          className="w-full rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3 py-2 text-xs text-[#1C1917] outline-none focus:border-[#1C1917]"
        />
      </form>

      {error && (
        <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </div>
      )}

      <div className="mt-4 space-y-2.5">
        {loading ? (
          <p className="text-xs text-[#78716C]">Loading memories...</p>
        ) : filtered.length === 0 ? (
          <p className="rounded-xl bg-[#FAF9F6] p-4 text-xs text-[#78716C]">
            No memories match this filter yet.
          </p>
        ) : (
          filtered.map((mem) => {
            const isEditing = editingId === mem.id;
            return (
              <div
                key={mem.id}
                className="rounded-xl border border-[#1C1917]/8 bg-[#FAF9F6] p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-md bg-white px-2 py-0.5 text-[10px] font-medium text-[#44403C]">
                      {CATEGORY_LABEL[mem.category]}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-medium capitalize ${STATUS_BADGE[mem.status]}`}
                    >
                      {mem.status}
                    </span>
                    <span className="text-[10px] text-[#78716C]">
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
                        className="rounded-lg p-1 text-emerald-700 hover:bg-emerald-100"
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
                      className="rounded-lg p-1 text-[#78716C] hover:text-[#1C1917]"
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
                        className="rounded-lg p-1 text-[#78716C] hover:text-[#1C1917]"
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
                      className="rounded-lg p-1 text-[#A8A29E] hover:text-red-600"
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
                      className="flex-1 rounded-lg border border-[#1C1917]/15 bg-white px-2.5 py-1 text-xs outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => void handleSaveEdit(mem.id)}
                      className="rounded-lg bg-[#1C1917] px-2.5 py-1 text-[11px] font-medium text-white"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="rounded-lg border border-[#1C1917]/12 bg-white p-1 text-[#57534E]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <p className="mt-1.5 text-xs leading-relaxed text-[#1C1917]">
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
