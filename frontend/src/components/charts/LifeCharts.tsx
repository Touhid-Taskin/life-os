"use client";

import { useState } from "react";
import { motion } from "framer-motion";

import { AnimatedNumber, SPRING_SMOOTH } from "@/components/motion/LifeMotion";
import {
  LIFE_DOMAINS,
  LIFE_DOMAIN_META,
  type FocusSession,
  type Goal,
  type HabitLog,
  type HabitWithStats,
  type LifeDomain,
  type Task,
} from "@/types/api";

function toLocalDateStr(dt: Date): string {
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const d = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/* -------------------------------------------------------------------------- */
/* 1. Apple-Health-Style Triple Activity Rings                                */
/* -------------------------------------------------------------------------- */
interface ActivityRingsProps {
  tasksPct: number;
  tasksLabel: string;
  focusPct: number;
  focusLabel: string;
  habitsPct: number;
  habitsLabel: string;
}

export function ActivityRings({
  tasksPct,
  tasksLabel,
  focusPct,
  focusLabel,
  habitsPct,
  habitsLabel,
}: ActivityRingsProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const rings = [
    {
      label: "Tasks",
      detail: tasksLabel,
      pct: Math.max(0, Math.min(100, tasksPct)),
      r: 50,
      color: "#10B981",
      track: "rgba(16, 185, 129, 0.16)",
    },
    {
      label: "Focus",
      detail: focusLabel,
      pct: Math.max(0, Math.min(100, focusPct)),
      r: 37,
      color: "#0EA5E9",
      track: "rgba(14, 165, 233, 0.16)",
    },
    {
      label: "Habits",
      detail: habitsLabel,
      pct: Math.max(0, Math.min(100, habitsPct)),
      r: 24,
      color: "#8B5CF6",
      track: "rgba(139, 92, 246, 0.16)",
    },
  ];

  const overall = Math.round(
    (rings[0].pct + rings[1].pct + rings[2].pct) / 3
  );

  const activeRing = hoveredIdx !== null ? rings[hoveredIdx] : null;

  return (
    <div className="flex items-center gap-5">
      <div className="relative h-32 w-32 shrink-0">
        <svg viewBox="0 0 120 120" className="h-32 w-32 -rotate-90">
          {rings.map((ring, idx) => {
            const circ = 2 * Math.PI * ring.r;
            const offset = circ - (ring.pct / 100) * circ;
            const dimmed = hoveredIdx !== null && hoveredIdx !== idx;
            return (
              <g
                key={ring.label}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
                style={{
                  opacity: dimmed ? 0.35 : 1,
                  transition: "opacity 180ms ease",
                }}
              >
                <circle
                  cx="60"
                  cy="60"
                  r={ring.r}
                  fill="none"
                  stroke={ring.track}
                  strokeWidth="8.5"
                />
                <motion.circle
                  cx="60"
                  cy="60"
                  r={ring.r}
                  fill="none"
                  stroke={ring.color}
                  strokeWidth="8.5"
                  strokeLinecap="round"
                  strokeDasharray={circ}
                  initial={{ strokeDashoffset: circ }}
                  animate={{ strokeDashoffset: offset }}
                  transition={{
                    duration: 0.9,
                    delay: idx * 0.12,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  style={{
                    filter: `drop-shadow(0 0 5px ${ring.color}44)`,
                  }}
                />
              </g>
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-base font-semibold tracking-tight text-slate-900 dark:text-white">
            <AnimatedNumber
              value={activeRing ? activeRing.pct : overall}
              suffix="%"
            />
          </span>
          <span className="text-[9.5px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {activeRing ? activeRing.label : "Pulse"}
          </span>
        </div>
      </div>

      <div className="min-w-0 flex-1 space-y-2">
        {rings.map((ring, idx) => {
          const active = hoveredIdx === idx;
          const dimmed = hoveredIdx !== null && !active;
          return (
            <div
              key={ring.label}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-1 transition ${
                active ? "bg-slate-900/[0.05] dark:bg-white/[0.08]" : ""
              } ${dimmed ? "opacity-45" : "opacity-100"}`}
            >
              <div className="flex min-w-0 items-center gap-2">
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{
                    backgroundColor: ring.color,
                    boxShadow: `0 0 8px ${ring.color}`,
                  }}
                />
                <span className="text-xs font-medium text-slate-800 dark:text-slate-200">
                  {ring.label}
                </span>
              </div>
              <span className="truncate text-xs font-medium text-slate-500 dark:text-slate-400">
                {ring.detail}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. Weekly Focus Bar Chart (Last 7 Days)                                    */
/* -------------------------------------------------------------------------- */
interface WeeklyFocusChartProps {
  sessions: FocusSession[];
  targetMins?: number;
}

export function WeeklyFocusChart({
  sessions,
  targetMins = 180,
}: WeeklyFocusChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const days: { dateStr: string; label: string; shortDay: string; mins: number }[] =
    [];
  const today = new Date();
  for (let i = 6; i >= 0; i -= 1) {
    const dt = new Date(today);
    dt.setDate(today.getDate() - i);
    days.push({
      dateStr: toLocalDateStr(dt),
      label: dt.toLocaleDateString(undefined, { weekday: "narrow" }),
      shortDay: dt.toLocaleDateString(undefined, { weekday: "short" }),
      mins: 0,
    });
  }

  const byDate = new Map(days.map((d) => [d.dateStr, d]));
  for (const s of sessions) {
    if (s.status === "active") continue;
    const localKey = toLocalDateStr(new Date(s.started_at));
    const bucket = byDate.get(localKey);
    if (bucket) {
      bucket.mins += s.actual_mins ?? 0;
    }
  }

  const maxMins = Math.max(targetMins, ...days.map((d) => d.mins), 60);
  const chartHeight = 96;
  const targetY = Math.max(
    8,
    chartHeight - Math.round((targetMins / maxMins) * chartHeight)
  );
  const total7d = days.reduce((sum, d) => sum + d.mins, 0);
  const hoveredDay = hoveredIdx !== null ? days[hoveredIdx] : null;

  return (
    <div>
      <div className="mb-1 flex min-h-[22px] items-center justify-end">
        {hoveredDay ? (
          <span className="rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[10.5px] font-medium text-sky-700 dark:border-sky-400/30 dark:bg-sky-500/15 dark:text-sky-200">
            {hoveredDay.shortDay} · {hoveredDay.mins} mins
          </span>
        ) : (
          <span className="text-[10.5px] text-slate-500 dark:text-slate-400">
            Hover a bar to inspect
          </span>
        )}
      </div>

      <div className="relative h-[120px] pt-1">
        <svg
          viewBox="0 0 280 116"
          className="h-full w-full overflow-visible"
          role="img"
          aria-label="Last 7 days focus minutes bar chart"
        >
          <defs>
            <linearGradient id="focusBarGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0EA5E9" />
              <stop offset="100%" stopColor="#6366F1" />
            </linearGradient>
            <linearGradient id="focusBarHover" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#818CF8" />
            </linearGradient>
          </defs>

          {/* Daily Target Dashed Line */}
          <line
            x1="0"
            x2="280"
            y1={targetY}
            y2={targetY}
            stroke="var(--chart-grid)"
            strokeDasharray="3 4"
            strokeWidth="1"
          />

          {days.map((d, idx) => {
            const barW = 20;
            const slotW = 280 / 7;
            const x = idx * slotW + (slotW - barW) / 2;
            const rawH = Math.round((d.mins / maxMins) * chartHeight);
            const barH = d.mins > 0 ? Math.max(6, rawH) : 3;
            const y = chartHeight - barH;
            const hovered = hoveredIdx === idx;
            const dimmed = hoveredIdx !== null && !hovered;

            return (
              <g
                key={d.dateStr}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
                style={{
                  opacity: dimmed ? 0.45 : 1,
                  transition: "opacity 160ms ease",
                }}
              >
                <rect
                  x={x - 6}
                  y={0}
                  width={barW + 12}
                  height={116}
                  fill="transparent"
                />
                <motion.rect
                  x={x}
                  width={barW}
                  rx="6"
                  initial={{ y: chartHeight, height: 0 }}
                  animate={{ y, height: barH }}
                  transition={{
                    duration: 0.5,
                    delay: idx * 0.05,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  fill={
                    d.mins > 0
                      ? hovered
                        ? "url(#focusBarHover)"
                        : "url(#focusBarGrad)"
                      : "var(--chart-bar-empty)"
                  }
                  style={
                    hovered && d.mins > 0
                      ? { filter: "drop-shadow(0 0 8px rgba(14,165,233,0.4))" }
                      : undefined
                  }
                >
                  <title>{`${d.dateStr}: ${d.mins} mins`}</title>
                </motion.rect>
                {(d.mins > 0 || hovered) && (
                  <text
                    x={x + barW / 2}
                    y={Math.max(10, y - 5)}
                    textAnchor="middle"
                    fill={
                      hovered
                        ? "var(--chart-label-strong)"
                        : "var(--chart-label)"
                    }
                    fontSize="8.5"
                    fontWeight={hovered ? "600" : "500"}
                  >
                    {d.mins}
                  </text>
                )}
                <text
                  x={x + barW / 2}
                  y="112"
                  textAnchor="middle"
                  fill={
                    idx === 6 || hovered
                      ? "var(--chart-label-strong)"
                      : "var(--chart-label)"
                  }
                  fontSize="9.5"
                  fontWeight={idx === 6 || hovered ? "600" : "500"}
                >
                  {d.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
        <span>
          7-day total:{" "}
          <strong className="text-slate-900 dark:text-slate-200">
            {total7d}m
          </strong>
        </span>
        <span>Target line: {targetMins}m/day</span>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. 28-Day Habit Consistency Heatmap                                        */
/* -------------------------------------------------------------------------- */
interface HabitHeatmapProps {
  logs: HabitLog[];
}

export function HabitHeatmap({ logs }: HabitHeatmapProps) {
  const [hoveredCell, setHoveredCell] = useState<{
    dateStr: string;
    count: number;
  } | null>(null);

  const countsByDate = new Map<string, number>();
  for (const log of logs) {
    if (!log.completed) continue;
    countsByDate.set(
      log.logged_date,
      (countsByDate.get(log.logged_date) ?? 0) + 1
    );
  }

  const cells: { dateStr: string; count: number }[] = [];
  const today = new Date();
  for (let i = 27; i >= 0; i -= 1) {
    const dt = new Date(today);
    dt.setDate(today.getDate() - i);
    const dateStr = toLocalDateStr(dt);
    cells.push({ dateStr, count: countsByDate.get(dateStr) ?? 0 });
  }

  const getCellStyle = (count: number) => {
    if (count === 0)
      return "bg-slate-200/75 border-slate-300/60 dark:bg-white/[0.06] dark:border-white/[0.08]";
    if (count === 1)
      return "bg-emerald-200 border-emerald-300 dark:bg-emerald-500/35 dark:border-emerald-400/30";
    if (count === 2)
      return "bg-emerald-400 border-emerald-500/60 dark:bg-emerald-500/60 dark:border-emerald-400/45";
    return "bg-emerald-500 border-emerald-600/60 shadow-[0_0_8px_rgba(16,185,129,0.35)] dark:bg-emerald-400/85 dark:border-emerald-300/60";
  };

  const activeDays = cells.filter((c) => c.count > 0).length;

  return (
    <div>
      <div className="grid grid-cols-7 gap-1.5">
        {cells.map((cell, idx) => (
          <motion.div
            key={cell.dateStr}
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{
              duration: 0.25,
              delay: idx * 0.012,
              ease: [0.22, 1, 0.36, 1],
            }}
            whileHover={{ scale: 1.12 }}
            onMouseEnter={() => setHoveredCell(cell)}
            onMouseLeave={() => setHoveredCell(null)}
            title={`${cell.dateStr}: ${cell.count} habit check-in(s)`}
            className={`aspect-square cursor-pointer rounded-md border ${getCellStyle(
              cell.count
            )}`}
          />
        ))}
      </div>

      <div className="mt-3 flex min-h-[22px] flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
        {hoveredCell ? (
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10.5px] font-medium text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-200">
            {hoveredCell.dateStr} · {hoveredCell.count} check-in(s)
          </span>
        ) : (
          <span>
            <strong className="text-slate-900 dark:text-slate-200">
              {activeDays}
            </strong>{" "}
            / 28 active days
          </span>
        )}
        <div className="flex items-center gap-1">
          <span>Less</span>
          <span className="h-2.5 w-2.5 rounded-xs bg-slate-200 dark:bg-white/[0.08]" />
          <span className="h-2.5 w-2.5 rounded-xs bg-emerald-200 dark:bg-emerald-500/35" />
          <span className="h-2.5 w-2.5 rounded-xs bg-emerald-400 dark:bg-emerald-500/60" />
          <span className="h-2.5 w-2.5 rounded-xs bg-emerald-500 dark:bg-emerald-400/90" />
          <span>More</span>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. Six-Domain Life Balance Radar Chart                                     */
/* -------------------------------------------------------------------------- */
interface SixDomainRadarProps {
  goals: Goal[];
  tasks: Task[];
  sessions: FocusSession[];
  habits: HabitWithStats[];
}

export function SixDomainRadar({
  goals,
  tasks,
  sessions,
  habits,
}: SixDomainRadarProps) {
  const [hoveredDomain, setHoveredDomain] = useState<LifeDomain | null>(null);

  const rawScores: Record<LifeDomain, number> = {
    academics: 0,
    learning_career: 0,
    physical_health: 0,
    personal_dev: 0,
    spiritual: 0,
    productivity: 0,
  };

  for (const g of goals) {
    if (g.status === "active") rawScores[g.life_domain] += 2;
  }
  for (const t of tasks) {
    if (t.status !== "cancelled") rawScores[t.life_domain] += 1;
  }
  for (const s of sessions) {
    rawScores[s.life_domain] += 1.5;
  }
  for (const h of habits) {
    if (h.is_active) rawScores[h.life_domain] += 1.5;
  }

  const maxScore = Math.max(4, ...Object.values(rawScores));
  const cx = 100;
  const cy = 92;
  const maxR = 56;

  const shortLabels: Record<LifeDomain, string> = {
    academics: "Acad",
    learning_career: "AI/ML",
    physical_health: "Health",
    personal_dev: "Growth",
    spiritual: "Spirit",
    productivity: "Focus",
  };

  const getPoint = (idx: number, ratio: number) => {
    const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / 6;
    return {
      x: cx + Math.cos(angle) * maxR * ratio,
      y: cy + Math.sin(angle) * maxR * ratio,
      labelX: cx + Math.cos(angle) * (maxR + 18),
      labelY: cy + Math.sin(angle) * (maxR + 15),
    };
  };

  const ringRatios = [0.33, 0.66, 1.0];
  const dataPoints = LIFE_DOMAINS.map((domain, idx) => {
    const ratio = Math.max(0.14, Math.min(1, rawScores[domain] / maxScore));
    const pt = getPoint(idx, ratio);
    return { domain, ...pt, raw: rawScores[domain] };
  });

  const polygonPoints = dataPoints
    .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(" ");

  return (
    <div className="flex flex-col items-center">
      <svg
        viewBox="0 0 200 184"
        className="h-44 w-full max-w-[220px]"
        role="img"
        aria-label="Six life domains balance radar"
      >
        {/* Concentric Hex Rings */}
        {ringRatios.map((r) => {
          const pts = LIFE_DOMAINS.map((_, idx) => {
            const p = getPoint(idx, r);
            return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
          }).join(" ");
          return (
            <polygon
              key={r}
              points={pts}
              fill="none"
              stroke="var(--chart-grid)"
              strokeWidth="1"
            />
          );
        })}

        {/* Axis Spokes + Labels */}
        {LIFE_DOMAINS.map((domain, idx) => {
          const outer = getPoint(idx, 1);
          const hovered = hoveredDomain === domain;
          return (
            <g key={domain}>
              <line
                x1={cx}
                y1={cy}
                x2={outer.x}
                y2={outer.y}
                stroke={
                  hovered ? "rgba(99,102,241,0.5)" : "var(--chart-grid)"
                }
                strokeWidth="1"
              />
              <text
                x={outer.labelX}
                y={outer.labelY + 3}
                textAnchor="middle"
                fill={
                  hovered ? "var(--chart-label-strong)" : "var(--chart-label)"
                }
                fontSize="9"
                fontWeight={hovered ? "600" : "500"}
              >
                {shortLabels[domain]}
              </text>
            </g>
          );
        })}

        {/* Active Balance Polygon */}
        <motion.polygon
          points={polygonPoints}
          fill="rgba(99, 102, 241, 0.22)"
          stroke="#6366F1"
          strokeWidth="1.8"
          style={{ transformOrigin: "100px 92px" }}
          initial={{ opacity: 0, scale: 0.35 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={SPRING_SMOOTH}
        />

        {/* Domain Vertices */}
        {dataPoints.map((pt, idx) => {
          const hovered = hoveredDomain === pt.domain;
          return (
            <motion.circle
              key={pt.domain}
              cx={pt.x}
              cy={pt.y}
              r={hovered ? 5 : 3.6}
              fill={LIFE_DOMAIN_META[pt.domain].color}
              stroke="var(--chart-vertex-stroke)"
              strokeWidth="1.2"
              className="cursor-pointer"
              initial={{ opacity: 0, scale: 0 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.15 + idx * 0.04, duration: 0.25 }}
              onMouseEnter={() => setHoveredDomain(pt.domain)}
              onMouseLeave={() => setHoveredDomain(null)}
            >
              <title>{`${LIFE_DOMAIN_META[pt.domain].label}: ${pt.raw} pts`}</title>
            </motion.circle>
          );
        })}
      </svg>

      <div className="mt-1 min-h-[22px] text-center">
        {hoveredDomain ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[10.5px] font-medium text-indigo-700 dark:border-indigo-400/30 dark:bg-indigo-500/15 dark:text-indigo-200">
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: LIFE_DOMAIN_META[hoveredDomain].color }}
            />
            {LIFE_DOMAIN_META[hoveredDomain].label} · {rawScores[hoveredDomain]}{" "}
            pts
          </span>
        ) : (
          <span className="text-[10.5px] text-slate-500 dark:text-slate-400">
            Hover a vertex to inspect domain score
          </span>
        )}
      </div>
    </div>
  );
}
