"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, animate, motion } from "framer-motion";
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  Compass,
  Flame,
  LayoutDashboard,
  MessageSquare,
  Search,
  Settings,
  Sparkles,
  Target,
  Timer,
  X,
  type LucideIcon,
} from "lucide-react";

export const SPRING_SNAPPY = {
  type: "spring" as const,
  stiffness: 420,
  damping: 32,
  mass: 0.8,
};

export const SPRING_SMOOTH = {
  type: "spring" as const,
  stiffness: 260,
  damping: 28,
};

/* -------------------------------------------------------------------------- */
/* 1. MotionCard — Staggered glass entrance + pointer-tracking spotlight      */
/* -------------------------------------------------------------------------- */
interface MotionCardProps {
  children: ReactNode;
  className?: string;
  index?: number;
  hover?: boolean;
  spotlight?: boolean;
}

export function MotionCard({
  children,
  className = "",
  index = 0,
  hover = true,
  spotlight = true,
}: MotionCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);

  function handleMouseMove(e: MouseEvent<HTMLDivElement>) {
    if (!spotlight || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    cardRef.current.style.setProperty("--mx", `${e.clientX - rect.left}px`);
    cardRef.current.style.setProperty("--my", `${e.clientY - rect.top}px`);
  }

  return (
    <motion.div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.34,
        delay: Math.min(index * 0.05, 0.25),
        ease: [0.22, 1, 0.36, 1],
      }}
      whileHover={hover ? { y: -2 } : undefined}
      className={`life-card min-w-0 ${spotlight ? "life-spotlight" : ""} ${
        hover ? "life-card-hover" : ""
      } ${className}`}
    >
      {children}
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. LayerTabs — Sliding segmented pill tabs for progressive disclosure      */
/* -------------------------------------------------------------------------- */
export interface LayerTabItem<T extends string> {
  id: T;
  label: string;
  icon?: LucideIcon;
  count?: number;
}

interface LayerTabsProps<T extends string> {
  tabs: LayerTabItem<T>[];
  activeTab: T;
  onChange: (id: T) => void;
  layoutId: string;
  className?: string;
}

