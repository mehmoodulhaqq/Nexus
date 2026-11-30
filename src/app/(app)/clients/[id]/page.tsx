"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";
import {
  ArrowLeft,
  ExternalLink,
  FolderKanban,
  Save,
  Trash2,
} from "lucide-react";

const supabase = createClient();

type ClientRow = {
  id: string;
  name: string;
  company: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  website: string | null;
  notes: string | null;
  created_at: string;
};

type ProjectRow = {
  id: string;
  title: string;
  status: string;
  budget: number;
  currency: string;
  deadline: string | null;
};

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
    async function loadClient() {
      setLoading(true);
      setError("");

      const { data: clientData, error: clientError } = await supabase
        .from("clients")
        .select("*")
        .eq("id", clientId)
        .single();

      if (clientError || !clientData) {
        setError(clientError?.message || "Client not found.");
        setLoading(false);
        return;
      }

      setClient(clientData as ClientRow);

      const { data: projectData, error: projectError } = await supabase
        .from("projects")
        .select("id, title, status, budget, currency, deadline")
        .eq("client_id", clientId)
        .order("created_at", { ascending: false });

      if (projectError) {
        setError(projectError.message);
      } else {
        setProjects((projectData ?? []) as ProjectRow[]);
      }

      setLoading(false);
    }

    void loadClient();
  }, [clientId]);

  function updateField(field: keyof ClientRow, value: string) {
    setClient((current) =>
      current ? { ...current, [field]: value } : current,
    );
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!client) return;

    setSaving(true);
    setError("");
    setSuccess("");

    const { error } = await supabase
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

    setSaving(false);

    if (error) {
      setError(error.message);
      return;
    }

    setSuccess("Client details updated.");
  }

  async function handleDelete() {
    const confirmed = window.confirm(
      "Are you sure you want to delete this client? Linked invoices or proposals may prevent deletion.",
    );

    if (!confirmed) return;

    const { error } = await supabase
      .from("clients")
      .delete()
      .eq("id", clientId);

    if (error) {
      setError(error.message);
      return;
    }

    router.replace("/clients");
    router.refresh();
  }

  const inputClass =
    "w-full rounded-lg border border-border bg-white px-3 py-2.5 text-sm outline-none focus:border-primary";

  if (loading) {
    return (
      <p className="p-10 text-center text-sm text-text-secondary">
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
        <Link href="/clients" className="text-sm text-primary hover:underline">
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
          <h2 className="font-semibold text-text-main">Contact information</h2>

          <div className="grid gap-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-2 block text-sm font-medium">Name *</label>
              <input
                required
                value={client.name}
                onChange={(e) => updateField("name", e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">Company</label>
              <input
                value={client.company ?? ""}
                onChange={(e) => updateField("company", e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">Email</label>
              <input
                type="email"
                value={client.email ?? ""}
                onChange={(e) => updateField("email", e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">Phone</label>
              <input
                value={client.phone ?? ""}
                onChange={(e) => updateField("phone", e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">Website</label>
              <input
                type="url"
                value={client.website ?? ""}
                onChange={(e) => updateField("website", e.target.value)}
                className={inputClass}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-2 block text-sm font-medium">Address</label>
              <input
                value={client.address ?? ""}
                onChange={(e) => updateField("address", e.target.value)}
                className={inputClass}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-2 block text-sm font-medium">Notes</label>
              <textarea
                rows={4}
                value={client.notes ?? ""}
                onChange={(e) => updateField("notes", e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          {error && (
            <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-danger">
              {error}
            </p>
          )}

          {success && (
            <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-success">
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
              <h2 className="font-semibold text-text-main">Project history</h2>
              <p className="mt-1 text-xs text-text-secondary">
                Projects associated with this client
              </p>
            </div>
            <FolderKanban size={19} className="text-primary" />
          </div>

          {projects.length === 0 ? (
            <div className="rounded-lg bg-[#FAF9FD] p-6 text-center">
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
                  className="block rounded-lg border border-border p-4 transition hover:border-primary/50 hover:bg-[#FAF9FD]"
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
                    <ExternalLink size={15} className="text-text-secondary" />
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