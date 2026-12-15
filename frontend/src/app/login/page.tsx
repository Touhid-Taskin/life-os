"use client";

import { useState, type FormEvent } from "react";
import { motion } from "framer-motion";

import { LifeOSMark } from "@/components/LifeOSMark";
import { ThemeToggleButton } from "@/components/ThemeProvider";
import { SPRING_SMOOTH, SPRING_SNAPPY } from "@/components/motion/LifeMotion";
import { getSupabaseBrowserClient } from "@/lib/supabase";

export default function LoginPage() {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    setNotice(null);

    try {
      const supabase = getSupabaseBrowserClient();
      if (mode === "signin") {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInError) {
          setError(signInError.message);
        }
      } else {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: fullName.trim() ? { full_name: fullName.trim() } : undefined,
          },
        });
        if (signUpError) {
          setError(signUpError.message);
        } else if (!data.session) {
          setNotice(
            "Account created. Check your email for the confirmation link, then sign in."
          );
          setMode("signin");
        }
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Authentication request failed."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-12">
      {/* Floating Theme Toggle */}
      <div className="fixed right-5 top-5 z-20">
        <ThemeToggleButton />
      </div>

      {/* Ambient Aurora Glow */}
      <div
        className="life-aurora-drift pointer-events-none absolute -top-40 left-1/2 h-[420px] w-[640px] -translate-x-1/2 rounded-full bg-indigo-500/18 blur-[120px]"
        aria-hidden="true"
      />

      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={SPRING_SMOOTH}
        className="life-card relative z-10 w-full max-w-md rounded-3xl p-8"
      >
        <div className="mb-6 flex items-center gap-3">
          <LifeOSMark size="lg" />
          <div>
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-indigo-600 dark:text-indigo-300">
              Personal AI Life System
            </p>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
              LIFE OS
            </h1>
          </div>
        </div>

        {/* Frosted Segmented Switcher */}
        <div className="mb-6 grid grid-cols-2 rounded-xl border border-slate-900/[0.08] bg-slate-900/[0.04] p-1 dark:border-white/[0.08] dark:bg-white/[0.05]">
          <button
            type="button"
            onClick={() => {
              setMode("signin");
              setError(null);
              setNotice(null);
            }}
            className={`relative rounded-lg py-1.5 text-xs font-semibold transition ${
              mode === "signin"
                ? "text-slate-900 dark:text-slate-900"
                : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            }`}
          >
            {mode === "signin" && (
              <motion.span
                layoutId="login-mode"
                transition={SPRING_SNAPPY}
                className="absolute inset-0 rounded-lg bg-white shadow-sm"
              />
            )}
            <span className="relative z-10">Sign in</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("signup");
              setError(null);
              setNotice(null);
            }}
            className={`relative rounded-lg py-1.5 text-xs font-semibold transition ${
              mode === "signup"
                ? "text-slate-900 dark:text-slate-900"
                : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            }`}
          >
            {mode === "signup" && (
              <motion.span
                layoutId="login-mode"
                transition={SPRING_SNAPPY}
                className="absolute inset-0 rounded-lg bg-white shadow-sm"
              />
            )}
            <span className="relative z-10">Create account</span>
          </button>
        </div>

        <p className="mb-5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          {mode === "signin"
            ? "Sign in to review today's priorities, deep-work sessions, and goals."
            : "Connect your long-term goals to calm, deliberate daily execution."}
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "signup" && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Display Name
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g., Taskin"
                className="life-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@university.edu"
              className="life-input w-full px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Password
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="life-input w-full px-3.5 py-2.5 text-sm"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
              {error}
            </div>
          )}

          {notice && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-300">
              {notice}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="life-btn-primary w-full px-4 py-2.5 text-sm font-semibold disabled:opacity-50"
          >
            {submitting
              ? "Please wait..."
              : mode === "signin"
                ? "Sign in"
                : "Create account"}
          </button>
        </form>
      </motion.div>
    </div>
  );
}
