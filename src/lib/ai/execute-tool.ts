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
    const [projectsResult, clientsResult] = await Promise.all([
      supabase.from("projects").select("id, title, client_id, status, budget, currency").eq("user_id", userId).limit(200),
      supabase.from("clients").select("id, name").eq("user_id", userId).limit(200),
    ]);
    if (projectsResult.error || clientsResult.error) throw new Error("Project search failed because related workspace data could not be loaded.");
    const clientNames = new Map((clientsResult.data ?? []).map((client) => [client.id, client.name]));
    return (projectsResult.data ?? []).filter((row) => row.title.toLowerCase().includes(query.toLowerCase()) || (clientNames.get(row.client_id ?? "") ?? "").toLowerCase().includes(query.toLowerCase())).slice(0, 10).map((row) => ({ ...row, client_name: clientNames.get(row.client_id ?? "") ?? null }));
  }
  if (name === "search_tasks") {
    const [tasksResult, projectsResult] = await Promise.all([
      supabase.from("project_tasks").select("id, title, description, project_id, status, due_date").eq("user_id", userId).limit(300),
      supabase.from("projects").select("id, title").eq("user_id", userId).limit(300),
    ]);
    if (tasksResult.error || projectsResult.error) throw new Error("Task search failed because related workspace data could not be loaded.");
    const projectTitles = new Map((projectsResult.data ?? []).map((project) => [project.id, project.title]));
    const normalizedQuery = query.toLowerCase();
    return (tasksResult.data ?? [])
      .filter((task) => task.title.toLowerCase().includes(normalizedQuery) || (task.description ?? "").toLowerCase().includes(normalizedQuery) || (projectTitles.get(task.project_id) ?? "").toLowerCase().includes(normalizedQuery))
      .slice(0, 10)
      .map((task) => ({ ...task, project_title: projectTitles.get(task.project_id) ?? null }));
  }
  if (name === "search_proposals") {
    const [proposalsResult, clientsResult] = await Promise.all([
      supabase.from("proposals").select("id, proposal_number, title, client_id, status, pricing, currency").eq("user_id", userId).limit(200),
      supabase.from("clients").select("id, name").eq("user_id", userId).limit(200),
    ]);
    if (proposalsResult.error || clientsResult.error) throw new Error("Proposal search failed because related workspace data could not be loaded.");
    const clientNames = new Map((clientsResult.data ?? []).map((client) => [client.id, client.name]));
    return (proposalsResult.data ?? []).filter((row) => row.title.toLowerCase().includes(query.toLowerCase()) || row.proposal_number.toLowerCase().includes(query.toLowerCase()) || (clientNames.get(row.client_id) ?? "").toLowerCase().includes(query.toLowerCase())).slice(0, 10).map((row) => ({ ...row, client_name: clientNames.get(row.client_id) ?? null }));
  }
  if (name === "search_invoices") {
    const [invoicesResult, clientsResult] = await Promise.all([
      supabase.from("invoices").select("id, invoice_number, client_id, status, issue_date, due_date, total, amount_paid, currency").eq("user_id", userId).limit(200),
      supabase.from("clients").select("id, name").eq("user_id", userId).limit(200),
    ]);
    if (invoicesResult.error || clientsResult.error) throw new Error("Invoice search failed because related workspace data could not be loaded.");
    const clientNames = new Map((clientsResult.data ?? []).map((client) => [client.id, client.name]));
    return (invoicesResult.data ?? []).filter((row) => row.invoice_number.toLowerCase().includes(query.toLowerCase()) || (clientNames.get(row.client_id) ?? "").toLowerCase().includes(query.toLowerCase())).slice(0, 10).map((row) => ({ ...row, client_name: clientNames.get(row.client_id) ?? null }));
  }
  if (name === "search_payments") {
    const [paymentsResult, invoicesResult, clientsResult] = await Promise.all([
      supabase.from("payments").select("id, invoice_id, amount, payment_date, method, reference, note").eq("user_id", userId).limit(300),
      supabase.from("invoices").select("id, invoice_number, client_id").eq("user_id", userId).limit(300),
      supabase.from("clients").select("id, name").eq("user_id", userId).limit(300),
    ]);
    if (paymentsResult.error || invoicesResult.error || clientsResult.error) throw new Error("Payment search failed because related workspace data could not be loaded.");
    const invoiceById = new Map((invoicesResult.data ?? []).map((invoice) => [invoice.id, invoice]));
    const clientNames = new Map((clientsResult.data ?? []).map((client) => [client.id, client.name]));
    const normalizedQuery = query.toLowerCase();
    return (paymentsResult.data ?? [])
      .filter((payment) => {
        const invoice = invoiceById.get(payment.invoice_id);
        return [payment.reference, payment.method, payment.note, invoice?.invoice_number, clientNames.get(invoice?.client_id ?? "")]
          .some((value) => value?.toLowerCase().includes(normalizedQuery));
      })
      .slice(0, 10)
      .map((payment) => {
        const invoice = invoiceById.get(payment.invoice_id);
        return { ...payment, invoice_number: invoice?.invoice_number ?? null, client_name: clientNames.get(invoice?.client_id ?? "") ?? null };
      });
  }
  if (name === "get_business_summary") {
    const [clients, projects, tasks, proposals, invoices, payments] = await Promise.all([
      supabase.from("clients").select("id", { count: "exact", head: true }).eq("user_id", userId),
      supabase.from("projects").select("id", { count: "exact", head: true }).eq("user_id", userId),
      supabase.from("project_tasks").select("id", { count: "exact", head: true }).eq("user_id", userId),
      supabase.from("proposals").select("id", { count: "exact", head: true }).eq("user_id", userId),
      supabase.from("invoices").select("total, amount_paid, status, currency").eq("user_id", userId),
      supabase.from("payments").select("id", { count: "exact", head: true }).eq("user_id", userId),
    ]);
    if (clients.error || projects.error || tasks.error || proposals.error || invoices.error || payments.error) {
      throw new Error("Workspace summary failed because a data query did not complete. No counts were returned.");
    }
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
      tasks: tasks.count ?? 0,
      proposals: proposals.count ?? 0,
      invoices: invoiceRows.length,
      payments: payments.count ?? 0,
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
