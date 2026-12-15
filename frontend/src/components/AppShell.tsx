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

const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/chat", label: "AI Chat", icon: MessageSquare },
  { href: "/planner", label: "Daily Planner", icon: CalendarDays },
  { href: "/goals", label: "Goals & Projects", icon: Target },
  { href: "/focus", label: "Focus Tracker", icon: Timer },
  { href: "/habits", label: "Habits & Wellness", icon: Flame },
  { href: "/reflections", label: "Reflection Journal", icon: BookOpen },
  { href: "/roadmap", label: "Learning Roadmap", icon: Compass },
  { href: "/analytics", label: "Weekly Analytics", icon: BarChart3 },
  { href: "/settings", label: "Settings & Memory", icon: Settings },
];

interface AppShellProps {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
}

export function AppShell({ title, subtitle, action, children }: AppShellProps) {
  const pathname = usePathname();
  const { user, loading, signOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F6F3] text-sm text-[#78716C]">
        Loading LIFE OS...
      </div>
    );
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between px-3 py-5">
      <div>
        <div className="mb-6 flex items-center justify-between px-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#78716C]">
              Personal System
            </p>
            <h1 className="text-lg font-semibold tracking-tight text-[#1C1917]">
              LIFE OS
            </h1>
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-[#78716C] hover:bg-black/5 lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="space-y-0.5" aria-label="Primary">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 rounded-xl px-3 py-2 text-[13.5px] font-medium transition ${
                  active
                    ? "bg-[#1C1917] text-white shadow-xs"
                    : "text-[#57534E] hover:bg-[#1C1917]/5 hover:text-[#1C1917]"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-[#1C1917]/8 pt-4">
        <div className="px-3 pb-2">
          <p className="truncate text-xs font-medium text-[#1C1917]">
            {user.email}
          </p>
          <p className="text-[11px] text-[#78716C]">Authenticated session</p>
        </div>
        <button
          type="button"
          onClick={signOut}
          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#57534E] transition hover:bg-[#1C1917]/5 hover:text-[#1C1917]"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F7F6F3] text-[#1C1917] lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden w-[248px] shrink-0 border-r border-[#1C1917]/8 bg-[#FAF9F6] lg:sticky lg:top-0 lg:block lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/20 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-full w-64 border-r border-[#1C1917]/8 bg-[#FAF9F6] shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1">
        <header className="sticky top-0 z-30 border-b border-[#1C1917]/8 bg-[#F7F6F3]/90 backdrop-blur-md">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-8">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="rounded-xl border border-[#1C1917]/10 bg-white p-2 text-[#1C1917] lg:hidden"
                aria-label="Open navigation"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div>
                <h2 className="text-lg font-semibold tracking-tight text-[#1C1917] sm:text-xl">
                  {title}
                </h2>
                {subtitle && (
                  <p className="text-xs text-[#78716C] sm:text-sm">{subtitle}</p>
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
