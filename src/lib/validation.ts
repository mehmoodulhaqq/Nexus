
import { z } from "zod";

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date.");

const currencySchema = z
  .string()
  .trim()
  .length(3, "Currency must be a 3-letter code.")
  .transform((value) => value.toUpperCase());

const optionalText = (maxLength: number) =>
  z.string().trim().max(maxLength).optional().or(z.literal(""));

const nonNegativeAmount = z
  .number()
  .finite()
  .min(0, "Amount cannot be negative.");

const positiveAmount = z
  .number()
  .finite()
  .gt(0, "Amount must be greater than zero.");

// --------------------------------------------------
// Authentication
// --------------------------------------------------

export const signInSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

export const signUpSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, "Name must contain at least 2 characters.")
    .max(100),
  email: z.string().trim().email("Enter a valid email address."),
  password: z
    .string()
    .min(8, "Password must contain at least 8 characters.")
    .max(128),
});

// --------------------------------------------------
// Profile and business settings
// --------------------------------------------------

export const profileSchema = z.object({
  full_name: z.string().trim().min(2).max(100),
});

export const businessSettingsSchema = z.object({
  business_name: optionalText(150),
  professional_title: optionalText(120),
  contact_email: z
    .union([z.string().trim().email(), z.literal("")])
    .optional(),
  phone: optionalText(30),
  address: optionalText(500),
  website_url: z
    .union([z.string().trim().url(), z.literal("")])
    .optional(),
  default_currency: currencySchema,
  date_format: z.string().min(1),
  time_zone: z.string().min(1),
  invoice_payment_terms_days: z.number().int().min(0).max(365),
  default_payment_terms: optionalText(500),
  ai_tone: z.string().min(1).max(50),
  ai_language: z.string().min(1).max(50),
});

// --------------------------------------------------
// Clients
// --------------------------------------------------

export const clientSchema = z.object({
  name: z.string().trim().min(2, "Client name is required.").max(150),
  company: optionalText(150),
  email: z
    .union([z.string().trim().email(), z.literal("")])
    .optional(),
  phone: optionalText(30),
  address: optionalText(500),
  notes: optionalText(5000),
});

// --------------------------------------------------
// Projects
// --------------------------------------------------

export const projectSchema = z.object({
  client_id: z.string().uuid("Select a valid client."),
  title: z.string().trim().min(2).max(200),
  description: optionalText(5000),
  requirements: optionalText(10000),
  category: optionalText(100),
  status: z.enum(["ongoing", "completed", "on_hold", "cancelled"]),
  progress: z.number().int().min(0).max(100),
  start_date: dateSchema.nullable().optional(),
  deadline: dateSchema.nullable().optional(),
  budget_amount: nonNegativeAmount.nullable().optional(),
  budget_currency: currencySchema.nullable().optional(),
  tools: z.array(z.string().trim().min(1).max(60)).max(30),
  final_project_url: z
    .union([z.string().trim().url(), z.literal("")])
    .optional(),
});

// --------------------------------------------------
// Project tasks
// --------------------------------------------------

export const projectTaskSchema = z.object({
  project_id: z.string().uuid(),
  title: z.string().trim().min(2).max(200),
  description: optionalText(3000),
  status: z.enum(["todo", "in_progress", "done"]),
  due_date: dateSchema.nullable().optional(),
  position: z.number().int().min(0),
});

// --------------------------------------------------
// Invoice line items
// --------------------------------------------------

export const invoiceItemSchema = z.object({
  description: z.string().trim().min(1).max(500),
  quantity: z.number().finite().gt(0, "Quantity must be greater than zero."),
  unit_price: nonNegativeAmount,
  position: z.number().int().min(0).optional(),
});

// --------------------------------------------------
// Invoices
// --------------------------------------------------

