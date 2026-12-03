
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
  Bot,
  Plus,
  Send,
  MessageSquare,
  Trash2,
  Sparkles,
  User,
  LoaderCircle,
} from "lucide-react";

import {
  getAIConversations,
  getAIConversationMessages,
  deleteAIConversation,
  type ConversationSummary,
  type ConversationMessage,
} from "@/lib/actions";

import {
  createGuestId,
} from "@/lib/guest/storage";

import {
  getGuestRecords,
  saveGuestRecord,
  deleteGuestRecord,
} from "@/lib/guest/database";

import { Button, Textarea } from "@/components/shared-ui";
import { AIActionCard, AIActionResultCard } from "@/components/ai/action-card";
import type { PendingAIAction } from "@/lib/ai/tools";

type AITool =
  | "proposal_writer"
  | "invoice_assistant"
  | "email_writer"
  | "project_assistant"
  | "general_chat";

type PersistedChatState = {
  tool: AITool;
  conversationId: string | null;
  guest: boolean;
  messages: ConversationMessage[];
  pendingAction: PendingAIAction | null;
  actionResult: { message: string; url: string } | null;
  status: "idle" | "pending" | "complete" | "failed";
  error: string;
  updatedAt: number;
};

const AI_CHAT_STORAGE_KEY = "nexus-ai-chat-state";

function saveAIChatState(state: PersistedChatState, ownerId: string) {
  try {
    sessionStorage.setItem(`${AI_CHAT_STORAGE_KEY}:${ownerId}`, JSON.stringify(state));
  } catch {
    // Session storage may be unavailable; the current conversation still works.
  }
}

function readAIChatState(ownerId: string): PersistedChatState | null {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(`${AI_CHAT_STORAGE_KEY}:${ownerId}`) ?? "null");
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    const state = value as Partial<PersistedChatState>;
    if (
      !AI_TOOLS.some((item) => item.value === state.tool) ||
      !Array.isArray(state.messages) ||
      !["idle", "pending", "complete", "failed"].includes(state.status ?? "")
    ) return null;
    return state as PersistedChatState;
  } catch {
    return null;
  }
}

const AI_TOOLS: {
  value: AITool;
  label: string;
  description: string;
}[] = [
  {
    value: "general_chat",
    label: "General assistant",
    description: "Search your workspace and prepare actions for your review.",
  },
  {
    value: "proposal_writer",
    label: "Proposal writer",
    description: "Write and improve client proposals.",
  },
  {
    value: "invoice_assistant",
    label: "Invoice assistant",
    description: "Get help with invoices and payment communication.",
  },
  {
    value: "email_writer",
    label: "Email writer",
    description: "Draft professional client messages.",
  },
  {
    value: "project_assistant",
    label: "Project assistant",
    description: "Plan work and organize project tasks.",
  },
];

const STARTER_PROMPTS: Record<AITool, string[]> = {
  general_chat: [
    "Summarize my business workspace.",
    "Find a client in my workspace.",
    "Create a draft project for a client.",
  ],
  proposal_writer: [
    "Write a proposal for a website development project.",
    "Help me describe project deliverables.",
    "Create a professional project timeline.",
  ],
  invoice_assistant: [
    "Write a polite payment reminder.",
    "Help me explain an invoice to a client.",
    "Suggest professional payment terms.",
  ],
  email_writer: [
    "Write a follow-up message to a potential client.",
    "Help me respond to a new project inquiry.",
    "Write a message requesting project feedback.",
  ],
  project_assistant: [
    "Create milestones for a website project.",
    "Help me organize a project into tasks.",
    "Write a professional project progress update.",
  ],
};

function formatConversationDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

function getGuestConversations(): ConversationSummary[] {
  return getGuestRecords("ai_conversations")
    .map((conversation) => ({
      id: conversation.id,
      title: conversation.title,
      tool: conversation.tool,
      context_type: conversation.context_type,
      context_id: conversation.context_id,
      created_at: conversation.created_at,
      updated_at: conversation.updated_at,
    }))
    .sort(
      (a, b) =>
        new Date(b.updated_at).getTime() -
        new Date(a.updated_at).getTime(),
    );
}

