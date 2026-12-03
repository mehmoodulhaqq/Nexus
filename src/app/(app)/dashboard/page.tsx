
"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import {
  ArrowRight,
  BriefcaseBusiness,
  Users,
  ReceiptText,
  FileText,
  CircleAlert,
  Plus,
  Wallet,
} from "lucide-react";

import { createClient } from "@/lib/supabase/browser";
import { getGuestRecords } from "@/lib/guest/database";
import { formatCurrency, formatDate } from "@/lib/utils";
import { StatusBadge } from "@/components/shared-ui";
import type { Json, Tables } from "@/types/database";

type Project = Pick<
  Tables<"projects">,
  "id" | "title" | "status" | "progress" | "deadline" | "currency" | "budget"
>;

type Invoice = Pick<
  Tables<"invoices">,
  | "id"
  | "invoice_number"
  | "status"
  | "total"
  | "amount_paid"
  | "currency"
  | "due_date"
  | "client_snapshot"
>;

type Proposal = Pick<
  Tables<"proposals">,
  | "id"
  | "proposal_number"
  | "title"
  | "status"
  | "pricing"
  | "currency"
  | "created_at"
>;

type Client = Pick<Tables<"clients">, "id" | "name" | "company">;

type Activity = Pick<
  Tables<"activity_logs">,
  "id" | "entity_type" | "entity_id" | "action" | "description" | "created_at"
>;

function hasSupabaseConfig() {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
}

function isMissingSession(error: { name?: string; message?: string; status?: number }) {
  return (
    error.name === "AuthSessionMissingError" ||
    error.message?.toLowerCase().includes("auth session missing") ||
    error.message?.toLowerCase().includes("session_not_found")
  );
}

function getSnapshotText(snapshot: Json, key: string): string | null {
  if (
    typeof snapshot !== "object" ||
    snapshot === null ||
    Array.isArray(snapshot)
  ) {
    return null;
  }

  const value = snapshot[key];

  return typeof value === "string" && value.trim() ? value : null;
}

function getClientName(invoice: Invoice) {
  return (
    getSnapshotText(invoice.client_snapshot, "name") ||
    getSnapshotText(invoice.client_snapshot, "company") ||
    "Client"
  );
}

function getLocalDateString() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function getGuestDashboardData() {
  const projects = getGuestRecords("projects")
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
    .slice(0, 6);

  const invoices = getGuestRecords("invoices").sort((a, b) =>
    b.created_at.localeCompare(a.created_at),
  );

  const proposals = getGuestRecords("proposals")
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 5);

  const clients = getGuestRecords("clients").sort((a, b) =>
    b.created_at.localeCompare(a.created_at),
  );

  const activities = getGuestRecords("activity_logs")
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 8);

  const businessSettings = getGuestRecords("business_settings")[0];

  return {
    projects,
    invoices,
    proposals,
    clients,
    activities,
    businessName: businessSettings?.business_name ?? "",
  };
}

