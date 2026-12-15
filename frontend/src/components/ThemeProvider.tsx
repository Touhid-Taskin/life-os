"use client";

import {
  createContext,
  useContext,
  useEffect,
  useId,
  useState,
  type ReactNode,
} from "react";
import { motion } from "framer-motion";
import { Moon, Sun } from "lucide-react";

export type ThemeMode = "light" | "dark";

const STORAGE_KEY = "life-os-theme";

interface ThemeContextValue {
  theme: ThemeMode;
  setTheme: (next: ThemeMode) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: "light",
  setTheme: () => undefined,
  toggleTheme: () => undefined,
});

function applyThemeToDom(mode: ThemeMode) {
  const root = document.documentElement;
  if (mode === "dark") {
    root.classList.add("dark");
  } else {
    root.classList.remove("dark");
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>("light");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "dark") {
        setThemeState("dark");
        applyThemeToDom("dark");
      } else {
        setThemeState("light");
        applyThemeToDom("light");
      }
    } catch {
      applyThemeToDom("light");
    }
  }, []);

  function setTheme(next: ThemeMode) {
    setThemeState(next);
    applyThemeToDom(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage failures in restricted environments
    }
  }

  function toggleTheme() {
    setTheme(theme === "light" ? "dark" : "light");
  }

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}

const THEME_OPTIONS: { id: ThemeMode; label: string; icon: typeof Sun }[] = [
  { id: "light", label: "Light", icon: Sun },
  { id: "dark", label: "Dark", icon: Moon },
];

export function ThemeToggleButton({ className = "" }: { className?: string }) {
  const { theme, setTheme } = useTheme();
  const uid = useId().replace(/:/g, "");
  const pillLayoutId = `theme-pill-${uid}`;

  return (
    <div
      role="radiogroup"
      aria-label="Color theme"
      className={`inline-flex items-center gap-0.5 rounded-xl border border-slate-900/[0.08] bg-white/65 p-1 shadow-xs backdrop-blur-xl dark:border-white/[0.1] dark:bg-white/[0.05] ${className}`}
    >
      {THEME_OPTIONS.map(({ id, label, icon: Icon }) => {
        const active = theme === id;
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={`${label} mode`}
            onClick={() => setTheme(id)}
            className={`relative inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
              active
                ? "text-slate-900 dark:text-white"
                : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
            }`}
          >
            {active && (
              <motion.span
                layoutId={pillLayoutId}
                transition={{
                  type: "spring",
                  stiffness: 420,
                  damping: 32,
                  mass: 0.8,
                }}
                className="absolute inset-0 rounded-lg border border-slate-900/[0.08] bg-white shadow-sm dark:border-white/[0.15] dark:bg-white/[0.14]"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              <Icon
                className={`h-3.5 w-3.5 ${
                  active
                    ? id === "light"
                      ? "text-amber-500"
                      : "text-indigo-300"
                    : "text-slate-400 dark:text-slate-500"
                }`}
              />
              <span>{label}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
