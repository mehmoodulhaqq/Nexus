"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { createClient } from "@/lib/supabase/browser";
import { isMissingAuthSession } from "@/lib/supabase/auth-errors";
import { getGuestRecord, getGuestRecords, replaceGuestRecords, saveGuestRecord, type GuestRecord } from "@/lib/guest/database";
import { recordWorkspaceActivity } from "@/lib/activity";
import { calculateInvoiceTotals, calculatePaymentStatus } from "@/lib/calculations";
import { InvoiceLineItemEditor, type InvoiceLineItemDraft } from "@/components/record-forms";
import { Button, FormField, Input, Select, Textarea } from "@/components/shared-ui";
import type { Tables } from "@/types/database";

type Invoice = GuestRecord<"invoices">;
type Item = Pick<Tables<"invoice_items">, "id" | "description" | "quantity" | "rate" | "amount" | "position" | "created_at">;

function hasSupabaseConfig() {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
}

export default function EditInvoicePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [items, setItems] = useState<InvoiceLineItemDraft[]>([]);
  const [originalItems, setOriginalItems] = useState<Item[]>([]);
  const [issueDate, setIssueDate] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [discountType, setDiscountType] = useState<"none" | "fixed" | "percent">("none");
  const [discountValue, setDiscountValue] = useState("0");
  const [taxRate, setTaxRate] = useState("0");
  const [paymentTerms, setPaymentTerms] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const loadInvoice = useCallback(async () => {
    try {
      if (hasSupabaseConfig()) {
        const supabase = createClient();
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError && !isMissingAuthSession(authError)) throw authError;
        if (user) {
          const [{ data: invoiceData, error: invoiceError }, { data: itemData, error: itemError }] = await Promise.all([
            supabase.from("invoices").select("*").eq("id", id).single(),
            supabase.from("invoice_items").select("id, description, quantity, rate, amount, position, created_at").eq("invoice_id", id).order("position"),
          ]);
          if (invoiceError || !invoiceData) throw new Error(invoiceError?.message ?? "Invoice not found.");
          if (itemError) throw itemError;
          setInvoice(invoiceData);
          const loadedItems = itemData ?? [];
          setOriginalItems(loadedItems);
          setItems(loadedItems.map((item) => ({ id: item.id, description: item.description, quantity: Number(item.quantity), rate: Number(item.rate) })));
          setIssueDate(invoiceData.issue_date);
          setDueDate(invoiceData.due_date);
          setDiscountType(invoiceData.discount_type ?? "none");
          setDiscountValue(String(invoiceData.discount_value));
          setTaxRate(String(invoiceData.tax_rate));
          setPaymentTerms(invoiceData.payment_terms ?? "");
          setNotes(invoiceData.notes ?? "");
          return;
        }
      }

      const guestInvoice = getGuestRecord("invoices", id);
      if (!guestInvoice) throw new Error("Invoice not found.");
      const guestItems = getGuestRecords("invoice_items")
        .filter((item) => item.invoice_id === id)
        .sort((a, b) => a.position - b.position);
      setOriginalItems(guestItems);
      setInvoice(guestInvoice);
      setItems(guestItems.map((item) => ({ id: item.id, description: item.description, quantity: Number(item.quantity), rate: Number(item.rate) })));
      setIssueDate(guestInvoice.issue_date);
      setDueDate(guestInvoice.due_date);
      setDiscountType(guestInvoice.discount_type ?? "none");
      setDiscountValue(String(guestInvoice.discount_value));
      setTaxRate(String(guestInvoice.tax_rate));
      setPaymentTerms(guestInvoice.payment_terms ?? "");
      setNotes(guestInvoice.notes ?? "");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load this invoice.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void Promise.resolve().then(() => loadInvoice());
  }, [loadInvoice]);

  async function saveInvoice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!invoice) return;
    setError("");

    if (!issueDate || !dueDate || dueDate < issueDate) {
      setError("The due date must be the same as or later than the issue date.");
      return;
    }
    if (!items.length || items.some((item) => !item.description.trim())) {
      setError("Add at least one line item and describe each item.");
      return;
    }
    if (items.some((item) => item.description.trim().length > 500)) {
      setError("Line item descriptions must be 500 characters or fewer.");
      return;
    }

    let totals;
    try {
      totals = calculateInvoiceTotals({
        items: items.map((item) => ({ quantity: Number(item.quantity), unit_price: Number(item.rate) })),
        discount_type: discountType === "none" ? null : discountType,
        discount_value: Number(discountType === "none" ? 0 : discountValue),
        tax_rate: Number(taxRate),
      });
    } catch (calculationError) {
      setError(calculationError instanceof Error ? calculationError.message : "Check the invoice amounts.");
      return;
    }
    if (Number(invoice.amount_paid) > totals.total_amount) {
      setError("The updated total cannot be lower than payments already recorded.");
      return;
    }

    setSaving(true);
    const now = new Date().toISOString();
    const paymentStatus = calculatePaymentStatus(totals.total_amount, Number(invoice.amount_paid));
    const updatedInvoice = {
      ...invoice,
      issue_date: issueDate,
      due_date: dueDate,
      subtotal: totals.subtotal,
      discount_type: discountType === "none" ? null : discountType,
      discount_value: discountType === "none" ? 0 : Number(discountValue),
      discount_amount: totals.discount_amount,
      tax_rate: Number(taxRate),
      tax_amount: totals.tax_amount,
      total: totals.total_amount,
      status: invoice.status === "draft"
        ? "draft" as const
        : paymentStatus === "unpaid" ? "sent" as const : paymentStatus,
      payment_terms: paymentTerms.trim() || null,
      notes: notes.trim() || null,
      updated_at: now,
    };

    try {
      let savedToSupabase = false;
      if (hasSupabaseConfig()) {
        const supabase = createClient();
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError && !isMissingAuthSession(authError)) throw authError;
        if (user) {
          const { error: invoiceError } = await supabase.from("invoices").update({
            issue_date: updatedInvoice.issue_date,
            due_date: updatedInvoice.due_date,
            subtotal: updatedInvoice.subtotal,
            discount_type: updatedInvoice.discount_type,
            discount_value: updatedInvoice.discount_value,
            discount_amount: updatedInvoice.discount_amount,
            tax_rate: updatedInvoice.tax_rate,
            tax_amount: updatedInvoice.tax_amount,
            total: updatedInvoice.total,
            status: updatedInvoice.status,
            payment_terms: updatedInvoice.payment_terms,
            notes: updatedInvoice.notes,
            updated_at: updatedInvoice.updated_at,
          }).eq("id", id);
          if (invoiceError) throw invoiceError;

          const { error: removeItemsError } = await supabase.from("invoice_items").delete().eq("invoice_id", id);
          if (removeItemsError) {
            await supabase.from("invoices").update({
              issue_date: invoice.issue_date,
              due_date: invoice.due_date,
              subtotal: invoice.subtotal,
              discount_type: invoice.discount_type,
              discount_value: invoice.discount_value,
              discount_amount: invoice.discount_amount,
              tax_rate: invoice.tax_rate,
              tax_amount: invoice.tax_amount,
              total: invoice.total,
              payment_terms: invoice.payment_terms,
              notes: invoice.notes,
            }).eq("id", id);
            throw removeItemsError;
          }

          const newItems = items.map((item, position) => ({
            id: item.id,
            user_id: user.id,
            invoice_id: id,
            description: item.description.trim(),
            quantity: Number(item.quantity),
            rate: Number(item.rate),
            amount: Math.round((Number(item.quantity) * Number(item.rate) + Number.EPSILON) * 100) / 100,
            position,
          }));
          const { error: insertItemsError } = await supabase.from("invoice_items").insert(newItems);
          if (insertItemsError) {
            await supabase.from("invoices").update({
              issue_date: invoice.issue_date,
              due_date: invoice.due_date,
              subtotal: invoice.subtotal,
              discount_type: invoice.discount_type,
              discount_value: invoice.discount_value,
              discount_amount: invoice.discount_amount,
              tax_rate: invoice.tax_rate,
              tax_amount: invoice.tax_amount,
              total: invoice.total,
              amount_paid: invoice.amount_paid,
              status: invoice.status,
              payment_terms: invoice.payment_terms,
              notes: invoice.notes,
            }).eq("id", id);
            const { error: restoreItemsError } = await supabase.from("invoice_items").insert(originalItems.map((item) => ({
              id: item.id,
              user_id: user.id,
              invoice_id: id,
              description: item.description,
              quantity: Number(item.quantity),
              rate: Number(item.rate),
              amount: Number(item.amount),
              position: item.position,
            })));
            if (restoreItemsError) throw new Error(`${insertItemsError.message} Some original line items could not be restored.`);
            throw insertItemsError;
          }
          savedToSupabase = true;
        }
      }

      if (!savedToSupabase) {
        const oldItems = getGuestRecords("invoice_items").filter((item) => item.invoice_id !== id);
        const updatedItems: GuestRecord<"invoice_items">[] = items.map((item, position) => ({
          id: item.id,
          invoice_id: id,
          description: item.description.trim(),
          quantity: Number(item.quantity),
          rate: Number(item.rate),
          amount: Math.round((Number(item.quantity) * Number(item.rate) + Number.EPSILON) * 100) / 100,
          position,
          created_at: now,
        }));
        saveGuestRecord("invoices", updatedInvoice);
        try {
          replaceGuestRecords("invoice_items", [...oldItems, ...updatedItems]);
        } catch (itemsError) {
          saveGuestRecord("invoices", invoice);
          throw itemsError;
        }
      }

      void recordWorkspaceActivity({ entity_type: "invoice", entity_id: id, action: "updated", description: `Updated invoice ${invoice.invoice_number}` });
      router.replace(`/invoices/${id}`);
      router.refresh();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save this invoice.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <p className="py-10 text-center text-sm text-text-secondary">Loading invoice...</p>;
  if (!invoice) return <div><p role="alert" className="text-danger">{error || "Invoice not found."}</p></div>;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link href={`/invoices/${id}`} className="inline-flex items-center gap-2 text-sm text-text-secondary hover:text-primary"><ArrowLeft size={16} /> Back to invoice</Link>
      <div>
        <h1 className="font-heading text-2xl font-bold text-text-main">Edit {invoice.invoice_number}</h1>
        <p className="mt-1 text-sm text-text-secondary">Existing client and business snapshots remain unchanged.</p>
      </div>
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-danger">{error}</p>}
      <form onSubmit={saveInvoice} className="space-y-6 rounded-xl border border-border bg-white p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Issue date" htmlFor="edit-issue-date" required><Input id="edit-issue-date" type="date" required value={issueDate} onChange={(event) => setIssueDate(event.target.value)} /></FormField>
          <FormField label="Due date" htmlFor="edit-due-date" required><Input id="edit-due-date" type="date" required value={dueDate} onChange={(event) => setDueDate(event.target.value)} /></FormField>
          <FormField label="Discount type" htmlFor="edit-discount-type"><Select id="edit-discount-type" value={discountType} options={[{ label: "No discount", value: "none" }, { label: "Fixed amount", value: "fixed" }, { label: "Percentage", value: "percent" }]} onChange={(event) => setDiscountType(event.target.value as typeof discountType)} /></FormField>
          <FormField label="Discount value" htmlFor="edit-discount-value"><Input id="edit-discount-value" type="number" min="0" step="0.01" value={discountValue} disabled={discountType === "none"} onChange={(event) => setDiscountValue(event.target.value)} /></FormField>
          <FormField label="Tax rate (%)" htmlFor="edit-tax-rate"><Input id="edit-tax-rate" type="number" min="0" max="100" step="0.01" value={taxRate} onChange={(event) => setTaxRate(event.target.value)} /></FormField>
          <FormField label="Payment terms" htmlFor="edit-payment-terms"><Input id="edit-payment-terms" value={paymentTerms} onChange={(event) => setPaymentTerms(event.target.value)} /></FormField>
        </div>
        <InvoiceLineItemEditor items={items} onChange={setItems} currency={invoice.currency} disabled={saving} />
        <FormField label="Notes" htmlFor="edit-invoice-notes"><Textarea id="edit-invoice-notes" rows={4} value={notes} onChange={(event) => setNotes(event.target.value)} /></FormField>
        <div className="flex gap-3">
          <Button type="submit" loading={saving}>Save changes</Button>
          <Button type="button" variant="outline" disabled={saving} onClick={() => router.push(`/invoices/${id}`)}>Cancel</Button>
        </div>
      </form>
    </div>
  );
}
