
"use server";

import { createClient } from "@/lib/supabase/server";

function hasSupabaseConfig() {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
}

function isMissingSession(error: {
  name?: string;
  message?: string;
}) {
  return (
    error.name === "AuthSessionMissingError" ||
    error.message?.toLowerCase().includes("auth session missing") ||
    error.message?.toLowerCase().includes("session_not_found")
  );
}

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
  if (!hasSupabaseConfig()) {
    return {
      success: true as const,
      guest: true as const,
      owner_id: "guest",
      data: [] as ConversationSummary[],
    };
  }

  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError && !isMissingSession(authError)) {
    return {
      success: false as const,
      error: authError.message,
      data: [] as ConversationSummary[],
    };
  }

  if (!user) {
    return {
      success: true as const,
      guest: true as const,
      owner_id: "guest",
      data: [] as ConversationSummary[],
    };
  }

  const { data, error } = await supabase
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
    guest: false as const,
    owner_id: user.id,
    data: data ?? [],
  };
}

export async function getAIConversationMessages(
  conversationId: string,
) {
  if (!conversationId) {
    return {
      success: false as const,
      error: "Conversation ID is required.",
      data: [] as ConversationMessage[],
    };
  }

  if (!hasSupabaseConfig()) {
    return {
      success: false as const,
      guest: true as const,
      error: "Guest conversations are stored in this browser.",
      data: [] as ConversationMessage[],
    };
  }

  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError && !isMissingSession(authError)) {
    return {
      success: false as const,
      error: authError.message,
      data: [] as ConversationMessage[],
    };
  }

  if (!user) {
    return {
      success: false as const,
      guest: true as const,
      error: "Guest conversations are stored in this browser.",
      data: [] as ConversationMessage[],
    };
  }

  const { data: conversation, error: conversationError } =
    await supabase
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

  const { data, error } = await supabase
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
    guest: false as const,
    data: data ?? [],
  };
}

export async function deleteAIConversation(
  conversationId: string,
) {
  if (!conversationId) {
    return {
      success: false as const,
      error: "Conversation ID is required.",
    };
  }

  if (!hasSupabaseConfig()) {
    return {
      success: false as const,
      guest: true as const,
      error: "Guest conversations must be deleted in the browser.",
    };
  }

  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError && !isMissingSession(authError)) {
    return {
      success: false as const,
      error: authError.message,
    };
  }

  if (!user) {
    return {
      success: false as const,
      guest: true as const,
      error: "Guest conversations must be deleted in the browser.",
    };
  }

  const { error } = await supabase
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