export function LayerTabs<T extends string>({
  tabs,
  activeTab,
  onChange,
  layoutId,
  className = "",
}: LayerTabsProps<T>) {
  return (
    <div
      role="tablist"
      className={`inline-flex max-w-full flex-wrap items-center gap-1 rounded-2xl border border-slate-900/[0.08] bg-white/60 p-1 backdrop-blur-xl dark:border-white/[0.08] dark:bg-white/[0.04] ${className}`}
    >
      {tabs.map((tab) => {
        const active = tab.id === activeTab;
        const Icon = tab.icon;
        return (
          <button
            key={tab.id}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={`relative inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-medium transition-colors ${
              active
                ? "text-slate-900 dark:text-white"
                : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
            }`}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={SPRING_SNAPPY}
                className="absolute inset-0 rounded-xl border border-slate-900/[0.08] bg-white shadow-sm dark:border-white/[0.14] dark:bg-white/[0.12] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-2">
              {Icon && (
                <Icon
                  className={`h-3.5 w-3.5 ${
                    active
                      ? "text-indigo-600 dark:text-indigo-300"
                      : "text-slate-400 dark:text-slate-500"
                  }`}
                />
              )}
              <span>{tab.label}</span>
              {typeof tab.count === "number" && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                    active
                      ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/25 dark:text-indigo-200"
                      : "bg-slate-900/[0.06] text-slate-600 dark:bg-white/[0.06] dark:text-slate-400"
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. LayerStage — Animated depth cross-fade between layer views              */
/* -------------------------------------------------------------------------- */
interface LayerStageProps {
  activeKey: string;
  children: ReactNode;
  className?: string;
}

export function LayerStage({
  activeKey,
  children,
  className = "",
}: LayerStageProps) {
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={activeKey}
        initial={{ opacity: 0, y: 10, filter: "blur(4px)" }}
        animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
        exit={{ opacity: 0, y: -6, filter: "blur(3px)" }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        className={`min-w-0 ${className}`}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. SlideOverDrawer — On-demand creation/edit surface                       */
/* -------------------------------------------------------------------------- */
interface SlideOverDrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
}

export function SlideOverDrawer({
  open,
  onClose,
  title,
  subtitle,
  children,
}: SlideOverDrawerProps) {
  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: globalThis.KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-950/35 backdrop-blur-sm dark:bg-black/65"
          />
          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={SPRING_SMOOTH}
            className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-slate-900/[0.08] bg-white/95 shadow-2xl backdrop-blur-2xl dark:border-white/[0.1] dark:bg-[#141C2E]/95"
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-900/[0.08] px-6 py-5 dark:border-white/[0.08]">
              <div className="min-w-0">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  {title}
                </h3>
                {subtitle && (
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                    {subtitle}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                className="life-btn-ghost shrink-0 rounded-xl p-2"
                aria-label="Close drawer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}

/* -------------------------------------------------------------------------- */
/* 5. ExpandableLayer — Smooth accordion drill-down                           */
/* -------------------------------------------------------------------------- */
interface ExpandableLayerProps {
  open: boolean;
  children: ReactNode;
  className?: string;
}

export function ExpandableLayer({
  open,
  children,
  className = "",
}: ExpandableLayerProps) {
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className={`overflow-hidden ${className}`}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* -------------------------------------------------------------------------- */
/* 6. AnimatedNumber — Smooth count-up KPI display                            */
/* -------------------------------------------------------------------------- */
interface AnimatedNumberProps {
  value: number;
  suffix?: string;
  prefix?: string;
  className?: string;
}

export function AnimatedNumber({
  value,
  suffix = "",
  prefix = "",
  className = "",
}: AnimatedNumberProps) {
  const [display, setDisplay] = useState(Math.round(value));
  const prevRef = useRef(value);

  useEffect(() => {
    const from = prevRef.current;
    prevRef.current = value;
    const controls = animate(from, value, {
      duration: 0.65,
      ease: "easeOut",
      onUpdate: (latest) => setDisplay(Math.round(latest)),
    });
    return () => controls.stop();
  }, [value]);

  return (
    <span className={className}>
      {prefix}
      {display}
      {suffix}
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* 7. CommandPalette — Ctrl+K / Cmd+K quick navigation modal                  */
/* -------------------------------------------------------------------------- */
interface PaletteCommand {
  id: string;
  label: string;
  category: string;
  href: string;
  icon: LucideIcon;
  keywords: string;
}

const PALETTE_COMMANDS: PaletteCommand[] = [
  {
    id: "dashboard",
    label: "Dashboard Overview",
    category: "Pages",
    href: "/",
    icon: LayoutDashboard,
    keywords: "home overview pulse rings priorities",
  },
  {
    id: "chat",
    label: "Ask LIFE OS (AI Chat)",
    category: "Quick Jump",
    href: "/chat",
    icon: Sparkles,
    keywords: "gemini ai assistant agent chat plan",
  },
  {
    id: "focus-start",
    label: "Start Focus Session",
    category: "Quick Jump",
    href: "/focus",
    icon: Timer,
    keywords: "deep work timer pomodoro focus",
  },
  {
    id: "planner",
    label: "Daily Planner",
    category: "Pages",
    href: "/planner",
    icon: CalendarDays,
    keywords: "schedule time block timeline",
  },
  {
    id: "goals",
    label: "Goals & Projects",
    category: "Pages",
    href: "/goals",
    icon: Target,
    keywords: "goals projects tasks outcomes",
  },
  {
    id: "habits",
    label: "Habits & Wellness",
    category: "Pages",
    href: "/habits",
    icon: Flame,
    keywords: "habits streak workout prayer reading",
  },
  {
    id: "evening-reflection",
    label: "Evening Reflection",
    category: "Quick Jump",
    href: "/reflections",
    icon: BookOpen,
    keywords: "journal gratitude mood prayer reflection",
  },
  {
    id: "roadmap",
    label: "Learning Roadmap",
    category: "Pages",
    href: "/roadmap",
    icon: Compass,
    keywords: "research papers ml courses engineering",
  },
  {
    id: "weekly-review",
    label: "Trigger Weekly Review & Analytics",
    category: "Quick Jump",
    href: "/analytics",
    icon: BarChart3,
    keywords: "analytics weekly review briefings hypotheses",
  },
  {
    id: "settings",
    label: "Settings & Agent Memory",
    category: "Pages",
    href: "/settings",
    icon: Settings,
    keywords: "settings timezone profile memory",
  },
];

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [selectedIdx, setSelectedIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return PALETTE_COMMANDS;
    return PALETTE_COMMANDS.filter(
      (cmd) =>
        cmd.label.toLowerCase().includes(q) ||
        cmd.category.toLowerCase().includes(q) ||
        cmd.keywords.toLowerCase().includes(q)
    );
  }, [query]);

  useEffect(() => {
    setSelectedIdx(0);
  }, [query, open]);

  useEffect(() => {
    if (!open) {
      setQuery("");
      return;
    }
    const timer = window.setTimeout(() => inputRef.current?.focus(), 40);
    return () => window.clearTimeout(timer);
  }, [open]);

  function runCommand(cmd: PaletteCommand | undefined) {
    if (!cmd) return;
    onClose();
    router.push(cmd.href);
  }

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-20 sm:pt-28"
          role="dialog"
          aria-modal="true"
          aria-label="Command palette"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-950/35 backdrop-blur-sm dark:bg-black/65"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -8 }}
            transition={SPRING_SNAPPY}
            className="life-card relative z-10 w-full max-w-lg overflow-hidden border-slate-900/10 bg-white/95 shadow-2xl dark:border-white/[0.14] dark:bg-[#141C2E]/95"
          >
            <div className="flex items-center gap-3 border-b border-slate-900/[0.08] px-4 py-3.5 dark:border-white/[0.08]">
              <Search className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-300" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    e.preventDefault();
                    onClose();
                  } else if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setSelectedIdx((i) =>
                      filtered.length === 0 ? 0 : (i + 1) % filtered.length
                    );
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setSelectedIdx((i) =>
                      filtered.length === 0
                        ? 0
                        : (i - 1 + filtered.length) % filtered.length
                    );
                  } else if (e.key === "Enter") {
                    e.preventDefault();
                    runCommand(filtered[selectedIdx]);
                  }
                }}
                placeholder="Jump to a page or quick action..."
                className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-white dark:placeholder:text-slate-500"
              />
              <kbd className="rounded-md border border-slate-900/10 bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 dark:border-white/[0.1] dark:bg-white/[0.05] dark:text-slate-400">
                ESC
              </kbd>
            </div>

            <div className="max-h-80 overflow-y-auto p-2">
              {filtered.length === 0 ? (
                <p className="px-4 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  No matching commands.
                </p>
              ) : (
                filtered.map((cmd, idx) => {
                  const Icon = cmd.icon;
                  const active = idx === selectedIdx;
                  return (
                    <button
                      key={cmd.id}
                      type="button"
                      onMouseEnter={() => setSelectedIdx(idx)}
                      onClick={() => runCommand(cmd)}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left text-xs transition ${
                        active
                          ? "bg-indigo-50 text-indigo-950 ring-1 ring-indigo-200 dark:bg-indigo-500/20 dark:text-white dark:ring-indigo-400/35"
                          : "text-slate-700 hover:bg-slate-100/80 dark:text-slate-300 dark:hover:bg-white/[0.05]"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <Icon
                          className={`h-4 w-4 ${
                            active
                              ? "text-indigo-600 dark:text-indigo-300"
                              : "text-slate-400 dark:text-slate-400"
                          }`}
                        />
                        <span className="font-medium">{cmd.label}</span>
                      </div>
                      <span className="text-[10.5px] text-slate-500 dark:text-slate-400">
                        {cmd.category}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
