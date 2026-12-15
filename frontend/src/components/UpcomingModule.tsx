"use client";

import Link from "next/link";
import { ArrowLeft, Sparkles } from "lucide-react";

import { AppShell } from "@/components/AppShell";

interface UpcomingModuleProps {
  title: string;
  phase: string;
  description: string;
  capabilities: string[];
}

export function UpcomingModule({
  title,
  phase,
  description,
  capabilities,
}: UpcomingModuleProps) {
  return (
    <AppShell title={title} subtitle={phase}>
      <div className="mx-auto max-w-2xl rounded-2xl border border-[#1C1917]/8 bg-white p-8 shadow-[0_1px_2px_rgba(28,25,23,0.04)]">
        <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#1C1917]/10 bg-[#F7F6F3] px-3 py-1 text-xs font-medium text-[#57534E]">
          <Sparkles className="h-3.5 w-3.5" />
          Scheduled for {phase}
        </div>
        <h2 className="text-xl font-semibold tracking-tight text-[#1C1917]">
          {title}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
          {description}
        </p>

        <ul className="mt-6 space-y-2.5 border-t border-[#1C1917]/8 pt-5 text-sm text-[#44403C]">
          {capabilities.map((item) => (
            <li key={item} className="flex items-start gap-2.5">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#1C1917]/40" />
              <span>{item}</span>
            </li>
          ))}
        </ul>

        <div className="mt-7">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-xl bg-[#1C1917] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#292524]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Dashboard
          </Link>
        </div>
      </div>
    </AppShell>
  );
}
