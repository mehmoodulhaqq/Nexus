import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { aiMessageSchema } from "@/lib/validation";
import {
  generateAIResponse,
  generateBusinessAIResponse,
  type AIHistoryMessage,
} from "@/lib/ai";
import { confirmAIAction } from "@/lib/ai/execute-tool";
import type { PendingAIAction } from "@/lib/ai/tools";

export const maxDuration = 30;

type AIContextType = "client" | "project" | "invoice" | "proposal";

type GuestHistoryMessage = {
  role: "user" | "assistant";
  content: string;
};

const MAX_REQUEST_BYTES = 256 * 1024;
const GUEST_RATE_WINDOW_MS = 60_000;
const GUEST_RATE_LIMIT = 8;
const guestRequestCounts = new Map<string, { count: number; resetAt: number }>();

function getGuestRateLimitKey(request: Request): string {
  return (
    request.headers.get("x-real-ip")?.trim() ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown"
  );
}

function takeGuestRequest(request: Request): { allowed: boolean; retryAfter: number } {
  const now = Date.now();
  const key = getGuestRateLimitKey(request);
  const current = guestRequestCounts.get(key);

  if (!current || current.resetAt <= now) {
    guestRequestCounts.set(key, { count: 1, resetAt: now + GUEST_RATE_WINDOW_MS });
    return { allowed: true, retryAfter: 0 };
  }

  if (current.count >= GUEST_RATE_LIMIT) {
    return {
      allowed: false,
      retryAfter: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
    };
  }

  current.count += 1;
  if (guestRequestCounts.size > 10_000) {
    for (const [entryKey, entry] of guestRequestCounts) {
      if (entry.resetAt <= now) guestRequestCounts.delete(entryKey);
    }
  }

  return { allowed: true, retryAfter: 0 };
}

function getGuestHistory(body: unknown): AIHistoryMessage[] {
  if (
    !body ||
    typeof body !== "object" ||
    !("guest_history" in body) ||
    !Array.isArray(body.guest_history)
  ) {
    return [];
  }

  return body.guest_history
    .filter(
      (item): item is GuestHistoryMessage =>
        !!item &&
        typeof item === "object" &&
        "role" in item &&
        "content" in item &&
        (item.role === "user" || item.role === "assistant") &&
        typeof item.content === "string",
    )
    .slice(-12)
    .map((item) => ({
      role: item.role === "assistant" ? "model" : "user",
      content: item.content.slice(0, 12000),
    }));
}

async function loadWorkspaceContext(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  contextType: AIContextType,
  contextId: string,
): Promise<string> {
  let data: unknown = null;
  let error: { message: string } | null = null;

  switch (contextType) {
    case "client": {
      const result = await supabase
        .from("clients")
        .select("*")
        .eq("id", contextId)
        .eq("user_id", userId)
        .maybeSingle();

      data = result.data;
      error = result.error;
      break;
    }

    case "project": {
      const result = await supabase
        .from("projects")
        .select("*")
        .eq("id", contextId)
        .eq("user_id", userId)
        .maybeSingle();

      data = result.data;
      error = result.error;
      break;
    }

    case "invoice": {
      const result = await supabase
        .from("invoices")
        .select("*")
        .eq("id", contextId)
        .eq("user_id", userId)
        .maybeSingle();

      data = result.data;
      error = result.error;
      break;
    }

    case "proposal": {
      const result = await supabase
        .from("proposals")
        .select("*")
        .eq("id", contextId)
        .eq("user_id", userId)
        .maybeSingle();

      data = result.data;
      error = result.error;
      break;
    }
  }

  if (error) {
    throw new Error("Could not load workspace context.");
  }

  if (!data) {
    throw new Error("The selected workspace record was not found.");
  }

  return JSON.stringify(data, null, 2);
}

