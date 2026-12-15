"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  Compass,
  Flame,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Settings,
  Target,
  Timer,
  X,
} from "lucide-react";

import { useAuth } from "@/components/AuthProvider";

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
    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#1C1917] text-white shadow-xs">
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

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F4F0] text-sm text-[#78716C]">
        <div className="flex items-center gap-3">
          <LifeOSMark />
          <span className="font-medium tracking-tight text-[#44403C]">
            Loading LIFE OS...
          </span>
        </div>
      </div>
    );
  }

  const email = user.email ?? "user@lifeos.app";
  const initial = email.charAt(0).toUpperCase();

  const sidebarContent = (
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
              <h1 className="text-[15px] font-semibold leading-tight tracking-tight text-[#1C1917]">
                LIFE OS
              </h1>
              <p className="text-[10.5px] font-medium text-[#78716C]">
                Personal AI System
              </p>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-[#78716C] hover:bg-black/5 lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Grouped Navigation */}
        <nav className="space-y-5" aria-label="Primary">
          {NAV_GROUPS.map((group) => (
            <div key={group.heading}>
              <p className="mb-1.5 px-3 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#A8A29E]">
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
                      className={`group flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-medium transition ${
                        active
                          ? "bg-[#1C1917] text-white shadow-xs"
                          : "text-[#57534E] hover:bg-[#1C1917]/[0.05] hover:text-[#1C1917]"
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 transition ${
                          active
                            ? "text-white"
                            : "text-[#78716C] group-hover:text-[#1C1917]"
                        }`}
                      />
                      <span>{label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>

      {/* Polished Account Card */}
      <div className="mt-4 rounded-2xl border border-[#1C1917]/[0.07] bg-white/80 p-3 shadow-[0_1px_2px_rgba(28,25,23,0.03)]">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EFECE6] text-xs font-semibold text-[#1C1917]">
            {initial}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-[#1C1917]">
              {email}
            </p>
            <p className="text-[10.5px] text-[#78716C]">Synced · Supabase</p>
          </div>
        </div>
        <button
          type="button"
          onClick={signOut}
          className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl border border-[#1C1917]/[0.08] bg-[#FAF9F6] px-3 py-1.5 text-xs font-medium text-[#44403C] transition hover:bg-[#EFECE6] hover:text-[#1C1917]"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F5F4F0] text-[#1C1917] lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden w-[256px] shrink-0 border-r border-[#1C1917]/[0.07] bg-[#FBFBF9] lg:sticky lg:top-0 lg:block lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/20 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-full w-68 border-r border-[#1C1917]/[0.08] bg-[#FBFBF9] shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 border-b border-[#1C1917]/[0.06] bg-[#F5F4F0]/85 backdrop-blur-xl">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="rounded-xl border border-[#1C1917]/10 bg-white p-2 text-[#1C1917] shadow-2xs lg:hidden"
                aria-label="Open navigation"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="min-w-0">
                <h2 className="truncate text-lg font-semibold tracking-tight text-[#1C1917] sm:text-[22px]">
                  {title}
                </h2>
                {subtitle && (
                  <p className="truncate text-xs text-[#78716C] sm:text-[13px]">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>
            {action && <div className="shrink-0">{action}</div>}
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-8 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
