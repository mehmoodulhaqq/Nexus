import "server-only";

import type { AIActionName, PendingAIAction } from "@/lib/ai/tools";
import { AI_WRITE_TOOLS } from "@/lib/ai/tools";
import { createAIRecord } from "@/lib/ai/actions";
import { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;
type RetrievalEntity = "clients" | "projects" | "tasks" | "proposals" | "invoices" | "payments";
type RetrievalFilters = Record<string, unknown>;

const entityTables = {
  clients: "clients",
  projects: "projects",
  tasks: "project_tasks",
  proposals: "proposals",
  invoices: "invoices",
  payments: "payments",
} as const;

const allowedFilters: Record<RetrievalEntity, string[]> = {
  clients: [],
  projects: ["status", "client_id"],
  tasks: ["status", "project_id", "client_id"],
  proposals: ["status", "client_id", "project_id"],
  invoices: ["status", "client_id", "project_id", "unpaid", "overdue", "due_before", "due_after"],
  payments: ["method", "client_id", "invoice_id", "date_before", "date_after"],
};

const searchColumns: Record<RetrievalEntity, string[]> = {
  clients: ["name", "company", "email", "phone"],
  projects: ["title", "description", "category"],
  tasks: ["title", "description"],
  proposals: ["title", "proposal_number", "overview", "scope"],
  invoices: ["invoice_number", "notes", "payment_terms"],
  payments: ["method", "reference", "note"],
};

function cleanFilters(entity: RetrievalEntity, input: unknown): RetrievalFilters {
  if (input === undefined) return {};
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("Retrieval filters must be an object.");
  }
  const filters = input as RetrievalFilters;
  const unsupported = Object.keys(filters).filter((key) => !allowedFilters[entity].includes(key));
  if (unsupported.length) throw new Error(`Unsupported ${entity} filter: ${unsupported[0]}.`);
  return filters;
}

