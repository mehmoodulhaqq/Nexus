
import type { Database, Tables } from "@/types/database";
import {
  readGuestValue,
  writeGuestValue,
  removeGuestValue,
} from "@/lib/guest/storage";

export type GuestTableName = Exclude<
  keyof Database["public"]["Tables"],
  "profiles"
>;

export type GuestRecord<T extends GuestTableName> = Omit<
  Tables<T>,
  "user_id"
> & {
  user_id?: string;
};

type GuestDatabase = {
  [T in GuestTableName]: GuestRecord<T>[];
};

const DATABASE_STORAGE_KEY = "database";

const TABLE_NAMES: GuestTableName[] = [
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

function createEmptyDatabase(): GuestDatabase {
  return {
    business_settings: [],
    clients: [],
    projects: [],
    project_tasks: [],
    project_attachments: [],
    invoices: [],
    invoice_items: [],
    payments: [],
    proposals: [],
    ai_conversations: [],
    ai_messages: [],
    activity_logs: [],
  };
}

function readDatabase(): GuestDatabase {
  const stored = readGuestValue<Partial<GuestDatabase>>(
    DATABASE_STORAGE_KEY,
    {},
  );

  const database = createEmptyDatabase();

  for (const table of TABLE_NAMES) {
    const records = stored[table];

    if (Array.isArray(records)) {
      (database[table] as unknown[]) = records;
    }
  }

  return database;
}

function writeDatabase(database: GuestDatabase): void {
  writeGuestValue(DATABASE_STORAGE_KEY, database);
}

export function getGuestRecords<T extends GuestTableName>(
  table: T,
): GuestRecord<T>[] {
  const database = readDatabase();

  return database[table] as GuestRecord<T>[];
}

export function getGuestRecord<T extends GuestTableName>(
  table: T,
  id: string,
): GuestRecord<T> | null {
  return (
    getGuestRecords(table).find((record) => record.id === id) ?? null
  );
}

export function saveGuestRecord<T extends GuestTableName>(
  table: T,
  record: GuestRecord<T>,
): GuestRecord<T> {
  if (!record.id) {
    throw new Error("A guest record must have an ID.");
  }

  const database = readDatabase();
  const records = database[table] as GuestRecord<T>[];

  const existingIndex = records.findIndex(
    (item) => item.id === record.id,
  );

  if (existingIndex >= 0) {
    records[existingIndex] = record;
  } else {
    records.push(record);
  }

  writeDatabase(database);

  return record;
}

export function deleteGuestRecord<T extends GuestTableName>(
  table: T,
  id: string,
): void {
  const database = readDatabase();

  database[table] = (
    database[table] as GuestRecord<T>[]
  ).filter((record) => record.id !== id) as GuestDatabase[T];

  writeDatabase(database);
}

export function replaceGuestRecords<T extends GuestTableName>(
  table: T,
  records: GuestRecord<T>[],
): void {
  const database = readDatabase();

  database[table] = records as GuestDatabase[T];

  writeDatabase(database);
}

export function exportGuestDatabase(): GuestDatabase {
  return readDatabase();
}

export function importGuestDatabase(
  importedData: Partial<GuestDatabase>,
): void {
  const database = createEmptyDatabase();

  for (const table of TABLE_NAMES) {
    const records = importedData[table];

    if (Array.isArray(records)) {
      (database[table] as unknown[]) = records;
    }
  }

  writeDatabase(database);
}

export function clearGuestDatabase(): void {
  removeGuestValue(DATABASE_STORAGE_KEY);
}
