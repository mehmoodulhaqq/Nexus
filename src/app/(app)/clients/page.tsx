"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/browser";
import { isMissingAuthSession } from "@/lib/supabase/auth-errors";
import { recordWorkspaceActivity } from "@/lib/activity";
import { getGuestRecords, deleteGuestRecord } from "@/lib/guest/database";
import type { Tables } from "@/types/database";
import { Plus, Search, Users, Trash2, ArrowUpRight } from "lucide-react";

type ClientRow = Pick<
  Tables<"clients">,
  "id" | "name" | "company" | "email" | "phone" | "created_at"
>;

function hasSupabaseConfig() {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
}

export default function ClientsPage() {
  const [clients, setClients] = useState<ClientRow[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function fetchClients() {
      setLoading(true);
      setError("");

      try {
        let isGuest = true;

        if (hasSupabaseConfig()) {
          const supabase = createClient();
          const {
            data: { user },
            error: authError,
          } = await supabase.auth.getUser();

          if (authError && !isMissingAuthSession(authError)) {
            throw new Error(authError.message);
          }

          if (user) {
            isGuest = false;

            const { data, error: fetchError } = await supabase
              .from("clients")
              .select("id, name, company, email, phone, created_at")
              .order("created_at", { ascending: false });

            if (fetchError) throw fetchError;

            if (active) setClients(data ?? []);
          }
        }

        if (isGuest) {
          const records = getGuestRecords("clients");

          const sorted = [...records].sort(
            (a, b) =>
              new Date(b.created_at).getTime() -
              new Date(a.created_at).getTime(),
          );

          if (active) {
            setClients(
              sorted.map((client) => ({
                id: client.id,
                name: client.name,
                company: client.company,
                email: client.email,
                phone: client.phone,
                created_at: client.created_at,
              })),
            );
          }
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Could not load clients.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void fetchClients();

    return () => {
      active = false;
    };
  }, []);

  async function deleteClient(id: string) {
    const confirmed = window.confirm(
      "Delete this client? Projects, invoices, or proposals linked to this client may prevent deletion.",
    );

    if (!confirmed) return;
    const clientName = clients.find((client) => client.id === id)?.name ?? "client";

    try {
      let isGuest = true;

      if (hasSupabaseConfig()) {
        const supabase = createClient();
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError && !isMissingAuthSession(authError)) throw authError;

        if (user) {
          isGuest = false;

          const { error: deleteError } = await supabase
            .from("clients")
            .delete()
            .eq("id", id);

          if (deleteError) throw deleteError;
        }
      }

      if (isGuest) {
        const linkedProjects = getGuestRecords("projects").some(
          (project) => project.client_id === id,
        );
        const linkedInvoices = getGuestRecords("invoices").some(
          (invoice) => invoice.client_id === id,
        );
        const linkedProposals = getGuestRecords("proposals").some(
          (proposal) => proposal.client_id === id,
        );

        if (linkedProjects || linkedInvoices || linkedProposals) {
          setError(
            "This client has linked projects, invoices, or proposals. Remove those links before deleting the client.",
          );
          return;
        }

        deleteGuestRecord("clients", id);
      }

      setClients((current) =>
        current.filter((client) => client.id !== id),
      );
      void recordWorkspaceActivity({
        entity_type: "client",
        entity_id: id,
        action: "deleted",
        description: `Deleted client ${clientName}`,
      });
      setError("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not delete this client.",
      );
    }
  }

  const filteredClients = useMemo(() => {
    const term = search.toLowerCase().trim();

    if (!term) return clients;

    return clients.filter((client) =>
      [client.name, client.company, client.email]
        .filter((value): value is string => Boolean(value))
        .some((value) => value.toLowerCase().includes(term)),
    );
  }, [clients, search]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-heading text-2xl font-bold text-text-main">
            Clients
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            Manage your client relationships and contact information.
          </p>
        </div>

        <Link
          href="/clients/new"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover"
        >
          <Plus size={17} />
          Add client
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-border bg-white p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-text-secondary">Total clients</p>
            <Users size={19} className="text-primary" />
          </div>
          <p className="mt-3 text-2xl font-bold text-text-main">
            {clients.length}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-white p-5">
          <p className="text-sm text-text-secondary">Matching results</p>
          <p className="mt-3 text-2xl font-bold text-text-main">
            {filteredClients.length}
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-white">
        <div className="border-b border-border p-4">
          <div className="relative max-w-sm">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary"
            />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search clients..."
              className="w-full rounded-lg border border-border py-2.5 pl-9 pr-3 text-sm outline-none focus:border-primary"
            />
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="m-4 rounded-lg bg-red-50 p-3 text-sm text-danger"
          >
            {error}
          </p>
        )}

        {loading ? (
          <p className="p-10 text-center text-sm text-text-secondary">
            Loading clients...
          </p>
        ) : filteredClients.length === 0 ? (
          <div className="p-12 text-center">
            <Users className="mx-auto text-text-secondary" size={30} />
            <h2 className="mt-4 font-semibold text-text-main">
              {search ? "No matching clients" : "No clients yet"}
            </h2>
            <p className="mt-1 text-sm text-text-secondary">
              {search
                ? "Try a different search term."
                : "Add your first client to get started."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#FAF8FF] text-xs text-text-secondary">
                <tr>
                  <th className="px-5 py-3 font-medium">Client</th>
                  <th className="px-5 py-3 font-medium">Email</th>
                  <th className="px-5 py-3 font-medium">Phone</th>
                  <th className="px-5 py-3 text-right font-medium">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredClients.map((client) => (
                  <tr key={client.id} className="hover:bg-[#FAF8FF]">
                    <td className="px-5 py-4">
                      <Link
                        href={`/clients/${client.id}`}
                        className="font-semibold text-text-main hover:text-primary"
                      >
                        {client.name}
                      </Link>
                      {client.company && (
                        <p className="mt-1 text-xs text-text-secondary">
                          {client.company}
                        </p>
                      )}
                    </td>
                    <td className="px-5 py-4 text-text-secondary">
                      {client.email || "—"}
                    </td>
                    <td className="px-5 py-4 text-text-secondary">
                      {client.phone || "—"}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-3">
                        <Link
                          href={`/clients/${client.id}`}
                          aria-label={`View ${client.name}`}
                          className="text-primary hover:opacity-70"
                        >
                          <ArrowUpRight size={17} />
                        </Link>
                        <button
                          onClick={() => deleteClient(client.id)}
                          aria-label={`Delete ${client.name}`}
                          className="text-text-secondary hover:text-danger"
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
