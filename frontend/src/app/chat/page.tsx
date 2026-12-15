"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import {
  CheckCircle2,
  Loader2,
  MessageSquarePlus,
  Send,
  Sparkles,
  Wrench,
} from "lucide-react";

import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import { PendingActionCard } from "@/components/PendingActionCard";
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
              if (next[i].tool_name === tool_name && next[i].status === "running") {
                next[i] = {
                  tool_name,
                  status: status === "error" ? "error" : "ok",
                };
                return next;
              }
            }
            return [...next, { tool_name, status: status === "error" ? "error" : "ok" }];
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

  return (
    <AppShell
      title="AI Chat"
      subtitle="Gemini-powered life orchestrator with live backend tools and approval cards"
      action={
        <button
          type="button"
          onClick={() => void handleNewThread()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#1C1917] px-3.5 py-2 text-xs font-medium text-white transition hover:bg-[#292524]"
        >
          <MessageSquarePlus className="h-3.5 w-3.5" />
          New Chat
        </button>
      }
    >
      <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
        {/* Threads Sidebar */}
        <aside className="rounded-2xl border border-[#1C1917]/8 bg-white p-4 shadow-[0_1px_2px_rgba(28,25,23,0.04)] lg:h-[calc(100vh-12rem)] lg:overflow-y-auto">
          <div className="mb-3 flex items-center justify-between px-1">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#78716C]">
              Conversations
            </h3>
            {openPendingCount > 0 && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                {openPendingCount} pending
              </span>
            )}
          </div>

          {loadingThreads ? (
            <p className="px-2 text-xs text-[#78716C]">Loading threads...</p>
          ) : threads.length === 0 ? (
            <p className="px-2 text-xs text-[#78716C]">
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
                    onClick={() => setActiveThreadId(thread.id)}
                    className={`w-full truncate rounded-xl px-3 py-2 text-left text-xs font-medium transition ${
                      active
                        ? "bg-[#1C1917] text-white"
                        : "text-[#57534E] hover:bg-[#FAF9F6] hover:text-[#1C1917]"
                    }`}
                  >
                    {thread.title}
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        {/* Main Chat Panel */}
        <div className="flex flex-col rounded-2xl border border-[#1C1917]/8 bg-white shadow-[0_1px_2px_rgba(28,25,23,0.04)] lg:h-[calc(100vh-12rem)]">
          {/* Pending Approvals Banner */}
          {pendingActions.length > 0 && (
            <div className="space-y-2.5 border-b border-[#1C1917]/8 bg-[#FAF9F6] p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#78716C]">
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
              <div className="mx-auto max-w-xl py-8 text-center">
                <div className="mx-auto mb-3 inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FAF9F6] text-[#1C1917]">
                  <Sparkles className="h-5 w-5" />
                </div>
                <h3 className="text-base font-semibold text-[#1C1917]">
                  How can LIFE OS help right now?
                </h3>
                <p className="mt-1 text-xs text-[#78716C]">
                  I read your real goals, pending tasks, and profile capacity—and
                  always ask before approving schedules or modifying major records.
                </p>

                <div className="mt-5 grid gap-2 sm:grid-cols-2">
                  {STARTER_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void handleSendPrompt(prompt)}
                      className="rounded-xl border border-[#1C1917]/10 bg-[#FAF9F6] px-3.5 py-2.5 text-left text-xs font-medium text-[#44403C] transition hover:border-[#1C1917]/30 hover:bg-white"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                {messages.map((msg) => {
                  const isUser = msg.role === "user";
                  return (
                    <div
                      key={msg.id}
                      className={`flex ${isUser ? "justify-end" : "justify-start"}`}
                    >
                      <div
                        className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                          isUser
                            ? "bg-[#1C1917] text-white"
                            : "border border-[#1C1917]/8 bg-[#FAF9F6] text-[#1C1917]"
                        }`}
                      >
                        <p className="whitespace-pre-wrap">{msg.content}</p>
                        {!isUser && msg.tool_calls.length > 0 && (
                          <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-[#1C1917]/8 pt-2">
                            {msg.tool_calls.map((tc, idx) => (
                              <span
                                key={`${tc.tool_name}-${idx}`}
                                className="inline-flex items-center gap-1 rounded-full border border-[#1C1917]/10 bg-white px-2 py-0.5 text-[10px] font-medium text-[#57534E]"
                              >
                                <Wrench className="h-2.5 w-2.5" />
                                {tc.tool_name}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}

                {optimisticUserMsg && (
                  <div className="flex justify-end">
                    <div className="max-w-[85%] rounded-2xl bg-[#1C1917] px-4 py-3 text-sm text-white">
                      {optimisticUserMsg}
                    </div>
                  </div>
                )}

                {streaming && (
                  <div className="flex justify-start">
                    <div className="max-w-[85%] rounded-2xl border border-[#1C1917]/8 bg-[#FAF9F6] px-4 py-3 text-xs text-[#57534E]">
                      <div className="flex items-center gap-2 font-medium text-[#1C1917]">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Thinking &amp; running tools...
                      </div>
                      {liveTools.length > 0 && (
                        <ul className="mt-2 space-y-1">
                          {liveTools.map((t, i) => (
                            <li
                              key={`${t.tool_name}-${i}`}
                              className="flex items-center gap-1.5 text-[11px]"
                            >
                              {t.status === "running" ? (
                                <Loader2 className="h-3 w-3 animate-spin text-amber-600" />
                              ) : (
                                <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                              )}
                              <span>
                                {t.status === "running" ? "Running" : "Done"}{" "}
                                <code className="font-mono">{t.tool_name}</code>
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
            <div ref={bottomRef} />
          </div>

          {error && (
            <div className="mx-4 mb-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-900">
              {error}
            </div>
          )}

          {/* Composer */}
          <form
            onSubmit={handleFormSubmit}
            className="border-t border-[#1C1917]/8 p-4"
          >
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end">
              <textarea
                rows={2}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask LIFE OS to plan your day, adjust priorities, or inspect goals... (Enter to send)"
                className="flex-1 resize-none rounded-xl border border-[#1C1917]/12 bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#1C1917] outline-none transition focus:border-[#1C1917]"
              />

              <div className="flex items-center justify-between gap-2 sm:flex-col sm:items-end">
                <button
                  type="button"
                  onClick={() => setUseProModel((prev) => !prev)}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                    useProModel
                      ? "border-[#1C1917] bg-[#1C1917] text-white"
                      : "border-[#1C1917]/12 bg-[#FAF9F6] text-[#57534E]"
                  }`}
                  title="Switch between Gemini Flash (fast) and Gemini Pro (deep reasoning)"
                >
                  {useProModel ? "Gemini Pro" : "Gemini Flash"}
                </button>

                <button
                  type="submit"
                  disabled={streaming || !input.trim()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#1C1917] px-4 py-2 text-xs font-medium text-white transition hover:bg-[#292524] disabled:opacity-50"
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
