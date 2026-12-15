"use client";

import { useState, type FormEvent } from "react";

import { LifeOSMark } from "@/components/AppShell";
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
    <div className="flex min-h-screen items-center justify-center bg-[#F5F4F0] px-4 py-12">
      <div className="life-card w-full max-w-md rounded-3xl p-8">
        <div className="mb-6 flex items-center gap-3">
          <LifeOSMark />
          <div>
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#78716C]">
              Personal AI Life System
            </p>
            <h1 className="text-xl font-semibold tracking-tight text-[#1C1917]">
              LIFE OS
            </h1>
          </div>
        </div>

        {/* Apple-style segmented switcher */}
        <div className="mb-6 grid grid-cols-2 rounded-xl bg-[#F1EFEA] p-1">
          <button
            type="button"
            onClick={() => {
              setMode("signin");
              setError(null);
              setNotice(null);
            }}
            className={`rounded-lg py-1.5 text-xs font-semibold transition ${
              mode === "signin"
                ? "bg-white text-[#1C1917] shadow-xs"
                : "text-[#78716C] hover:text-[#1C1917]"
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("signup");
              setError(null);
              setNotice(null);
            }}
            className={`rounded-lg py-1.5 text-xs font-semibold transition ${
              mode === "signup"
                ? "bg-white text-[#1C1917] shadow-xs"
                : "text-[#78716C] hover:text-[#1C1917]"
            }`}
          >
            Create account
          </button>
        </div>

        <p className="mb-5 text-xs leading-relaxed text-[#78716C]">
          {mode === "signin"
            ? "Sign in to review today's priorities, deep-work sessions, and goals."
            : "Connect your long-term goals to calm, deliberate daily execution."}
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "signup" && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#44403C]">
                Display Name
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g., Taskin"
                className="w-full rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#1C1917] outline-none transition focus:border-[#1C1917] focus:bg-white"
              />
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#44403C]">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@university.edu"
              className="w-full rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#1C1917] outline-none transition focus:border-[#1C1917] focus:bg-white"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#44403C]">
              Password
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="w-full rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#1C1917] outline-none transition focus:border-[#1C1917] focus:bg-white"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              {error}
            </div>
          )}

          {notice && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800">
              {notice}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-[#1C1917] px-4 py-2.5 text-sm font-medium text-white shadow-xs transition hover:bg-[#292524] disabled:opacity-50"
          >
            {submitting
              ? "Please wait..."
              : mode === "signin"
                ? "Sign in"
                : "Create account"}
          </button>
        </form>
      </div>
    </div>
  );
}
