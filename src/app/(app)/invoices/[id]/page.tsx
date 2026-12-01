
"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Printer, CheckCircle2 } from "lucide-react";

import { createClient } from "@/lib/supabase/browser";
import type { Json } from "@/types/database";
import { Button, FormField, Input, Select, Textarea } from "@/components/shared-ui";
import {
  calculateBalanceDue,
  calculatePaymentStatus,
  isInvoiceOverdue,
} from "@/lib/calculations";
import { formatCurrency, formatDate } from "@/lib/utils";
import {
  getGuestRecord,
  getGuestRecords,
  saveGuestRecord,
  deleteGuestRecord,
  type GuestRecord,
} from "@/lib/guest/database";
import { createGuestId } from "@/lib/guest/storage";

type InvoiceRow = GuestRecord<"invoices">;

type InvoiceItem = Pick<
  GuestRecord<"invoice_items">,
  "id" | "description" | "quantity" | "rate" | "amount" | "position"
>;

type Payment = Pick<
  GuestRecord<"payments">,
  "id" | "amount" | "payment_date" | "method" | "reference" | "note"
>;

type PaymentForm = {
  amount: string;
  payment_date: string;
  method: string;
  reference: string;
  note: string;
};

const paymentMethods = [
  { label: "Bank transfer", value: "bank_transfer" },
  { label: "Cash", value: "cash" },
  { label: "PayPal", value: "paypal" },
  { label: "Other", value: "other" },
];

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

function getSnapshotText(snapshot: Json, key: string): string | null {
  if (
    typeof snapshot !== "object" ||
    snapshot === null ||
    Array.isArray(snapshot)
  ) {
    return null;
  }

  const value = snapshot[key];
  return typeof value === "string" && value.trim() ? value : null;
}

async function loadGuestInvoice(invoiceId: string) {
  const [invoiceData, allItems, allPayments] = await Promise.all([
    getGuestRecord("invoices", invoiceId),
    getGuestRecords("invoice_items"),
    getGuestRecords("payments"),
  ]);

  if (!invoiceData) {
    throw new Error("Invoice not found.");
  }

  const invoiceItems = allItems
    .filter((item) => item.invoice_id === invoiceId)
    .sort((a, b) => a.position - b.position);

  const invoicePayments = allPayments
    .filter((payment) => payment.invoice_id === invoiceId)
    .sort((a, b) => b.payment_date.localeCompare(a.payment_date));

  return {
    invoice: invoiceData,
    items: invoiceItems,
    payments: invoicePayments,
  };
}

