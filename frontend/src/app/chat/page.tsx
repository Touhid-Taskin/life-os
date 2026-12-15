"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { motion } from "framer-motion";
import {
  CheckCircle2,
  Loader2,
  MessageSquare,
  MessageSquarePlus,
  Send,
  Sparkles,
  Wrench,
} from "lucide-react";

import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import { PendingActionCard } from "@/components/PendingActionCard";
import { ExpandableLayer } from "@/components/motion/LifeMotion";
import {
  approvePendingAction,
  createChatThread,
  listChatMessages,
  listChatThreads,
  listPendingActions,
  rejectPendingAction,
  streamChatMessage,
} from "@/lib/api";
import type {
  ChatMessage,
  ChatThread,
  PendingAction,
} from "@/types/api";

const STARTER_PROMPTS = [
  "Draft a realistic schedule for today",
  "Review my active goals and deadlines",
  "Help me prioritize my pending tasks",
  "Suggest a balanced study + workout block",
];

interface LiveToolStatus {
  tool_name: string;
  status: "running" | "ok" | "error";
}

export default function ChatPage() {
  const { user, loading: authLoading } = useAuth();
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [pendingActions, setPendingActions] = useState<PendingAction[]>([]);
  const [showMobileThreads, setShowMobileThreads] = useState(false);

  const [input, setInput] = useState("");
  const [useProModel, setUseProModel] = useState(false);
  const [loadingThreads, setLoadingThreads] = useState(true);
  const [streaming, setStreaming] = useState(false);
  const [liveTools, setLiveTools] = useState<LiveToolStatus[]>([]);
  const [optimisticUserMsg, setOptimisticUserMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const bottomRef = useRef<HTMLDivElement | null>(null);

  const loadThreadsAndActions = useCallback(async () => {
    setLoadingThreads(true);
    setError(null);
    try {
      const [threadList, actionsList] = await Promise.all([
        listChatThreads(),
        listPendingActions(),
      ]);
      setThreads(threadList);
      setPendingActions(actionsList);

      if (threadList.length > 0) {
        setActiveThreadId((prev) => prev ?? threadList[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load AI Chat.");
    } finally {
      setLoadingThreads(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading && user) {
      void loadThreadsAndActions();
    }
  }, [authLoading, loadThreadsAndActions, user]);

  useEffect(() => {
    if (!activeThreadId) {
      setMessages([]);
      return;
    }
    listChatMessages(activeThreadId)
      .then(setMessages)
      .catch((err) => {
        setError(
          err instanceof Error ? err.message : "Could not load conversation."
        );
      });
  }, [activeThreadId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, liveTools, optimisticUserMsg]);

  async function handleNewThread() {
    setError(null);
    try {
      const created = await createChatThread("New Conversation");
      setThreads((prev) => [created, ...prev]);
      setActiveThreadId(created.id);
      setMessages([]);
      setShowMobileThreads(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create thread.");
    }
  }

  async function handleSendPrompt(promptText?: string) {
    const text = (promptText ?? input).trim();
    if (!text || streaming) return;

    setError(null);
    setStreaming(true);
    setLiveTools([]);
    setOptimisticUserMsg(text);
    if (!promptText) setInput("");

    try {
      let threadId = activeThreadId;
      if (!threadId) {
        const created = await createChatThread("New Conversation");
        setThreads((prev) => [created, ...prev]);
        setActiveThreadId(created.id);
        threadId = created.id;
      }

      await streamChatMessage(threadId, text, useProModel, {
        onToolStart: ({ tool_name }) => {
          setLiveTools((prev) => [...prev, { tool_name, status: "running" }]);
        },
        onToolResult: ({ tool_name, status }) => {
          setLiveTools((prev) => {
            const next = [...prev];
            for (let i = next.length - 1; i >= 0; i -= 1) {
              if (
                next[i].tool_name === tool_name &&
                next[i].status === "running"
              ) {
                next[i] = {
                  tool_name,
                  status: status === "error" ? "error" : "ok",
                };
                return next;
              }
            }
            return [
              ...next,
              { tool_name, status: status === "error" ? "error" : "ok" },
            ];
          });
        },
        onPendingAction: (action) => {
          setPendingActions((prev) =>
            prev.some((a) => a.id === action.id) ? prev : [action, ...prev]
          );
        },
        onMessage: (turn) => {
          setOptimisticUserMsg(null);
          setMessages((prev) => [
            ...prev,
            turn.user_message,
            turn.assistant_message,
          ]);
          void listChatThreads().then(setThreads).catch(() => undefined);
        },
        onError: (detail) => {
          setError(detail);
        },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Agent request failed.");
    } finally {
      setOptimisticUserMsg(null);
      setLiveTools([]);
      setStreaming(false);
    }
  }

  function handleFormSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void handleSendPrompt();
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void handleSendPrompt();
    }
  }

  async function handleApproveAction(actionId: string) {
    setError(null);
    try {
      const updated = await approvePendingAction(actionId);
      setPendingActions((prev) =>
        prev.map((a) => (a.id === actionId ? updated : a))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not approve action.");
    }
  }

  async function handleRejectAction(actionId: string) {
    setError(null);
    try {
      const updated = await rejectPendingAction(actionId);
      setPendingActions((prev) =>
        prev.map((a) => (a.id === actionId ? updated : a))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reject action.");
    }
  }

  const openPendingCount = pendingActions.filter(
    (a) => a.status === "pending"
  ).length;

  const threadListContent = (
    <>
      <div className="mb-3 flex items-center justify-between px-1">
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Conversations
        </h3>
        {openPendingCount > 0 && (
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
            {openPendingCount} pending
          </span>
        )}
      </div>

      {loadingThreads ? (
        <p className="px-2 text-xs text-slate-500 dark:text-slate-400">
          Loading threads...
        </p>
      ) : threads.length === 0 ? (
        <p className="px-2 text-xs text-slate-500 dark:text-slate-400">
          No conversations yet. Send a message to start.
        </p>
      ) : (
        <div className="space-y-1">
          {threads.map((thread) => {
            const active = thread.id === activeThreadId;
            return (
              <button
                key={thread.id}
                type="button"
                onClick={() => {
                  setActiveThreadId(thread.id);
                  setShowMobileThreads(false);
                }}
                className={`w-full truncate rounded-xl px-3 py-2 text-left text-xs font-medium transition ${
                  active
                    ? "border border-slate-900/10 bg-white text-slate-900 shadow-xs dark:border-white/15 dark:bg-white/[0.10] dark:text-white"
                    : "text-slate-600 hover:bg-slate-900/[0.05] hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.05] dark:hover:text-slate-100"
                }`}
              >
                {thread.title}
              </button>
            );
          })}
        </div>
      )}
    </>
  );

  return (
    <AppShell
      title="AI Chat"
      subtitle="Gemini-powered life orchestrator with live backend tools and approval cards"
      action={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowMobileThreads((s) => !s)}
            className="life-btn-ghost inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium lg:hidden"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            Threads
          </button>
          <button
            type="button"
            onClick={() => void handleNewThread()}
            className="life-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold"
          >
            <MessageSquarePlus className="h-3.5 w-3.5" />
            New Chat
          </button>
        </div>
      }
    >
      {/* Collapsible Threads Drawer on Mobile/Tablet */}
      <ExpandableLayer open={showMobileThreads} className="mb-4 lg:hidden">
        <div className="life-card p-4">{threadListContent}</div>
      </ExpandableLayer>

      <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
        {/* Desktop Threads Sidebar */}
        <aside className="life-card hidden p-4 lg:block lg:h-[calc(100vh-12rem)] lg:overflow-y-auto">
          {threadListContent}
        </aside>

        {/* Main Chat Panel */}
        <div className="life-card flex min-w-0 flex-col lg:h-[calc(100vh-12rem)]">
          {/* Pending Approvals Banner */}
          {pendingActions.length > 0 && (
            <div className="space-y-2.5 border-b border-slate-900/[0.07] bg-slate-900/[0.02] p-4 dark:border-white/[0.07] dark:bg-white/[0.02]">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Approval Requests
              </p>
              {pendingActions.slice(0, 4).map((action) => (
                <PendingActionCard
                  key={action.id}
                  action={action}
                  onApprove={handleApproveAction}
                  onReject={handleRejectAction}
                />
              ))}
            </div>
          )}

          {/* Message Stream */}
          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            {messages.length === 0 && !optimisticUserMsg ? (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
                className="mx-auto max-w-xl py-8 text-center"
              >
                <div className="mx-auto mb-3 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-400/25">
                  <Sparkles className="h-5 w-5" />
                </div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  How can LIFE OS help right now?
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  I inspect your real goals, pending tasks, and profile
                  capacity—and always ask before approving schedules or
                  modifying major records.
                </p>

                <div className="mt-5 grid gap-2 sm:grid-cols-2">
                  {STARTER_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void handleSendPrompt(prompt)}
                      className="life-subcard rounded-xl px-3.5 py-2.5 text-left text-xs font-medium text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50/70 dark:text-slate-200 dark:hover:border-indigo-400/35 dark:hover:bg-indigo-500/10"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </motion.div>
            ) : (
              <>
                {messages.map((msg) => {
                  const isUser = msg.role === "user";
                  return (
                    <motion.div
                      key={msg.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.2 }}
                      className={`flex ${isUser ? "justify-end" : "justify-start"}`}
                    >
                      <div
                        className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                          isUser
                            ? "bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-[0_6px_24px_-8px_rgba(99,102,241,0.45)]"
                            : "life-subcard text-slate-800 dark:text-slate-100"
                        }`}
                      >
                        <p className="whitespace-pre-wrap">{msg.content}</p>
                        {!isUser && msg.tool_calls.length > 0 && (
                          <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-slate-900/[0.08] pt-2 dark:border-white/[0.08]">
                            {msg.tool_calls.map((tc, idx) => (
                              <span
                                key={`${tc.tool_name}-${idx}`}
                                className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-medium text-indigo-700 dark:border-indigo-400/20 dark:bg-indigo-500/10 dark:text-indigo-200"
                              >
                                <Wrench className="h-2.5 w-2.5" />
                                {tc.tool_name}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </motion.div>
                  );
                })}

                {optimisticUserMsg && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex justify-end"
                  >
                    <div className="max-w-[85%] rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 px-4 py-3 text-sm text-white">
                      {optimisticUserMsg}
                    </div>
                  </motion.div>
                )}

                {streaming && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex justify-start"
                  >
                    <div className="life-subcard max-w-[85%] rounded-2xl px-4 py-3 text-xs text-slate-700 dark:text-slate-300">
                      <div className="flex items-center gap-2 font-medium text-slate-900 dark:text-white">
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600 dark:text-indigo-400" />
                        Thinking &amp; running tools...
                      </div>
                      {liveTools.length > 0 && (
                        <ul className="mt-2 space-y-1">
                          {liveTools.map((t, i) => (
                            <motion.li
                              key={`${t.tool_name}-${i}`}
                              initial={{ opacity: 0, x: -6 }}
                              animate={{ opacity: 1, x: 0 }}
                              className="flex items-center gap-1.5 text-[11px]"
                            >
                              {t.status === "running" ? (
                                <Loader2 className="h-3 w-3 animate-spin text-amber-600 dark:text-amber-400" />
                              ) : (
                                <CheckCircle2 className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                              )}
                              <span>
                                {t.status === "running" ? "Running" : "Done"}{" "}
                                <code className="font-mono text-indigo-700 dark:text-indigo-300">
                                  {t.tool_name}
                                </code>
                              </span>
                            </motion.li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </motion.div>
                )}
              </>
            )}
            <div ref={bottomRef} />
          </div>

          {error && (
            <div className="mx-4 mb-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-800 dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-200">
              {error}
            </div>
          )}

          {/* Composer */}
          <form
            onSubmit={handleFormSubmit}
            className="border-t border-slate-900/[0.07] p-4 dark:border-white/[0.07]"
          >
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end">
              <textarea
                rows={2}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask LIFE OS to plan your day, adjust priorities, or inspect goals... (Enter to send)"
                className="life-input flex-1 resize-none px-3.5 py-2.5 text-sm"
              />

              <div className="flex items-center justify-between gap-2 sm:flex-col sm:items-end">
                <button
                  type="button"
                  onClick={() => setUseProModel((prev) => !prev)}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                    useProModel
                      ? "border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-400/40 dark:bg-indigo-500/20 dark:text-indigo-200"
                      : "border-slate-900/10 bg-white/60 text-slate-600 hover:text-slate-900 dark:border-white/[0.1] dark:bg-white/[0.04] dark:text-slate-400 dark:hover:text-slate-200"
                  }`}
                  title="Switch between Gemini Flash (fast) and Gemini Pro (deep reasoning)"
                >
                  {useProModel ? "Gemini Pro" : "Gemini Flash"}
                </button>

                <button
                  type="submit"
                  disabled={streaming || !input.trim()}
                  className="life-btn-ai inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  {streaming ? "Sending..." : "Send"}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </AppShell>
  );
}
