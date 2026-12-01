"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/browser";
import { isMissingAuthSession } from "@/lib/supabase/auth-errors";
import { getGuestRecord, saveGuestRecord, type GuestRecord } from "@/lib/guest/database";
import { recordWorkspaceActivity } from "@/lib/activity";
import { Button, FormField, Input, Textarea } from "@/components/shared-ui";
import type { Tables } from "@/types/database";

type Proposal = GuestRecord<"proposals">;
type Row = Tables<"proposals">;
const configured = () => Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);

export default function EditProposalPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [title, setTitle] = useState("");
  const [overview, setOverview] = useState("");
  const [requirements, setRequirements] = useState("");
  const [scope, setScope] = useState("");
  const [deliverables, setDeliverables] = useState("");
  const [timeline, setTimeline] = useState("");
  const [pricing, setPricing] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [validUntil, setValidUntil] = useState("");
  const [terms, setTerms] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        let row: Proposal | Row | null = null;
        if (configured()) {
          const supabase = createClient();
          const { data: { user }, error: authError } = await supabase.auth.getUser();
          if (authError && !isMissingAuthSession(authError)) throw new Error(authError.message);
          if (user) {
            // Registered workspaces never fall back to browser guest data.
            const { data, error: queryError } = await supabase.from("proposals").select("*").eq("id", id).single();
            if (queryError || !data) throw new Error("Proposal not found.");
            row = data;
          } else {
            row = getGuestRecord("proposals", id);
          }
        } else {
          row = getGuestRecord("proposals", id);
        }
        if (!row) throw new Error("Proposal not found.");
        if (!active) return;
        setProposal(row as Proposal); setTitle(row.title); setOverview(row.overview); setRequirements(row.requirements ?? ""); setScope(row.scope);
        setDeliverables(Array.isArray(row.deliverables) ? row.deliverables.filter((x): x is string => typeof x === "string").join("\n") : "");
        setTimeline(row.timeline ?? ""); setPricing(row.pricing == null ? "" : String(row.pricing)); setCurrency(row.currency); setValidUntil(row.valid_until ?? ""); setTerms(row.terms ?? ""); setNotes(row.notes ?? "");
      } catch (e) { if (active) setError(e instanceof Error ? e.message : "Could not load proposal."); }
      finally { if (active) setLoading(false); }
    }
    void load(); return () => { active = false; };
  }, [id]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!proposal || saving) return;
    const price = pricing.trim() ? Number(pricing) : null;
    if (price !== null && (!Number.isFinite(price) || price < 0)) { setError("Enter a valid non-negative price."); return; }
    if (!/^[A-Z]{3}$/.test(currency.trim().toUpperCase())) { setError("Currency must be a 3-letter code, such as USD."); return; }
    setSaving(true); setError("");
    const patch = { title: title.trim(), overview: overview.trim(), requirements: requirements.trim() || null, scope: scope.trim(), deliverables: deliverables.split("\n").map((x) => x.trim()).filter(Boolean), timeline: timeline.trim() || null, pricing: price, currency: currency.trim().toUpperCase(), valid_until: validUntil || null, terms: terms.trim() || null, notes: notes.trim() || null, updated_at: new Date().toISOString() };
    try {
      let saved = false;
      if (configured()) {
        const supabase = createClient();
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError && !isMissingAuthSession(authError)) throw new Error(authError.message);
        if (user) {
          const { data, error: updateError } = await supabase.from("proposals").update(patch).eq("id", id).select("id").maybeSingle();
          if (updateError) throw new Error(updateError.message);
          if (!data) throw new Error("Proposal not found in this account.");
          saved = true;
        }
      }
      if (!saved) saveGuestRecord("proposals", { ...proposal, ...patch });
      void recordWorkspaceActivity({ entity_type: "proposal", entity_id: id, action: "updated", description: `Updated proposal ${proposal.proposal_number}` });
      router.push(`/proposals/${id}`);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save proposal."); setSaving(false); }
  }

  if (loading) return <div className="mx-auto max-w-3xl py-10 text-sm text-text-secondary">Loading proposal…</div>;
  if (!proposal) return <div className="mx-auto max-w-3xl"><p className="text-sm text-red-600">{error || "Proposal not found."}</p><Link className="mt-4 inline-block text-primary" href="/proposals">Back to proposals</Link></div>;
  return <div className="mx-auto max-w-3xl space-y-6">
    <Link href={`/proposals/${id}`} className="inline-flex items-center gap-2 text-sm text-text-secondary hover:text-text-main"><ArrowLeft size={16}/>Back to proposal</Link>
    <div><h1 className="text-2xl font-bold text-text-main">Edit proposal</h1><p className="mt-1 text-sm text-text-secondary">Update proposal {proposal.proposal_number}.</p></div>
    <form onSubmit={save} className="space-y-5 rounded-xl border border-border bg-white p-6">
      <FormField label="Title" htmlFor="title"><Input id="title" required value={title} onChange={(e) => setTitle(e.target.value)} /></FormField>
      <FormField label="Overview" htmlFor="overview"><Textarea id="overview" value={overview} onChange={(e) => setOverview(e.target.value)} rows={3}/></FormField>
      <FormField label="Client requirements" htmlFor="requirements"><Textarea id="requirements" value={requirements} onChange={(e) => setRequirements(e.target.value)} rows={3}/></FormField>
      <FormField label="Scope of work" htmlFor="scope"><Textarea id="scope" required value={scope} onChange={(e) => setScope(e.target.value)} rows={4}/></FormField>
      <FormField label="Deliverables (one per line)" htmlFor="deliverables"><Textarea id="deliverables" value={deliverables} onChange={(e) => setDeliverables(e.target.value)} rows={4}/></FormField>
      <FormField label="Timeline" htmlFor="timeline"><Textarea id="timeline" value={timeline} onChange={(e) => setTimeline(e.target.value)} rows={2}/></FormField>
      <div className="grid gap-4 sm:grid-cols-3"><FormField label="Price" htmlFor="pricing"><Input id="pricing" type="number" min="0" step="0.01" value={pricing} onChange={(e) => setPricing(e.target.value)} placeholder="To be discussed"/></FormField><FormField label="Currency" htmlFor="currency"><Input id="currency" required maxLength={3} value={currency} onChange={(e) => setCurrency(e.target.value.toUpperCase())}/></FormField><FormField label="Valid until" htmlFor="valid-until"><Input id="valid-until" type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)}/></FormField></div>
      <FormField label="Terms" htmlFor="terms"><Textarea id="terms" value={terms} onChange={(e) => setTerms(e.target.value)} rows={3}/></FormField>
      <FormField label="Internal notes" htmlFor="notes"><Textarea id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={3}/></FormField>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <div className="flex justify-end gap-3"><Button type="button" variant="outline" onClick={() => router.push(`/proposals/${id}`)}>Cancel</Button><Button type="submit" loading={saving} disabled={saving}>Save changes</Button></div>
    </form>
  </div>;
}
