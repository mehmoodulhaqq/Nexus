
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Plus, Search, FileText, ArrowUpRight } from "lucide-react";

import { createClient } from "@/lib/supabase/browser";
import { isMissingAuthSession } from "@/lib/supabase/auth-errors";
import { getGuestRecords } from "@/lib/guest/database";
import { formatCurrency, formatDate } from "@/lib/utils";
import { StatusBadge } from "@/components/shared-ui";
import type { Tables } from "@/types/database";

type ProposalRow = Pick<
  Tables<"proposals">,
  | "id"
  | "client_id"
  | "proposal_number"
  | "title"
  | "status"
  | "pricing"
  | "currency"
  | "valid_until"
  | "created_at"
>;

type ClientRow = Pick<Tables<"clients">, "id" | "name" | "company">;

type StatusFilter = "all" | ProposalRow["status"];

function hasSupabaseConfig() {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
}

export default function ProposalsPage() {
  const [proposals, setProposals] = useState<ProposalRow[]>([]);
  const [clients, setClients] = useState<ClientRow[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] =
    useState<StatusFilter>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadProposals() {
      setLoading(true);
      setError("");

      try {
        let useGuestStorage = !hasSupabaseConfig();

        if (!useGuestStorage) {
          const supabase = createClient();
          const {
            data: { user },
            error: authError,
          } = await supabase.auth.getUser();

          if (authError && !isMissingAuthSession(authError)) throw authError;
          if (authError || !user) {
            useGuestStorage = true;
          } else {
            const [
              { data: proposalData, error: proposalError },
              { data: clientData, error: clientError },
            ] = await Promise.all([
              supabase
                .from("proposals")
                .select(
                  "id, client_id, proposal_number, title, status, pricing, currency, valid_until, created_at",
                )
                .order("created_at", { ascending: false }),

              supabase
                .from("clients")
                .select("id, name, company")
                .order("name"),
            ]);

            if (!active) return;

            if (proposalError || clientError) {
              setError(
                proposalError?.message ||
                  clientError?.message ||
                  "Could not load proposals.",
              );
            } else {
              setProposals(proposalData ?? []);
              setClients(clientData ?? []);
            }

            setLoading(false);
            return;
          }
        }

        if (useGuestStorage) {
          const guestProposals = getGuestRecords("proposals");
          const guestClients = getGuestRecords("clients");

          if (!active) return;

          setProposals(
            guestProposals
              .sort(
                (a, b) =>
                  new Date(b.created_at).getTime() -
                  new Date(a.created_at).getTime(),
              )
              .map((proposal) => ({
                id: proposal.id,
                client_id: proposal.client_id,
                proposal_number: proposal.proposal_number,
                title: proposal.title,
                status: proposal.status,
                pricing: proposal.pricing,
                currency: proposal.currency,
                valid_until: proposal.valid_until,
                created_at: proposal.created_at,
              })),
          );

          setClients(
            guestClients.map((client) => ({
              id: client.id,
              name: client.name,
              company: client.company,
            })),
          );
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Could not load proposals.",
          );
        }
      }

      if (active) setLoading(false);
    }

    void loadProposals();

    return () => {
      active = false;
    };
  }, []);

  const clientMap = useMemo(
    () => new Map(clients.map((client) => [client.id, client])),
    [clients],
  );

  const filteredProposals = useMemo(() => {
    const term = search.trim().toLowerCase();

    return proposals.filter((proposal) => {
      const client = clientMap.get(proposal.client_id);

      const matchesSearch =
        !term ||
        [
          proposal.title,
          proposal.proposal_number,
          client?.name,
          client?.company,
        ]
          .filter(Boolean)
          .some((value) =>
            String(value).toLowerCase().includes(term),
          );

      const matchesStatus =
        statusFilter === "all" ||
        proposal.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [proposals, clientMap, search, statusFilter]);

  const counts = useMemo(
    () => ({
      total: proposals.length,
      draft: proposals.filter((item) => item.status === "draft").length,
      sent: proposals.filter((item) => item.status === "sent").length,
      accepted: proposals.filter((item) => item.status === "accepted").length,
      declined: proposals.filter((item) => item.status === "declined").length,
    }),
    [proposals],
  );

  return (
    <div className="min-w-0 space-y-5 sm:space-y-8">
      {/* Header */}
      <div className="flex min-w-0 flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <h1 className="font-heading text-2xl font-bold text-text-main">
            Proposals
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            Create proposals, track client decisions, and turn
            accepted work into projects.
          </p>
        </div>

        <Link
          href="/proposals/new"
          className="inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover sm:w-auto"
        >
          <Plus size={17} />
          Create proposal
        </Link>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {[
          { label: "Total proposals", value: counts.total },
          { label: "Drafts", value: counts.draft },
          { label: "Awaiting response", value: counts.sent },
          { label: "Accepted", value: counts.accepted },
        ].map((item) => (
          <div
            key={item.label}
            className="min-w-0 rounded-xl border border-border bg-white p-3 sm:p-5"
          >
            <p className="text-xs text-text-secondary sm:text-sm">
              {item.label}
            </p>
            <p className="mt-2 text-xl font-bold text-text-main sm:mt-3 sm:text-2xl">
              {item.value}
            </p>
          </div>
        ))}
      </div>

      {/* Proposals list */}
      <div className="min-w-0 rounded-xl border border-border bg-white">
        {/* Search and filters */}
        <div className="flex flex-col gap-3 border-b border-border p-3 sm:flex-row sm:p-4">
          <div className="relative min-w-0 flex-1 sm:max-w-sm">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary"
            />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search proposals or clients..."
              className="w-full rounded-lg border border-border py-2.5 pl-9 pr-3 text-sm outline-none focus:border-primary"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(event.target.value as StatusFilter)
            }
            className="w-full rounded-lg border border-border bg-white px-3 py-2.5 text-sm outline-none focus:border-primary sm:w-auto"
          >
            <option value="all">All statuses</option>
            <option value="draft">Draft</option>
            <option value="sent">Sent</option>
            <option value="accepted">Accepted</option>
            <option value="declined">Declined</option>
          </select>
        </div>

        {error && (
          <p
            role="alert"
            className="m-3 rounded-lg bg-red-50 p-3 text-sm text-danger sm:m-4"
          >
            {error}
          </p>
        )}

        {loading ? (
          <p className="p-8 text-center text-sm text-text-secondary sm:p-10">
            Loading proposals...
          </p>
        ) : filteredProposals.length === 0 ? (
          <div className="p-8 text-center sm:p-12">
            <FileText
              className="mx-auto text-text-secondary"
              size={30}
            />
            <h2 className="mt-4 font-semibold text-text-main">
              {search || statusFilter !== "all"
                ? "No matching proposals"
                : "No proposals yet"}
            </h2>
            <p className="mt-1 text-sm text-text-secondary">
              {search || statusFilter !== "all"
                ? "Try changing your search or status filter."
                : "Create your first proposal to present your services to a client."}
            </p>

            {!search && statusFilter === "all" && (
              <Link
                href="/proposals/new"
                className="mt-5 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover"
              >
                <Plus size={16} />
                Create proposal
              </Link>
            )}
          </div>
        ) : (
          <>
            {/* Mobile proposal cards */}
            <div className="divide-y divide-border md:hidden">
              {filteredProposals.map((proposal) => {
                const client = clientMap.get(proposal.client_id);

                return (
                  <Link
                    key={proposal.id}
                    href={`/proposals/${proposal.id}`}
                    className="block min-w-0 p-4 transition-colors hover:bg-[#FAF8FF] active:bg-[#FAF8FF] sm:p-5"
                  >
                    <div className="flex min-w-0 items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <h3 className="break-words text-sm font-semibold text-text-main">
                          {proposal.title}
                        </h3>
                        <p className="mt-1 break-all text-xs text-text-secondary">
                          {proposal.proposal_number}
                        </p>
                      </div>

                      <div className="shrink-0">
                        <StatusBadge status={proposal.status} />
                      </div>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-x-3 gap-y-3">
                      <div className="min-w-0">
                        <p className="text-xs text-text-secondary">
                          Client
                        </p>
                        <p className="mt-1 break-words text-sm font-medium text-text-main">
                          {client?.name || "Unknown client"}
                        </p>
                        {client?.company && (
                          <p className="mt-0.5 break-words text-xs text-text-secondary">
                            {client.company}
                          </p>
                        )}
                      </div>

                      <div className="min-w-0">
                        <p className="text-xs text-text-secondary">
                          Amount
                        </p>
                        <p className="mt-1 break-words text-sm font-medium text-text-main">
                          {proposal.pricing === null
                            ? "Not specified"
                            : formatCurrency(
                                Number(proposal.pricing),
                                proposal.currency,
                              )}
                        </p>
                      </div>

                      <div className="min-w-0">
                        <p className="text-xs text-text-secondary">
                          Valid until
                        </p>
                        <p className="mt-1 text-sm text-text-main">
                          {proposal.valid_until
                            ? formatDate(proposal.valid_until)
                            : "—"}
                        </p>
                      </div>

                      <div className="flex items-end justify-end">
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-primary">
                          View proposal
                          <ArrowUpRight size={15} />
                        </span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>

            {/* Desktop and tablet table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#FAF8FF] text-xs text-text-secondary">
                  <tr>
                    <th className="px-5 py-3 font-medium">Proposal</th>
                    <th className="px-5 py-3 font-medium">Client</th>
                    <th className="px-5 py-3 font-medium">Amount</th>
                    <th className="px-5 py-3 font-medium">Valid until</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 text-right font-medium">
                      View
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-border">
                  {filteredProposals.map((proposal) => {
                    const client = clientMap.get(proposal.client_id);

                    return (
                      <tr
                        key={proposal.id}
                        className="hover:bg-[#FAF8FF]"
                      >
                        <td className="px-5 py-4">
                          <Link
                            href={`/proposals/${proposal.id}`}
                            className="font-semibold text-text-main hover:text-primary"
                          >
                            {proposal.title}
                          </Link>
                          <p className="mt-1 text-xs text-text-secondary">
                            {proposal.proposal_number}
                          </p>
                        </td>

                        <td className="px-5 py-4">
                          <p className="font-medium text-text-main">
                            {client?.name || "Unknown client"}
                          </p>
                          {client?.company && (
                            <p className="mt-1 text-xs text-text-secondary">
                              {client.company}
                            </p>
                          )}
                        </td>

                        <td className="px-5 py-4 text-text-secondary">
                          {proposal.pricing === null
                            ? "Not specified"
                            : formatCurrency(
                                Number(proposal.pricing),
                                proposal.currency,
                              )}
                        </td>

                        <td className="px-5 py-4 text-text-secondary">
                          {proposal.valid_until
                            ? formatDate(proposal.valid_until)
                            : "—"}
                        </td>

                        <td className="px-5 py-4">
                          <StatusBadge status={proposal.status} />
                        </td>

                        <td className="px-5 py-4 text-right">
                          <Link
                            href={`/proposals/${proposal.id}`}
                            aria-label={`View ${proposal.title}`}
                            className="inline-flex text-primary hover:opacity-70"
                          >
                            <ArrowUpRight size={18} />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      <p className="text-xs text-text-secondary">
        {counts.declined} declined proposal
        {counts.declined === 1 ? "" : "s"}. Proposal statuses are
        tracked manually; changing a status does not send an email.
      </p>
    </div>
  );
}