export default function InvoiceDetailsPage() {
  const params = useParams<{ id: string }>();
  const invoiceId = params.id;

  const [invoice, setInvoice] = useState<InvoiceRow | null>(null);
  const [items, setItems] = useState<InvoiceItem[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [paymentForm, setPaymentForm] = useState<PaymentForm>({
    amount: "",
    payment_date: getToday(),
    method: "bank_transfer",
    reference: "",
    note: "",
  });

  const loadInvoice = useCallback(async () => {
    try {
      if (hasSupabaseConfig()) {
        const supabase = createClient();

        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError) throw authError;

        if (user) {
          const [
            { data: invoiceData, error: invoiceError },
            { data: itemData, error: itemError },
            { data: paymentData, error: paymentError },
          ] = await Promise.all([
            supabase
              .from("invoices")
              .select("*")
              .eq("id", invoiceId)
              .single(),

            supabase
              .from("invoice_items")
              .select("id, description, quantity, rate, amount, position")
              .eq("invoice_id", invoiceId)
              .order("position"),

            supabase
              .from("payments")
              .select("id, amount, payment_date, method, reference, note")
              .eq("invoice_id", invoiceId)
              .order("payment_date", { ascending: false }),
          ]);

          if (invoiceError || !invoiceData) {
            throw new Error(invoiceError?.message || "Invoice not found.");
          }

          if (itemError || paymentError) {
            throw new Error(
              itemError?.message ||
                paymentError?.message ||
                "Could not load invoice details.",
            );
          }

          setInvoice(invoiceData);
          setItems(itemData ?? []);
          setPayments(paymentData ?? []);
          setError("");
          return;
        }
      }

      const guestData = await loadGuestInvoice(invoiceId);

      setInvoice(guestData.invoice);
      setItems(guestData.items);
      setPayments(guestData.payments);
      setError("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load invoice details.",
      );
      setInvoice(null);
    } finally {
      setLoading(false);
    }
  }, [invoiceId]);

  useEffect(() => {
    let active = true;

    async function load() {
      await loadInvoice();

      if (!active) return;
    }

    void load();

    return () => {
      active = false;
    };
  }, [loadInvoice]);

  const total = Number(invoice?.total ?? 0);
  const amountPaid = Number(invoice?.amount_paid ?? 0);
  const balance = calculateBalanceDue(total, amountPaid);

  const overdue =
    invoice?.status !== "draft" &&
    invoice?.status !== "paid" &&
    isInvoiceOverdue(invoice?.due_date, balance);

  async function markAsSent() {
    if (!invoice || invoice.status !== "draft") return;

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      if (hasSupabaseConfig()) {
        const supabase = createClient();

        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError) throw authError;

        if (user) {
          const { error: updateError } = await supabase
            .from("invoices")
            .update({ status: "sent" })
            .eq("id", invoiceId);

          if (updateError) throw updateError;
        } else {
          await saveGuestRecord("invoices", {
            ...invoice,
            status: "sent",
            updated_at: new Date().toISOString(),
          });
        }
      } else {
        await saveGuestRecord("invoices", {
          ...invoice,
          status: "sent",
          updated_at: new Date().toISOString(),
        });
      }

      setSuccess("Invoice marked as sent. No email was sent.");
      await loadInvoice();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update invoice.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function recordPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!invoice) return;

    setError("");
    setSuccess("");

    const amount = Number(paymentForm.amount);

    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Enter a valid payment amount.");
      return;
    }

    if (amount > balance) {
      setError("Payment cannot exceed the outstanding balance.");
      return;
    }

    if (!paymentForm.payment_date) {
      setError("Please select a payment date.");
      return;
    }

    setSaving(true);

    const nextAmountPaid =
      Math.round((amountPaid + amount + Number.EPSILON) * 100) / 100;

    const paymentStatus = calculatePaymentStatus(total, nextAmountPaid);

    const nextStatus =
      paymentStatus === "paid"
        ? "paid"
        : paymentStatus === "partially_paid"
          ? "partially_paid"
          : invoice.status;

    const now = new Date().toISOString();

    try {
      if (hasSupabaseConfig()) {
        const supabase = createClient();

        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError) throw authError;

        if (user) {
          const { data: payment, error: paymentError } = await supabase
            .from("payments")
            .insert({
              user_id: user.id,
              invoice_id: invoiceId,
              amount,
              payment_date: paymentForm.payment_date,
              method: paymentForm.method,
              reference: paymentForm.reference.trim() || null,
              note: paymentForm.note.trim() || null,
            })
            .select("id")
            .single();

          if (paymentError || !payment) {
            throw new Error(
              paymentError?.message || "Could not record payment.",
            );
          }

          const { error: updateError } = await supabase
            .from("invoices")
            .update({
              amount_paid: nextAmountPaid,
              status: nextStatus,
            })
            .eq("id", invoiceId);

          if (updateError) {
            await supabase.from("payments").delete().eq("id", payment.id);
            throw updateError;
          }
        } else {
          await recordGuestPayment(
            invoice,
            invoiceId,
            amount,
            nextAmountPaid,
            nextStatus,
            paymentForm,
            now,
          );
        }
      } else {
        await recordGuestPayment(
          invoice,
          invoiceId,
          amount,
          nextAmountPaid,
          nextStatus,
          paymentForm,
          now,
        );
      }

      setPaymentForm({
        amount: "",
        payment_date: getToday(),
        method: "bank_transfer",
        reference: "",
        note: "",
      });

      setSuccess("Payment recorded successfully.");
      await loadInvoice();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not record payment.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <p className="p-10 text-center text-sm text-text-secondary">
        Loading invoice...
      </p>
    );
  }

  if (!invoice) {
    return (
      <div className="space-y-4">
        <p role="alert" className="text-sm text-danger">
          {error || "Invoice not found."}
        </p>
        <Link href="/invoices" className="text-sm text-primary hover:underline">
          Back to invoices
        </Link>
      </div>
    );
  }

  const clientName = getSnapshotText(invoice.client_snapshot, "name");
  const clientCompany = getSnapshotText(invoice.client_snapshot, "company");
  const clientEmail = getSnapshotText(invoice.client_snapshot, "email");
  const clientPhone = getSnapshotText(invoice.client_snapshot, "phone");
  const clientAddress = getSnapshotText(invoice.client_snapshot, "address");

  const businessName = getSnapshotText(invoice.business_snapshot, "business_name");
  const businessEmail = getSnapshotText(invoice.business_snapshot, "email");
  const businessPhone = getSnapshotText(invoice.business_snapshot, "phone");
  const businessWebsite = getSnapshotText(invoice.business_snapshot, "website");
  const businessAddress = getSnapshotText(invoice.business_snapshot, "address");
  const businessCity = getSnapshotText(invoice.business_snapshot, "city");
  const businessCountry = getSnapshotText(invoice.business_snapshot, "country");
  const businessTaxNumber = getSnapshotText(invoice.business_snapshot, "tax_number");

  const statusLabel = overdue
    ? "Overdue"
    : invoice.status.replace("_", " ");

  const statusClass = overdue
    ? "bg-red-50 text-red-700"
    : invoice.status === "paid"
      ? "bg-emerald-50 text-emerald-700"
      : invoice.status === "partially_paid"
        ? "bg-amber-50 text-amber-700"
        : invoice.status === "sent"
          ? "bg-blue-50 text-blue-700"
          : "bg-gray-100 text-gray-600";

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/invoices"
          className="inline-flex items-center gap-2 text-sm text-text-secondary hover:text-primary"
        >
          <ArrowLeft size={16} />
          Back to invoices
        </Link>

        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => window.print()}
            leftIcon={<Printer size={16} />}
          >
            Print
          </Button>

          {invoice.status === "draft" && (
            <Button
              onClick={markAsSent}
              loading={saving}
              leftIcon={<CheckCircle2 size={16} />}
            >
              Mark as sent
            </Button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold text-text-main">
            {invoice.invoice_number}
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            Created {formatDate(invoice.created_at)}
          </p>
        </div>

        <span
          className={`rounded-full px-3 py-1.5 text-xs font-semibold capitalize ${statusClass}`}
        >
          {statusLabel}
        </span>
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

      <section className="rounded-xl border border-border bg-white p-6 print:border-0">
        <div className="grid gap-8 sm:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-text-secondary">
              From
            </p>
            <h2 className="mt-3 font-semibold text-text-main">
              {businessName || "Your business"}
            </h2>
            <div className="mt-2 space-y-1 text-sm text-text-secondary">
              {businessEmail && <p>{businessEmail}</p>}
              {businessPhone && <p>{businessPhone}</p>}
              {businessWebsite && <p>{businessWebsite}</p>}
              {businessAddress && <p>{businessAddress}</p>}
              {(businessCity || businessCountry) && (
                <p>{[businessCity, businessCountry].filter(Boolean).join(", ")}</p>
              )}
              {businessTaxNumber && <p>Tax number: {businessTaxNumber}</p>}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-text-secondary">
              Bill to
            </p>
            <h2 className="mt-3 font-semibold text-text-main">
              {clientName || "Client"}
            </h2>
            <div className="mt-2 space-y-1 text-sm text-text-secondary">
              {clientCompany && <p>{clientCompany}</p>}
              {clientEmail && <p>{clientEmail}</p>}
              {clientPhone && <p>{clientPhone}</p>}
              {clientAddress && <p>{clientAddress}</p>}
            </div>
          </div>
        </div>

        <div className="mt-8 grid gap-4 border-y border-border py-5 sm:grid-cols-3">
          <div>
            <p className="text-xs text-text-secondary">Issue date</p>
            <p className="mt-1 text-sm font-medium text-text-main">
              {formatDate(invoice.issue_date)}
            </p>
          </div>
          <div>
            <p className="text-xs text-text-secondary">Due date</p>
            <p className="mt-1 text-sm font-medium text-text-main">
              {formatDate(invoice.due_date)}
            </p>
          </div>
          <div>
            <p className="text-xs text-text-secondary">Currency</p>
            <p className="mt-1 text-sm font-medium text-text-main">
              {invoice.currency}
            </p>
          </div>
        </div>

        <div className="mt-7 overflow-x-auto">
          <table className="w-full min-w-[500px] text-left text-sm">
            <thead className="border-b border-border text-xs text-text-secondary">
              <tr>
                <th className="py-3 font-medium">Description</th>
                <th className="px-3 py-3 text-right font-medium">Quantity</th>
                <th className="px-3 py-3 text-right font-medium">Rate</th>
                <th className="py-3 text-right font-medium">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.map((item) => (
                <tr key={item.id}>
                  <td className="py-4 font-medium text-text-main">
                    {item.description}
                  </td>
                  <td className="px-3 py-4 text-right text-text-secondary">
                    {Number(item.quantity)}
                  </td>
                  <td className="px-3 py-4 text-right text-text-secondary">
                    {formatCurrency(Number(item.rate), invoice.currency)}
                  </td>
                  <td className="py-4 text-right font-medium text-text-main">
                    {formatCurrency(Number(item.amount), invoice.currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="ml-auto mt-7 max-w-sm space-y-3 text-sm">
          <div className="flex justify-between gap-4">
            <span className="text-text-secondary">Subtotal</span>
            <span>{formatCurrency(Number(invoice.subtotal), invoice.currency)}</span>
          </div>

          <div className="flex justify-between gap-4">
            <span className="text-text-secondary">Discount</span>
            <span>
              −{formatCurrency(Number(invoice.discount_amount), invoice.currency)}
            </span>
          </div>

          <div className="flex justify-between gap-4">
            <span className="text-text-secondary">
              Tax ({Number(invoice.tax_rate)}%)
            </span>
            <span>{formatCurrency(Number(invoice.tax_amount), invoice.currency)}</span>
          </div>

          <div className="flex justify-between border-t border-border pt-3 text-base font-bold text-text-main">
            <span>Total</span>
            <span>{formatCurrency(total, invoice.currency)}</span>
          </div>

          <div className="flex justify-between gap-4">
            <span className="text-text-secondary">Paid</span>
            <span>{formatCurrency(amountPaid, invoice.currency)}</span>
          </div>

          <div className="flex justify-between gap-4 border-t border-border pt-3 font-bold text-text-main">
            <span>Balance due</span>
            <span>{formatCurrency(balance, invoice.currency)}</span>
          </div>
        </div>

        {invoice.payment_terms && (
          <div className="mt-8 border-t border-border pt-5">
            <h3 className="text-sm font-semibold text-text-main">
              Payment terms
            </h3>
            <p className="mt-2 whitespace-pre-wrap text-sm text-text-secondary">
              {invoice.payment_terms}
            </p>
          </div>
        )}

        {invoice.notes && (
          <div className="mt-5">
            <h3 className="text-sm font-semibold text-text-main">Notes</h3>
            <p className="mt-2 whitespace-pre-wrap text-sm text-text-secondary">
              {invoice.notes}
            </p>
          </div>
        )}
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-border bg-white p-6">
          <h2 className="font-semibold text-text-main">Payment history</h2>

          {payments.length === 0 ? (
            <p className="mt-4 rounded-lg bg-[#FAF9FD] p-5 text-sm text-text-secondary">
              No payments have been recorded for this invoice.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-border">
              {payments.map((payment) => (
                <div
                  key={payment.id}
                  className="flex items-start justify-between gap-4 py-4"
                >
                  <div>
                    <p className="font-medium text-text-main">
                      {formatCurrency(Number(payment.amount), invoice.currency)}
                    </p>
                    <p className="mt-1 text-xs capitalize text-text-secondary">
                      {payment.method.replace("_", " ")} ·{" "}
                      {formatDate(payment.payment_date)}
                    </p>
                    {payment.reference && (
                      <p className="mt-1 text-xs text-text-secondary">
                        Reference: {payment.reference}
                      </p>
                    )}
                    {payment.note && (
                      <p className="mt-1 text-xs text-text-secondary">
                        {payment.note}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-border bg-white p-6">
          <h2 className="font-semibold text-text-main">Record a payment</h2>
          <p className="mt-1 text-xs text-text-secondary">
            Record money you have actually received. This does not process a payment.
          </p>

          {balance <= 0 ? (
            <p className="mt-5 rounded-lg bg-emerald-50 p-4 text-sm text-emerald-700">
              This invoice has been fully paid.
            </p>
          ) : (
            <form onSubmit={recordPayment} className="mt-5 space-y-4">
              <FormField
                label={`Amount (maximum ${formatCurrency(balance, invoice.currency)})`}
                htmlFor="payment_amount"
                required
              >
                <Input
                  id="payment_amount"
                  type="number"
                  min="0.01"
                  max={balance}
                  step="0.01"
                  required
                  value={paymentForm.amount}
                  onChange={(event) =>
                    setPaymentForm((current) => ({
                      ...current,
                      amount: event.target.value,
                    }))
                  }
                />
              </FormField>

              <FormField label="Payment date" htmlFor="payment_date" required>
                <Input
                  id="payment_date"
                  type="date"
                  required
                  value={paymentForm.payment_date}
                  onChange={(event) =>
                    setPaymentForm((current) => ({
                      ...current,
                      payment_date: event.target.value,
                    }))
                  }
                />
              </FormField>

              <FormField label="Payment method" htmlFor="payment_method">
                <Select
                  id="payment_method"
                  value={paymentForm.method}
                  options={paymentMethods}
                  onChange={(event) =>
                    setPaymentForm((current) => ({
                      ...current,
                      method: event.target.value,
                    }))
                  }
                />
              </FormField>

              <FormField label="Reference" htmlFor="payment_reference">
                <Input
                  id="payment_reference"
                  value={paymentForm.reference}
                  onChange={(event) =>
                    setPaymentForm((current) => ({
                      ...current,
                      reference: event.target.value,
                    }))
                  }
                  placeholder="Transaction or receipt ID"
                />
              </FormField>

              <FormField label="Note" htmlFor="payment_note">
                <Textarea
                  id="payment_note"
                  rows={2}
                  value={paymentForm.note}
                  onChange={(event) =>
                    setPaymentForm((current) => ({
                      ...current,
                      note: event.target.value,
                    }))
                  }
                />
              </FormField>

              <Button
                type="submit"
                loading={saving}
                className="w-full"
              >
                Record payment
              </Button>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}

async function recordGuestPayment(
  invoice: InvoiceRow,
  invoiceId: string,
  amount: number,
  nextAmountPaid: number,
  nextStatus: InvoiceRow["status"],
  paymentForm: PaymentForm,
  now: string,
) {
  const payment: GuestRecord<"payments"> = {
    id: createGuestId(),
    invoice_id: invoiceId,
    amount,
    payment_date: paymentForm.payment_date,
    method: paymentForm.method,
    reference: paymentForm.reference.trim() || null,
    note: paymentForm.note.trim() || null,
    created_at: now,
  };

  await saveGuestRecord("payments", payment);

  try {
    await saveGuestRecord("invoices", {
      ...invoice,
      amount_paid: nextAmountPaid,
      status: nextStatus,
      updated_at: now,
    });
  } catch (error) {
    await deleteGuestRecord("payments", payment.id);
    throw error;
  }
}