function getGuestMessages(
  conversationId: string,
): ConversationMessage[] {
  return getGuestRecords("ai_messages")
    .filter((message) => message.conversation_id === conversationId)
    .map((message) => ({
      id: message.id,
      role: message.role as "user" | "assistant",
      content: message.content,
      created_at: message.created_at,
    }))
    .sort(
      (a, b) =>
        new Date(a.created_at).getTime() -
        new Date(b.created_at).getTime(),
    );
}

function saveGuestMessage(
  conversationId: string,
  role: "user" | "assistant",
  content: string,
) {
  const now = new Date().toISOString();

  saveGuestRecord("ai_messages", {
    id: createGuestId(),
    conversation_id: conversationId,
    role,
    content,
    metadata: {},
    created_at: now,
  });
}

async function readAIResponse(response: Response) {
  const raw = await response.text();
  let result: unknown;

  try {
    result = JSON.parse(raw);
  } catch {
    throw new Error(
      response.ok
        ? "Nexus AI returned an unreadable response. Please try again."
        : `Nexus AI could not complete the request (HTTP ${response.status}). Please try again.`,
    );
  }

  if (!result || typeof result !== "object" || Array.isArray(result)) {
    throw new Error("Nexus AI returned an invalid response. Please try again.");
  }

  const data = result as Record<string, unknown>;
  if (!response.ok || data.success !== true) {
    throw new Error(
      typeof data.error === "string"
        ? data.error
        : "Nexus AI could not complete the request. Please try again.",
    );
  }

  return data;
}

