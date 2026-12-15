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
    <div className="rounded-2xl border border-amber-300/80 bg-amber-50/60 p-4 shadow-[0_1px_2px_rgba(28,25,23,0.04)]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 shrink-0 text-amber-700" />
            <span className="text-[11px] font-semibold uppercase tracking-wide text-amber-800">
              {label}
            </span>
            {!isPending && (
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                  action.status === "executed" || action.status === "approved"
                    ? "bg-emerald-100 text-emerald-800"
                    : action.status === "rejected"
                      ? "bg-stone-200 text-stone-700"
                      : "bg-red-100 text-red-700"
                }`}
              >
                {action.status}
              </span>
            )}
          </div>
          <p className="mt-1.5 text-sm font-medium text-[#1C1917]">
            {action.summary}
          </p>
          {action.reason && (
            <p className="mt-1 text-xs leading-relaxed text-[#57534E]">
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
              className="inline-flex items-center gap-1 rounded-xl border border-[#1C1917]/12 bg-white px-3 py-1.5 text-xs font-medium text-[#57534E] transition hover:bg-stone-100 disabled:opacity-50"
            >
              <X className="h-3.5 w-3.5" />
              Reject
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleDecision(onApprove)}
              className="inline-flex items-center gap-1 rounded-xl bg-[#1C1917] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-[#292524] disabled:opacity-50"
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
          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#78716C] hover:text-[#1C1917]"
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
          <pre className="mt-2 overflow-x-auto rounded-xl border border-[#1C1917]/8 bg-white/90 p-3 text-[11px] text-[#44403C]">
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
