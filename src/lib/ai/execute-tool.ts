import "server-only";

import type { AIActionName, PendingAIAction } from "@/lib/ai/tools";
import { AI_WRITE_TOOLS } from "@/lib/ai/tools";
import { createAIRecord } from "@/lib/ai/actions";
import { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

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

  const query = typeof rawArgs.query === "string" ? rawArgs.query.trim().slice(0, 100) : "";
  if (name.startsWith("search_") && !query) return { error: "Ask the user what to search for." };

  if (name === "search_clients") {
    const { data, error } = await supabase.from("clients").select("id, name, company, email, phone").eq("user_id", userId).limit(200);
    if (error) throw new Error("Client search failed.");
    return (data ?? []).filter((row) => [row.name, row.company, row.email].some((value) => value?.toLowerCase().includes(query.toLowerCase()))).slice(0, 10);
  }
  if (name === "search_projects") {
    const [{ data, error }, { data: clients }] = await Promise.all([
      supabase.from("projects").select("id, title, client_id, status, budget, currency").eq("user_id", userId).limit(200),
      supabase.from("clients").select("id, name").eq("user_id", userId).limit(200),
    ]);
    if (error) throw new Error("Project search failed.");
    const clientNames = new Map((clients ?? []).map((client) => [client.id, client.name]));
    return (data ?? []).filter((row) => row.title.toLowerCase().includes(query.toLowerCase()) || (clientNames.get(row.client_id ?? "") ?? "").toLowerCase().includes(query.toLowerCase())).slice(0, 10).map((row) => ({ ...row, client_name: clientNames.get(row.client_id ?? "") ?? null }));
  }
  if (name === "search_proposals") {
    const [{ data, error }, { data: clients }] = await Promise.all([
      supabase.from("proposals").select("id, proposal_number, title, client_id, status, pricing, currency").eq("user_id", userId).limit(200),
      supabase.from("clients").select("id, name").eq("user_id", userId).limit(200),
    ]);
    if (error) throw new Error("Proposal search failed.");
    const clientNames = new Map((clients ?? []).map((client) => [client.id, client.name]));
    return (data ?? []).filter((row) => row.title.toLowerCase().includes(query.toLowerCase()) || row.proposal_number.toLowerCase().includes(query.toLowerCase()) || (clientNames.get(row.client_id) ?? "").toLowerCase().includes(query.toLowerCase())).slice(0, 10).map((row) => ({ ...row, client_name: clientNames.get(row.client_id) ?? null }));
  }
  if (name === "search_invoices") {
    const [{ data, error }, { data: clients }] = await Promise.all([
      supabase.from("invoices").select("id, invoice_number, client_id, status, issue_date, due_date, total, amount_paid, currency").eq("user_id", userId).limit(200),
      supabase.from("clients").select("id, name").eq("user_id", userId).limit(200),
    ]);
    if (error) throw new Error("Invoice search failed.");
    const clientNames = new Map((clients ?? []).map((client) => [client.id, client.name]));
    return (data ?? []).filter((row) => row.invoice_number.toLowerCase().includes(query.toLowerCase()) || (clientNames.get(row.client_id) ?? "").toLowerCase().includes(query.toLowerCase())).slice(0, 10).map((row) => ({ ...row, client_name: clientNames.get(row.client_id) ?? null }));
  }
  if (name === "get_business_summary") {
    const [clients, projects, proposals, invoices] = await Promise.all([
      supabase.from("clients").select("id", { count: "exact", head: true }).eq("user_id", userId),
      supabase.from("projects").select("id", { count: "exact", head: true }).eq("user_id", userId),
      supabase.from("proposals").select("id", { count: "exact", head: true }).eq("user_id", userId),
      supabase.from("invoices").select("total, amount_paid, status, currency").eq("user_id", userId),
    ]);
    if (clients.error || projects.error || proposals.error || invoices.error) throw new Error("Could not summarize workspace data.");
    const invoiceRows = invoices.data ?? [];
    const outstanding_by_currency: Record<string, number> = {};
    for (const invoice of invoiceRows) {
      if (invoice.status === "paid") continue;
      outstanding_by_currency[invoice.currency] = Math.round(
        ((outstanding_by_currency[invoice.currency] ?? 0) + Number(invoice.total) - Number(invoice.amount_paid)) * 100,
      ) / 100;
    }
    return {
      clients: clients.count ?? 0,
      projects: projects.count ?? 0,
      proposals: proposals.count ?? 0,
      invoices: invoiceRows.length,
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