export const invoiceSchema = z.object({
  client_id: z.string().uuid("Select a valid client."),
  project_id: z.string().uuid().nullable().optional(),
  invoice_number: z.string().trim().min(1).max(50),
  status: z.enum(["draft", "sent", "partially_paid", "paid"]),
  issue_date: dateSchema,
  due_date: dateSchema.nullable().optional(),
  currency: currencySchema,
  payment_terms: optionalText(1000),
  notes: optionalText(5000),
  discount_type: z.enum(["fixed", "percent"]).nullable().optional(),
  discount_value: nonNegativeAmount,
  tax_rate: z.number().finite().min(0).max(100),
  items: z.array(invoiceItemSchema).min(1, "Add at least one line item."),
}).superRefine((invoice, context) => {
  if (
    invoice.due_date &&
    invoice.due_date < invoice.issue_date
  ) {
    context.addIssue({
      code: "custom",
      path: ["due_date"],
      message: "Due date cannot be earlier than issue date.",
    });
  }

  if (!invoice.discount_type && invoice.discount_value > 0) {
    context.addIssue({
      code: "custom",
      path: ["discount_type"],
      message: "Choose a discount type.",
    });
  }

  if (invoice.discount_type === "percent" && invoice.discount_value > 100) {
    context.addIssue({
      code: "custom",
      path: ["discount_value"],
      message: "Percentage discount cannot exceed 100%.",
    });
  }
});

// --------------------------------------------------
// Payments
// --------------------------------------------------

export const paymentSchema = z.object({
  invoice_id: z.string().uuid(),
  amount: positiveAmount,
  payment_date: dateSchema,
  method: optionalText(80),
  reference: optionalText(150),
  note: optionalText(1000),
});

// --------------------------------------------------
// Proposals
// --------------------------------------------------

export const proposalSchema = z.object({
  client_id: z.string().uuid("Select a valid client."),
  project_id: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(2).max(200),
  status: z.enum(["draft", "sent", "accepted", "declined"]),
  overview: optionalText(5000),
  requirements: optionalText(10000),
  scope: optionalText(10000),
  deliverables: optionalText(10000),
  timeline: optionalText(5000),
  pricing_details: optionalText(5000),
  proposed_amount: nonNegativeAmount.nullable().optional(),
  currency: currencySchema,
  terms: optionalText(5000),
  valid_until: dateSchema.nullable().optional(),
});

// --------------------------------------------------
// AI input
// --------------------------------------------------

export const aiMessageSchema = z.object({
  conversation_id: z.string().uuid().optional(),
  message: z
    .string()
    .trim()
    .min(1, "Message cannot be empty.")
    .max(10000, "Message is too long."),
  tool: z.enum([
    "proposal_writer",
    "invoice_assistant",
    "email_writer",
    "project_assistant",
    "general_chat",
  ]),
  context_type: z
    .enum(["client", "project", "invoice", "proposal"])
    .nullable()
    .optional(),
  context_id: z.string().uuid().nullable().optional(),
}).superRefine((value, context) => {
  if (Boolean(value.context_type) !== Boolean(value.context_id)) {
    context.addIssue({
      code: "custom",
      path: ["context_id"],
      message: "Context type and context ID must be provided together.",
    });
  }
});

// --------------------------------------------------
// Inferred form types
// --------------------------------------------------

export type SignInInput = z.infer<typeof signInSchema>;
export type SignUpInput = z.infer<typeof signUpSchema>;
export type ProfileInput = z.infer<typeof profileSchema>;
export type BusinessSettingsInput = z.infer<typeof businessSettingsSchema>;
export type ClientInput = z.infer<typeof clientSchema>;
export type ProjectInput = z.infer<typeof projectSchema>;
export type ProjectTaskInput = z.infer<typeof projectTaskSchema>;
export type InvoiceItemInput = z.infer<typeof invoiceItemSchema>;
export type InvoiceInput = z.infer<typeof invoiceSchema>;
export type PaymentInput = z.infer<typeof paymentSchema>;
export type ProposalInput = z.infer<typeof proposalSchema>;
export type AIMessageInput = z.infer<typeof aiMessageSchema>;
