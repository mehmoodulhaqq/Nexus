"use client";

import { useMemo } from "react";
import {
  Button,
  FormField,
  IconButton,
  Input,
  Select,
  Textarea,
} from "@/components/shared-ui";

// --------------------------------------------------
// Shared option types
// --------------------------------------------------

export interface RecordOption {
  id: string;
  name: string;
}

export interface ProjectOption {
  id: string;
  title: string;
}

// --------------------------------------------------
// Client picker
// --------------------------------------------------

interface ClientPickerProps {
  clients: RecordOption[];
  value: string;
  onChange: (value: string) => void;
  error?: string;
  required?: boolean;
  disabled?: boolean;
}

export function ClientPicker({
  clients,
  value,
  onChange,
  error,
  required = true,
  disabled,
}: ClientPickerProps) {
  return (
    <FormField
      label="Client"
      htmlFor="client_id"
      error={error}
      required={required}
    >
      <Select
        id="client_id"
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Select a client"
        options={clients.map((client) => ({
          label: client.name,
          value: client.id,
        }))}
      />
    </FormField>
  );
}

// --------------------------------------------------
// Project picker
// --------------------------------------------------

interface ProjectPickerProps {
  projects: ProjectOption[];
  value: string;
  onChange: (value: string) => void;
  error?: string;
  disabled?: boolean;
  allowNone?: boolean;
}

export function ProjectPicker({
  projects,
  value,
  onChange,
  error,
  disabled,
  allowNone = true,
}: ProjectPickerProps) {
  const options = useMemo(
    () =>
      projects.map((project) => ({
        label: project.title,
        value: project.id,
      })),
    [projects],
  );

  return (
    <FormField
      label="Related project"
      htmlFor="project_id"
      error={error}
      hint="Optional. Link this record to an existing project."
    >
      <Select
        id="project_id"
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        placeholder={allowNone ? "No project selected" : "Select a project"}
        options={options}
      />
    </FormField>
  );
}

// --------------------------------------------------
// Invoice line item editor
// --------------------------------------------------

export interface InvoiceLineItemDraft {
  id: string;
  description: string;
  quantity: number;
  rate: number;
}

interface InvoiceLineItemEditorProps {
  items: InvoiceLineItemDraft[];
  onChange: (items: InvoiceLineItemDraft[]) => void;
  currency: string;
  error?: string;
  disabled?: boolean;
}

