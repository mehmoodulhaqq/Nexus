import type { FunctionDeclaration } from "@google/genai";

const RETRIEVAL_ENTITIES = ["clients", "projects", "tasks", "proposals", "invoices", "payments"] as const;

const retrievalTools: FunctionDeclaration[] = RETRIEVAL_ENTITIES.flatMap((entity) => {
  const filterProperties = {
    status: { type: "string", description: "Filter by the record status." },
    client_id: { type: "string" },
    project_id: { type: "string" },
    method: { type: "string" },
    unpaid: { type: "boolean", description: "For invoices, exclude fully paid records." },
    overdue: { type: "boolean", description: "For invoices, include only past-due unpaid records." },
    due_before: { type: "string", description: "Include records due before this YYYY-MM-DD date." },
    due_after: { type: "string", description: "Include records due after this YYYY-MM-DD date." },
    invoice_id: { type: "string" },
    date_before: { type: "string", description: "Include payments on or before this YYYY-MM-DD date." },
    date_after: { type: "string", description: "Include payments on or after this YYYY-MM-DD date." },
  };
  const pageProperties = {
    page: { type: "integer", description: "1-based result page; defaults to 1." },
    page_size: { type: "integer", description: "Results per page, from 1 to 100; defaults to 25." },
    filters: { type: "object", properties: filterProperties },
  };

  return [
    {
      name: `list_${entity}`,
      description: `List the signed-in user's ${entity} in pages. Use this for requests like “show all” or “list”. Results include total count and has_more; fetch further pages when needed and never imply a partial page is the complete list.`,
      parametersJsonSchema: { type: "object", properties: pageProperties },
    },
    {
      name: `count_${entity}`,
      description: `Return the exact Supabase count of the signed-in user's ${entity}. Use this for “how many” questions. Apply supported filters when provided.`,
      parametersJsonSchema: { type: "object", properties: { filters: pageProperties.filters } },
    },
    {
      name: `search_${entity}`,
      description: `Search the signed-in user's ${entity} by names, titles, related client/project names, descriptions, reference numbers, or payment details as applicable. Use for a specific person, keyword, or number.`,
      parametersJsonSchema: {
        type: "object",
        properties: { ...pageProperties, query: { type: "string", description: "The name, keyword, or reference number to find." } },
        required: ["query"],
      },
    },
  ];
});

export const AI_TOOL_DECLARATIONS: FunctionDeclaration[] = [
  ...retrievalTools,
  { name: "get_business_summary", description: "Return an account-scoped business summary using exact table counts and invoice totals. Use for broad summary questions, not a substitute for a specific category count.", parametersJsonSchema: { type: "object", properties: {} } },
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
