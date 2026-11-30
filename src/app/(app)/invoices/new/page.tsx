
"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import type { SupabaseClient } from "@supabase/supabase-js";

import { createClient } from "@/lib/supabase/browser";
import {
  Button,
  FormField,
  Input,
  Select,
  Textarea,
} from "@/components/shared-ui";
import {
  ClientPicker,
  ProjectPicker,
  InvoiceLineItemEditor,
  type InvoiceLineItemDraft,
} from "@/components/record-forms";
import { calculateInvoiceTotals } from "@/lib/calculations";
import { formatCurrency } from "@/lib/utils";

const supabase = createClient();
const db = supabase as unknown as SupabaseClient<any>;

type ClientOption = {
  id: string;
  name: string;
  company: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  website: string | null;
};

type ProjectOption = {
  id: string;
  title: string;
  client_id: string | null;
};

type BusinessSettings = {
  business_name: string;
  email: string | null;
  phone: string | null;
  website: string | null;
  address: string | null;
  city: string | null;
  country: string | null;
  tax_number: string | null;
  default_currency: string;
  invoice_prefix: string;
};

type DiscountType = "none" | "fixed" | "percent";

function getToday() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function addDays(dateString: string, days: number) {
  const date = new Date(`${dateString}T12:00:00`);
  date.setDate(date.getDate() + days);

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function createInvoiceNumber(prefix: string, lastNumber: string | null) {
  const year = new Date().getFullYear();
  const pattern = new RegExp(`^${prefix}-${year}-(\\d+)$`);
  const match = lastNumber?.match(pattern);
  const nextNumber = match ? Number(match[1]) + 1 : 1;

  return `${prefix}-${year}-${String(nextNumber).padStart(4, "0")}`;
}

export default function NewInvoicePage() {
  const router = useRouter();

  const today = getToday();

  const [clients, setClients] = useState<ClientOption[]>([]);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [business, setBusiness] = useState<BusinessSettings | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [clientId, setClientId] = useState("");
  const [projectId, setProjectId] = useState("");

  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [issueDate, setIssueDate] = useState(today);
  const [dueDate, setDueDate] = useState(addDays(today, 14));
  const [currency, setCurrency] = useState("USD");
  const [paymentTerms, setPaymentTerms] = useState("Payment due within 14 days.");

  const [discountType, setDiscountType] = useState<DiscountType>("none");
  const [discountValue, setDiscountValue] = useState(0);
  const [taxRate, setTaxRate] = useState(0);

  const [notes, setNotes] = useState("");

  const [items, setItems] = useState<InvoiceLineItemDraft[]>([
    {
      id: crypto.randomUUID(),
      description: "",
      quantity: 1,
      rate: 0,
    },
  ]);

  useEffect(() => {
    async function loadFormData() {
      setLoading(true);
      setError("");

      const [
        { data: clientData, error: clientError },
        { data: projectData, error: projectError },
        { data: settingsData, error: settingsError },
      ] = await Promise.all([
        db
          .from("clients")
          .select("id, name, company, email, phone, address, website")
          .order("name"),

        db
          .from("projects")
          .select("id, title, client_id")
          .order("created_at", { ascending: false }),

        db
          .from("business_settings")
          .select(
            "business_name, email, phone, website, address, city, country, tax_number, default_currency, invoice_prefix",
          )
          .maybeSingle(),
      ]);

      if (clientError || projectError || settingsError) {
        setError(
          clientError?.message ||
            projectError?.message ||
            settingsError?.message ||
            "Could not load invoice information.",
        );
        setLoading(false);
        return;
      }

      const loadedClients = (clientData ?? []) as ClientOption[];
      const loadedProjects = (projectData ?? []) as ProjectOption[];

      const settings = settingsData as BusinessSettings | null;

      setClients(loadedClients);
      setProjects(loadedProjects);
      setBusiness(settings);

      if (settings?.default_currency) {
        setCurrency(settings.default_currency);
      }

      if (settings?.invoice_prefix) {
        const { data: lastInvoice } = await db
          .from("invoices")
          .select("invoice_number")
          .like(
            "invoice_number",
            `${settings.invoice_prefix}-${new Date().getFullYear()}-%`,
          )
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        setInvoiceNumber(
          createInvoiceNumber(
            settings.invoice_prefix,
            lastInvoice?.invoice_number ?? null,
          ),
        );
      } else {
        setInvoiceNumber(createInvoiceNumber("INV", null));
      }

      setLoading(false);
    }

    void loadFormData();
  }, []);

  const selectedClient = clients.find((client) => client.id === clientId);

  const availableProjects = projects.filter(
    (project) => !project.client_id || project.client_id === clientId,
  );

  const validItems =
    items.length > 0 &&
    items.every(
      (item) =>
        item.description.trim().length > 0 &&
        Number.isFinite(item.quantity) &&
        item.quantity > 0 &&
        Number.isFinite(item.rate) &&
        item.rate >= 0,
    );

  const totals = useMemo(() => {
    if (!validItems) {
      return {
        subtotal: 0,
        discount_amount: 0,
        taxable_amount: 0,
        tax_amount: 0,
        total_amount: 0,
      };
    }

    return calculateInvoiceTotals({
      items: items.map((item) => ({
        quantity: item.quantity,
        unit_price: item.rate,
      })),
      discount_type: discountType === "none" ? null : discountType,
      discount_value: discountType === "none" ? 0 : discountValue,
      tax_rate: taxRate,
    });
  }, [items, validItems, discountType, discountValue, taxRate]);

  function updateCurrency(value: string) {
    setCurrency(value.toUpperCase());
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!clientId || !selectedClient) {
      setError("Please select a client.");
      return;
    }

    if (!invoiceNumber.trim()) {
      setError("Invoice number is required.");
      return;
    }

    if (dueDate < issueDate) {
      setError("The due date cannot be earlier than the issue date.");
      return;
    }

    if (!/^[A-Z]{3}$/.test(currency)) {
      setError("Enter a valid three-letter currency code.");
      return;
    }

    if (!validItems) {
      setError("Complete every line item before saving.");
      return;
    }

    if (
      !Number.isFinite(discountValue) ||
      discountValue < 0 ||
      (discountType === "percent" && discountValue > 100)
    ) {
      setError("Enter a valid discount.");
      return;
    }

    if (!Number.isFinite(taxRate) || taxRate < 0 || taxRate > 100) {
      setError("Tax rate must be between 0 and 100.");
      return;
    }

    setSaving(true);

    const {
      data: { user },
      error: authError,
    } = await db.auth.getUser();

    if (authError || !user) {
      setError("Your session has expired. Please sign in again.");
      setSaving(false);
      return;
    }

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

    const { data: invoice, error: invoiceError } = await db
      .from("invoices")
      .insert({
        user_id: user.id,
        client_id: clientId,
        project_id: projectId || null,
        invoice_number: invoiceNumber.trim(),
        status: "draft",
        issue_date: issueDate,
        due_date: dueDate,
        currency,
        subtotal: totals.subtotal,
        discount_type: discountType === "none" ? null : discountType,
        discount_value: discountType === "none" ? 0 : discountValue,
        discount_amount: totals.discount_amount,
        tax_rate: taxRate,
        tax_amount: totals.tax_amount,
        total: totals.total_amount,
        amount_paid: 0,
        notes: notes.trim() || null,
        payment_terms: paymentTerms.trim() || null,
        business_snapshot: businessSnapshot,
        client_snapshot: clientSnapshot,
      })
      .select("id")
      .single();

    if (invoiceError || !invoice) {
      setError(invoiceError?.message || "Could not create the invoice.");
      setSaving(false);
      return;
    }

    const invoiceItems = items.map((item, index) => ({
      user_id: user.id,
      invoice_id: invoice.id,
      description: item.description.trim(),
      quantity: item.quantity,
      rate: item.rate,
      amount: Math.round(item.quantity * item.rate * 100) / 100,
      position: index,
    }));

    const { error: itemsError } = await db
      .from("invoice_items")
      .insert(invoiceItems);

    if (itemsError) {
      // Remove the incomplete invoice if its line items could not be saved.
      await db.from("invoices").delete().eq("id", invoice.id);

      setError(itemsError.message);
      setSaving(false);
      return;
    }

    setSaving(false);
    router.push(`/invoices/${invoice.id}`);
    router.refresh();
  }

  if (loading) {
    return (
      <p className="p-10 text-center text-sm text-text-secondary">
        Loading invoice form...
      </p>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Link
        href="/invoices"
        className="inline-flex items-center gap-2 text-sm text-text-secondary hover:text-primary"
      >
        <ArrowLeft size={16} />
        Back to invoices
      </Link>

      <div>
        <h1 className="font-heading text-2xl font-bold text-text-main">
          Create invoice
        </h1>
        <p className="mt-1 text-sm text-text-secondary">
          Prepare an invoice for a client. It will be saved as a draft.
        </p>
      </div>

      {clients.length === 0 ? (
        <div className="rounded-xl border border-border bg-white p-8 text-center">
          <h2 className="font-semibold text-text-main">
            You need a client first
          </h2>
          <p className="mt-2 text-sm text-text-secondary">
            Create a client before preparing an invoice.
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
              Invoice information
            </h2>

            <div className="grid gap-5 sm:grid-cols-2">
              <ClientPicker
                clients={clients}
                value={clientId}
                onChange={(value) => {
                  setClientId(value);
                  setProjectId("");
                }}
              />

              <ProjectPicker
                projects={availableProjects}
                value={projectId}
                onChange={setProjectId}
              />

              <FormField label="Invoice number" htmlFor="invoice_number" required>
                <Input
                  id="invoice_number"
                  required
                  value={invoiceNumber}
                  onChange={(event) => setInvoiceNumber(event.target.value)}
                />
              </FormField>

              <FormField label="Currency" htmlFor="currency" required>
                <Input
                  id="currency"
                  required
                  maxLength={3}
                  value={currency}
                  onChange={(event) => updateCurrency(event.target.value)}
                />
              </FormField>

              <FormField label="Issue date" htmlFor="issue_date" required>
                <Input
                  id="issue_date"
                  type="date"
                  required
                  value={issueDate}
                  onChange={(event) => {
                    setIssueDate(event.target.value);
                    if (dueDate < event.target.value) {
                      setDueDate(addDays(event.target.value, 14));
                    }
                  }}
                />
              </FormField>

              <FormField label="Due date" htmlFor="due_date" required>
                <Input
                  id="due_date"
                  type="date"
                  required
                  min={issueDate}
                  value={dueDate}
                  onChange={(event) => setDueDate(event.target.value)}
                />
              </FormField>
            </div>
          </section>

          <div className="border-t border-border" />

          <section>
            <InvoiceLineItemEditor
              items={items}
              onChange={setItems}
              currency={currency}
            />
          </section>

          <div className="border-t border-border" />

          <section className="space-y-5">
            <h2 className="font-semibold text-text-main">
              Discount and tax
            </h2>

            <div className="grid gap-5 sm:grid-cols-2">
              <FormField label="Discount type" htmlFor="discount_type">
                <Select
                  id="discount_type"
                  value={discountType}
                  onChange={(event) => {
                    setDiscountType(event.target.value as DiscountType);
                    setDiscountValue(0);
                  }}
                  options={[
                    { label: "No discount", value: "none" },
                    { label: "Fixed amount", value: "fixed" },
                    { label: "Percentage", value: "percent" },
                  ]}
                />
              </FormField>

              <FormField
                label={
                  discountType === "percent"
                    ? "Discount percentage"
                    : `Discount amount (${currency})`
                }
                htmlFor="discount_value"
              >
                <Input
                  id="discount_value"
                  type="number"
                  min="0"
                  max={discountType === "percent" ? 100 : undefined}
                  step="0.01"
                  disabled={discountType === "none"}
                  value={discountValue}
                  onChange={(event) =>
                    setDiscountValue(Number(event.target.value))
                  }
                />
              </FormField>

              <FormField label="Tax rate (%)" htmlFor="tax_rate">
                <Input
                  id="tax_rate"
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={taxRate}
                  onChange={(event) => setTaxRate(Number(event.target.value))}
                />
              </FormField>
            </div>
          </section>

          <section className="rounded-xl bg-[#FAF9FD] p-5">
            <h2 className="mb-4 font-semibold text-text-main">
              Invoice summary
            </h2>

            <div className="ml-auto max-w-sm space-y-3 text-sm">
              <div className="flex justify-between gap-4">
                <span className="text-text-secondary">Subtotal</span>
                <span>{formatCurrency(totals.subtotal, currency)}</span>
              </div>

              <div className="flex justify-between gap-4">
                <span className="text-text-secondary">Discount</span>
                <span>
                  −{formatCurrency(totals.discount_amount, currency)}
                </span>
              </div>

              <div className="flex justify-between gap-4">
                <span className="text-text-secondary">Tax</span>
                <span>{formatCurrency(totals.tax_amount, currency)}</span>
              </div>

              <div className="border-t border-border pt-3">
                <div className="flex justify-between gap-4 text-base font-bold text-text-main">
                  <span>Total</span>
                  <span>{formatCurrency(totals.total_amount, currency)}</span>
                </div>
              </div>
            </div>
          </section>

          <section className="space-y-5">
            <h2 className="font-semibold text-text-main">
              Additional information
            </h2>

            <FormField label="Payment terms" htmlFor="payment_terms">
              <Input
                id="payment_terms"
                value={paymentTerms}
                onChange={(event) => setPaymentTerms(event.target.value)}
                placeholder="Payment due within 14 days."
              />
            </FormField>

            <FormField label="Notes" htmlFor="notes">
              <Textarea
                id="notes"
                rows={4}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Additional information for your client..."
              />
            </FormField>
          </section>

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
              href="/invoices"
              className="inline-flex items-center rounded-lg border border-border px-4 py-2 text-sm font-medium text-text-secondary hover:bg-[#FAF9FD]"
            >
              Cancel
            </Link>

            <Button type="submit" loading={saving}>
              Save invoice draft
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