export default function AIChat() {
  const [conversations, setConversations] = useState<
    ConversationSummary[]
  >([]);

  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<
    string | null
  >(null);
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);
  const mobileHistoryRef = useRef<HTMLDivElement>(null);

  const [tool, setTool] = useState<AITool>("general_chat");
  const [input, setInput] = useState("");

  const [isGuest, setIsGuest] = useState(false);
  const [chatOwnerId, setChatOwnerId] = useState<string | null>(null);
  const [loadingConversations, setLoadingConversations] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);

  const [error, setError] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAIAction | null>(null);
  const [actionResult, setActionResult] = useState<{ message: string; url: string } | null>(null);
  const [savingAction, setSavingAction] = useState(false);

  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!mobileHistoryOpen) return;

    function closeOnOutsideClick(event: PointerEvent) {
      if (!mobileHistoryRef.current?.contains(event.target as Node)) {
        setMobileHistoryOpen(false);
      }
    }

    document.addEventListener("pointerdown", closeOnOutsideClick);
    return () => document.removeEventListener("pointerdown", closeOnOutsideClick);
  }, [mobileHistoryOpen]);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const sendLockRef = useRef(false);

  const selectedTool = AI_TOOLS.find((item) => item.value === tool)!;

  const loadConversations = useCallback(async () => {
    try {
      const result = await getAIConversations();

      if (!result.success) {
        setError(result.error);
        return;
      }

      if (result.guest) {
        setIsGuest(true);
        setChatOwnerId(result.owner_id);
        setConversations(getGuestConversations());
      } else {
        setIsGuest(false);
        setChatOwnerId(result.owner_id);
        setConversations(result.data);
      }
    } catch {
      setError("Could not load conversations. Please try again.");
    } finally {
      setLoadingConversations(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => loadConversations());
  }, [loadConversations]);

  useEffect(() => {
    const applySavedState = (saved: PersistedChatState) => {
      setTool(saved.tool);
      setActiveConversationId(saved.conversationId);
      setIsGuest(saved.guest);
      setMessages(saved.messages);
      setPendingAction(saved.pendingAction);
      setActionResult(saved.actionResult);
      setError(saved.error);
      setSending(saved.status === "pending");
      sendLockRef.current = saved.status === "pending";
    };

    if (!chatOwnerId) return;
    let saved = readAIChatState(chatOwnerId);
    if (!saved) return;
    applySavedState(saved);

    if (saved.status !== "pending") return;

    const poll = window.setInterval(() => {
      const latest = readAIChatState(chatOwnerId);
      if (!latest) return;

      if (latest.status === "pending" && new Date().getTime() - latest.updatedAt > 120_000) {
        saved = {
          ...latest,
          status: "failed",
          error: "That AI request was interrupted. Review your message and send it again.",
          updatedAt: new Date().getTime(),
        };
        saveAIChatState(saved, chatOwnerId);
      } else {
        saved = latest;
      }

      if (saved.status !== "pending") {
        applySavedState(saved);
        window.clearInterval(poll);
      }
    }, 500);

    return () => window.clearInterval(poll);
  }, [chatOwnerId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  function startNewConversation(nextTool = tool) {
    if (sending) return;
    setActiveConversationId(null);
    setMessages([]);
    setInput("");
    setError("");
    setPendingAction(null);
    setActionResult(null);
    saveAIChatState({
      tool: nextTool,
      conversationId: null,
      guest: isGuest,
      messages: [],
      pendingAction: null,
      actionResult: null,
      status: "idle",
      error: "",
      updatedAt: new Date().getTime(),
    }, chatOwnerId ?? "guest");
    textareaRef.current?.focus();
  }

  async function openConversation(conversation: ConversationSummary) {
    if (sending) return;

    setActiveConversationId(conversation.id);
    setTool(conversation.tool as AITool);
    setMessages([]);
    setError("");
    setPendingAction(null);
    setActionResult(null);
    setLoadingMessages(true);

    try {
      if (isGuest) {
        const guestMessages = getGuestMessages(conversation.id);
        setMessages(guestMessages);
        saveAIChatState({
          tool: conversation.tool as AITool,
          conversationId: conversation.id,
          guest: true,
          messages: guestMessages,
          pendingAction: null,
          actionResult: null,
          status: "complete",
          error: "",
          updatedAt: new Date().getTime(),
        }, chatOwnerId ?? "guest");
      } else {
        const result = await getAIConversationMessages(conversation.id);

        if (result.success) {
          setMessages(result.data);
          saveAIChatState({
            tool: conversation.tool as AITool,
            conversationId: conversation.id,
            guest: false,
            messages: result.data,
            pendingAction: null,
            actionResult: null,
            status: "complete",
            error: "",
            updatedAt: new Date().getTime(),
          }, chatOwnerId ?? "guest");
        } else {
          setError(result.error);
        }
      }
    } catch {
      setError("Could not load this conversation. Please try again.");
    } finally {
      setLoadingMessages(false);
    }
  }

  function changeTool(nextTool: AITool) {
    if (sending) return;

    setTool(nextTool);
    startNewConversation(nextTool);
  }

  async function sendMessage(
    event?: FormEvent<HTMLFormElement>,
    customMessage?: string,
  ) {
    event?.preventDefault();

    const message = (customMessage ?? input).trim();

    if (!message || sending || sendLockRef.current) return;

    sendLockRef.current = true;
    setError("");
    setSending(true);
    setInput("");

    const now = new Date().toISOString();

    const temporaryMessage: ConversationMessage = {
      id: `temporary-${crypto.randomUUID()}`,
      role: "user",
      content: message,
      created_at: now,
    };

    const previousMessages = messages.filter(
      (item) => !item.id.startsWith("temporary-"),
    );

    const optimisticMessages = [...messages, temporaryMessage];
    setMessages(optimisticMessages);

    let guestConversationId = activeConversationId;

    try {
      if (isGuest) {
        if (!guestConversationId) {
          guestConversationId = createGuestId();

          const title =
            message.length > 55
              ? `${message.slice(0, 52)}...`
              : message;

          saveGuestRecord("ai_conversations", {
            id: guestConversationId,
            title: title || "New conversation",
            tool,
            context_type: null,
            context_id: null,
            created_at: now,
            updated_at: now,
          });

          setActiveConversationId(guestConversationId);
        }

        saveGuestMessage(
          guestConversationId,
          "user",
          message,
        );
      }

      saveAIChatState({
        tool,
        conversationId: guestConversationId,
        guest: isGuest,
        messages: optimisticMessages,
        pendingAction: null,
        actionResult: null,
        status: "pending",
        error: "",
        updatedAt: new Date().getTime(),
      }, chatOwnerId ?? "guest");

      const response = await fetch("/api/ai", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          conversation_id: isGuest
            ? undefined
            : activeConversationId ?? undefined,
          message,
          tool,
          guest_history: isGuest
            ? previousMessages.map((item) => ({
                role: item.role,
                content: item.content,
              }))
            : undefined,
        }),
      });

      const result = await readAIResponse(response);

      if (typeof result.message !== "string") {
        throw new Error("Nexus AI returned an empty response. Please try again.");
      }
      const responseConversationId =
        typeof result.conversation_id === "string"
          ? result.conversation_id
          : null;
      if (!isGuest && !responseConversationId) {
        throw new Error("Nexus AI returned an invalid conversation response. Please try again.");
      }

      if (!isGuest) {
        setActiveConversationId(responseConversationId);
        setPendingAction((result.pending_action as PendingAIAction | undefined) ?? null);
        setActionResult(null);
      }

      const assistantMessage: ConversationMessage = {
        id: isGuest
          ? createGuestId()
          : `assistant-${crypto.randomUUID()}`,
        role: "assistant",
        content: result.message,
        created_at: new Date().toISOString(),
      };

      const completedMessages = [...optimisticMessages, assistantMessage];
      saveAIChatState({
        tool,
        conversationId: isGuest ? guestConversationId : responseConversationId,
        guest: isGuest,
        messages: completedMessages,
        pendingAction: isGuest ? null : ((result.pending_action as PendingAIAction | undefined) ?? null),
        actionResult: null,
        status: "complete",
        error: "",
        updatedAt: new Date().getTime(),
      }, chatOwnerId ?? "guest");

      if (isGuest && guestConversationId) {
        saveGuestRecord("ai_messages", {
          id: assistantMessage.id,
          conversation_id: guestConversationId,
          role: "assistant",
          content: result.message,
          metadata: {},
          created_at: assistantMessage.created_at,
        });

        const conversation = getGuestRecords("ai_conversations").find(
          (item) => item.id === guestConversationId,
        );

        if (conversation) {
          saveGuestRecord("ai_conversations", {
            ...conversation,
            updated_at: assistantMessage.created_at,
          });
        }

        setConversations(getGuestConversations());
      }

      setMessages(completedMessages);

      if (!isGuest) {
        await loadConversations();
      }
    } catch (sendError) {
      const messageText =
        sendError instanceof TypeError
          ? "Could not connect to Nexus AI. Check your connection and try again."
          : sendError instanceof Error
          ? sendError.message
          : "Something went wrong. Please try again.";
      setError(messageText);
      saveAIChatState({
        tool,
        conversationId: guestConversationId,
        guest: isGuest,
        messages: optimisticMessages,
        pendingAction: null,
        actionResult: null,
        status: "failed",
        error: messageText,
        updatedAt: new Date().getTime(),
      }, chatOwnerId ?? "guest");
    } finally {
      sendLockRef.current = false;
      setSending(false);
      textareaRef.current?.focus();
    }
  }

  async function confirmAction(action: PendingAIAction) {
    if (isGuest || savingAction) return;
    setError("");
    setSavingAction(true);
    try {
      const response = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "execute",
          pending_action: action,
          message: `Confirm ${action.name}`,
          tool,
        }),
      });
      const result = await readAIResponse(response);
      if (!result.result || typeof result.result !== "object") {
        throw new Error("Nexus could not confirm the action result.");
      }
      setPendingAction(null);
      setActionResult(result.result as { message: string; url: string });
      saveAIChatState({
        tool,
        conversationId: activeConversationId,
        guest: false,
        messages,
        pendingAction: null,
        actionResult: result.result as { message: string; url: string },
        status: "complete",
        error: "",
        updatedAt: new Date().getTime(),
      }, chatOwnerId ?? "guest");
    } catch (actionError) {
      setError(
        actionError instanceof TypeError
          ? "Could not connect to Nexus AI. Check your connection and try again."
          : actionError instanceof Error
            ? actionError.message
            : "Could not save this action.",
      );
    } finally {
      setSavingAction(false);
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void sendMessage();
    }
  }

  async function handleDeleteConversation(
    conversationId: string,
  ) {
    const confirmed = window.confirm(
      "Delete this conversation and its messages? This cannot be undone.",
    );

    if (!confirmed) return;

    setDeletingId(conversationId);
    setError("");

    try {
      if (isGuest) {
        const guestMessages = getGuestRecords("ai_messages").filter(
          (item) => item.conversation_id === conversationId,
        );

        for (const message of guestMessages) {
          deleteGuestRecord("ai_messages", message.id);
        }

        deleteGuestRecord("ai_conversations", conversationId);
        setConversations(getGuestConversations());
      } else {
        const result = await deleteAIConversation(conversationId);

        if (!result.success) {
          setError(result.error);
          return;
        }

        await loadConversations();
      }

      if (activeConversationId === conversationId) {
        startNewConversation();
      }
    } catch {
      setError("Could not delete this conversation. Please try again.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="flex min-h-[650px] overflow-hidden rounded-xl border border-border bg-white">
      {/* Conversation sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-border bg-[#FCFBFE] md:flex">
        <div className="border-b border-border p-4">
          <Button
                    onClick={() => startNewConversation()}
            className="w-full"
            leftIcon={<Plus size={16} />}
          >
            New conversation
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto p-3">
          <p className="mb-3 px-2 text-xs font-semibold uppercase tracking-wider text-text-secondary">
            Recent conversations
          </p>

          {loadingConversations ? (
            <p className="px-2 py-4 text-xs text-text-secondary">
              Loading conversations...
            </p>
          ) : conversations.length === 0 ? (
            <p className="px-2 py-4 text-xs leading-5 text-text-secondary">
              Your conversations will appear here.
            </p>
          ) : (
            <div className="space-y-1">
              {conversations.map((conversation) => (
                <div
                  key={conversation.id}
                  className={`group flex items-center gap-1 rounded-lg ${
                    activeConversationId === conversation.id
                      ? "bg-primary-soft"
                      : "hover:bg-[#F4F2F9]"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => openConversation(conversation)}
                    disabled={sending || loadingConversations}
                    className="min-w-0 flex-1 px-3 py-2.5 text-left"
                  >
                    <div className="flex items-center gap-2">
                      <MessageSquare
                        size={14}
                        className="shrink-0 text-text-secondary"
                      />
                      <span className="truncate text-xs font-medium text-text-main">
                        {conversation.title}
                      </span>
                    </div>

                    <p className="mt-1 pl-6 text-[10px] text-text-secondary">
                      {formatConversationDate(conversation.updated_at)}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handleDeleteConversation(conversation.id)
                    }
                    disabled={deletingId === conversation.id || sending}
                    aria-label="Delete conversation"
                    className="mr-1 rounded p-2 text-text-secondary opacity-0 transition hover:bg-red-50 hover:text-danger group-hover:opacity-100 focus:opacity-100"
                  >
                    {deletingId === conversation.id ? (
                      <LoaderCircle size={14} className="animate-spin" />
                    ) : (
                      <Trash2 size={14} />
                    )}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="border-t border-border p-4">
          <div className="flex items-center gap-2 text-xs text-text-secondary">
            <Sparkles size={15} className="text-primary" />
            Powered by Gemini
          </div>
        </div>
      </aside>

      {/* Chat area */}
      <section className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-soft text-primary">
              <Bot size={21} />
            </div>

            <div>
              <h2 className="font-semibold text-text-main">
                Nexus AI
              </h2>
              <p className="text-xs text-text-secondary">
                {selectedTool.description}
              </p>
            </div>
          </div>

          <div ref={mobileHistoryRef} className="relative flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileHistoryOpen((open) => !open)}
              aria-expanded={mobileHistoryOpen}
              aria-controls="mobile-ai-chat-history"
              className="flex h-9 items-center gap-2 rounded-lg border border-border px-3 text-xs font-medium text-text-secondary transition hover:bg-[#FAF8FF] md:hidden"
            >
              <MessageSquare size={15} />
              Chats
              {conversations.length > 0 && (
                <span className="rounded-full bg-primary-soft px-1.5 py-0.5 text-[10px] text-primary">
                  {conversations.length}
                </span>
              )}
            </button>

            <select
              value={tool}
              onChange={(event) =>
                changeTool(event.target.value as AITool)
              }
              disabled={sending}
              aria-label="Select AI assistant"
              className="max-w-[175px] rounded-lg border border-border bg-white px-3 py-2 text-xs text-text-main outline-none focus:border-primary"
            >
              {AI_TOOLS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => startNewConversation()}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-border text-text-secondary hover:bg-[#FAF8FF] md:hidden"
              aria-label="New conversation"
            >
              <Plus size={17} />
            </button>

            {mobileHistoryOpen && (
              <div
                id="mobile-ai-chat-history"
                className="absolute right-0 top-full z-40 mt-2 max-h-[min(65vh,28rem)] w-[min(22rem,calc(100vw-2rem))] overflow-y-auto rounded-xl border border-border bg-white p-3 shadow-xl md:hidden"
              >
                <p className="mb-2 px-2 text-xs font-semibold uppercase tracking-wider text-text-secondary">
                  Recent conversations
                </p>
                {loadingConversations ? (
                  <p className="px-2 py-4 text-xs text-text-secondary">Loading conversations...</p>
                ) : conversations.length === 0 ? (
                  <p className="px-2 py-4 text-xs text-text-secondary">Your conversations will appear here.</p>
                ) : (
                  <div className="space-y-1">
                    {conversations.map((conversation) => (
                      <div
                        key={conversation.id}
                        className={`flex items-center gap-1 rounded-lg ${
                          activeConversationId === conversation.id ? "bg-primary-soft" : "hover:bg-[#F4F2F9]"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            void openConversation(conversation);
                            setMobileHistoryOpen(false);
                          }}
                          disabled={sending || loadingConversations}
                          className="min-w-0 flex-1 px-3 py-2.5 text-left"
                        >
                          <span className="block truncate text-sm font-medium text-text-main">{conversation.title}</span>
                          <span className="mt-1 block text-[10px] text-text-secondary">
                            {formatConversationDate(conversation.updated_at)}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            void handleDeleteConversation(conversation.id);
                          }}
                          disabled={deletingId === conversation.id || sending}
                          aria-label={`Delete ${conversation.title}`}
                          className="mr-1 rounded p-2 text-text-secondary transition hover:bg-red-50 hover:text-danger disabled:opacity-50"
                        >
                          {deletingId === conversation.id ? (
                            <LoaderCircle size={14} className="animate-spin" />
                          ) : (
                            <Trash2 size={14} />
                          )}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        {/* Messages */}
        <div className="custom-scrollbar flex-1 overflow-y-auto p-4 sm:p-6">
          {loadingMessages ? (
            <div className="flex h-full items-center justify-center gap-2 text-sm text-text-secondary">
              <LoaderCircle size={17} className="animate-spin" />
              Loading conversation...
            </div>
          ) : messages.length === 0 ? (
            <div className="mx-auto flex min-h-full max-w-xl flex-col items-center justify-center py-10 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary-soft text-primary">
                <Sparkles size={29} />
              </div>

              <h3 className="mt-5 font-heading text-xl font-bold text-text-main">
                What can I help you with?
              </h3>

              <p className="mt-2 max-w-sm text-sm leading-6 text-text-secondary">
                {selectedTool.description} Ask a question or choose a suggestion below.
              </p>

              <div className="mt-7 grid w-full gap-2 text-left sm:grid-cols-2">
                {STARTER_PROMPTS[tool].map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendMessage(undefined, prompt)}
                    disabled={sending}
                    className="rounded-xl border border-border p-3 text-left text-xs leading-5 text-text-main transition hover:border-primary hover:bg-primary-tint disabled:opacity-50"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-3xl space-y-6">
              {messages.map((message) => {
                const isUser = message.role === "user";

                return (
                  <div
                    key={message.id}
                    className={`flex items-start gap-3 ${
                      isUser ? "flex-row-reverse" : ""
                    }`}
                  >
                    <div
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                        isUser
                          ? "bg-primary text-white"
                          : "bg-primary-soft text-primary"
                      }`}
                    >
                      {isUser ? (
                        <User size={16} />
                      ) : (
                        <Bot size={17} />
                      )}
                    </div>

                    <div
                      className={`max-w-[85%] rounded-xl px-4 py-3 ${
                        isUser
                          ? "bg-primary text-white"
                          : "border border-border bg-[#FCFBFE] text-text-main"
                      }`}
                    >
                      <p className="whitespace-pre-wrap break-words text-sm leading-7">
                        {message.content}
                      </p>
                    </div>
                  </div>
                );
              })}

              {sending && (
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-soft text-primary">
                    <Bot size={17} />
                  </div>

                  <div className="flex items-center gap-2 rounded-xl border border-border bg-[#FCFBFE] px-4 py-3 text-xs text-text-secondary">
                    <LoaderCircle
                      size={14}
                      className="animate-spin"
                    />
                    Nexus AI is thinking...
                  </div>
                </div>
              )}

              {pendingAction && (
                <AIActionCard
                  key={`${pendingAction.name}-${JSON.stringify(pendingAction.args)}`}
                  action={pendingAction}
                  onConfirm={(action) => void confirmAction(action)}
                  onCancel={() => {
                    setPendingAction(null);
                    saveAIChatState({
                      tool,
                      conversationId: activeConversationId,
                      guest: isGuest,
                      messages,
                      pendingAction: null,
                      actionResult,
                      status: "complete",
                      error: "",
                      updatedAt: new Date().getTime(),
                    }, chatOwnerId ?? "guest");
                  }}
                  saving={savingAction}
                />
              )}
              {actionResult && <AIActionResultCard result={actionResult} />}

              <div ref={bottomRef} />
            </div>
          )}
        </div>

        {error && (
          <div className="mx-4 mb-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-danger sm:mx-6">
            {error}
          </div>
        )}

        {/* Message composer */}
        <div className="border-t border-border p-4 sm:p-5">
          <form
            onSubmit={sendMessage}
            className="mx-auto max-w-3xl"
          >
            <div className="flex items-end gap-2 rounded-xl border border-border bg-white p-2 transition focus-within:border-primary focus-within:ring-2 focus-within:ring-primary-soft">
              <Textarea
                ref={textareaRef}
                rows={1}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={handleKeyDown}
                disabled={sending || loadingConversations}
                placeholder="Message Nexus AI..."
                className="max-h-36 min-h-10 resize-none border-0 bg-transparent py-2 shadow-none focus:border-0 focus:ring-0"
              />

              <button
                type="submit"
                disabled={!input.trim() || sending || loadingConversations}
                aria-label="Send message"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary text-white transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-40"
              >
                {sending ? (
                  <LoaderCircle size={17} className="animate-spin" />
                ) : (
                  <Send size={17} />
                )}
              </button>
            </div>

            <p className="mt-2 text-center text-[10px] text-text-secondary">
              AI can make mistakes. Review important information before using it.
              Press Enter to send · Shift + Enter for a new line.
            </p>
          </form>
        </div>
      </section>
    </div>
  );
}
