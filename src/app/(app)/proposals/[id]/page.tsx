"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Printer,
  CheckCircle2,
  FolderPlus,
} from "lucide-react";

import { createClient } from "@/lib/supabase/browser";
import { Button, StatusBadge } from "@/components/shared-ui";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { Json, Tables } from "@/types/database";

const supabase = createClient();

type ProposalRow = Tables<"proposals">;

function getDeliverables(value: Json): string[] {
  if (Array.isArray(value)) {
    return value.filter(
      (item): item is string => typeof item === "string",
    );
  }

  if (typeof value === "string") {
    try {
      const parsed: unknown = JSON.parse(value);

      return Array.isArray(parsed)
        ? parsed.filter(
            (item): item is string => typeof item === "string",
          )
        : [];
    } catch {
      return [];
    }
  }

  return [];
}

function getSnapshotValue(
  snapshot: Json,
  key: string,
): string | null {
  if (
    typeof snapshot !== "object" ||
    snapshot === null ||
    Array.isArray(snapshot)
  ) {
    return null;
  }

  const value = snapshot[key];

  return typeof value === "string" ? value : null;
}

export default function ProposalDetailsPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const proposalId = params.id;

  const [proposal, setProposal] =
    useState<ProposalRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadProposal = useCallback(
    async (isActive: () => boolean = () => true) => {
      setLoading(true);
      setError("");

      const { data, error: fetchError } = await supabase
        .from("proposals")
        .select("*")
        .eq("id", proposalId)
        .single();

      if (!isActive()) return;

      if (fetchError || !data) {
        setProposal(null);
        setError(fetchError?.message || "Proposal not found.");
        setLoading(false);
        return;
      }

      setProposal(data);
      setLoading(false);
    },
    [proposalId],
  );

 useEffect(() => {
  let active = true;

  async function fetchProposal() {
    const { data, error: fetchError } = await supabase
      .from("proposals")
      .select("*")
      .eq("id", proposalId)
      .single();

    if (!active) return;

    if (fetchError || !data) {
      setProposal(null);
      setError(fetchError?.message || "Proposal not found.");
    } else {
      setProposal(data);
      setError("");
    }

    setLoading(false);
  }

  void fetchProposal();

  return () => {
    active = false;
  };
}, [proposalId]);

  async function updateStatus(status: ProposalRow["status"]) {
    if (!proposal || saving) return;

    if (
      status === "accepted" &&
      !window.confirm("Mark this proposal as accepted?")
    ) {
      return;
    }

    if (
      status === "declined" &&
      !window.confirm("Mark this proposal as declined?")
    ) {
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    const { error: updateError } = await supabase
      .from("proposals")
      .update({ status })
      .eq("id", proposalId);

    if (updateError) {
      setError(updateError.message);
      setSaving(false);
      return;
    }

    setSuccess(
      status === "sent"
        ? "Proposal marked as sent. No email was sent."
        : `Proposal marked as ${status}.`,
    );

    await loadProposal();
    setSaving(false);
  }

  async function createProjectFromProposal() {
    if (!proposal || proposal.status !== "accepted" || saving) {
      return;
    }

    if (proposal.project_id) {
      router.push(`/projects/${proposal.project_id}`);
      return;
    }

    const confirmed = window.confirm(
      "Create a new project using this accepted proposal?",
    );

    if (!confirmed) return;

    setSaving(true);
    setError("");
    setSuccess("");

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      setError("Your session has expired. Please sign in again.");
      setSaving(false);
      return;
    }

    const deliverablesText = getDeliverables(
      proposal.deliverables,
    )
      .map((item) => `- ${item}`)
      .join("\n");

    const projectDescription = [
      proposal.overview,
      proposal.scope,
      proposal.requirements
        ? `Client requirements:\n${proposal.requirements}`
        : "",
      proposal.timeline
        ? `Proposed timeline:\n${proposal.timeline}`
        : "",
      deliverablesText
        ? `Deliverables:\n${deliverablesText}`
        : "",
    ]
      .filter(Boolean)
      .join("\n\n");

    const { data: project, error: projectError } =
      await supabase
        .from("projects")
        .insert({
          user_id: user.id,
          client_id: proposal.client_id,
          title: proposal.title,
          description: projectDescription,
          status: "active",
          budget: proposal.pricing ?? 0,
          currency: proposal.currency,
          start_date: null,
          deadline: null,
        })
        .select("id")
        .single();

    if (projectError || !project) {
      setError(
        projectError?.message || "Could not create the project.",
      );
      setSaving(false);
      return;
    }

    const { error: linkError } = await supabase
      .from("proposals")
      .update({ project_id: project.id })
      .eq("id", proposalId);

    if (linkError) {
      // Roll back the new project if linking it to the proposal fails.
      const { error: rollbackError } = await supabase
        .from("projects")
        .delete()
        .eq("id", project.id);

      setError(
        rollbackError
          ? `${linkError.message} The new project could not be removed automatically.`
          : linkError.message,
      );
      setSaving(false);
      return;
    }

    router.push(`/projects/${project.id}`);
    router.refresh();
  }

  if (loading) {
    return (
      <p className="p-10 text-center text-sm text-text-secondary">
        Loading proposal...
      </p>
    );
  }

  if (!proposal) {
    return (
      <div className="space-y-4">
        <p role="alert" className="text-sm text-danger">
          {error || "Proposal not found."}
        </p>
        <Link
          href="/proposals"
          className="text-sm text-primary hover:underline"
        >
          Back to proposals
        </Link>
      </div>
    );
  }

  const businessName =
    getSnapshotValue(proposal.business_snapshot, "business_name") ||
    "Your Business";
  const businessEmail = getSnapshotValue(
    proposal.business_snapshot,
    "email",
  );
  const businessPhone = getSnapshotValue(
    proposal.business_snapshot,
    "phone",
  );
  const businessAddress = getSnapshotValue(
    proposal.business_snapshot,
    "address",
  );
  const businessWebsite = getSnapshotValue(
    proposal.business_snapshot,
    "website",
  );
  const businessCity = getSnapshotValue(
    proposal.business_snapshot,
    "city",
  );
  const businessCountry = getSnapshotValue(
    proposal.business_snapshot,
    "country",
  );

  const clientName =
    getSnapshotValue(proposal.client_snapshot, "name") || "Client";
  const clientCompany = getSnapshotValue(
    proposal.client_snapshot,
    "company",
  );
  const clientEmail = getSnapshotValue(
    proposal.client_snapshot,
    "email",
  );
  const clientPhone = getSnapshotValue(
    proposal.client_snapshot,
    "phone",
  );
  const clientAddress = getSnapshotValue(
    proposal.client_snapshot,
    "address",
  );

  const deliverables = getDeliverables(proposal.deliverables);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/proposals"
          className="inline-flex items-center gap-2 text-sm text-text-secondary hover:text-primary"
        >
          <ArrowLeft size={16} />
          Back to proposals
        </Link>

        <Button
          variant="outline"
          onClick={() => window.print()}
          leftIcon={<Printer size={16} />}
        >
          Print
        </Button>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold text-text-main">
            {proposal.title}
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            {proposal.proposal_number} · Created{" "}
            {formatDate(proposal.created_at)}
          </p>
        </div>

        <StatusBadge status={proposal.status} />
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

      <section className="rounded-xl border border-border bg-white p-6 print:border-0">
        <div className="flex flex-col justify-between gap-6 border-b border-border pb-7 sm:flex-row">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-text-main">
              {businessName}
            </h2>

            <div className="mt-2 space-y-1 text-xs leading-5 text-text-secondary">
              {businessEmail && <p>{businessEmail}</p>}
              {businessPhone && <p>{businessPhone}</p>}
              {businessAddress && <p>{businessAddress}</p>}
              {businessWebsite && <p>{businessWebsite}</p>}
              {(businessCity || businessCountry) && (
                <p>
                  {[businessCity, businessCountry]
                    .filter(Boolean)
                    .join(", ")}
                </p>
              )}
            </div>
          </div>

          <div className="sm:text-right">
            <p className="text-3xl font-semibold tracking-tight text-primary">
              PROPOSAL
            </p>
            <p className="mt-2 text-sm font-medium text-text-main">
              #{proposal.proposal_number}
            </p>
            {proposal.valid_until && (
              <p className="mt-1 text-xs text-text-secondary">
                Valid until {formatDate(proposal.valid_until)}
              </p>
            )}
          </div>
        </div>

        <div className="mt-7 grid gap-6 sm:grid-cols-2">
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-text-secondary">
              Prepared for
            </p>
            <p className="font-semibold text-text-main">
              {clientName}
            </p>
            {clientCompany && (
              <p className="text-sm text-text-secondary">
                {clientCompany}
              </p>
            )}
            {clientEmail && (
              <p className="text-sm text-text-secondary">
                {clientEmail}
              </p>
            )}
            {clientPhone && (
              <p className="text-sm text-text-secondary">
                {clientPhone}
              </p>
            )}
            {clientAddress && (
              <p className="whitespace-pre-line text-sm text-text-secondary">
                {clientAddress}
              </p>
            )}
          </div>

          <div className="sm:text-right">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-text-secondary">
              Proposal details
            </p>
            <p className="text-sm text-text-secondary">
              Created: {formatDate(proposal.created_at)}
            </p>
            <p className="text-sm text-text-secondary">
              Status: {proposal.status.replace("_", " ")}
            </p>
          </div>
        </div>

        <div className="mt-8 border-t border-border pt-7">
          <h2 className="text-lg font-semibold text-text-main">
            Project overview
          </h2>
          <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-text-secondary">
            {proposal.overview || "No overview provided."}
          </p>
        </div>

        {proposal.requirements && (
          <div className="mt-8">
            <h2 className="text-lg font-semibold text-text-main">
              Client requirements
            </h2>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-text-secondary">
              {proposal.requirements}
            </p>
          </div>
        )}

        <div className="mt-8">
          <h2 className="text-lg font-semibold text-text-main">
            Scope of work
          </h2>
          <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-text-secondary">
            {proposal.scope || "No scope provided."}
          </p>
        </div>

        {deliverables.length > 0 && (
          <div className="mt-8">
            <h2 className="text-lg font-semibold text-text-main">
              Deliverables
            </h2>
            <ul className="mt-3 space-y-2">
              {deliverables.map((item, index) => (
                <li
                  key={`${index}-${item}`}
                  className="flex items-start gap-3 text-sm text-text-secondary"
                >
                  <CheckCircle2
                    size={17}
                    className="mt-0.5 shrink-0 text-primary"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {proposal.timeline && (
          <div className="mt-8">
            <h2 className="text-lg font-semibold text-text-main">
              Timeline
            </h2>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-text-secondary">
              {proposal.timeline}
            </p>
          </div>
        )}

        <div className="mt-8 border-t border-border pt-6">
          <div className="ml-auto max-w-sm">
            <p className="text-sm text-text-secondary">
              Proposed investment
            </p>
            <p className="mt-2 text-2xl font-bold text-text-main">
              {proposal.pricing === null
                ? "To be discussed"
                : formatCurrency(
                    Number(proposal.pricing),
                    proposal.currency,
                  )}
            </p>
          </div>
        </div>

        {proposal.terms && (
          <div className="mt-8 border-t border-border pt-6">
            <h2 className="text-sm font-semibold text-text-main">
              Terms and conditions
            </h2>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-text-secondary">
              {proposal.terms}
            </p>
          </div>
        )}

        {proposal.notes && (
          <div className="mt-8 border-t border-border pt-6">
            <h2 className="text-sm font-semibold text-text-main">
              Notes
            </h2>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-text-secondary">
              {proposal.notes}
            </p>
          </div>
        )}
      </section>

      <section className="rounded-xl border border-border bg-white p-6 print:hidden">
        <h2 className="font-semibold text-text-main">
          Proposal actions
        </h2>
        <p className="mt-1 text-sm text-text-secondary">
          Update the proposal&apos;s status as you communicate with your
          client. These actions do not send emails or create payments.
        </p>

        <div className="mt-5 flex flex-wrap gap-3">
          {proposal.status === "draft" && (
            <Button
              onClick={() => updateStatus("sent")}
              loading={saving}
              disabled={saving}
            >
              Mark as sent
            </Button>
          )}

          {(proposal.status === "draft" ||
            proposal.status === "sent") && (
            <>
              <Button
                onClick={() => updateStatus("accepted")}
                loading={saving}
                disabled={saving}
              >
                Mark as accepted
              </Button>

              <Button
                variant="outline"
                onClick={() => updateStatus("declined")}
                loading={saving}
                disabled={saving}
              >
                Mark as declined
              </Button>
            </>
          )}

          {proposal.status === "accepted" &&
            (proposal.project_id ? (
              <Link
                href={`/projects/${proposal.project_id}`}
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover"
              >
                View linked project
              </Link>
            ) : (
              <Button
                onClick={createProjectFromProposal}
                loading={saving}
                disabled={saving}
                leftIcon={<FolderPlus size={16} />}
              >
                Create project
              </Button>
            ))}
        </div>
      </section>
    </div>
  );
}