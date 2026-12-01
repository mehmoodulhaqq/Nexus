"use client";

import { createClient } from "@/lib/supabase/browser";
import { saveGuestRecord } from "@/lib/guest/database";
import { createGuestId } from "@/lib/guest/storage";
import type { ActivityEntityType, Json } from "@/types/database";

type ActivityInput = {
  entity_type: ActivityEntityType;
  entity_id?: string | null;
  action: string;
  description: string;
  metadata?: Json;
};

function hasSupabaseConfig() {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
}

/** Persist activity without making a successful workspace change fail. */
export async function recordWorkspaceActivity(activity: ActivityInput) {
  const createdAt = new Date().toISOString();

  try {
    if (hasSupabaseConfig()) {
      const supabase = createClient();
      const { data: { user }, error } = await supabase.auth.getUser();
      if (error) return;

      if (user) {
        await supabase.from("activity_logs").insert({
          user_id: user.id,
          entity_type: activity.entity_type,
          entity_id: activity.entity_id ?? null,
          action: activity.action,
          description: activity.description,
          metadata: activity.metadata ?? {},
          created_at: createdAt,
        });
        return;
      }
    }

    saveGuestRecord("activity_logs", {
      id: createGuestId(),
      entity_type: activity.entity_type,
      entity_id: activity.entity_id ?? null,
      action: activity.action,
      description: activity.description,
      metadata: activity.metadata ?? {},
      created_at: createdAt,
    });
  } catch (error) {
    console.warn("Could not record Nexus activity.", error);
  }
}
