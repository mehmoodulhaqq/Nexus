
/**
 * Nexus database types.
 * Aligned with supabase/migrations/20261130193052_initial_schema.sql
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type UUID = string;
export type DateString = string;
export type Timestamp = string;
export type CurrencyCode = string;

export type ProjectStatus =
  | "active"
  | "completed"
  | "on_hold"
  | "cancelled";

export type ProjectTaskStatus =
  | "pending"
  | "in_progress"
  | "completed";

export type InvoiceStatus =
  | "draft"
  | "sent"
  | "paid"
  | "partially_paid";

export type InvoiceDiscountType = "fixed" | "percent";

export type ProposalStatus =
  | "draft"
  | "sent"
  | "accepted"
  | "declined";

export type AIConversationTool =
  | "proposal_writer"
  | "invoice_assistant"
  | "email_writer"
  | "project_assistant"
  | "general_chat";

export type AIContextType =
  | "client"
  | "project"
  | "invoice"
  | "proposal";

export type AIMessageRole = "user" | "assistant";

export type ActivityEntityType =
  | "client"
  | "project"
  | "invoice"
  | "proposal"
  | "payment";

// Database table interfaces

export interface Profile {
  id: UUID;
  full_name: string | null;
  avatar_url: string | null;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface BusinessSettings {
  id: UUID;
  user_id: UUID;
  business_name: string;
  email: string | null;
  phone: string | null;
  website: string | null;
  address: string | null;
  city: string | null;
  country: string | null;
  tax_number: string | null;
  default_currency: CurrencyCode;
  invoice_prefix: string;
  proposal_prefix: string;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface Client {
  id: UUID;
  user_id: UUID;
  name: string;
  company: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  website: string | null;
  notes: string | null;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface Project {
  id: UUID;
  user_id: UUID;
  client_id: UUID | null;
  title: string;
  description: string | null;
  category: string | null;
  status: ProjectStatus;
  progress: number;
  budget: number;
  currency: CurrencyCode;
  start_date: DateString | null;
  deadline: DateString | null;
  completed_at: Timestamp | null;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface ProjectTask {
  id: UUID;
  user_id: UUID;
  project_id: UUID;
  title: string;
  description: string | null;
  status: ProjectTaskStatus;
  position: number;
  due_date: DateString | null;
  completed_at: Timestamp | null;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface ProjectAttachment {
  id: UUID;
  user_id: UUID;
  project_id: UUID;
  file_name: string;
  file_path: string;
  file_type: string | null;
  file_size: number | null;
  created_at: Timestamp;
}

export interface Invoice {
  id: UUID;
  user_id: UUID;
  client_id: UUID;
  project_id: UUID | null;
  invoice_number: string;
  status: InvoiceStatus;
  issue_date: DateString;
  due_date: DateString;
  currency: CurrencyCode;
  subtotal: number;
  discount_type: InvoiceDiscountType | null;
  discount_value: number;
  discount_amount: number;
  tax_rate: number;
  tax_amount: number;
  total: number;
  amount_paid: number;
  notes: string | null;
  payment_terms: string | null;
  business_snapshot: Json;
  client_snapshot: Json;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface InvoiceItem {
  id: UUID;
  user_id: UUID;
  invoice_id: UUID;
  description: string;
  quantity: number;
  rate: number;
  amount: number;
  position: number;
  created_at: Timestamp;
}

export interface Payment {
  id: UUID;
  user_id: UUID;
  invoice_id: UUID;
  amount: number;
  payment_date: DateString;
  method: string;
  reference: string | null;
  note: string | null;
  created_at: Timestamp;
}

export interface Proposal {
  id: UUID;
  user_id: UUID;
  client_id: UUID;
  project_id: UUID | null;
  proposal_number: string;
  status: ProposalStatus;
  title: string;
  overview: string;
  requirements: string | null;
  scope: string;
  deliverables: Json;
  timeline: string | null;
  pricing: number | null;
  currency: CurrencyCode;
  valid_until: DateString | null;
  terms: string | null;
  notes: string | null;
  business_snapshot: Json;
  client_snapshot: Json;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface AIConversation {
  id: UUID;
  user_id: UUID;
  title: string;
  tool: AIConversationTool;
  context_type: AIContextType | null;
  context_id: UUID | null;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface AIMessage {
  id: UUID;
  user_id: UUID;
  conversation_id: UUID;
  role: AIMessageRole;
  content: string;
  metadata: Json;
  created_at: Timestamp;
}

export interface ActivityLog {
  id: UUID;
  user_id: UUID;
  entity_type: ActivityEntityType;
  entity_id: UUID | null;
  action: string;
  description: string;
  metadata: Json;
  created_at: Timestamp;
}

// Supabase table definitions

type TableDefinition<
  Row,
  RequiredInsertKeys extends keyof Row,
> = {
  Row: Row & Record<string, unknown>;
  Insert: (
    Pick<Row, RequiredInsertKeys> &
    Partial<Omit<Row, RequiredInsertKeys>>
  ) &
    Record<string, unknown>;
  Update: Partial<Row> & Record<string, unknown>;
  Relationships: [];
};

export interface Database {
  public: {
    Tables: {
      profiles: TableDefinition<Profile, "id">;

      business_settings: TableDefinition<
        BusinessSettings,
        "user_id"
      >;

      clients: TableDefinition<
        Client,
        "user_id" | "name"
      >;

      projects: TableDefinition<
        Project,
        "user_id" | "title"
      >;

      project_tasks: TableDefinition<
        ProjectTask,
        "user_id" | "project_id" | "title"
      >;

      project_attachments: TableDefinition<
        ProjectAttachment,
        "user_id" | "project_id" | "file_name" | "file_path"
      >;

      invoices: TableDefinition<
        Invoice,
        "user_id" | "client_id" | "invoice_number" | "due_date"
      >;

      invoice_items: TableDefinition<
        InvoiceItem,
        "user_id" | "invoice_id" | "description"
      >;

      payments: TableDefinition<
        Payment,
        "user_id" | "invoice_id" | "amount"
      >;

      proposals: TableDefinition<
        Proposal,
        "user_id" | "client_id" | "proposal_number" | "title"
      >;

      ai_conversations: TableDefinition<
        AIConversation,
        "user_id"
      >;

      ai_messages: TableDefinition<
        AIMessage,
        "user_id" | "conversation_id" | "role" | "content"
      >;

      activity_logs: TableDefinition<
        ActivityLog,
        "user_id" | "entity_type" | "action" | "description"
      >;
    };

    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}

// Convenient Supabase type helpers

export type Tables<
  T extends keyof Database["public"]["Tables"],
> = Database["public"]["Tables"][T]["Row"];

export type TablesInsert<
  T extends keyof Database["public"]["Tables"],
> = Database["public"]["Tables"][T]["Insert"];

export type TablesUpdate<
  T extends keyof Database["public"]["Tables"],
> = Database["public"]["Tables"][T]["Update"];