function formatAmount(amount: number, currency: string) {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export function InvoiceLineItemEditor({
  items,
  onChange,
  currency,
  error,
  disabled,
}: InvoiceLineItemEditorProps) {
  const updateItem = (
    id: string,
    field: keyof Omit<InvoiceLineItemDraft, "id">,
    value: string | number,
  ) => {
    onChange(
      items.map((item) =>
        item.id === id ? { ...item, [field]: value } : item,
      ),
    );
  };

  const addItem = () => {
    onChange([
      ...items,
      {
        id: crypto.randomUUID(),
        description: "",
        quantity: 1,
        rate: 0,
      },
    ]);
  };

  const removeItem = (id: string) => {
    onChange(items.filter((item) => item.id !== id));
  };

  const subtotal = items.reduce((total, item) => {
    const quantity = Number(item.quantity) || 0;
    const rate = Number(item.rate) || 0;

    return total + quantity * rate;
  }, 0);

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-sm font-semibold text-[var(--color-text-primary)]">
          Line items
        </h3>
        <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
          Add the services or products included in this invoice.
        </p>
      </div>

      <div className="space-y-3">
        {items.map((item, index) => {
          const lineTotal =
            (Number(item.quantity) || 0) * (Number(item.rate) || 0);

          return (
            <div
              key={item.id}
              className="grid grid-cols-12 gap-3 rounded-lg border border-[var(--color-border)] bg-white p-3"
            >
              <div className="col-span-12 md:col-span-5">
                <FormField
                  label={index === 0 ? "Description" : `Item ${index + 1}`}
                  htmlFor={`item-description-${item.id}`}
                >
                  <Input
                    id={`item-description-${item.id}`}
                    value={item.description}
                    disabled={disabled}
                    placeholder="e.g. Website design"
                    onChange={(event) =>
                      updateItem(item.id, "description", event.target.value)
                    }
                  />
                </FormField>
              </div>

              <div className="col-span-4 md:col-span-2">
                <FormField
                  label={index === 0 ? "Quantity" : "Qty"}
                  htmlFor={`item-quantity-${item.id}`}
                >
                  <Input
                    id={`item-quantity-${item.id}`}
                    type="number"
                    min="0"
                    step="0.01"
                    value={item.quantity}
                    disabled={disabled}
                    onChange={(event) =>
                      updateItem(
                        item.id,
                        "quantity",
                        Number(event.target.value),
                      )
                    }
                  />
                </FormField>
              </div>

              <div className="col-span-4 md:col-span-2">
                <FormField
                  label={index === 0 ? "Rate" : "Rate"}
                  htmlFor={`item-rate-${item.id}`}
                >
                  <Input
                    id={`item-rate-${item.id}`}
                    type="number"
                    min="0"
                    step="0.01"
                    value={item.rate}
                    disabled={disabled}
                    onChange={(event) =>
                      updateItem(item.id, "rate", Number(event.target.value))
                    }
                  />
                </FormField>
              </div>

              <div className="col-span-3 flex flex-col justify-end md:col-span-2">
                <p className="mb-2 text-xs text-[var(--color-text-secondary)]">
                  Amount
                </p>
                <p className="flex h-10 items-center text-sm font-medium text-[var(--color-text-primary)]">
                  {formatAmount(lineTotal, currency)}
                </p>
              </div>

              <div className="col-span-1 flex items-end justify-end">
                <IconButton
                  label="Remove line item"
                  disabled={disabled || items.length === 1}
                  onClick={() => removeItem(item.id)}
                  className="mb-0.5 text-[var(--color-danger)]"
                >
                  <span aria-hidden="true">×</span>
                </IconButton>
              </div>
            </div>
          );
        })}
      </div>

      {error && (
        <p className="text-xs text-[var(--color-danger)]" role="alert">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          variant="outline"
          onClick={addItem}
          disabled={disabled}
          leftIcon={<span aria-hidden="true">+</span>}
        >
          Add line item
        </Button>

        <div className="text-right">
          <p className="text-xs text-[var(--color-text-secondary)]">
            Subtotal
          </p>
          <p className="text-lg font-semibold text-[var(--color-text-primary)]">
            {formatAmount(subtotal, currency)}
          </p>
        </div>
      </div>
    </div>
  );
}

// --------------------------------------------------
// Payment form
// --------------------------------------------------

export interface PaymentDraft {
  amount: number;
  payment_date: string;
  method: string;
  reference: string;
  note: string;
}

interface PaymentFormProps {
  value: PaymentDraft;
  onChange: (value: PaymentDraft) => void;
  currency: string;
  error?: string;
  disabled?: boolean;
}

const paymentMethods = [
  { label: "Bank transfer", value: "bank_transfer" },
  { label: "Cash", value: "cash" },
  { label: "PayPal", value: "paypal" },
  { label: "Other", value: "other" },
];

export function PaymentForm({
  value,
  onChange,
  currency,
  error,
  disabled,
}: PaymentFormProps) {
  const update = <K extends keyof PaymentDraft>(
    field: K,
    nextValue: PaymentDraft[K],
  ) => {
    onChange({ ...value, [field]: nextValue });
  };

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-sm font-semibold text-[var(--color-text-primary)]">
          Record payment
        </h3>
        <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
          Record a payment you have received. This does not process a payment.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField
          label={`Amount (${currency})`}
          htmlFor="payment-amount"
          required
        >
          <Input
            id="payment-amount"
            type="number"
            min="0.01"
            step="0.01"
            value={value.amount}
            disabled={disabled}
            onChange={(event) =>
              update("amount", Number(event.target.value))
            }
          />
        </FormField>

        <FormField
          label="Payment date"
          htmlFor="payment-date"
          required
        >
          <Input
            id="payment-date"
            type="date"
            value={value.payment_date}
            disabled={disabled}
            onChange={(event) => update("payment_date", event.target.value)}
          />
        </FormField>

        <FormField label="Payment method" htmlFor="payment-method">
          <Select
            id="payment-method"
            value={value.method}
            disabled={disabled}
            onChange={(event) => update("method", event.target.value)}
            options={paymentMethods}
          />
        </FormField>

        <FormField
          label="Reference"
          htmlFor="payment-reference"
          hint="Optional transaction or receipt reference."
        >
          <Input
            id="payment-reference"
            value={value.reference}
            disabled={disabled}
            placeholder="e.g. Transaction ID"
            onChange={(event) => update("reference", event.target.value)}
          />
        </FormField>
      </div>

      <FormField label="Note" htmlFor="payment-note">
        <Textarea
          id="payment-note"
          rows={3}
          value={value.note}
          disabled={disabled}
          placeholder="Add an optional note..."
          onChange={(event) => update("note", event.target.value)}
        />
      </FormField>

      {error && (
        <p className="text-xs text-[var(--color-danger)]" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}