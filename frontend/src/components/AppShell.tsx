"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  Command,
  Compass,
  Flame,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Settings,
  Sparkles,
  Target,
  Timer,
  X,
} from "lucide-react";

import { useAuth } from "@/components/AuthProvider";
import { ThemeToggleButton } from "@/components/ThemeProvider";
import {
  CommandPalette,
  SPRING_SMOOTH,
  SPRING_SNAPPY,
} from "@/components/motion/LifeMotion";

interface NavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
}

interface NavGroup {
  heading: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    heading: "Today",
    items: [
      { href: "/", label: "Dashboard", icon: LayoutDashboard },
      { href: "/chat", label: "AI Chat", icon: MessageSquare },
      { href: "/planner", label: "Daily Planner", icon: CalendarDays },
    ],
  },
  {
    heading: "Track",
    items: [
      { href: "/goals", label: "Goals & Projects", icon: Target },
      { href: "/focus", label: "Focus Tracker", icon: Timer },
      { href: "/habits", label: "Habits & Wellness", icon: Flame },
      { href: "/reflections", label: "Reflection Journal", icon: BookOpen },
    ],
  },
  {
    heading: "Insights",
    items: [
      { href: "/roadmap", label: "Learning Roadmap", icon: Compass },
      { href: "/analytics", label: "Weekly Analytics", icon: BarChart3 },
    ],
  },
  {
    heading: "System",
    items: [{ href: "/settings", label: "Settings & Memory", icon: Settings }],
  },
];

interface AppShellProps {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
}

export function LifeOSMark() {
  return (
    <span className="life-pulse-glow inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white ring-1 ring-white/25">
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className="h-4 w-4"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="7.5" stroke="currentColor" strokeWidth="1.75" />
        <path
          d="M12 7.5V12L15 14"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

export function AppShell({ title, subtitle, action, children }: AppShellProps) {
  const pathname = usePathname();
  const { user, loading, signOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    function handleKeyDown(e: globalThis.KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate-600 dark:text-slate-300">
        <div className="flex items-center gap-3">
          <LifeOSMark />
          <span className="font-medium tracking-tight text-slate-800 dark:text-slate-100">
            Initializing LIFE OS...
          </span>
        </div>
      </div>
    );
  }

  const email = user.email ?? "user@lifeos.app";
  const initial = email.charAt(0).toUpperCase();

  const renderSidebarContent = (isMobile: boolean) => (
    <div className="flex h-full flex-col justify-between px-3.5 py-5">
      <div className="min-h-0 flex-1 overflow-y-auto pr-0.5">
        {/* Brand Header */}
        <div className="mb-6 flex items-center justify-between px-2">
          <Link
            href="/"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-2.5"
          >
            <LifeOSMark />
            <div>
              <h1 className="text-[15px] font-semibold leading-tight tracking-tight text-slate-900 dark:text-white">
                LIFE OS
              </h1>
              <p className="text-[10.5px] font-medium text-slate-500 dark:text-slate-400">
                Personal AI System
              </p>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-900/[0.06] dark:text-slate-400 dark:hover:bg-white/10 lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Grouped Navigation */}
        <nav className="space-y-5" aria-label="Primary">
          {NAV_GROUPS.map((group) => (
            <div key={group.heading}>
              <p className="mb-1.5 px-3 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-slate-400 dark:text-slate-500">
                {group.heading}
              </p>
              <div className="space-y-0.5">
                {group.items.map(({ href, label, icon: Icon }) => {
                  const active = pathname === href;
                  return (
                    <Link
                      key={href}
                      href={href}
                      onClick={() => setMobileOpen(false)}
                      className={`group relative flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-medium transition ${
                        active
                          ? "text-slate-900 dark:text-white"
                          : "text-slate-600 hover:bg-slate-900/[0.045] hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.05] dark:hover:text-slate-100"
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId={
                            isMobile ? "mobile-nav-pill" : "sidebar-nav-pill"
                          }
                          transition={SPRING_SNAPPY}
                          className="absolute inset-0 rounded-xl border border-slate-900/[0.08] bg-white shadow-sm dark:border-white/[0.12] dark:bg-white/[0.10] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                        />
                      )}
                      <Icon
                        className={`relative z-10 h-4 w-4 shrink-0 transition ${
                          active
                            ? "text-indigo-600 dark:text-indigo-400"
                            : "text-slate-400 group-hover:text-slate-700 dark:text-slate-500 dark:group-hover:text-slate-200"
                        }`}
                      />
                      <span className="relative z-10">{label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>

      {/* Frosted Glass Account Card */}
      <div className="life-subcard mt-4 rounded-2xl p-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-200 dark:bg-gradient-to-br dark:from-indigo-500/30 dark:to-violet-500/30 dark:text-indigo-200 dark:ring-indigo-400/30">
            {initial}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
              {email}
            </p>
            <p className="flex items-center gap-1 text-[10.5px] text-emerald-600 dark:text-emerald-400/90">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400" />
              Supabase synced
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={signOut}
          className="life-btn-ghost mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl px-3 py-1.5 text-xs font-medium"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen overflow-x-hidden lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden w-[256px] shrink-0 border-r border-slate-900/[0.08] bg-white/75 backdrop-blur-2xl dark:border-white/[0.08] dark:bg-[#161F32]/85 lg:sticky lg:top-0 lg:block lg:h-screen">
        {renderSidebarContent(false)}
      </aside>

      {/* Animated Mobile Slide-Over Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 bg-slate-950/35 backdrop-blur-xs dark:bg-black/60"
              onClick={() => setMobileOpen(false)}
            />
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={SPRING_SMOOTH}
              className="relative z-10 h-full w-68 border-r border-slate-900/[0.08] bg-white/95 shadow-2xl backdrop-blur-2xl dark:border-white/[0.08] dark:bg-[#161F32]"
            >
              {renderSidebarContent(true)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <div className="min-w-0 flex-1 overflow-x-hidden">
        <header className="sticky top-0 z-30 border-b border-slate-900/[0.07] bg-white/70 backdrop-blur-xl dark:border-white/[0.07] dark:bg-[#111827]/75">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="life-btn-ghost rounded-xl p-2 lg:hidden"
                aria-label="Open navigation"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="min-w-0">
                <h2 className="truncate text-lg font-semibold tracking-tight text-slate-900 dark:text-white sm:text-[22px]">
                  {title}
                </h2>
                {subtitle && (
                  <p className="truncate text-xs text-slate-500 dark:text-slate-400 sm:text-[13px]">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <ThemeToggleButton />

              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                className="life-btn-ghost hidden items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-medium md:inline-flex"
                title="Open Quick Jump (Ctrl+K / ⌘K)"
              >
                <Command className="h-3.5 w-3.5 text-slate-400 dark:text-slate-400" />
                <span>⌘K Jump</span>
              </button>

              {pathname !== "/chat" && (
                <Link
                  href="/chat"
                  className="hidden items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-medium text-indigo-700 transition hover:bg-indigo-100 dark:border-indigo-400/25 dark:bg-indigo-500/15 dark:text-indigo-200 dark:hover:bg-indigo-500/25 sm:inline-flex"
                >
                  <Sparkles className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-300" />
                  Ask LIFE OS
                </Link>
              )}
              {action}
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-8 sm:py-8">
          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="min-w-0"
          >
            {children}
          </motion.div>
        </main>
      </div>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
      />
    </div>
  );
}