function searchPattern(rawQuery: string): string {
  const term = rawQuery.trim().slice(0, 120).replace(/[(),"]/g, " ").replace(/[%_\\]/g, " ").trim();
  if (!term) throw new Error("Enter a name, keyword, or number to search for.");
  return `%${term}%`;
}

function pageArguments(args: Record<string, unknown>) {
  const page = typeof args.page === "number" && Number.isInteger(args.page) ? Math.max(1, args.page) : 1;
  const pageSize = typeof args.page_size === "number" && Number.isInteger(args.page_size)
    ? Math.min(100, Math.max(1, args.page_size))
    : 25;
  return { page, pageSize, from: (page - 1) * pageSize, to: page * pageSize - 1 };
}

function toRows(data: unknown): Record<string, unknown>[] {
  return Array.isArray(data) ? data as Record<string, unknown>[] : [];
}

async function relatedIds(
  supabase: Supabase,
  userId: string,
  table: "clients" | "projects" | "invoices",
  pattern: string,
): Promise<string[]> {
  const cols: Record<typeof table, string[]> = {
    clients: ["name", "company", "email", "phone"],
    projects: ["title", "description", "category"],
    invoices: ["invoice_number", "notes", "payment_terms"],
  };
  const clause = cols[table].map((field) => `${field}.ilike.${pattern}`).join(",");
  const ids: string[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from(table).select("id").eq("user_id", userId).or(clause).order("id").range(from, from + 999);
    if (error) throw new Error(`Related ${table} search failed: ${error.message}`);
    const rows = data ?? [];
    ids.push(...rows.map((row) => row.id));
    if (rows.length < 1000) return ids;
  }
}

async function idsForClient(
  supabase: Supabase,
  userId: string,
  table: "projects" | "invoices",
  clientId: string,
): Promise<string[]> {
  const ids: string[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from(table).select("id").eq("user_id", userId).eq("client_id", clientId).order("id").range(from, from + 999);
    if (error) throw new Error(`Related ${table} records could not be loaded: ${error.message}`);
    const rows = data ?? [];
    ids.push(...rows.map((row) => row.id));
    if (rows.length < 1000) return ids;
  }
}

async function enrichRows(
  supabase: Supabase,
  userId: string,
  entity: RetrievalEntity,
  input: Record<string, unknown>[],
): Promise<Record<string, unknown>[]> {
  if (!input.length) return input;
  if (["proposals", "invoices"].includes(entity)) {
    const ids = [...new Set(input.map((row) => row.client_id).filter((id): id is string => typeof id === "string"))];
    if (!ids.length) return input;
    const { data, error } = await supabase.from("clients").select("id, name, company").eq("user_id", userId).in("id", ids);
    if (error) throw new Error("Related client names could not be loaded.");
    const names = new Map((data ?? []).map((row) => [row.id, row.name]));
    return input.map((row) => ({ ...row, client_name: names.get(String(row.client_id)) ?? null }));
  }
  if (entity === "projects" || entity === "tasks") {
    const relationKey = entity === "projects" ? "client_id" : "project_id";
    const ids = [...new Set(input.map((row) => row[relationKey]).filter((id): id is string => typeof id === "string"))];
    if (!ids.length) return input;
    const { data, error } = entity === "projects"
      ? await supabase.from("clients").select("id, name").eq("user_id", userId).in("id", ids)
      : await supabase.from("projects").select("id, title").eq("user_id", userId).in("id", ids);
    if (error) throw new Error("Related project/client names could not be loaded.");
    const labelKey = entity === "projects" ? "client_name" : "project_title";
    const labels = new Map((data ?? []).map((row) => [row.id, "name" in row ? row.name : row.title]));
    return input.map((row) => ({ ...row, [labelKey]: labels.get(String(row[relationKey])) ?? null }));
  }
  if (entity === "payments") {
    const invoiceIds = [...new Set(input.map((row) => row.invoice_id).filter((id): id is string => typeof id === "string"))];
    if (!invoiceIds.length) return input;
    const { data: invoices, error: invoiceError } = await supabase.from("invoices").select("id, invoice_number, client_id").eq("user_id", userId).in("id", invoiceIds);
    if (invoiceError) throw new Error("Related invoices could not be loaded.");
    const clientIds = [...new Set((invoices ?? []).map((row) => row.client_id))];
    const { data: clients, error: clientError } = clientIds.length
      ? await supabase.from("clients").select("id, name").eq("user_id", userId).in("id", clientIds)
      : { data: [], error: null };
    if (clientError) throw new Error("Related client names could not be loaded.");
    const invoiceMap = new Map((invoices ?? []).map((row) => [row.id, row]));
    const clientNames = new Map((clients ?? []).map((row) => [row.id, row.name]));
    return input.map((row) => {
      const invoice = invoiceMap.get(String(row.invoice_id));
      return { ...row, invoice_number: invoice?.invoice_number ?? null, client_name: clientNames.get(invoice?.client_id ?? "") ?? null };
    });
  }
  return input;
}

async function runRetrieval(
  supabase: Supabase,
  userId: string,
  operation: "list" | "search" | "count",
  entity: RetrievalEntity,
  args: Record<string, unknown>,
) {
  const filters = cleanFilters(entity, args.filters);
  const pagination = pageArguments(args);
  const pattern = operation === "search"
    ? searchPattern(typeof args.query === "string" ? args.query : "")
    : null;
  const table = entityTables[entity];
  const relatedFilter = async () => {
    if (!pattern) return null;
    if (typeof filters.client_id === "string" && entity !== "tasks" && entity !== "payments") return null;
    if (entity === "projects" || entity === "proposals" || entity === "invoices") {
      const ids = await relatedIds(supabase, userId, "clients", pattern);
      return ids.length ? { column: "client_id", ids } : null;
    }
    if (entity === "tasks") {
      const ids = await relatedIds(supabase, userId, "projects", pattern);
      return ids.length ? { column: "project_id", ids } : null;
    }
    if (entity === "payments") {
      const [invoiceIds, clientIds] = await Promise.all([
        relatedIds(supabase, userId, "invoices", pattern),
        relatedIds(supabase, userId, "clients", pattern),
      ]);
      const clientInvoices = clientIds.length
        ? await Promise.all(clientIds.map((clientId) => idsForClient(supabase, userId, "invoices", clientId)))
        : [];
      const ids = [...new Set([...invoiceIds, ...clientInvoices.flat()])];
      return ids.length ? { column: "invoice_id", ids } : null;
    }
    return null;
  };

  if (operation === "count") {
    let query = supabase.from(table).select("id", { count: "exact", head: true }).eq("user_id", userId);
    const status = filters.status;
    if (typeof status === "string") query = query.eq("status" as never, status as never);
    if (typeof filters.client_id === "string") {
      if (entity === "tasks" || entity === "payments") {
        const parent = entity === "tasks" ? "projects" : "invoices";
        const fk = entity === "tasks" ? "project_id" : "invoice_id";
        const ids = await idsForClient(supabase, userId, parent, filters.client_id);
        if (!ids.length) return { count: 0, filters };
        query = query.in(fk as never, ids as never);
      } else {
        query = query.eq("client_id" as never, filters.client_id as never);
      }
    }
    if (typeof filters.project_id === "string") query = query.eq("project_id" as never, filters.project_id as never);
    if (typeof filters.invoice_id === "string") query = query.eq("invoice_id" as never, filters.invoice_id as never);
    if (typeof filters.method === "string") query = query.eq("method" as never, filters.method as never);
    if (entity === "invoices") {
      if (filters.unpaid === true || filters.overdue === true) query = query.neq("status" as never, "paid" as never);
      if (filters.due_before) query = query.lte("due_date" as never, String(filters.due_before) as never);
      if (filters.due_after) query = query.gte("due_date" as never, String(filters.due_after) as never);
      if (filters.overdue === true) query = query.lt("due_date" as never, new Date().toISOString().slice(0, 10) as never);
    }
    if (entity === "payments") {
      if (filters.date_before) query = query.lte("payment_date" as never, String(filters.date_before) as never);
      if (filters.date_after) query = query.gte("payment_date" as never, String(filters.date_after) as never);
    }
    const { count, error } = await query;
    if (error) throw new Error(`${entity} count failed: ${error.message}`);
    if (count === null) throw new Error(`${entity} count was unavailable; no count was returned.`);
    return { count, filters };
  }

  const directSearch = async (byRelatedName = false) => {
    let query = supabase.from(table).select("*", { count: "exact" }).eq("user_id", userId);
    if (pattern && !byRelatedName) query = query.or(searchColumns[entity].map((column) => `${column}.ilike.${pattern}`).join(","));
    if (byRelatedName && related) query = query.in(related.column as never, related.ids as never);
    if (typeof filters.client_id === "string" && (entity === "tasks" || entity === "payments") && related) {
      query = query.in(related.column as never, related.ids as never);
    }
    const status = filters.status;
    if (typeof status === "string") query = query.eq("status" as never, status as never);
    if (typeof filters.client_id === "string" && entity !== "tasks" && entity !== "payments") query = query.eq("client_id" as never, filters.client_id as never);
    if (typeof filters.project_id === "string") query = query.eq("project_id" as never, filters.project_id as never);
    if (typeof filters.invoice_id === "string") query = query.eq("invoice_id" as never, filters.invoice_id as never);
    if (typeof filters.method === "string") query = query.eq("method" as never, filters.method as never);
    if (entity === "invoices") {
      if (filters.unpaid === true || filters.overdue === true) query = query.neq("status" as never, "paid" as never);
      if (filters.due_before) query = query.lte("due_date" as never, String(filters.due_before) as never);
      if (filters.due_after) query = query.gte("due_date" as never, String(filters.due_after) as never);
      if (filters.overdue === true) query = query.lt("due_date" as never, new Date().toISOString().slice(0, 10) as never);
    }
    if (entity === "payments") {
      if (filters.date_before) query = query.lte("payment_date" as never, String(filters.date_before) as never);
      if (filters.date_after) query = query.gte("payment_date" as never, String(filters.date_after) as never);
    }
    return query.order("created_at", { ascending: false }).range(pagination.from, pagination.to);
  };

  let related = await relatedFilter();
  if (typeof filters.client_id === "string" && (entity === "tasks" || entity === "payments")) {
    const parent = entity === "tasks" ? "projects" : "invoices";
    const fk = entity === "tasks" ? "project_id" : "invoice_id";
    const ids = await idsForClient(supabase, userId, parent, filters.client_id);
    if (!ids.length) return { records: [], page: pagination.page, page_size: pagination.pageSize, total: 0, has_more: false };
    related = { column: fk, ids };
  }
  const directPromise = directSearch();
  const relatedIsFilter = typeof filters.client_id === "string" && (entity === "tasks" || entity === "payments");
  let relatedPromise: ReturnType<typeof directSearch> | null = null;
  if (operation === "search" && related && !relatedIsFilter) {
    relatedPromise = directSearch(true);
  }
  const [direct, relatedResult] = await Promise.all([directPromise, relatedPromise]);
  if (direct.error || (relatedResult && relatedResult.error)) throw new Error(`${entity} retrieval failed: ${direct.error?.message ?? relatedResult?.error?.message}`);
  const directRows = toRows(direct.data);
  const relatedRows = toRows(relatedResult?.data ?? null);
  const all = [...new Map([...directRows, ...relatedRows].map((row) => [row.id, row])).values()];
  const records = await enrichRows(supabase, userId, entity, all);
  const hasMore = (direct.count ?? 0) > pagination.to + 1 || (relatedResult?.count ?? 0) > pagination.to + 1;
  if (direct.count === null || (relatedResult && relatedResult.count === null)) {
    throw new Error(`${entity} retrieval did not return a reliable count.`);
  }
  const canReportTotal = operation === "list" || !related;
  return {
    records: records.slice(0, pagination.pageSize),
    page: pagination.page,
    page_size: pagination.pageSize,
    ...(canReportTotal ? { total: direct.count } : {}),
    has_more: hasMore,
    note: hasMore ? "Additional matching records exist; request the next page." : undefined,
  };
}

export async function executeAITool(
  supabase: Supabase,
  userId: string,
  name: string,
  rawArgs: Record<string, unknown>,
): Promise<unknown> {
  if (AI_WRITE_TOOLS.has(name)) {
    return {
      pending_action: { name: name as AIActionName, args: rawArgs } satisfies PendingAIAction,
      status: "Requires user review and confirmation before saving.",
    };
  }

  const retrievalMatch = /^(list|count|search)_(clients|projects|tasks|proposals|invoices|payments)$/.exec(name);
  if (retrievalMatch) {
    return runRetrieval(
      supabase,
      userId,
      retrievalMatch[1] as "list" | "count" | "search",
      retrievalMatch[2] as RetrievalEntity,
      rawArgs,
    );
  }
  if (name === "get_business_summary") {
    const entities: RetrievalEntity[] = ["clients", "projects", "tasks", "proposals", "invoices", "payments"];
    const [clients, projects, tasks, proposals, invoices, payments] = await Promise.all(
      entities.map((entity) => runRetrieval(supabase, userId, "count", entity, {})),
    );
    const outstanding_by_currency: Record<string, number> = {};
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase.from("invoices").select("total, amount_paid, status, currency").eq("user_id", userId).order("created_at", { ascending: true }).range(from, from + 999);
      if (error) throw new Error(`Invoice totals could not be retrieved: ${error.message}`);
      const rows = data ?? [];
      for (const invoice of rows) {
        if (invoice.status === "paid") continue;
        outstanding_by_currency[invoice.currency] = Math.round(
          ((outstanding_by_currency[invoice.currency] ?? 0) + Number(invoice.total) - Number(invoice.amount_paid)) * 100,
        ) / 100;
      }
      if (rows.length < 1000) break;
    }
    return {
      clients: clients.count,
      projects: projects.count,
      tasks: tasks.count,
      proposals: proposals.count,
      invoices: invoices.count,
      payments: payments.count,
      outstanding_by_currency,
    };
  }

  const supported = new Set([
    "create_client", "create_project", "create_proposal", "create_invoice",
    "update_client", "update_project", "update_proposal", "update_invoice",
  ]);
  if (supported.has(name)) return createAIRecord(supabase, userId, name as AIActionName, rawArgs);
  throw new Error("That Nexus AI action is not available.");
}

export async function confirmAIAction(
  supabase: Supabase,
  userId: string,
  action: PendingAIAction,
) {
  if (!AI_WRITE_TOOLS.has(action.name)) throw new Error("This action cannot be confirmed.");
  return createAIRecord(supabase, userId, action.name, action.args);
}
