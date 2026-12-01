
"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";
import { recordWorkspaceActivity } from "@/lib/activity";
import { createGuestId } from "@/lib/guest/storage";
import {
  getGuestRecords,
  saveGuestRecord,
  type GuestRecord,
} from "@/lib/guest/database";
import { ArrowLeft } from "lucide-react";
import type { Tables } from "@/types/database";

type ClientOption = Pick<Tables<"clients">, "id" | "name" | "company">;

type ProjectStatus = "active" | "on_hold" | "completed" | "cancelled";

type ProjectForm = {
  title: string;
  client_id: string;
  description: string;
  category: string;
  status: ProjectStatus;
  budget: string;
  currency: string;
  start_date: string;
  deadline: string;
};

function hasSupabaseConfig() {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
}

function isMissingSession(error: {
  name?: string;
  message?: string;
}) {
  return (
    error.name === "AuthSessionMissingError" ||
    error.message?.toLowerCase().includes("auth session missing") ||
    error.message?.toLowerCase().includes("session_not_found")
  );
}

function getGuestClients(): ClientOption[] {
  return getGuestRecords("clients")
    .map((client) => ({
      id: client.id,
      name: client.name,
      company: client.company,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export default function NewProjectPage() {
  const router = useRouter();

  const [clients, setClients] = useState<ClientOption[]>([]);
  const [loadingClients, setLoadingClients] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [form, setForm] = useState<ProjectForm>({
    title: "",
    client_id: "",
    description: "",
    category: "",
    status: "active",
    budget: "0",
    currency: "USD",
    start_date: "",
    deadline: "",
  });

  useEffect(() => {
    let active = true;

    async function loadClients() {
      try {
        if (hasSupabaseConfig()) {
          const supabase = createClient();

          const {
            data: { user },
            error: authError,
          } = await supabase.auth.getUser();

          if (authError && !isMissingSession(authError)) {
            throw authError;
          }

          if (user) {
            const { data, error: queryError } = await supabase
              .from("clients")
              .select("id, name, company")
              .order("name");

            if (queryError) throw queryError;

            if (active) setClients((data ?? []) as ClientOption[]);
            return;
          }
        }

        const guestClients = getGuestClients();

        if (active) setClients(guestClients);
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Could not load clients.",
          );
        }
      } finally {
        if (active) setLoadingClients(false);
      }
    }

    void loadClients();

    return () => {
      active = false;
    };
  }, []);

  function updateField<K extends keyof ProjectForm>(
    field: K,
    value: ProjectForm[K],
  ) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const title = form.title.trim();
    const budget = Number(form.budget);
    const currency = form.currency.trim().toUpperCase();

    if (!title) {
      setError("Enter a project title.");
      return;
    }

    if (!Number.isFinite(budget) || budget < 0) {
      setError("Enter a valid non-negative budget.");
      return;
    }

    if (form.start_date && form.deadline && form.deadline < form.start_date) {
      setError("The deadline cannot be earlier than the start date.");
      return;
    }

    if (!/^[A-Z]{3}$/.test(currency)) {
      setError("Enter a valid three-letter currency code.");
      return;
    }

    setSaving(true);

    try {
      if (hasSupabaseConfig()) {
        const supabase = createClient();

        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError && !isMissingSession(authError)) {
          throw authError;
        }

        if (user) {
          const { data, error: insertError } = await supabase
            .from("projects")
            .insert({
              user_id: user.id,
              title,
              client_id: form.client_id || null,
              description: form.description.trim() || null,
              category: form.category.trim() || null,
              status: form.status,
              progress: 0,
              budget,
              currency,
              start_date: form.start_date || null,
              deadline: form.deadline || null,
            })
            .select("id")
            .single();

          if (insertError) throw insertError;

          void recordWorkspaceActivity({
            entity_type: "project",
            entity_id: data.id,
            action: "created",
            description: `Created project ${title}`,
          });

          router.push(`/projects/${data.id}`);
          router.refresh();
          return;
        }
      }

      // Guest mode: save the project in browser storage.
      const now = new Date().toISOString();
      const projectId = createGuestId();

      const guestProject = {
        id: projectId,
        title,
        client_id: form.client_id || null,
        description: form.description.trim() || null,
        category: form.category.trim() || null,
        status: form.status,
        progress: 0,
        budget,
        currency,
        start_date: form.start_date || null,
        deadline: form.deadline || null,
        completed_at: null,
        created_at: now,
        updated_at: now,
      } as GuestRecord<"projects">;

      saveGuestRecord("projects", guestProject);

      void recordWorkspaceActivity({
        entity_type: "project",
        entity_id: projectId,
        action: "created",
        description: `Created project ${title}`,
      });

      router.push(`/projects/${projectId}`);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not create the project.",
      );
      setSaving(false);
    }
  }

  const inputClass =
    "w-full rounded-lg border border-border bg-white px-3 py-2.5 text-sm outline-none focus:border-primary";

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link
        href="/projects"
        className="inline-flex items-center gap-2 text-sm text-text-secondary hover:text-primary"
      >
        <ArrowLeft size={16} />
        Back to projects
      </Link>

      <div>
        <h1 className="font-heading text-2xl font-bold text-text-main">
          Create project
        </h1>
        <p className="mt-1 text-sm text-text-secondary">
          Add the project details and define its starting status.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-6 rounded-xl border border-border bg-white p-6"
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-2 block text-sm font-medium">
              Project title *
            </label>
            <input
              required
              value={form.title}
              onChange={(e) => updateField("title", e.target.value)}
              className={inputClass}
              placeholder="e.g. Website redesign"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium">Client</label>
            <select
              value={form.client_id}
              onChange={(e) => updateField("client_id", e.target.value)}
              className={inputClass}
              disabled={loadingClients}
            >
              <option value="">No client assigned</option>
              {clients.map((client) => (
                <option key={client.id} value={client.id}>
                  {client.name}
                  {client.company ? ` — ${client.company}` : ""}
                </option>
              ))}
            </select>

            {!loadingClients && clients.length === 0 && (
              <p className="mt-1 text-xs text-text-secondary">
                You can add a client later from the Clients section.
              </p>
            )}
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium">Category</label>
            <input
              value={form.category}
              onChange={(e) => updateField("category", e.target.value)}
              className={inputClass}
              placeholder="Web development, design..."
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium">Status</label>
            <select
              value={form.status}
              onChange={(e) =>
                updateField("status", e.target.value as ProjectStatus)
              }
              className={inputClass}
            >
              <option value="active">Active</option>
              <option value="on_hold">On hold</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium">Budget</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={form.budget}
              onChange={(e) => updateField("budget", e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium">Currency</label>
            <input
              maxLength={3}
              value={form.currency}
              onChange={(e) =>
                updateField("currency", e.target.value.toUpperCase())
              }
              className={inputClass}
              placeholder="USD"
            />
            <p className="mt-1 text-xs text-text-secondary">
              Use a three-letter currency code, such as USD or PKR.
            </p>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium">Start date</label>
            <input
              type="date"
              value={form.start_date}
              onChange={(e) => updateField("start_date", e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium">Deadline</label>
            <input
              type="date"
              value={form.deadline}
              onChange={(e) => updateField("deadline", e.target.value)}
              className={inputClass}
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-2 block text-sm font-medium">
              Description and scope
            </label>
            <textarea
              rows={5}
              value={form.description}
              onChange={(e) => updateField("description", e.target.value)}
              className={inputClass}
              placeholder="Describe the project, requirements, and expected outcome..."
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

        <div className="flex justify-end gap-3 border-t border-border pt-5">
          <Link
            href="/projects"
            className="rounded-lg border border-border px-4 py-2.5 text-sm font-medium hover:bg-[#FAF8FF]"
          >
            Cancel
          </Link>

          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
          >
            {saving ? "Creating..." : "Create project"}
          </button>
        </div>
      </form>
    </div>
  );
}
