
"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { createClient } from "@/lib/supabase/browser";
import {
  Button,
  FormField,
  Input,
  Textarea,
} from "@/components/shared-ui";
import {
  saveGuestRecord,
  type GuestRecord,
} from "@/lib/guest/database";
import { createGuestId } from "@/lib/guest/storage";
import { recordWorkspaceActivity } from "@/lib/activity";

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

export default function NewClientPage() {
  const router = useRouter();

  const [form, setForm] = useState({
    name: "",
    company: "",
    email: "",
    phone: "",
    website: "",
    address: "",
    notes: "",
  });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function updateField(field: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (form.name.trim().length < 2) {
      setError("Client name must contain at least 2 characters.");
      return;
    }

    setSaving(true);

    try {
      let userId: string | null = null;

      if (hasSupabaseConfig()) {
        const supabase = createClient();

        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError && !isMissingSession(authError)) {
          throw authError;
        }

        userId = user?.id ?? null;

        if (userId) {
          const now = new Date().toISOString();

          const { data, error: insertError } = await supabase
            .from("clients")
            .insert({
              user_id: userId,
              name: form.name.trim(),
              company: form.company.trim() || null,
              email: form.email.trim() || null,
              phone: form.phone.trim() || null,
              website: form.website.trim() || null,
              address: form.address.trim() || null,
              notes: form.notes.trim() || null,
            })
            .select("id")
            .single();

          if (insertError) throw insertError;

          void recordWorkspaceActivity({
            entity_type: "client",
            entity_id: data.id,
            action: "created",
            description: `Created client ${form.name.trim()}`,
          });

          router.push(`/clients/${data.id}`);
          router.refresh();
          return;
        }
      }

      // Guest mode: save the client in browser storage.
      const now = new Date().toISOString();

      const guestClient = {
        id: createGuestId(),
        name: form.name.trim(),
        company: form.company.trim() || null,
        email: form.email.trim() || null,
        phone: form.phone.trim() || null,
        website: form.website.trim() || null,
        address: form.address.trim() || null,
        notes: form.notes.trim() || null,
        created_at: now,
        updated_at: now,
      } as GuestRecord<"clients">;

      saveGuestRecord("clients", guestClient);

      void recordWorkspaceActivity({
        entity_type: "client",
        entity_id: guestClient.id,
        action: "created",
        description: `Created client ${form.name.trim()}`,
      });

      router.push(`/clients/${guestClient.id}`);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not create this client.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link
        href="/clients"
        className="inline-flex items-center gap-2 text-sm text-text-secondary hover:text-primary"
      >
        <ArrowLeft size={16} />
        Back to clients
      </Link>

      <div>
        <h1 className="font-heading text-2xl font-bold text-text-main">
          Add a client
        </h1>
        <p className="mt-1 text-sm text-text-secondary">
          Save contact information and keep your client relationships organized.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-6 rounded-xl border border-border bg-white p-6"
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <FormField label="Client name" htmlFor="name" required>
              <Input
                id="name"
                required
                minLength={2}
                maxLength={150}
                value={form.name}
                onChange={(event) =>
                  updateField("name", event.target.value)
                }
                placeholder="e.g. John Smith"
              />
            </FormField>
          </div>

          <FormField label="Company" htmlFor="company">
            <Input
              id="company"
              value={form.company}
              onChange={(event) =>
                updateField("company", event.target.value)
              }
              placeholder="Company name"
            />
          </FormField>

          <FormField label="Email address" htmlFor="email">
            <Input
              id="email"
              type="email"
              value={form.email}
              onChange={(event) =>
                updateField("email", event.target.value)
              }
              placeholder="client@example.com"
            />
          </FormField>

          <FormField label="Phone number" htmlFor="phone">
            <Input
              id="phone"
              type="tel"
              value={form.phone}
              onChange={(event) =>
                updateField("phone", event.target.value)
              }
              placeholder="+1 234 567 890"
            />
          </FormField>

          <FormField label="Website" htmlFor="website">
            <Input
              id="website"
              type="url"
              value={form.website}
              onChange={(event) =>
                updateField("website", event.target.value)
              }
              placeholder="https://example.com"
            />
          </FormField>

          <div className="sm:col-span-2">
            <FormField label="Address" htmlFor="address">
              <Input
                id="address"
                value={form.address}
                onChange={(event) =>
                  updateField("address", event.target.value)
                }
                placeholder="Client's business or billing address"
              />
            </FormField>
          </div>

          <div className="sm:col-span-2">
            <FormField label="Notes" htmlFor="notes">
              <Textarea
                id="notes"
                rows={4}
                value={form.notes}
                onChange={(event) =>
                  updateField("notes", event.target.value)
                }
                placeholder="Preferences, important details, communication history..."
              />
            </FormField>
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
            href="/clients"
            className="inline-flex items-center rounded-lg border border-border px-4 py-2 text-sm font-medium text-text-secondary hover:bg-[#FAF8FF]"
          >
            Cancel
          </Link>

          <Button type="submit" loading={saving}>
            Create client
          </Button>
        </div>
      </form>
    </div>
  );
}
