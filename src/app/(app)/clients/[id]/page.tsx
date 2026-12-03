"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";
import { isMissingAuthSession } from "@/lib/supabase/auth-errors";
import { recordWorkspaceActivity } from "@/lib/activity";
import {
  getGuestRecords,
  getGuestRecord,
  saveGuestRecord,
  deleteGuestRecord,
  type GuestRecord,
} from "@/lib/guest/database";
import type { Tables } from "@/types/database";
import {
  ArrowLeft,
  ExternalLink,
  FolderKanban,
  Save,
  Trash2,
} from "lucide-react";

type ClientRow = Omit<Tables<"clients">, "user_id">;

type ProjectRow = Pick<
  Tables<"projects">,
  "id" | "title" | "status" | "budget" | "currency" | "deadline"
>;

function hasSupabaseConfig() {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
}

export default function ClientDetailsPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const clientId = params.id;

  const [client, setClient] = useState<ClientRow | null>(null);
  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;

    async function loadClient() {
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

          if (authError && !isMissingAuthSession(authError)) throw authError;

          if (user) {
            isGuest = false;

            const { data: clientData, error: clientError } =
              await supabase
                .from("clients")
                .select("*")
                .eq("id", clientId)
                .single();

            if (clientError) throw clientError;

            const { data: projectData, error: projectError } =
              await supabase
                .from("projects")
                .select("id, title, status, budget, currency, deadline")
                .eq("client_id", clientId)
                .order("created_at", { ascending: false });

            if (projectError) throw projectError;

            if (active) {
              setClient(clientData as ClientRow);
              setProjects(projectData ?? []);
            }
          }
        }

        if (isGuest) {
          const guestClient = getGuestRecord("clients", clientId);

          if (!guestClient) {
            throw new Error("Client not found.");
          }

          const guestProjects = getGuestRecords("projects")
            .filter((project) => project.client_id === clientId)
            .sort(
              (a, b) =>
                new Date(b.created_at).getTime() -
                new Date(a.created_at).getTime(),
            )
            .map((project) => ({
              id: project.id,
              title: project.title,
              status: project.status,
              budget: project.budget,
              currency: project.currency,
              deadline: project.deadline,
            }));

          if (active) {
            setClient(guestClient as ClientRow);
            setProjects(guestProjects);
          }
        }
      } catch (err) {
        if (active) {
          setClient(null);
          setError(
            err instanceof Error ? err.message : "Could not load client.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadClient();

    return () => {
      active = false;
    };
  }, [clientId]);

  function updateField(
    field: keyof ClientRow,
    value: string,
  ) {
    setClient((current) =>
      current ? { ...current, [field]: value } : current,
    );
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!client) return;

    if (client.name.trim().length < 2) {
      setError("Client name must contain at least 2 characters.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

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

          const { error: updateError } = await supabase
            .from("clients")
            .update({
              name: client.name.trim(),
              company: client.company?.trim() || null,
              email: client.email?.trim() || null,
              phone: client.phone?.trim() || null,
              address: client.address?.trim() || null,
              website: client.website?.trim() || null,
              notes: client.notes?.trim() || null,
            })
            .eq("id", clientId);

          if (updateError) throw updateError;
        }
      }

      if (isGuest) {
        const updatedClient = {
          ...client,
          name: client.name.trim(),
          company: client.company?.trim() || null,
          email: client.email?.trim() || null,
          phone: client.phone?.trim() || null,
          address: client.address?.trim() || null,
          website: client.website?.trim() || null,
          notes: client.notes?.trim() || null,
          updated_at: new Date().toISOString(),
        } as GuestRecord<"clients">;

        saveGuestRecord("clients", updatedClient);
        setClient(updatedClient as ClientRow);
      }

      setSuccess("Client details updated.");
      void recordWorkspaceActivity({
        entity_type: "client",
        entity_id: clientId,
        action: "updated",
        description: `Updated client ${client.name.trim()}`,
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update this client.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    const confirmed = window.confirm(
      "Are you sure you want to delete this client? Linked invoices or proposals may prevent deletion.",
    );

    if (!confirmed) return;

    setError("");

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
            .eq("id", clientId);

          if (deleteError) throw deleteError;
        }
      }

      if (isGuest) {
        const linkedProjects = getGuestRecords("projects").some(
          (project) => project.client_id === clientId,
        );
        const linkedInvoices = getGuestRecords("invoices").some(
          (invoice) => invoice.client_id === clientId,
        );
        const linkedProposals = getGuestRecords("proposals").some(
          (proposal) => proposal.client_id === clientId,
        );

        if (linkedProjects || linkedInvoices || linkedProposals) {
          throw new Error(
            "This client has linked projects, invoices, or proposals. Remove those links before deleting the client.",
          );
        }

        deleteGuestRecord("clients", clientId);
      }

      void recordWorkspaceActivity({
        entity_type: "client",
        entity_id: clientId,
        action: "deleted",
        description: `Deleted client ${client?.name ?? "record"}`,
      });

      router.replace("/clients");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not delete this client.",
      );
    }
  }

  const inputClass =
    "w-full rounded-lg border border-border bg-white px-3 py-2.5 text-sm outline-none focus:border-primary";

  if (loading) {
    return (
      <p className="py-10 text-center text-sm text-text-secondary">
        Loading client...
      </p>
    );
  }

  if (!client) {
    return (
      <div className="space-y-4">
        <p role="alert" className="text-sm text-danger">
          {error || "Client not found."}
        </p>
        <Link
          href="/clients"
          className="text-sm text-primary hover:underline"
        >
          Back to clients
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-7">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <Link
            href="/clients"
            className="mb-3 inline-flex items-center gap-2 text-sm text-text-secondary hover:text-primary"
          >
            <ArrowLeft size={16} />
            Back to clients
          </Link>
          <h1 className="font-heading text-2xl font-bold text-text-main">
            {client.name}
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            {client.company || "Client profile"}
          </p>
        </div>

        <button
          type="button"
          onClick={handleDelete}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-border px-4 py-2.5 text-sm font-medium text-danger hover:bg-red-50"
        >
          <Trash2 size={16} />
          Delete client
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <form
          onSubmit={handleSave}
          className="space-y-5 rounded-xl border border-border bg-white p-6"
        >
          <h2 className="font-semibold text-text-main">
            Contact information
          </h2>

          <div className="grid gap-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-2 block text-sm font-medium">
                Name *
              </label>
              <input
                required
                value={client.name}
                onChange={(event) =>
                  updateField("name", event.target.value)
                }
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">
                Company
              </label>
              <input
                value={client.company ?? ""}
                onChange={(event) =>
                  updateField("company", event.target.value)
                }
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">
                Email
              </label>
              <input
                type="email"
                value={client.email ?? ""}
                onChange={(event) =>
                  updateField("email", event.target.value)
                }
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">
                Phone
              </label>
              <input
                value={client.phone ?? ""}
                onChange={(event) =>
                  updateField("phone", event.target.value)
                }
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">
                Website
              </label>
              <input
                type="url"
                value={client.website ?? ""}
                onChange={(event) =>
                  updateField("website", event.target.value)
                }
                className={inputClass}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-2 block text-sm font-medium">
                Address
              </label>
              <input
                value={client.address ?? ""}
                onChange={(event) =>
                  updateField("address", event.target.value)
                }
                className={inputClass}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-2 block text-sm font-medium">
                Notes
              </label>
              <textarea
                rows={4}
                value={client.notes ?? ""}
                onChange={(event) =>
                  updateField("notes", event.target.value)
                }
                className={inputClass}
              />
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-lg bg-red-50 p-3 text-sm text-danger"
            >
              {error}
            </p>
          )}

          {success && (
            <p
              role="status"
              className="rounded-lg bg-green-50 p-3 text-sm text-success"
            >
              {success}
            </p>
          )}

          <div className="flex justify-end border-t border-border pt-5">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
            >
              <Save size={16} />
              {saving ? "Saving..." : "Save changes"}
            </button>
          </div>
        </form>

        <section className="rounded-xl border border-border bg-white p-6">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="font-semibold text-text-main">
                Project history
              </h2>
              <p className="mt-1 text-xs text-text-secondary">
                Projects associated with this client
              </p>
            </div>
            <FolderKanban size={19} className="text-primary" />
          </div>

          {projects.length === 0 ? (
            <div className="rounded-lg bg-[#FAF8FF] p-6 text-center">
              <p className="text-sm text-text-secondary">
                No projects linked to this client yet.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {projects.map((project) => (
                <Link
                  key={project.id}
                  href={`/projects/${project.id}`}
                  className="block rounded-lg border border-border p-4 transition hover:border-primary/50 hover:bg-[#FAF8FF]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-medium text-text-main">
                        {project.title}
                      </p>
                      <p className="mt-1 text-xs capitalize text-text-secondary">
                        {project.status.replace("_", " ")}
                      </p>
                    </div>
                    <ExternalLink
                      size={15}
                      className="text-text-secondary"
                    />
                  </div>
                  <p className="mt-3 text-sm font-semibold text-text-main">
                    {project.currency}{" "}
                    {Number(project.budget).toLocaleString()}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
