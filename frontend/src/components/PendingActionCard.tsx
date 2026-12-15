"use client";

import { useState } from "react";
import { Check, ChevronDown, ChevronUp, ShieldAlert, X } from "lucide-react";

import type { PendingAction } from "@/types/api";

const TOOL_LABELS: Record<string, string> = {
  approve_daily_plan: "Approve Daily Plan",
  update_long_term_goal: "Update Long-Term Goal",
  delete_record: "Delete Record",
  propose_adjustment: "Schedule / Habit Adjustment",
};

interface PendingActionCardProps {
  action: PendingAction;
  onApprove: (actionId: string) => Promise<void>;
  onReject: (actionId: string) => Promise<void>;
}

export function PendingActionCard({
  action,
  onApprove,
  onReject,
}: PendingActionCardProps) {
  const [busy, setBusy] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const label = TOOL_LABELS[action.tool_name] ?? action.tool_name;
  const isPending = action.status === "pending";

  async function handleDecision(fn: (id: string) => Promise<void>) {
    setBusy(true);
    try {
      await fn(action.id);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4 backdrop-blur-md dark:border-amber-400/30 dark:bg-amber-500/[0.08]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span className="text-[11px] font-semibold uppercase tracking-wide text-amber-800 dark:text-amber-300">
              {label}
            </span>
            {!isPending && (
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                  action.status === "executed" || action.status === "approved"
                    ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
                    : action.status === "rejected"
                      ? "bg-slate-200 text-slate-700 dark:bg-white/10 dark:text-slate-300"
                      : "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300"
                }`}
              >
                {action.status}
              </span>
            )}
          </div>
          <p className="mt-1.5 text-sm font-medium text-slate-900 dark:text-white">
            {action.summary}
          </p>
          {action.reason && (
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {action.reason}
            </p>
          )}
        </div>

        {isPending && (
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleDecision(onReject)}
              className="life-btn-ghost inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-medium disabled:opacity-50"
            >
              <X className="h-3.5 w-3.5" />
              Reject
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleDecision(onApprove)}
              className="life-btn-primary inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold disabled:opacity-50"
            >
              <Check className="h-3.5 w-3.5" />
              {busy ? "Applying..." : "Approve"}
            </button>
          </div>
        )}
      </div>

      <div className="mt-2.5">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
        >
          {expanded ? (
            <>
              <ChevronUp className="h-3 w-3" /> Hide details
            </>
          ) : (
            <>
              <ChevronDown className="h-3 w-3" /> Inspect payload
            </>
          )}
        </button>

        {expanded && (
          <pre className="mt-2 overflow-x-auto rounded-xl border border-slate-900/[0.08] bg-white/80 p-3 text-[11px] text-slate-800 dark:border-white/[0.08] dark:bg-black/30 dark:text-slate-300">
            {JSON.stringify(
              action.execution_result
                ? { arguments: action.arguments, result: action.execution_result }
                : action.arguments,
              null,
              2
            )}
          </pre>
        )}
      </div>
    </div>
  );
}
