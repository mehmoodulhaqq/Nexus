
"use server";

import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth";

export interface ConversationSummary {
  id: string;
  title: string;
  tool: string;
  context_type: string | null;
  context_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface ConversationMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
}

export async function getAIConversations() {
  const user = await requireUser();
  const supabase = await createClient();
  const db = supabase as any;

  const { data, error } = await db
    .from("ai_conversations")
    .select(
      "id, title, tool, context_type, context_id, created_at, updated_at",
    )
    .eq("user_id", user.id)
    .order("updated_at", { ascending: false })
    .limit(50);

  if (error) {
    return {
      success: false as const,
      error: error.message,
      data: [] as ConversationSummary[],
    };
  }

  return {
    success: true as const,
    data: (data ?? []) as ConversationSummary[],
  };
}

export async function getAIConversationMessages(
  conversationId: string,
) {
  const user = await requireUser();
  const supabase = await createClient();
  const db = supabase as any;

  if (!conversationId) {
    return {
      success: false as const,
      error: "Conversation ID is required.",
      data: [] as ConversationMessage[],
    };
  }

  const { data: conversation, error: conversationError } = await db
    .from("ai_conversations")
    .select("id")
    .eq("id", conversationId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (conversationError || !conversation) {
    return {
      success: false as const,
      error: "Conversation not found.",
      data: [] as ConversationMessage[],
    };
  }

  const { data, error } = await db
    .from("ai_messages")
    .select("id, role, content, created_at")
    .eq("conversation_id", conversationId)
    .eq("user_id", user.id)
    .order("created_at", { ascending: true });

  if (error) {
    return {
      success: false as const,
      error: error.message,
      data: [] as ConversationMessage[],
    };
  }

  return {
    success: true as const,
    data: (data ?? []) as ConversationMessage[],
  };
}

export async function deleteAIConversation(conversationId: string) {
  const user = await requireUser();
  const supabase = await createClient();
  const db = supabase as any;

  if (!conversationId) {
    return {
      success: false as const,
      error: "Conversation ID is required.",
    };
  }

  const { error } = await db
    .from("ai_conversations")
    .delete()
    .eq("id", conversationId)
    .eq("user_id", user.id);

  if (error) {
    return {
      success: false as const,
      error: error.message,
    };
  }

  return { success: true as const };
}
