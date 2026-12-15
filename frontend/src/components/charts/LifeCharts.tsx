"use client";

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
  const rings = [
    {
      label: "Tasks",
      detail: tasksLabel,
      pct: Math.max(0, Math.min(100, tasksPct)),
      r: 50,
      color: "#34D399",
      track: "rgba(52, 211, 153, 0.14)",
    },
    {
      label: "Focus",
      detail: focusLabel,
      pct: Math.max(0, Math.min(100, focusPct)),
      r: 37,
      color: "#38BDF8",
      track: "rgba(56, 189, 248, 0.14)",
    },
    {
      label: "Habits",
      detail: habitsLabel,
      pct: Math.max(0, Math.min(100, habitsPct)),
      r: 24,
      color: "#A78BFA",
      track: "rgba(167, 139, 250, 0.14)",
    },
  ];

  const overall = Math.round(
    (rings[0].pct + rings[1].pct + rings[2].pct) / 3
  );

  return (
    <div className="flex items-center gap-5">
      <div className="relative h-32 w-32 shrink-0">
        <svg viewBox="0 0 120 120" className="h-32 w-32 -rotate-90">
          {rings.map((ring) => {
            const circ = 2 * Math.PI * ring.r;
            const offset = circ - (ring.pct / 100) * circ;
            return (
              <g key={ring.label}>
                <circle
                  cx="60"
                  cy="60"
                  r={ring.r}
                  fill="none"
                  stroke={ring.track}
                  strokeWidth="8.5"
                />
                <circle
                  cx="60"
                  cy="60"
                  r={ring.r}
                  fill="none"
                  stroke={ring.color}
                  strokeWidth="8.5"
                  strokeLinecap="round"
                  strokeDasharray={circ}
                  strokeDashoffset={offset}
                  style={{
                    filter: `drop-shadow(0 0 6px ${ring.color}55)`,
                    transition: "stroke-dashoffset 600ms cubic-bezier(0.22, 1, 0.36, 1)",
                  }}
                />
              </g>
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-base font-semibold tracking-tight text-white">
            {overall}%
          </span>
          <span className="text-[9.5px] uppercase tracking-wider text-zinc-400">
            Pulse
          </span>
        </div>
      </div>

      <div className="min-w-0 flex-1 space-y-2.5">
        {rings.map((ring) => (
          <div key={ring.label} className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{
                  backgroundColor: ring.color,
                  boxShadow: `0 0 8px ${ring.color}`,
                }}
              />
              <span className="text-xs font-medium text-zinc-200">
                {ring.label}
              </span>
            </div>
            <span className="truncate text-xs font-medium text-zinc-400">
              {ring.detail}
            </span>
          </div>
        ))}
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
  const days: { dateStr: string; label: string; mins: number }[] = [];
  const today = new Date();
  for (let i = 6; i >= 0; i -= 1) {
    const dt = new Date(today);
    dt.setDate(today.getDate() - i);
    days.push({
      dateStr: toLocalDateStr(dt),
      label: dt.toLocaleDateString(undefined, { weekday: "narrow" }),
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

  const maxMins = Math.max(
    targetMins,
    ...days.map((d) => d.mins),
    60
  );
  const chartHeight = 96;
  const targetY = Math.max(
    8,
    chartHeight - Math.round((targetMins / maxMins) * chartHeight)
  );
  const total7d = days.reduce((sum, d) => sum + d.mins, 0);

  return (
    <div>
      <div className="relative h-[120px] pt-2">
        <svg
          viewBox="0 0 280 116"
          className="h-full w-full overflow-visible"
          role="img"
          aria-label="Last 7 days focus minutes bar chart"
        >
          <defs>
            <linearGradient id="focusBarGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#6366F1" />
            </linearGradient>
          </defs>

          {/* Daily Target Dashed Line */}
          <line
            x1="0"
            x2="280"
            y1={targetY}
            y2={targetY}
            stroke="rgba(255,255,255,0.14)"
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
            return (
              <g key={d.dateStr}>
                <rect
                  x={x}
                  y={y}
                  width={barW}
                  height={barH}
                  rx="6"
                  fill={
                    d.mins > 0
                      ? "url(#focusBarGrad)"
                      : "rgba(255,255,255,0.08)"
                  }
                >
                  <title>{`${d.dateStr}: ${d.mins} mins`}</title>
                </rect>
                {d.mins > 0 && (
                  <text
                    x={x + barW / 2}
                    y={Math.max(10, y - 4)}
                    textAnchor="middle"
                    fill="#A1A1AA"
                    fontSize="8.5"
                  >
                    {d.mins}
                  </text>
                )}
                <text
                  x={x + barW / 2}
                  y="112"
                  textAnchor="middle"
                  fill={idx === 6 ? "#F5F7FA" : "#71717A"}
                  fontSize="9.5"
                  fontWeight={idx === 6 ? "600" : "500"}
                >
                  {d.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <div className="mt-2 flex items-center justify-between text-[11px] text-zinc-400">
        <span>7-day total: <strong className="text-zinc-200">{total7d}m</strong></span>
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
    if (count === 0) return "bg-white/[0.05] border-white/[0.06]";
    if (count === 1) return "bg-emerald-500/30 border-emerald-400/25";
    if (count === 2) return "bg-emerald-500/55 border-emerald-400/40";
    return "bg-emerald-400/85 border-emerald-300/60 shadow-[0_0_10px_rgba(52,211,153,0.35)]";
  };

  const activeDays = cells.filter((c) => c.count > 0).length;

  return (
    <div>
      <div className="grid grid-cols-7 gap-1.5">
        {cells.map((cell) => (
          <div
            key={cell.dateStr}
            title={`${cell.dateStr}: ${cell.count} habit check-in(s)`}
            className={`aspect-square rounded-md border transition hover:scale-105 ${getCellStyle(
              cell.count
            )}`}
          />
        ))}
      </div>
      <div className="mt-3 flex items-center justify-between text-[11px] text-zinc-400">
        <span>
          <strong className="text-zinc-200">{activeDays}</strong> / 28 active days
        </span>
        <div className="flex items-center gap-1">
          <span>Less</span>
          <span className="h-2.5 w-2.5 rounded-xs bg-white/[0.06]" />
          <span className="h-2.5 w-2.5 rounded-xs bg-emerald-500/35" />
          <span className="h-2.5 w-2.5 rounded-xs bg-emerald-500/60" />
          <span className="h-2.5 w-2.5 rounded-xs bg-emerald-400/90" />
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
    const angle = (-Math.PI / 2) + (idx * 2 * Math.PI) / 6;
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
              stroke="rgba(255,255,255,0.08)"
              strokeWidth="1"
            />
          );
        })}

        {/* Axis Spokes + Labels */}
        {LIFE_DOMAINS.map((domain, idx) => {
          const outer = getPoint(idx, 1);
          return (
            <g key={domain}>
              <line
                x1={cx}
                y1={cy}
                x2={outer.x}
                y2={outer.y}
                stroke="rgba(255,255,255,0.07)"
                strokeWidth="1"
              />
              <text
                x={outer.labelX}
                y={outer.labelY + 3}
                textAnchor="middle"
                fill="#A1A1AA"
                fontSize="9"
                fontWeight="500"
              >
                {shortLabels[domain]}
              </text>
            </g>
          );
        })}

        {/* Active Balance Polygon */}
        <polygon
          points={polygonPoints}
          fill="rgba(99, 102, 241, 0.24)"
          stroke="#818CF8"
          strokeWidth="1.8"
        />

        {/* Domain Vertices */}
        {dataPoints.map((pt) => (
          <circle
            key={pt.domain}
            cx={pt.x}
            cy={pt.y}
            r="3.2"
            fill={LIFE_DOMAIN_META[pt.domain].color}
            stroke="#07090E"
            strokeWidth="1"
          >
            <title>{`${LIFE_DOMAIN_META[pt.domain].label}: ${pt.raw} pts`}</title>
          </circle>
        ))}
      </svg>
    </div>
  );
}