export async function POST(request: Request) {
  try {
    const advertisedLength = Number(request.headers.get("content-length") || 0);
    if (advertisedLength > MAX_REQUEST_BYTES) {
      return NextResponse.json({ error: "Request is too large." }, { status: 413 });
    }

    const rawBody = await request.text();
    if (new TextEncoder().encode(rawBody).byteLength > MAX_REQUEST_BYTES) {
      return NextResponse.json({ error: "Request is too large." }, { status: 413 });
    }

    let body: unknown;
    try {
      body = JSON.parse(rawBody);
    } catch {
      return NextResponse.json({ error: "Invalid JSON request." }, { status: 400 });
    }

    const validation = aiMessageSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          error:
            validation.error.issues[0]?.message ||
            "Invalid message.",
        },
        { status: 400 },
      );
    }

    const {
      conversation_id,
      message,
      tool,
      context_type,
      context_id,
    } = validation.data;

    const hasSupabaseConfig = Boolean(
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    );
    const supabase = hasSupabaseConfig ? await createClient() : null;
    const user = supabase
      ? (await supabase.auth.getUser()).data.user
      : null;

    const requestRecord = body as Record<string, unknown>;
    if (requestRecord.action === "execute") {
      if (!supabase || !user) {
        return NextResponse.json({ error: "Sign in to perform workspace actions." }, { status: 401 });
      }
      const pending = requestRecord.pending_action;
      if (!pending || typeof pending !== "object" || Array.isArray(pending)) {
        return NextResponse.json({ error: "The action to confirm is invalid." }, { status: 400 });
      }
      const { name, args } = pending as Record<string, unknown>;
      if (typeof name !== "string" || !args || typeof args !== "object" || Array.isArray(args)) {
        return NextResponse.json({ error: "The action to confirm is invalid." }, { status: 400 });
      }
      try {
        const result = await confirmAIAction(supabase, user.id, {
          name,
          args: args as Record<string, unknown>,
        } as PendingAIAction);
        return NextResponse.json({ success: true, result });
      } catch (actionError) {
        return NextResponse.json({
          error: actionError instanceof Error ? actionError.message : "The action could not be completed.",
        }, { status: 400 });
      }
    }

    // Guest requests do not create or access Supabase records.
    if (!user) {
      const limit = takeGuestRequest(request);
      if (!limit.allowed) {
        return NextResponse.json(
          { error: "Too many AI requests. Please try again shortly." },
          {
            status: 429,
            headers: { "Retry-After": String(limit.retryAfter) },
          },
        );
      }

      const history = getGuestHistory(body);

      let answer: string;

      try {
        answer = await generateAIResponse({
          tool,
          message,
          history,
        });
      } catch (aiError) {
        console.error("Nexus AI generation error:", aiError);

        return NextResponse.json(
          {
            error:
              aiError instanceof Error
                ? aiError.message
                : "AI generation failed. Please try again.",
          },
          { status: 502 },
        );
      }

      return NextResponse.json({
        success: true,
        guest: true,
        conversation_id: null,
        message: answer,
      });
    }

    if (!supabase) {
      return NextResponse.json(
        { error: "Authentication services are unavailable." },
        { status: 503 },
      );
    }

    // Registered-user conversation handling.
    let conversationId = conversation_id;
    let history: AIHistoryMessage[] = [];

    if (conversationId) {
      const {
        data: existingConversation,
        error: conversationError,
      } = await supabase
        .from("ai_conversations")
        .select("id, tool, context_type, context_id")
        .eq("id", conversationId)
        .eq("user_id", user.id)
        .maybeSingle();

      if (conversationError || !existingConversation) {
        return NextResponse.json(
          { error: "Conversation not found." },
          { status: 404 },
        );
      }

      if (
        existingConversation.tool !== tool ||
        existingConversation.context_type !== (context_type ?? null) ||
        existingConversation.context_id !== (context_id ?? null)
      ) {
        return NextResponse.json(
          {
            error:
              "Conversation settings do not match this request.",
          },
          { status: 400 },
        );
      }

      const { data: previousMessages, error: historyError } =
        await supabase
          .from("ai_messages")
          .select("role, content")
          .eq("conversation_id", conversationId)
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(12);

      if (historyError) {
        return NextResponse.json(
          { error: "Could not load conversation history." },
          { status: 500 },
        );
      }

      history = (previousMessages ?? [])
        .reverse()
        .map((item) => ({
          role: item.role === "assistant" ? "model" : "user",
          content: item.content,
        }));
    } else {
      const title =
        message.length > 55
          ? `${message.slice(0, 52)}...`
          : message;

      const { data: newConversation, error: createError } =
        await supabase
          .from("ai_conversations")
          .insert({
            user_id: user.id,
            title: title || "New conversation",
            tool,
            context_type: context_type ?? null,
            context_id: context_id ?? null,
          })
          .select("id")
          .single();

      if (createError || !newConversation) {
        return NextResponse.json(
          { error: "Could not create a conversation." },
          { status: 500 },
        );
      }

      conversationId = newConversation.id;
    }

    let context: string | undefined;

    if (context_type && context_id) {
      context = await loadWorkspaceContext(
        supabase,
        user.id,
        context_type as AIContextType,
        context_id,
      );
    }

    const { error: userMessageError } = await supabase
      .from("ai_messages")
      .insert({
        user_id: user.id,
        conversation_id: conversationId!,
        role: "user",
        content: message,
        metadata: {},
      });

    if (userMessageError) {
      return NextResponse.json(
        { error: "Could not save your message." },
        { status: 500 },
      );
    }

    let answer: string;
    let pendingAction: PendingAIAction | undefined;

    try {
      const aiResponse = await generateBusinessAIResponse({
        tool,
        message,
        history,
        context,
        supabase,
        userId: user.id,
      });
      answer = aiResponse.message;
      pendingAction = aiResponse.pending_action;
    } catch (aiError) {
      console.error("Nexus AI generation error:", aiError);

      return NextResponse.json(
        {
          error:
            aiError instanceof Error
              ? aiError.message
              : "AI generation failed. Please try again.",
        },
        { status: 502 },
      );
    }

    const { error: assistantMessageError } = await supabase
      .from("ai_messages")
      .insert({
        user_id: user.id,
        conversation_id: conversationId!,
        role: "assistant",
        content: answer,
        metadata: {},
      });

    if (assistantMessageError) {
      console.error(
        "Could not save Nexus AI response:",
        assistantMessageError,
      );

      return NextResponse.json(
        {
          error:
            "The response was generated but could not be saved.",
        },
        { status: 500 },
      );
    }

    await supabase
      .from("ai_conversations")
      .update({ updated_at: new Date().toISOString() })
      .eq("id", conversationId!)
      .eq("user_id", user.id);

    return NextResponse.json({
      success: true,
      guest: false,
      conversation_id: conversationId,
      message: answer,
      ...(pendingAction ? { pending_action: pendingAction } : {}),
    });
  } catch (error) {
    console.error("Nexus AI API error:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Something went wrong.",
      },
      { status: 500 },
    );
  }
}
