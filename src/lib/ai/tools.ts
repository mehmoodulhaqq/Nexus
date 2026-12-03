import type { FunctionDeclaration } from "@google/genai";

export const AI_TOOL_DECLARATIONS: FunctionDeclaration[] = [
  ...(["clients", "projects", "tasks", "proposals", "invoices", "payments"] as const).map((entity) => ({
    name: `search_${entity}`,
    description: `Search the signed-in user's ${entity}.`,
    parametersJsonSchema: {
      type: "object",
      properties: { query: { type: "string", description: "Name, title, number, or keyword to search for." } },
      required: ["query"],
    },
  })),
  { name: "get_business_summary", description: "Summarize the signed-in user's business data.", parametersJsonSchema: { type: "object", properties: {} } },
  { name: "create_client", description: "Prepare a new client for user review. Ask for a name if missing.", parametersJsonSchema: { type: "object", properties: { name: { type: "string" }, company: { type: "string" }, email: { type: "string" }, phone: { type: "string" }, address: { type: "string" }, website: { type: "string" }, notes: { type: "string" } } } },
  { name: "create_project", description: "Prepare a new project for user review. Ask for a title if missing.", parametersJsonSchema: { type: "object", properties: { title: { type: "string" }, client_id: { type: "string" }, description: { type: "string" }, category: { type: "string" }, status: { type: "string", enum: ["active", "completed", "on_hold", "cancelled"] }, progress: { type: "integer" }, budget: { type: "number" }, currency: { type: "string" }, start_date: { type: "string" }, deadline: { type: "string" } } } },
  { name: "create_proposal", description: "Prepare a complete proposal draft for user review. Search for the client first; ask for missing business details.", parametersJsonSchema: { type: "object", properties: { client_id: { type: "string" }, project_id: { type: "string" }, title: { type: "string" }, overview: { type: "string" }, requirements: { type: "string" }, scope: { type: "string" }, deliverables: { type: "array", items: { type: "string" } }, timeline: { type: "string" }, pricing: { type: "number" }, currency: { type: "string" }, valid_until: { type: "string" }, terms: { type: "string" } } } },
  { name: "create_invoice", description: "Prepare an invoice draft for review. Search for the client first; ask for missing line items or due date.", parametersJsonSchema: { type: "object", properties: { client_id: { type: "string" }, project_id: { type: "string" }, due_date: { type: "string" }, currency: { type: "string" }, payment_terms: { type: "string" }, notes: { type: "string" }, items: { type: "array", items: { type: "object", properties: { description: { type: "string" }, quantity: { type: "number" }, rate: { type: "number" } }, required: ["description", "quantity", "rate"] } } } } },
  ...(["client", "project", "proposal", "invoice"] as const).map((entity) => ({
    name: `update_${entity}`,
    description: `Prepare changes to an existing ${entity} for user review. Find the record first and ask which record if ambiguous.`,
    parametersJsonSchema: { type: "object", properties: { id: { type: "string" }, changes: { type: "object" } }, required: ["id", "changes"] },
  })),
];

export const AI_WRITE_TOOLS = new Set([
  "create_client", "create_project", "create_proposal", "create_invoice",
  "update_client", "update_project", "update_proposal", "update_invoice",
]);

export type AIActionName =
  | "create_client" | "create_project" | "create_proposal" | "create_invoice"
  | "update_client" | "update_project" | "update_proposal" | "update_invoice";

export type PendingAIAction = { name: AIActionName; args: Record<string, unknown> };
