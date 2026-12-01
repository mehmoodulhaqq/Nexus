
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

import {
  exportGuestDatabase,
  clearGuestDatabase,
  type GuestTableName,
} from "@/lib/guest/database";

import {
  getGuestAttachment,
  getGuestAttachments,
  deleteGuestAttachments,
} from "@/lib/guest/attachments";

import {
  readGuestValue,
  removeGuestValue,
} from "@/lib/guest/storage";

type NexusSupabaseClient = SupabaseClient<Database>;

type MigrationResult = {
  migratedRecords: number;
  migratedAttachments: number;
};

const MIGRATION_ORDER: GuestTableName[] = [
  "business_settings",
  "clients",
  "projects",
  "project_tasks",
  "project_attachments",
  "invoices",
  "invoice_items",
  "payments",
  "proposals",
  "ai_conversations",
  "ai_messages",
  "activity_logs",
];

function sanitizeFileName(fileName: string): string {
  return fileName
    .normalize("NFKD")
    .replace(/[^a-zA-Z0-9._-]/g, "-")
    .replace(/-+/g, "-")
    .slice(-120);
}

async function uploadGuestAttachments(
  supabase: NexusSupabaseClient,
  userId: string,
  guestAttachments: Array<{
    id: string;
    project_id: string;
    file_name: string;
    file_path: string;
    file_type: string | null;
    file_size: number | null;
    created_at: string;
    user_id?: string;
  }>,
): Promise<number> {
  let uploadedCount = 0;

  for (const attachment of guestAttachments) {
    // In guest mode, file_path stores the IndexedDB attachment ID.
    const guestFile = await getGuestAttachment(
      attachment.file_path,
    );

    if (!guestFile) {
      throw new Error(
        `Could not find the guest file "${attachment.file_name}". Please check your browser storage and try again.`,
      );
    }

    const safeName = sanitizeFileName(
      attachment.file_name,
    );

    const filePath = [
      userId,
      attachment.project_id,
      `${attachment.id}-${safeName}`,
    ].join("/");

    const { error: uploadError } = await supabase.storage
      .from("nexus-files")
      .upload(filePath, guestFile.blob, {
        contentType:
          attachment.file_type ||
          "application/octet-stream",
        upsert: true,
      });

    if (uploadError) {
      throw new Error(
        `Could not upload "${attachment.file_name}": ${uploadError.message}`,
      );
    }

    // Update the attachment record to use its Supabase Storage path.
    const { error: recordError } = await supabase
      .from("project_attachments")
      .upsert(
        {
          ...attachment,
          user_id: userId,
          file_path: filePath,
        },
        { onConflict: "id" },
      );

    if (recordError) {
      throw new Error(
        `Could not save attachment "${attachment.file_name}": ${recordError.message}`,
      );
    }

    uploadedCount++;
  }

  return uploadedCount;
}

async function migrateTable(
  supabase: NexusSupabaseClient,
  userId: string,
  table: GuestTableName,
  records: Record<string, unknown>[],
): Promise<number> {
  if (records.length === 0) {
    return 0;
  }

  const rows = records.map((record) => {
    if (table === "business_settings") {
      // The local settings record has a non-UUID sentinel ID. Let Postgres
      // generate the registered UUID while preserving the user-scoped upsert.
      const registeredSettings = { ...record };
      delete registeredSettings.id;
      return { ...registeredSettings, user_id: userId };
    }

    return { ...record, user_id: userId };
  });

  const conflictColumn =
    table === "business_settings" ? "user_id" : "id";

  const { error } = await supabase
    .from(table)
    .upsert(rows as never, {
      onConflict: conflictColumn,
    });

  if (error) {
    throw new Error(
      `Could not migrate ${table}: ${error.message}`,
    );
  }

  return rows.length;
}

export async function migrateGuestWorkspace(
  supabase: NexusSupabaseClient,
  userId: string,
): Promise<MigrationResult> {
  if (typeof window === "undefined") {
    throw new Error(
      "Guest workspace migration must run in the browser.",
    );
  }

  if (!userId) {
    throw new Error(
      "A registered user ID is required for migration.",
    );
  }

  const guestDatabase = exportGuestDatabase();

  let migratedRecords = 0;
  let migratedAttachments = 0;

  // Preserve the guest's personal profile separately stored in LocalStorage.
  const guestProfile = readGuestValue<{
    full_name?: string;
  }>("profile", {});

  if (guestProfile.full_name?.trim()) {
    const { error: profileError } = await supabase
      .from("profiles")
      .upsert(
        {
          id: userId,
          full_name: guestProfile.full_name.trim(),
          avatar_url: null,
        },
        { onConflict: "id" },
      );

    if (profileError) {
      throw new Error(
        `Could not migrate your profile: ${profileError.message}`,
      );
    }
  }

  // Migrate ordinary records in dependency order.
  // This preserves existing IDs and foreign-key relationships.
  for (const table of MIGRATION_ORDER) {
    if (table === "project_attachments") {
      continue;
    }

    const records = guestDatabase[table] as unknown as
      Record<string, unknown>[];

    migratedRecords += await migrateTable(
      supabase,
      userId,
      table,
      records,
    );
  }

  // Upload files and create their Supabase attachment records.
  const localAttachments = await getGuestAttachments();
  const legacyAttachmentRows = guestDatabase
    .project_attachments as unknown as Array<{
    id: string;
    project_id: string;
    file_path: string;
  }>;
  const attachmentRecords = localAttachments.map((attachment) => {
    const legacyRow = legacyAttachmentRows.find(
      (record) =>
        record.file_path === attachment.id ||
        record.id === attachment.id,
    );
    const projectId = attachment.projectId ?? legacyRow?.project_id;

    if (!projectId) {
      throw new Error(
        `The file "${attachment.fileName}" is not linked to a project and could not be migrated. Move it into a project and try again.`,
      );
    }

    return {
      id: legacyRow?.id ?? attachment.id,
      project_id: projectId,
      file_name: attachment.fileName,
      file_path: attachment.id,
      file_type: attachment.fileType,
      file_size: attachment.fileSize,
      created_at: attachment.createdAt,
    };
  });

  for (const legacyRow of legacyAttachmentRows) {
    if (
      !localAttachments.some(
        (attachment) =>
          attachment.id === legacyRow.file_path ||
          attachment.id === legacyRow.id,
      )
    ) {
      throw new Error(
        "A guest attachment record has no matching local file. Your guest workspace was kept; check browser storage and try again.",
      );
    }
  }

  migratedAttachments = await uploadGuestAttachments(
    supabase,
    userId,
    attachmentRecords,
  );

  migratedRecords += attachmentRecords.length;

  // Preserve every local blob until all files and their metadata have migrated.
  // The IndexedDB transaction removes all IDs together or leaves them all intact.
  await deleteGuestAttachments(
    localAttachments.map((attachment) => attachment.id),
  );

  // Clear the remaining guest workspace only after attachment cleanup succeeds.
  clearGuestDatabase();
  removeGuestValue("profile");

  return {
    migratedRecords,
    migratedAttachments,
  };
}
