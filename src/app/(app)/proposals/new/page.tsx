"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Plus, X } from "lucide-react";

import { createClient } from "@/lib/supabase/browser";
import { recordWorkspaceActivity } from "@/lib/activity";
import {
  getGuestRecords,
  saveGuestRecord,
} from "@/lib/guest/database";

import {
  createGuestId,
} from "@/lib/guest/storage";
import {
  Button,
  FormField,
  Input,
  Textarea,
} from "@/components/shared-ui";
import {
  ClientPicker,
  ProjectPicker,
  type RecordOption,
  type ProjectOption,
} from "@/components/record-forms";
import type { Tables } from "@/types/database";

type ClientRow = Pick<
  Tables<"clients">,
  | "id"
  | "name"
  | "company"
  | "email"
  | "phone"
  | "address"
  | "website"
>;

type ProjectRow = Pick<
  Tables<"projects">,
  "id" | "title" | "client_id"
>;

type BusinessSettings = Pick<
  Tables<"business_settings">,
  | "business_name"
  | "email"
  | "phone"
  | "website"
  | "address"
  | "city"
  | "country"
  | "tax_number"
  | "default_currency"
  | "proposal_prefix"
>;

function hasSupabaseConfig() {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
}

function getToday() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function createProposalNumber(
  prefix: string,
  lastNumber: string | null,
) {
  const year = new Date().getFullYear();
  const pattern = new RegExp(
    `^${escapeRegExp(prefix)}-${year}-(\\d+)$`,
  );
  const match = lastNumber?.match(pattern);
  const nextNumber = match ? Number(match[1]) + 1 : 1;

  return `${prefix}-${year}-${String(nextNumber).padStart(4, "0")}`;
}

