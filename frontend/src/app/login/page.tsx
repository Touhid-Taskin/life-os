"use client";

import { useState, type FormEvent } from "react";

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
    <div className="flex min-h-screen items-center justify-center bg-[#F7F6F3] px-4 py-12">
      <div className="w-full max-w-md rounded-3xl border border-[#1C1917]/8 bg-white p-8 shadow-[0_4px_24px_rgba(28,25,23,0.05)]">
        <div className="mb-7">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#78716C]">
            Personal AI Life System
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#1C1917]">
            {mode === "signin" ? "Welcome back to LIFE OS" : "Create your LIFE OS account"}
          </h1>
          <p className="mt-1.5 text-sm text-[#78716C]">
            {mode === "signin"
              ? "Sign in to review today's priorities and goals."
              : "Connect your long-term goals to calm daily execution."}
          </p>
        </div>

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
                placeholder="e.g., Arif"
                className="w-full rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#1C1917] outline-none transition focus:border-[#1C1917]"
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
              className="w-full rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#1C1917] outline-none transition focus:border-[#1C1917]"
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
              className="w-full rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#1C1917] outline-none transition focus:border-[#1C1917]"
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
            className="w-full rounded-xl bg-[#1C1917] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#292524] disabled:opacity-50"
          >
            {submitting
              ? "Please wait..."
              : mode === "signin"
                ? "Sign in"
                : "Create account"}
          </button>
        </form>

        <div className="mt-6 border-t border-[#1C1917]/8 pt-5 text-center text-xs text-[#78716C]">
          {mode === "signin" ? (
            <>
              New to LIFE OS?{" "}
              <button
                type="button"
                onClick={() => {
                  setMode("signup");
                  setError(null);
                  setNotice(null);
                }}
                className="font-medium text-[#1C1917] underline underline-offset-4"
              >
                Create an account
              </button>
            </>
          ) : (
            <>
              Already have an account?{" "}
              <button
                type="button"
                onClick={() => {
                  setMode("signin");
                  setError(null);
                  setNotice(null);
                }}
                className="font-medium text-[#1C1917] underline underline-offset-4"
              >
                Sign in
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
