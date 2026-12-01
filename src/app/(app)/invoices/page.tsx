
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Plus,
  Search,
  FileText,
  CircleAlert,
  ArrowUpRight,
  Loader2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/browser";
import { isMissingAuthSession } from "@/lib/supabase/auth-errors";
import { getGuestRecords } from "@/lib/guest/database";
import type { Tables } from "@/types/database";

type InvoiceRow = Pick<
  Tables<"invoices">,
  | "id"
  | "invoice_number"
  | "client_id"
  | "project_id"
  | "status"
  | "issue_date"
  | "due_date"
  | "currency"
  | "total"
  | "amount_paid"
  | "created_at"
>;

type ClientRow = Pick<Tables<"clients">, "id" | "name">;

type Invoice = InvoiceRow & {
  client_name: string;
  balance: number;
  is_overdue: boolean;
};

type Filter =
  | "all"
  | "draft"
  | "sent"
  | "partially_paid"
  | "paid"
  | "overdue";

const filters: { label: string; value: Filter }[] = [
  { label: "All invoices", value: "all" },
  { label: "Draft", value: "draft" },
  { label: "Sent", value: "sent" },
  { label: "Partially paid", value: "partially_paid" },
  { label: "Paid", value: "paid" },
  { label: "Overdue", value: "overdue" },
];

function hasSupabaseConfig() {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
}

function formatMoney(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

function formatDate(date: string) {
  if (!date) return "—";

  return new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(`${date}T00:00:00`));
}