export default function NewProposalPage() {
  const router = useRouter();

  const [clients, setClients] = useState<ClientRow[]>([]);
  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [business, setBusiness] =
    useState<BusinessSettings | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [clientId, setClientId] = useState("");
  const [projectId, setProjectId] = useState("");

  const [proposalNumber, setProposalNumber] = useState("");
  const [title, setTitle] = useState("");
  const [overview, setOverview] = useState("");
  const [requirements, setRequirements] = useState("");
  const [scope, setScope] = useState("");
  const [deliverables, setDeliverables] = useState<string[]>([""]);
  const [timeline, setTimeline] = useState("");
  const [pricing, setPricing] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [validUntil, setValidUntil] = useState("");
  const [terms, setTerms] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    let active = true;

    async function loadFormData() {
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

          if (authError || !user) {
            useGuestStorage = true;
          } else {
            const [
              { data: clientData, error: clientError },
              { data: projectData, error: projectError },
              { data: settingsData, error: settingsError },
            ] = await Promise.all([
              supabase
                .from("clients")
                .select(
                  "id, name, company, email, phone, address, website",
                )
                .order("name"),

              supabase
                .from("projects")
                .select("id, title, client_id")
                .order("created_at", { ascending: false }),

              supabase
                .from("business_settings")
                .select(
                  "business_name, email, phone, website, address, city, country, tax_number, default_currency, proposal_prefix",
                )
                .maybeSingle(),
            ]);

            if (!active) return;

            if (clientError || projectError || settingsError) {
              setError(
                clientError?.message ||
                  projectError?.message ||
                  settingsError?.message ||
                  "Could not load proposal information.",
              );
              setLoading(false);
              return;
            }

            const loadedClients = clientData ?? [];
            const loadedProjects = projectData ?? [];
            const settings = settingsData;

            setClients(loadedClients);
            setProjects(loadedProjects);
            setBusiness(settings);

            if (settings?.default_currency) {
              setCurrency(settings.default_currency);
            }

            const prefix = settings?.proposal_prefix || "PROP";
            const year = new Date().getFullYear();

            const { data: lastProposal, error: numberError } =
              await supabase
                .from("proposals")
                .select("proposal_number")
                .like("proposal_number", `${prefix}-${year}-%`)
                .order("created_at", { ascending: false })
                .limit(1)
                .maybeSingle();

            if (!active) return;

            if (numberError) {
              setError(numberError.message);
            } else {
              setProposalNumber(
                createProposalNumber(
                  prefix,
                  lastProposal?.proposal_number ?? null,
                ),
              );
            }

            setLoading(false);
            return;
          }
        }

        if (useGuestStorage) {
          const guestClients = getGuestRecords("clients");
          const guestProjects = getGuestRecords("projects");
          const guestSettings =
            getGuestRecords("business_settings")[0] ?? null;
          const guestProposals = getGuestRecords("proposals");

          if (!active) return;

          setClients(
            guestClients.map((client) => ({
              id: client.id,
              name: client.name,
              company: client.company,
              email: client.email,
              phone: client.phone,
              address: client.address,
              website: client.website,
            })),
          );

          setProjects(
            guestProjects.map((project) => ({
              id: project.id,
              title: project.title,
              client_id: project.client_id,
            })),
          );

          if (guestSettings) {
            const settings: BusinessSettings = {
              business_name: guestSettings.business_name,
              email: guestSettings.email,
              phone: guestSettings.phone,
              website: guestSettings.website,
              address: guestSettings.address,
              city: guestSettings.city,
              country: guestSettings.country,
              tax_number: guestSettings.tax_number,
              default_currency: guestSettings.default_currency,
              proposal_prefix: guestSettings.proposal_prefix,
            };

            setBusiness(settings);

            if (settings.default_currency) {
              setCurrency(settings.default_currency);
            }
          }

          const prefix = guestSettings?.proposal_prefix || "PROP";
          const year = new Date().getFullYear();

          const lastProposal = guestProposals
            .filter((proposal) =>
              proposal.proposal_number.startsWith(`${prefix}-${year}-`),
            )
            .sort(
              (a, b) =>
                new Date(b.created_at).getTime() -
                new Date(a.created_at).getTime(),
            )[0];

          setProposalNumber(
            createProposalNumber(
              prefix,
              lastProposal?.proposal_number ?? null,
            ),
          );
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Could not load proposal information.",
          );
        }
      }

      if (active) setLoading(false);
    }

    void loadFormData();

    return () => {
      active = false;
    };
  }, []);

  const selectedClient = clients.find(
    (client) => client.id === clientId,
  );

  const availableProjects = projects.filter(
    (project) =>
      !project.client_id || project.client_id === clientId,
  );

  function updateDeliverable(index: number, value: string) {
    setDeliverables((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index ? value : item,
      ),
    );
  }

  function addDeliverable() {
    setDeliverables((current) => [...current, ""]);
  }

  function removeDeliverable(index: number) {
    setDeliverables((current) =>
      current.length === 1
        ? [""]
        : current.filter((_, itemIndex) => itemIndex !== index),
    );
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    setError("");

    if (!selectedClient) {
      setError("Please select a client.");
      return;
    }

    if (title.trim().length < 2) {
      setError("Proposal title must contain at least 2 characters.");
      return;
    }

    if (!proposalNumber.trim()) {
      setError("Proposal number is required.");
      return;
    }

    if (!overview.trim()) {
      setError("Please add an overview for this proposal.");
      return;
    }

    if (!scope.trim()) {
      setError("Please describe the proposed scope of work.");
      return;
    }

    if (!/^[A-Z]{3}$/.test(currency)) {
      setError("Currency must be a three-letter code, such as USD.");
      return;
    }

    const pricingValue =
      pricing.trim() === "" ? null : Number(pricing);

    if (
      pricingValue !== null &&
      (!Number.isFinite(pricingValue) || pricingValue < 0)
    ) {
      setError("Enter a valid non-negative price.");
      return;
    }

    if (validUntil && validUntil < getToday()) {
      setError("The validity date cannot be in the past.");
      return;
    }

    const cleanDeliverables = deliverables
      .map((item) => item.trim())
      .filter(Boolean);

    setSaving(true);

    const businessSnapshot = {
      business_name: business?.business_name || "",
      email: business?.email || null,
      phone: business?.phone || null,
      website: business?.website || null,
      address: business?.address || null,
      city: business?.city || null,
      country: business?.country || null,
      tax_number: business?.tax_number || null,
    };

    const clientSnapshot = {
      name: selectedClient.name,
      company: selectedClient.company,
      email: selectedClient.email,
      phone: selectedClient.phone,
      address: selectedClient.address,
      website: selectedClient.website,
    };

    try {
      let useGuestStorage = !hasSupabaseConfig();
      let supabase:
        | ReturnType<typeof createClient>
        | null = null;
      let userId: string | null = null;

      if (!useGuestStorage) {
        supabase = createClient();

        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError || !user) {
          useGuestStorage = true;
        } else {
          userId = user.id;
        }
      }

      if (useGuestStorage) {
        const now = new Date().toISOString();

        const proposalId = createGuestId();

        saveGuestRecord("proposals", {
          id: proposalId,
          client_id: clientId,
          project_id: projectId || null,
          proposal_number: proposalNumber.trim(),
          status: "draft",
          title: title.trim(),
          overview: overview.trim(),
          requirements: requirements.trim() || null,
          scope: scope.trim(),
          deliverables: cleanDeliverables,
          timeline: timeline.trim() || null,
          pricing: pricingValue,
          currency,
          valid_until: validUntil || null,
          terms: terms.trim() || null,
          notes: notes.trim() || null,
          business_snapshot: businessSnapshot,
          client_snapshot: clientSnapshot,
          created_at: now,
          updated_at: now,
        });

        void recordWorkspaceActivity({ entity_type: "proposal", entity_id: proposalId, action: "created", description: `Created proposal ${title.trim()}` });

        router.push(`/proposals/${proposalId}`);
        router.refresh();
        return;
      }

      if (!supabase || !userId) {
        throw new Error("Could not establish your account session.");
      }

      const { data: proposal, error: insertError } = await supabase
        .from("proposals")
        .insert({
          user_id: userId,
          client_id: clientId,
          project_id: projectId || null,
          proposal_number: proposalNumber.trim(),
          status: "draft",
          title: title.trim(),
          overview: overview.trim(),
          requirements: requirements.trim() || null,
          scope: scope.trim(),
          deliverables: cleanDeliverables,
          timeline: timeline.trim() || null,
          pricing: pricingValue,
          currency,
          valid_until: validUntil || null,
          terms: terms.trim() || null,
          notes: notes.trim() || null,
          business_snapshot: businessSnapshot,
          client_snapshot: clientSnapshot,
        })
        .select("id")
        .single();

      if (insertError || !proposal) {
        throw new Error(
          insertError?.message || "Could not create the proposal.",
        );
      }

      void recordWorkspaceActivity({ entity_type: "proposal", entity_id: proposal.id, action: "created", description: `Created proposal ${title.trim()}` });

      router.push(`/proposals/${proposal.id}`);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not create the proposal.",
      );
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <p className="p-10 text-center text-sm text-text-secondary">
        Loading proposal form...
      </p>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link
        href="/proposals"
        className="inline-flex items-center gap-2 text-sm text-text-secondary hover:text-primary"
      >
        <ArrowLeft size={16} />
        Back to proposals
      </Link>

      <div>
        <h1 className="font-heading text-2xl font-bold text-text-main">
          Create proposal
        </h1>
        <p className="mt-1 text-sm text-text-secondary">
          Prepare a clear offer outlining the work, deliverables,
          timeline, and price.
        </p>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-lg bg-red-50 p-3 text-sm text-danger"
        >
          {error}
        </p>
      )}

      {clients.length === 0 ? (
        <div className="rounded-xl border border-border bg-white p-8 text-center">
          <h2 className="font-semibold text-text-main">
            Add a client first
          </h2>
          <p className="mt-2 text-sm text-text-secondary">
            A proposal must be connected to one of your clients.
          </p>
          <Link
            href="/clients/new"
            className="mt-4 inline-flex rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover"
          >
            Add a client
          </Link>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="space-y-7 rounded-xl border border-border bg-white p-6"
        >
          <section className="space-y-5">
            <h2 className="font-semibold text-text-main">
              Proposal information
            </h2>

            <div className="grid gap-5 sm:grid-cols-2">
              <ClientPicker
                clients={clients satisfies RecordOption[]}
                value={clientId}
                onChange={(value) => {
                  setClientId(value);
                  setProjectId("");
                }}
              />

              <ProjectPicker
                projects={availableProjects satisfies ProjectOption[]}
                value={projectId}
                onChange={setProjectId}
              />

              <FormField
                label="Proposal number"
                htmlFor="proposal_number"
                required
              >
                <Input
                  id="proposal_number"
                  required
                  value={proposalNumber}
                  onChange={(event) =>
                    setProposalNumber(event.target.value)
                  }
                />
              </FormField>

              <FormField
                label="Currency"
                htmlFor="currency"
                required
              >
                <Input
                  id="currency"
                  required
                  maxLength={3}
                  value={currency}
                  onChange={(event) =>
                    setCurrency(event.target.value.toUpperCase())
                  }
                />
              </FormField>

              <div className="sm:col-span-2">
                <FormField
                  label="Proposal title"
                  htmlFor="title"
                  required
                >
                  <Input
                    id="title"
                    required
                    maxLength={200}
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    placeholder="e.g. Website design and development"
                  />
                </FormField>
              </div>

              <FormField
                label="Valid until"
                htmlFor="valid_until"
                hint="Optional deadline for accepting this proposal."
              >
                <Input
                  id="valid_until"
                  type="date"
                  min={getToday()}
                  value={validUntil}
                  onChange={(event) =>
                    setValidUntil(event.target.value)
                  }
                />
              </FormField>

              <FormField label="Proposed price" htmlFor="pricing">
                <Input
                  id="pricing"
                  type="number"
                  min="0"
                  step="0.01"
                  value={pricing}
                  onChange={(event) => setPricing(event.target.value)}
                  placeholder="Leave blank if not yet decided"
                />
              </FormField>
            </div>
          </section>

          <div className="border-t border-border" />

          <section className="space-y-5">
            <h2 className="font-semibold text-text-main">
              Proposal content
            </h2>

            <FormField
              label="Overview"
              htmlFor="overview"
              required
              hint="Briefly explain the client's situation and your proposed solution."
            >
              <Textarea
                id="overview"
                rows={4}
                required
                value={overview}
                onChange={(event) => setOverview(event.target.value)}
                placeholder="Introduce the project and explain what you propose to achieve..."
              />
            </FormField>

            <FormField label="Requirements" htmlFor="requirements">
              <Textarea
                id="requirements"
                rows={4}
                value={requirements}
                onChange={(event) =>
                  setRequirements(event.target.value)
                }
                placeholder="What has the client requested? What are their needs?"
              />
            </FormField>

            <FormField
              label="Scope of work"
              htmlFor="scope"
              required
              hint="Clearly describe what is included in the proposed work."
            >
              <Textarea
                id="scope"
                rows={5}
                required
                value={scope}
                onChange={(event) => setScope(event.target.value)}
                placeholder="Describe the work, stages, and responsibilities..."
              />
            </FormField>

            <div className="space-y-3">
              <div>
                <h3 className="text-sm font-medium text-text-main">
                  Deliverables
                </h3>
                <p className="mt-1 text-xs text-text-secondary">
                  List the specific items or outcomes the client will receive.
                </p>
              </div>

              {deliverables.map((item, index) => (
                <div
                  key={index}
                  className="flex items-center gap-2"
                >
                  <Input
                    value={item}
                    onChange={(event) =>
                      updateDeliverable(index, event.target.value)
                    }
                    placeholder={`Deliverable ${index + 1}`}
                    aria-label={`Deliverable ${index + 1}`}
                  />
                  <button
                    type="button"
                    onClick={() => removeDeliverable(index)}
                    aria-label={`Remove deliverable ${index + 1}`}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-text-secondary hover:bg-red-50 hover:text-danger"
                  >
                    <X size={17} />
                  </button>
                </div>
              ))}

              <button
                type="button"
                onClick={addDeliverable}
                className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:opacity-75"
              >
                <Plus size={16} />
                Add deliverable
              </button>
            </div>

            <FormField label="Timeline" htmlFor="timeline">
              <Textarea
                id="timeline"
                rows={3}
                value={timeline}
                onChange={(event) => setTimeline(event.target.value)}
                placeholder="e.g. Week 1: Planning, Week 2: Design, Week 3: Development..."
              />
            </FormField>
          </section>

          <div className="border-t border-border" />

          <section className="space-y-5">
            <h2 className="font-semibold text-text-main">
              Terms and notes
            </h2>

            <FormField
              label="Terms and conditions"
              htmlFor="terms"
            >
              <Textarea
                id="terms"
                rows={4}
                value={terms}
                onChange={(event) => setTerms(event.target.value)}
                placeholder="Payment terms, revision limits, ownership, cancellation conditions..."
              />
            </FormField>

            <FormField label="Internal notes" htmlFor="notes">
              <Textarea
                id="notes"
                rows={3}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Private notes for your own reference..."
              />
            </FormField>
          </section>

          <div className="flex justify-end gap-3 border-t border-border pt-5">
            <Link
              href="/proposals"
              className="inline-flex items-center rounded-lg border border-border px-4 py-2 text-sm font-medium text-text-secondary hover:bg-[#FAF9FD]"
            >
              Cancel
            </Link>

            <Button type="submit" loading={saving}>
              Save proposal draft
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
