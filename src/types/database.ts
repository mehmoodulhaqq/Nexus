
/**
 * Nexus database types.
 * Keep aligned with supabase/migrations/001_initial_schema.sql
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

// Status and category types

export type ProjectStatus =
  | "ongoing"
  | "completed"
  | "on_hold"
  | "cancelled";

export type ProjectTaskStatus =
  | "todo"
  | "in_progress"
  | "done";

export type InvoiceStatus =
  | "draft"
  | "sent"
  | "partially_paid"
  | "paid";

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
  | "payment"
  | "settings";

// Database table interfaces

export interface Profile {
  id: UUID;
  full_name: string;
  avatar_path: string | null;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface BusinessSettings {
  user_id: UUID;
  business_name: string | null;
  professional_title: string | null;
  logo_path: string | null;
  contact_email: string | null;
  phone: string | null;
  address: string | null;
  website_url: string | null;
  default_currency: CurrencyCode;
  date_format: string;
  time_zone: string;
  invoice_payment_terms_days: number;
  default_payment_terms: string | null;
  notification_preferences: Json;
  ai_tone: string;
  ai_language: string;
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
  notes: string | null;
  archived_at: Timestamp | null;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface Project {
  id: UUID;
  user_id: UUID;
  client_id: UUID;
  title: string;
  description: string | null;
  requirements: string | null;
  category: string | null;
  status: ProjectStatus;
  progress: number;
  start_date: DateString | null;
  deadline: DateString | null;
  completed_at: Timestamp | null;
  budget_amount: number | null;
  budget_currency: CurrencyCode | null;
  tools: string[];
  cover_image_path: string | null;
  final_project_url: string | null;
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
  due_date: DateString | null;
  position: number;
  completed_at: Timestamp | null;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface ProjectAttachment {
  id: UUID;
  user_id: UUID;
  project_id: UUID;
  storage_path: string;
  file_name: string;
  mime_type: string | null;
  size_bytes: number | null;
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
  due_date: DateString | null;
  currency: CurrencyCode;
  payment_terms: string | null;
  notes: string | null;
  discount_type: InvoiceDiscountType | null;
  discount_value: number;
  tax_rate: number;
  subtotal: number;
  discount_amount: number;
  tax_amount: number;
  total_amount: number;
  client_snapshot: Json | null;
  business_snapshot: Json | null;
  sent_at: Timestamp | null;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface InvoiceItem {
  id: UUID;
  user_id: UUID;
  invoice_id: UUID;
  description: string;
  quantity: number;
  unit_price: number;
  line_total: number;
  position: number;
  created_at: Timestamp;
}

export interface Payment {
  id: UUID;
  user_id: UUID;
  invoice_id: UUID;
  amount: number;
  payment_date: DateString;
  method: string | null;
  reference: string | null;
  note: string | null;
  created_at: Timestamp;
}

export interface Proposal {
  id: UUID;
  user_id: UUID;
  client_id: UUID;
  project_id: UUID | null;
  title: string;
  status: ProposalStatus;
  overview: string | null;
  requirements: string | null;
  scope: string | null;
  deliverables: string | null;
  timeline: string | null;
  pricing_details: string | null;
  proposed_amount: number | null;
  currency: CurrencyCode;
  terms: string | null;
  valid_until: DateString | null;
  accepted_at: Timestamp | null;
  declined_at: Timestamp | null;
  client_snapshot: Json | null;
  business_snapshot: Json | null;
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
  summary: string;
  metadata: Json;
  created_at: Timestamp;
}

// Supabase table definitions

type TableDefinition<
  Row,
  RequiredInsertKeys extends keyof Row
> = {
  Row: Row;
  Insert: Pick<Row, RequiredInsertKeys> &
    Partial<Omit<Row, RequiredInsertKeys>>;
  Update: Partial<Row>;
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
        "user_id" | "client_id" | "title"
      >;

      project_tasks: TableDefinition<
        ProjectTask,
        "user_id" | "project_id" | "title"
      >;

      project_attachments: TableDefinition<
        ProjectAttachment,
        "user_id" | "project_id" | "storage_path" | "file_name"
      >;

      invoices: TableDefinition<
        Invoice,
        "user_id" | "client_id" | "invoice_number" | "currency"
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
        "user_id" | "client_id" | "title" | "currency"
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
        "user_id" | "entity_type" | "action" | "summary"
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
  T extends keyof Database["public"]["Tables"]
> = Database["public"]["Tables"][T]["Row"];

export type TablesInsert<
  T extends keyof Database["public"]["Tables"]
> = Database["public"]["Tables"][T]["Insert"];

export type TablesUpdate<
  T extends keyof Database["public"]["Tables"]
> = Database["public"]["Tables"][T]["Update"];