function getTodayString() {
  const today = new Date();

  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function getInvoiceStatus(invoice: Invoice) {
  if (invoice.is_overdue) return "Overdue";
  if (invoice.status === "partially_paid") return "Partially paid";

  return invoice.status.charAt(0).toUpperCase() + invoice.status.slice(1);
}

function getStatusStyles(invoice: Invoice) {
  if (invoice.is_overdue) {
    return "bg-red-50 text-red-700";
  }

  switch (invoice.status) {
    case "paid":
      return "bg-emerald-50 text-emerald-700";
    case "partially_paid":
      return "bg-amber-50 text-amber-700";
    case "sent":
      return "bg-blue-50 text-blue-700";
    default:
      return "bg-gray-100 text-gray-600";
  }
}

async function loadGuestInvoices(): Promise<Invoice[]> {
  const [invoiceRecords, clientRecords] = await Promise.all([
    getGuestRecords("invoices"),
    getGuestRecords("clients"),
  ]);

  const clientMap = new Map(
    clientRecords.map((client) => [client.id, client.name]),
  );

  const todayString = getTodayString();

  return invoiceRecords
    .map((invoice) => {
      const total = Number(invoice.total) || 0;
      const amountPaid = Number(invoice.amount_paid) || 0;
      const balance = Math.max(0, total - amountPaid);

      const isOverdue =
        invoice.status !== "draft" &&
        invoice.status !== "paid" &&
        invoice.due_date < todayString &&
        balance > 0;

      return {
        ...invoice,
        total,
        amount_paid: amountPaid,
        client_name: clientMap.get(invoice.client_id) ?? "Unknown client",
        balance,
        is_overdue: isOverdue,
      };
    })
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

async function loadRegisteredInvoices(): Promise<Invoice[]> {
  const supabase = createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError && !isMissingAuthSession(authError)) throw authError;

  if (!user) {
    return loadGuestInvoices();
  }

  const { data: invoiceData, error: invoiceError } = await supabase
    .from("invoices")
    .select(
      "id, invoice_number, client_id, project_id, status, issue_date, due_date, currency, total, amount_paid, created_at",
    )
    .order("created_at", { ascending: false });

  if (invoiceError) throw invoiceError;

  const rows = (invoiceData ?? []) as InvoiceRow[];
  const clientIds = [...new Set(rows.map((invoice) => invoice.client_id))];

  let clients: ClientRow[] = [];

  if (clientIds.length > 0) {
    const { data: clientData, error: clientError } = await supabase
      .from("clients")
      .select("id, name")
      .in("id", clientIds);

    if (clientError) throw clientError;

    clients = (clientData ?? []) as ClientRow[];
  }

  const clientMap = new Map(
    clients.map((client) => [client.id, client.name]),
  );

  const todayString = getTodayString();

  return rows.map((invoice) => {
    const total = Number(invoice.total) || 0;
    const amountPaid = Number(invoice.amount_paid) || 0;
    const balance = Math.max(0, total - amountPaid);

    const isOverdue =
      invoice.status !== "draft" &&
      invoice.status !== "paid" &&
      invoice.due_date < todayString &&
      balance > 0;

    return {
      ...invoice,
      total,
      amount_paid: amountPaid,
      client_name: clientMap.get(invoice.client_id) ?? "Unknown client",
      balance,
      is_overdue: isOverdue,
    };
  });
}

export default function InvoicesPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState<Filter>("all");

  useEffect(() => {
    let active = true;

    async function loadInvoices() {
      setLoading(true);
      setError("");

      try {
        const data = hasSupabaseConfig()
          ? await loadRegisteredInvoices()
          : await loadGuestInvoices();

        if (active) {
          setInvoices(data);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Could not load invoices.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadInvoices();

    return () => {
      active = false;
    };
  }, []);

  const filteredInvoices = useMemo(() => {
    const query = search.trim().toLowerCase();

    return invoices.filter((invoice) => {
      const matchesSearch =
        !query ||
        invoice.invoice_number.toLowerCase().includes(query) ||
        invoice.client_name.toLowerCase().includes(query);

      const matchesFilter =
        activeFilter === "all" ||
        (activeFilter === "overdue"
          ? invoice.is_overdue
          : invoice.status === activeFilter);

      return matchesSearch && matchesFilter;
    });
  }, [invoices, search, activeFilter]);

  const summary = useMemo(() => {
    return invoices.reduce(
      (result, invoice) => {
        result.total += invoice.total;
        result.paid += invoice.amount_paid;
        result.outstanding += invoice.balance;

        if (invoice.is_overdue) {
          result.overdue += invoice.balance;
          result.overdueCount += 1;
        }

        return result;
      },
      {
        total: 0,
        paid: 0,
        outstanding: 0,
        overdue: 0,
        overdueCount: 0,
      },
    );
  }, [invoices]);

  const defaultCurrency = invoices[0]?.currency ?? "USD";

  return (
    <div className="space-y-7">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#242235]">
            Invoices
          </h1>
          <p className="mt-1 text-sm text-[#777487]">
            Create invoices and keep track of your payments.
          </p>
        </div>

        <Link
          href="/invoices/new"
          className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-medium text-white transition-colors hover:bg-primary-hover"
        >
          <Plus size={17} />
          Create invoice
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          label="Total invoiced"
          value={formatMoney(summary.total, defaultCurrency)}
          description={`${invoices.length} invoices`}
        />

        <SummaryCard
          label="Amount received"
          value={formatMoney(summary.paid, defaultCurrency)}
          description="Payments recorded"
        />

        <SummaryCard
          label="Outstanding"
          value={formatMoney(summary.outstanding, defaultCurrency)}
          description="Remaining balance"
        />

        <SummaryCard
          label="Overdue"
          value={formatMoney(summary.overdue, defaultCurrency)}
          description={`${summary.overdueCount} overdue invoices`}
          warning
        />
      </div>

      <div className="rounded-2xl border border-[#EAE8F1] bg-white">
        <div className="flex flex-col gap-4 border-b border-[#EAE8F1] p-5">
          <div className="relative w-full sm:max-w-sm">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9996A8]"
            />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search invoice or client..."
              className="h-10 w-full rounded-xl border border-[#EAE8F1] bg-[#FAF8FF] pl-10 pr-3 text-sm text-[#242235] outline-none transition placeholder:text-[#A5A2B1] focus:border-[#9B8AFB] focus:ring-2 focus:ring-[#9B8AFB]/10"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {filters.map((filter) => (
              <button
                key={filter.value}
                onClick={() => setActiveFilter(filter.value)}
                className={`rounded-lg px-3 py-2 text-xs font-medium transition ${
                  activeFilter === filter.value
                    ? "bg-[#F0ECFF] text-[#6F5FE2]"
                    : "text-[#777487] hover:bg-[#F7F5FC]"
                }`}
              >
                {filter.label}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="m-5 rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex min-h-64 items-center justify-center gap-2 text-sm text-[#777487]">
            <Loader2 size={18} className="animate-spin" />
            Loading invoices...
          </div>
        ) : filteredInvoices.length === 0 ? (
          <div className="flex min-h-72 flex-col items-center justify-center px-5 text-center">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F0ECFF] text-[#9B8AFB]">
              <FileText size={22} />
            </div>

            <h3 className="font-semibold text-[#242235]">
              {invoices.length === 0
                ? "No invoices yet"
                : "No matching invoices"}
            </h3>

            <p className="mt-1 max-w-sm text-sm text-[#777487]">
              {invoices.length === 0
                ? "Create your first invoice to start tracking client payments."
                : "Try changing your search or selecting another filter."}
            </p>

            {invoices.length === 0 && (
              <Link
                href="/invoices/new"
                className="mt-4 text-sm font-medium text-[#8875ED] hover:underline"
              >
                Create your first invoice
              </Link>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left">
              <thead>
                <tr className="border-b border-[#EAE8F1] bg-[#FAF8FF] text-xs text-[#777487]">
                  <th className="px-5 py-3 font-medium">Invoice</th>
                  <th className="px-5 py-3 font-medium">Client</th>
                  <th className="px-5 py-3 font-medium">Issue date</th>
                  <th className="px-5 py-3 font-medium">Due date</th>
                  <th className="px-5 py-3 font-medium">Amount</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium"></th>
                </tr>
              </thead>

              <tbody>
                {filteredInvoices.map((invoice) => (
                  <tr
                    key={invoice.id}
                    className="border-b border-[#F0EEF5] last:border-0 hover:bg-[#FCFBFE]"
                  >
                    <td className="px-5 py-4">
                      <Link
                        href={`/invoices/${invoice.id}`}
                        className="text-sm font-semibold text-[#4F46A5] hover:underline"
                      >
                        {invoice.invoice_number}
                      </Link>
                    </td>

                    <td className="px-5 py-4 text-sm text-[#242235]">
                      {invoice.client_name}
                    </td>

                    <td className="px-5 py-4 text-sm text-[#777487]">
                      {formatDate(invoice.issue_date)}
                    </td>

                    <td className="px-5 py-4 text-sm">
                      <span
                        className={
                          invoice.is_overdue
                            ? "font-medium text-red-600"
                            : "text-[#777487]"
                        }
                      >
                        {formatDate(invoice.due_date)}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <div className="text-sm font-medium text-[#242235]">
                        {formatMoney(invoice.total, invoice.currency)}
                      </div>
                      {invoice.balance > 0 && (
                        <div className="mt-0.5 text-xs text-[#9996A8]">
                          {formatMoney(invoice.balance, invoice.currency)} due
                        </div>
                      )}
                    </td>

                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${getStatusStyles(
                          invoice,
                        )}`}
                      >
                        {invoice.is_overdue && <CircleAlert size={12} />}
                        {getInvoiceStatus(invoice)}
                      </span>
                    </td>

                    <td className="px-5 py-4 text-right">
                      <Link
                        href={`/invoices/${invoice.id}`}
                        aria-label={`Open invoice ${invoice.invoice_number}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#9996A8] transition hover:bg-[#F0ECFF] hover:text-[#8875ED]"
                      >
                        <ArrowUpRight size={17} />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && invoices.length > 0 && (
          <div className="border-t border-[#EAE8F1] px-5 py-3 text-xs text-[#9996A8]">
            Showing {filteredInvoices.length} of {invoices.length} invoices
          </div>
        )}
      </div>
    </div>
  );
}

function SummaryCard({
  label,
  value,
  description,
  warning = false,
}: {
  label: string;
  value: string;
  description: string;
  warning?: boolean;
}) {
  return (
    <div className="rounded-2xl border border-[#EAE8F1] bg-white p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-[#777487]">{label}</p>
        {warning && <CircleAlert size={17} className="text-red-500" />}
      </div>

      <p className="mt-3 text-2xl font-semibold tracking-tight text-[#242235]">
        {value}
      </p>

      <p className="mt-1 text-xs text-[#9996A8]">{description}</p>
    </div>
  );
}