export default function DashboardPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [businessName, setBusinessName] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(
    async (isActive: () => boolean) => {
      try {
        const loadGuestDashboard = () => {
          const data = getGuestDashboardData();

          if (!isActive()) return;

          setProjects(data.projects);
          setInvoices(data.invoices);
          setProposals(data.proposals);
          setClients(data.clients);
          setActivities(data.activities);
          setBusinessName(data.businessName);
        };

        if (!hasSupabaseConfig()) {
          loadGuestDashboard();
          return;
        }

        const supabase = createClient();

        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (!isActive()) return;

        if (authError) {
          if (isMissingSession(authError)) {
            loadGuestDashboard();
            return;
          }

          throw new Error(
            "Your session could not be verified. Please try again.",
          );
        }

        if (!user) {
          loadGuestDashboard();
          return;
        }

        const [
          projectResult,
          invoiceResult,
          proposalResult,
          clientResult,
          settingsResult,
          activityResult,
        ] = await Promise.all([
          supabase
            .from("projects")
            .select("id, title, status, progress, deadline, currency, budget")
            .order("updated_at", { ascending: false })
            .limit(6),

          supabase
            .from("invoices")
            .select(
              "id, invoice_number, status, total, amount_paid, currency, due_date, client_snapshot",
            )
            .order("created_at", { ascending: false }),

          supabase
            .from("proposals")
            .select(
              "id, proposal_number, title, status, pricing, currency, created_at",
            )
            .order("created_at", { ascending: false })
            .limit(5),

          supabase
            .from("clients")
            .select("id, name, company")
            .order("created_at", { ascending: false }),

          supabase
            .from("business_settings")
            .select("business_name")
            .eq("user_id", user.id)
            .maybeSingle(),

          supabase
            .from("activity_logs")
            .select(
              "id, entity_type, entity_id, action, description, created_at",
            )
            .order("created_at", { ascending: false })
            .limit(8),
        ]);

        if (!isActive()) return;

        const failedResult = [
          projectResult,
          invoiceResult,
          proposalResult,
          clientResult,
          settingsResult,
          activityResult,
        ].find((result) => result.error);

        if (failedResult?.error) {
          throw new Error(failedResult.error.message);
        }

        setProjects(projectResult.data ?? []);
        setInvoices(invoiceResult.data ?? []);
        setProposals(proposalResult.data ?? []);
        setClients(clientResult.data ?? []);
        setActivities(activityResult.data ?? []);
        setBusinessName(settingsResult.data?.business_name ?? "");
      } catch (err) {
        if (!isActive()) return;

        setError(
          err instanceof Error
            ? err.message
            : "Could not load your dashboard.",
        );
      } finally {
        if (isActive()) {
          setLoading(false);
        }
      }
    },
    [],
  );

  useEffect(() => {
    let active = true;

    void Promise.resolve().then(() => {
      if (active) void loadDashboard(() => active);
    });

    return () => {
      active = false;
    };
  }, [loadDashboard]);

  const summary = useMemo(() => {
    const outstanding = invoices.reduce(
      (sum, invoice) =>
        sum +
        Math.max(0, Number(invoice.total) - Number(invoice.amount_paid)),
      0,
    );

    const received = invoices.reduce(
      (sum, invoice) => sum + Number(invoice.amount_paid),
      0,
    );

    const activeProjects = projects.filter(
      (project) => project.status === "active",
    ).length;

    const overdueInvoices = invoices.filter((invoice) => {
      const balance =
        Number(invoice.total) - Number(invoice.amount_paid);

      return (
        balance > 0 &&
        invoice.status !== "draft" &&
        invoice.due_date < getLocalDateString()
      );
    });

    return {
      outstanding,
      received,
      activeProjects,
      overdueInvoices,
    };
  }, [invoices, projects]);

  const currency = invoices[0]?.currency || "USD";

  if (loading) {
    return (
      <div className="page-container">
        <p className="text-sm text-text-secondary">
          Loading your dashboard...
        </p>
      </div>
    );
  }

  return (
    <div className="page-container space-y-5 sm:space-y-7">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center sm:gap-4">
        <div className="min-w-0">
          <h1 className="font-heading text-xl font-bold leading-tight text-text-main sm:text-2xl">
            Good to see you{businessName ? ` at ${businessName}` : ""}
          </h1>
          <p className="mt-1 text-xs text-text-secondary sm:text-sm">
            Here&apos;s an overview of your freelance business.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          <Link
            href="/projects/new"
            className="inline-flex min-w-0 items-center justify-center gap-1.5 rounded-lg bg-primary px-2.5 py-2.5 text-xs font-semibold text-white hover:bg-primary-hover sm:gap-2 sm:px-4 sm:text-sm"
          >
            <Plus size={16} className="shrink-0" />
            <span>New project</span>
          </Link>

          <Link
            href="/invoices/new"
            className="inline-flex min-w-0 items-center justify-center gap-1.5 rounded-lg border border-border bg-white px-2.5 py-2.5 text-xs font-medium text-text-main hover:bg-surface-subtle sm:gap-2 sm:px-4 sm:text-sm"
          >
            <ReceiptText size={16} className="shrink-0" />
            <span>New invoice</span>
          </Link>
        </div>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-lg bg-red-50 p-3 text-sm text-danger sm:p-4"
        >
          {error}
        </p>
      )}

      <div className="grid grid-cols-2 gap-2.5 sm:gap-4 xl:grid-cols-4">
        <Metric
          title="Outstanding"
          value={formatCurrency(summary.outstanding, currency)}
          description="Remaining invoice balances"
          icon={<Wallet size={19} />}
        />
        <Metric
          title="Payments received"
          value={formatCurrency(summary.received, currency)}
          description="Recorded payments"
          icon={<ReceiptText size={19} />}
        />
        <Metric
          title="Active projects"
          value={String(summary.activeProjects)}
          description="Currently in progress"
          icon={<BriefcaseBusiness size={19} />}
        />
        <Metric
          title="Clients"
          value={String(clients.length)}
          description="Your client records"
          icon={<Users size={19} />}
        />
      </div>

      {summary.overdueInvoices.length > 0 && (
        <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 sm:gap-3 sm:p-4">
          <CircleAlert className="mt-0.5 shrink-0 text-danger" size={19} />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-danger sm:text-base">
              {summary.overdueInvoices.length} overdue invoice
              {summary.overdueInvoices.length === 1 ? "" : "s"}
            </p>
            <p className="mt-1 text-xs text-red-700 sm:text-sm">
              Review outstanding payments and follow up with your clients.
            </p>
            <Link
              href="/invoices"
              className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-danger hover:underline sm:text-sm"
            >
              View invoices <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      )}

      <div className="grid min-w-0 gap-4 xl:grid-cols-[1.5fr_1fr] xl:gap-6">
        <section className="min-w-0 overflow-hidden rounded-xl border border-border bg-white">
          <div className="flex items-center justify-between gap-2 border-b border-border p-3.5 sm:p-5">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-text-main sm:text-base">
                Recent projects
              </h2>
              <p className="mt-1 text-[11px] text-text-secondary sm:text-xs">
                Your latest project activity
              </p>
            </div>
            <Link
              href="/projects"
              className="shrink-0 text-xs font-semibold text-primary hover:underline"
            >
              View all
            </Link>
          </div>

          {projects.length === 0 ? (
            <EmptyMessage
              title="No projects yet"
              text="Create a project to start tracking your work."
              href="/projects/new"
              action="Create project"
            />
          ) : (
            <div className="divide-y divide-border">
              {projects.map((project) => (
                <Link
                  key={project.id}
                  href={`/projects/${project.id}`}
                  className="block p-3.5 transition hover:bg-surface-subtle sm:p-5"
                >
                  <div className="flex items-start justify-between gap-2 sm:gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-text-main">
                        {project.title}
                      </p>
                      <p className="mt-1 text-[11px] text-text-secondary sm:text-xs">
                        {project.deadline
                          ? `Deadline: ${formatDate(project.deadline)}`
                          : "No deadline set"}
                      </p>
                    </div>
                    <div className="shrink-0">
                      <StatusBadge status={project.status} />
                    </div>
                  </div>

                  <div className="mt-3 flex items-center gap-3 sm:mt-4">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-subtle">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{
                          width: `${Math.min(
                            100,
                            Math.max(0, project.progress || 0),
                          )}%`,
                        }}
                      />
                    </div>
                    <span className="text-xs font-medium text-text-secondary">
                      {project.progress || 0}%
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="min-w-0 overflow-hidden rounded-xl border border-border bg-white">
          <div className="flex items-center justify-between gap-2 border-b border-border p-3.5 sm:p-5">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-text-main sm:text-base">
                Recent invoices
              </h2>
              <p className="mt-1 text-[11px] text-text-secondary sm:text-xs">
                Latest billing activity
              </p>
            </div>
            <Link
              href="/invoices"
              className="shrink-0 text-xs font-semibold text-primary hover:underline"
            >
              View all
            </Link>
          </div>

          {invoices.length === 0 ? (
            <EmptyMessage
              title="No invoices yet"
              text="Create your first invoice."
              href="/invoices/new"
              action="Create invoice"
            />
          ) : (
            <div className="divide-y divide-border">
              {invoices.slice(0, 5).map((invoice) => (
                <Link
                  key={invoice.id}
                  href={`/invoices/${invoice.id}`}
                  className="flex min-w-0 items-center justify-between gap-2 p-3 sm:gap-3 sm:p-4"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-text-main sm:text-sm">
                      {invoice.invoice_number}
                    </p>
                    <p className="mt-1 truncate text-[11px] text-text-secondary sm:text-xs">
                      {getClientName(invoice)}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-xs font-semibold text-text-main sm:text-sm">
                      {formatCurrency(Number(invoice.total), invoice.currency)}
                    </p>
                    <div className="mt-1">
                      <StatusBadge status={invoice.status} />
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="min-w-0 overflow-hidden rounded-xl border border-border bg-white">
        <div className="flex items-center justify-between gap-2 border-b border-border p-3.5 sm:p-5">
          <div>
            <h2 className="text-sm font-semibold text-text-main sm:text-base">
              Recent proposals
            </h2>
            <p className="mt-1 text-[11px] text-text-secondary sm:text-xs">
              Keep track of potential work
            </p>
          </div>
          <Link
            href="/proposals"
            className="shrink-0 text-xs font-semibold text-primary hover:underline"
          >
            View all
          </Link>
        </div>

        {proposals.length === 0 ? (
          <EmptyMessage
            title="No proposals yet"
            text="Prepare a proposal for a potential client."
            href="/proposals/new"
            action="Create proposal"
          />
        ) : (
          <div className="grid grid-cols-2 gap-2.5 p-3 sm:gap-3 sm:p-5 lg:grid-cols-3">
            {proposals.map((proposal) => (
              <Link
                key={proposal.id}
                href={`/proposals/${proposal.id}`}
                className="min-w-0 rounded-lg border border-border p-3 transition hover:border-primary sm:p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <FileText size={17} className="shrink-0 text-primary" />
                  <StatusBadge status={proposal.status} />
                </div>
                <p className="mt-3 truncate text-xs font-semibold text-text-main sm:text-sm">
                  {proposal.title}
                </p>
                <p className="mt-1 truncate text-[11px] text-text-secondary sm:text-xs">
                  {proposal.proposal_number}
                </p>
                <p className="mt-3 break-words text-xs font-medium text-text-main sm:text-sm">
                  {proposal.pricing === null
                    ? "Price not set"
                    : formatCurrency(
                        Number(proposal.pricing),
                        proposal.currency,
                      )}
                </p>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="min-w-0 overflow-hidden rounded-xl border border-border bg-white">
        <div className="border-b border-border p-3.5 sm:p-5">
          <h2 className="text-sm font-semibold text-text-main sm:text-base">
            Recent activity
          </h2>
          <p className="mt-1 text-[11px] text-text-secondary sm:text-xs">
            Changes across your workspace
          </p>
        </div>
        {activities.length === 0 ? (
          <p className="p-4 text-sm text-text-secondary sm:p-5">
            Your workspace updates will appear here.
          </p>
        ) : (
          <div className="divide-y divide-border">
            {activities.map((activity) => {
              const href = getActivityHref(activity);
              const content = (
                <div className="flex min-w-0 flex-col gap-1.5 p-3.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4 sm:p-4">
                  <div className="min-w-0">
                    <p className="break-words text-xs font-medium text-text-main sm:text-sm">
                      {activity.description}
                    </p>
                    <p className="mt-1 text-[11px] capitalize text-text-secondary sm:text-xs">
                      {activity.entity_type.replaceAll("_", " ")} ·{" "}
                      {activity.action.replaceAll("_", " ")}
                    </p>
                  </div>
                  <time
                    className="shrink-0 text-[11px] text-text-secondary sm:text-xs"
                    dateTime={activity.created_at}
                  >
                    {formatDate(activity.created_at)}
                  </time>
                </div>
              );

              return href ? (
                <Link
                  key={activity.id}
                  href={href}
                  className="block hover:bg-surface-subtle"
                >
                  {content}
                </Link>
              ) : (
                <div key={activity.id}>{content}</div>
              );
            })}
          </div>
        )}
      </section>

      <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
        <QuickLink
          href="/clients/new"
          icon={<Users size={19} />}
          title="Add a client"
          text="Save a new client and their details."
        />
        <QuickLink
          href="/proposals/new"
          icon={<FileText size={19} />}
          title="Prepare a proposal"
          text="Create a professional offer for a client."
        />
      </div>
    </div>
  );
}

function getActivityHref(activity: Activity): string | null {
  if (!activity.entity_id) return null;

  switch (activity.entity_type) {
    case "client":
      return `/clients/${activity.entity_id}`;
    case "project":
      return `/projects/${activity.entity_id}`;
    case "invoice":
    case "payment":
      return `/invoices/${activity.entity_id}`;
    case "proposal":
      return `/proposals/${activity.entity_id}`;
    default:
      return null;
  }
}

function Metric({
  title,
  value,
  description,
  icon,
}: {
  title: string;
  value: string;
  description: string;
  icon: ReactNode;
}) {
  return (
    <div className="min-w-0 rounded-xl border border-border bg-white p-3 sm:p-5">
      <div className="flex items-center justify-between gap-1">
        <p className="min-w-0 text-xs leading-tight text-text-secondary sm:text-sm">
          {title}
        </p>
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary sm:h-9 sm:w-9">
          {icon}
        </span>
      </div>
      <p className="mt-2 break-words text-lg font-bold leading-tight text-text-main sm:mt-3 sm:text-2xl">
        {value}
      </p>
      <p className="mt-1 text-[10px] leading-snug text-text-secondary sm:text-xs">
        {description}
      </p>
    </div>
  );
}

function EmptyMessage({
  title,
  text,
  href,
  action,
}: {
  title: string;
  text: string;
  href: string;
  action: string;
}) {
  return (
    <div className="p-5 text-center sm:p-8">
      <p className="text-sm font-medium text-text-main">{title}</p>
      <p className="mt-1 text-xs text-text-secondary sm:text-sm">{text}</p>
      <Link
        href={href}
        className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline sm:text-sm"
      >
        {action} <ArrowRight size={14} />
      </Link>
    </div>
  );
}

function QuickLink({
  href,
  icon,
  title,
  text,
}: {
  href: string;
  icon: ReactNode;
  title: string;
  text: string;
}) {
  return (
    <Link
      href={href}
      className="flex min-w-0 items-center gap-2 rounded-xl border border-border bg-white p-3 hover:border-primary sm:gap-4 sm:p-5"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary sm:h-10 sm:w-10">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs font-semibold text-text-main sm:text-sm">
          {title}
        </span>
        <span className="mt-1 block text-[10px] leading-snug text-text-secondary sm:text-xs">
          {text}
        </span>
      </span>
      <ArrowRight size={15} className="shrink-0 text-text-secondary sm:size-[17px]" />
    </Link>
  );
}
