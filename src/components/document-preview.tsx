"use client";

import type { ReactNode } from "react";
import { Button, StatusBadge } from "@/components/shared-ui";

// --------------------------------------------------
// Shared document types
// --------------------------------------------------

export interface DocumentBusiness {
  name: string;
  email?: string;
  phone?: string;
  address?: string;
  website?: string;
}

export interface DocumentRecipient {
  name: string;
  company?: string;
  email?: string;
  address?: string;
}

export interface DocumentLineItem {
  id: string;
  description: string;
  quantity: number;
  rate: number;
}

interface DocumentBase {
  number: string;
  issueDate: string;
  currency: string;
  business: DocumentBusiness;
  recipient: DocumentRecipient;
  notes?: string;
  status?: string;
}

export interface InvoiceDocument extends DocumentBase {
  type: "invoice";
  dueDate: string;
  items: DocumentLineItem[];
  subtotal: number;
  discount?: number;
  tax?: number;
  total: number;
  amountPaid?: number;
  balanceDue: number;
  paymentTerms?: string;
}

export interface ProposalDocument extends DocumentBase {
  type: "proposal";
  title: string;
  validUntil?: string;
  overview: string;
  requirements?: string;
  scope: string;
  deliverables: string[];
  timeline?: string;
  pricing?: number;
  terms?: string;
}

export type PreviewDocument = InvoiceDocument | ProposalDocument;

// --------------------------------------------------
// Formatting helpers
// --------------------------------------------------

function formatMoney(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(Number.isFinite(amount) ? amount : 0);
  } catch {
    return `${currency} ${Number(amount || 0).toFixed(2)}`;
  }
}

function formatDocumentDate(value?: string) {
  if (!value) return "—";

  const date = new Date(`${value.slice(0, 10)}T00:00:00`);

  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

// --------------------------------------------------
// Document section
// --------------------------------------------------

interface DocumentSectionProps {
  title: string;
  children: ReactNode;
}

function DocumentSection({ title, children }: DocumentSectionProps) {
  return (
    <section className="mt-8">
      <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
        {title}
      </h3>

      <div className="text-sm leading-7 text-[var(--color-text-primary)]">
        {children}
      </div>
    </section>
  );
}

// --------------------------------------------------
// Document header
// --------------------------------------------------

interface DocumentHeaderProps {
  business: DocumentBusiness;
  documentType: "INVOICE" | "PROPOSAL";
  number: string;
}

function DocumentHeader({
  business,
  documentType,
  number,
}: DocumentHeaderProps) {
  return (
    <div className="flex flex-col justify-between gap-6 border-b border-[var(--color-border)] pb-7 sm:flex-row">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-[var(--color-text-primary)]">
          {business.name || "Your Business"}
        </h2>

        <div className="mt-2 space-y-1 text-xs leading-5 text-[var(--color-text-secondary)]">
          {business.email && <p>{business.email}</p>}
          {business.phone && <p>{business.phone}</p>}
          {business.address && <p>{business.address}</p>}
          {business.website && <p>{business.website}</p>}
        </div>
      </div>

      <div className="sm:text-right">
        <p className="text-3xl font-semibold tracking-tight text-[var(--color-primary)]">
          {documentType}
        </p>

        <p className="mt-2 text-sm font-medium text-[var(--color-text-primary)]">
          #{number}
        </p>
      </div>
    </div>
  );
}

// --------------------------------------------------
// Recipient information
// --------------------------------------------------

function RecipientInformation({
  recipient,
}: {
  recipient: DocumentRecipient;
}) {
  return (
    <div>
      <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
        Billed to
      </p>

      <p className="font-semibold text-[var(--color-text-primary)]">
        {recipient.name}
      </p>

      {recipient.company && (
        <p className="text-sm text-[var(--color-text-secondary)]">
          {recipient.company}
        </p>
      )}

      {recipient.email && (
        <p className="text-sm text-[var(--color-text-secondary)]">
          {recipient.email}
        </p>
      )}

      {recipient.address && (
        <p className="whitespace-pre-line text-sm text-[var(--color-text-secondary)]">
          {recipient.address}
        </p>
      )}
    </div>
  );
}

// --------------------------------------------------
// Invoice preview
// --------------------------------------------------

function InvoicePreview({ document }: { document: InvoiceDocument }) {
  return (
    <>
      <DocumentHeader
        business={document.business}
        documentType="INVOICE"
        number={document.number}
      />

      <div className="mt-7 grid grid-cols-1 gap-6 sm:grid-cols-2">
        <RecipientInformation recipient={document.recipient} />

        <div className="grid grid-cols-2 gap-4 sm:text-right">
          <div>
            <p className="text-xs text-[var(--color-text-secondary)]">
              Issue date
            </p>
            <p className="mt-1 text-sm font-medium text-[var(--color-text-primary)]">
              {formatDocumentDate(document.issueDate)}
            </p>
          </div>

          <div>
            <p className="text-xs text-[var(--color-text-secondary)]">
              Due date
            </p>
            <p className="mt-1 text-sm font-medium text-[var(--color-text-primary)]">
              {formatDocumentDate(document.dueDate)}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-9 overflow-x-auto">
        <table className="w-full min-w-[520px] text-left text-sm">
          <thead>
            <tr className="border-y border-[var(--color-border)] text-xs uppercase tracking-wider text-[var(--color-text-secondary)]">
              <th className="py-3 pr-4 font-medium">Description</th>
              <th className="px-3 py-3 text-right font-medium">Qty</th>
              <th className="px-3 py-3 text-right font-medium">Rate</th>
              <th className="py-3 pl-3 text-right font-medium">Amount</th>
            </tr>
          </thead>

          <tbody>
            {document.items.map((item) => (
              <tr
                key={item.id}
                className="border-b border-[var(--color-border)]"
              >
                <td className="py-4 pr-4 font-medium text-[var(--color-text-primary)]">
                  {item.description}
                </td>

                <td className="px-3 py-4 text-right text-[var(--color-text-secondary)]">
                  {item.quantity}
                </td>

                <td className="px-3 py-4 text-right text-[var(--color-text-secondary)]">
                  {formatMoney(item.rate, document.currency)}
                </td>

                <td className="py-4 pl-3 text-right font-medium text-[var(--color-text-primary)]">
                  {formatMoney(
                    item.quantity * item.rate,
                    document.currency,
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="ml-auto mt-6 w-full space-y-3 sm:w-72">
        <div className="flex justify-between text-sm">
          <span className="text-[var(--color-text-secondary)]">Subtotal</span>
          <span className="font-medium text-[var(--color-text-primary)]">
            {formatMoney(document.subtotal, document.currency)}
          </span>
        </div>

        {document.discount !== undefined && document.discount > 0 && (
          <div className="flex justify-between text-sm">
            <span className="text-[var(--color-text-secondary)]">
              Discount
            </span>
            <span className="font-medium text-[var(--color-text-primary)]">
              −{formatMoney(document.discount, document.currency)}
            </span>
          </div>
        )}

        {document.tax !== undefined && document.tax > 0 && (
          <div className="flex justify-between text-sm">
            <span className="text-[var(--color-text-secondary)]">Tax</span>
            <span className="font-medium text-[var(--color-text-primary)]">
              {formatMoney(document.tax, document.currency)}
            </span>
          </div>
        )}

        <div className="flex justify-between border-t border-[var(--color-border)] pt-3">
          <span className="font-semibold text-[var(--color-text-primary)]">
            Total
          </span>
          <span className="text-lg font-bold text-[var(--color-primary)]">
            {formatMoney(document.total, document.currency)}
          </span>
        </div>

        {document.amountPaid !== undefined && document.amountPaid > 0 && (
          <div className="flex justify-between text-sm">
            <span className="text-[var(--color-text-secondary)]">
              Amount paid
            </span>
            <span className="font-medium text-[var(--color-success)]">
              {formatMoney(document.amountPaid, document.currency)}
            </span>
          </div>
        )}

        <div className="flex justify-between text-sm">
          <span className="font-semibold text-[var(--color-text-primary)]">
            Balance due
          </span>
          <span className="font-semibold text-[var(--color-text-primary)]">
            {formatMoney(document.balanceDue, document.currency)}
          </span>
        </div>
      </div>

      {document.paymentTerms && (
        <DocumentSection title="Payment terms">
          <p className="whitespace-pre-line">{document.paymentTerms}</p>
        </DocumentSection>
      )}

      {document.notes && (
        <DocumentSection title="Notes">
          <p className="whitespace-pre-line">{document.notes}</p>
        </DocumentSection>
      )}
    </>
  );
}

// --------------------------------------------------
// Proposal preview
// --------------------------------------------------

function ProposalPreview({ document }: { document: ProposalDocument }) {
  return (
    <>
      <DocumentHeader
        business={document.business}
        documentType="PROPOSAL"
        number={document.number}
      />

      <div className="mt-7 grid grid-cols-1 gap-6 sm:grid-cols-2">
        <RecipientInformation recipient={document.recipient} />

        <div className="grid grid-cols-2 gap-4 sm:text-right">
          <div>
            <p className="text-xs text-[var(--color-text-secondary)]">
              Issue date
            </p>
            <p className="mt-1 text-sm font-medium text-[var(--color-text-primary)]">
              {formatDocumentDate(document.issueDate)}
            </p>
          </div>

          {document.validUntil && (
            <div>
              <p className="text-xs text-[var(--color-text-secondary)]">
                Valid until
              </p>
              <p className="mt-1 text-sm font-medium text-[var(--color-text-primary)]">
                {formatDocumentDate(document.validUntil)}
              </p>
            </div>
          )}
        </div>
      </div>

      <DocumentSection title="Proposal">
        <h3 className="mb-2 text-xl font-semibold text-[var(--color-text-primary)]">
          {document.title}
        </h3>
        <p className="whitespace-pre-line">{document.overview}</p>
      </DocumentSection>

      {document.requirements && (
        <DocumentSection title="Requirements">
          <p className="whitespace-pre-line">{document.requirements}</p>
        </DocumentSection>
      )}

      <DocumentSection title="Scope of work">
        <p className="whitespace-pre-line">{document.scope}</p>
      </DocumentSection>

      <DocumentSection title="Deliverables">
        <ul className="list-disc space-y-2 pl-5">
          {document.deliverables.map((deliverable, index) => (
            <li key={`${index}-${deliverable}`}>{deliverable}</li>
          ))}
        </ul>
      </DocumentSection>

      {document.timeline && (
        <DocumentSection title="Timeline">
          <p className="whitespace-pre-line">{document.timeline}</p>
        </DocumentSection>
      )}

      {document.pricing !== undefined && (
        <div className="mt-8 rounded-lg bg-[var(--color-primary-soft)] p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
            Proposed price
          </p>

          <p className="mt-2 text-2xl font-bold text-[var(--color-primary)]">
            {formatMoney(document.pricing, document.currency)}
          </p>
        </div>
      )}

      {document.terms && (
        <DocumentSection title="Terms and conditions">
          <p className="whitespace-pre-line">{document.terms}</p>
        </DocumentSection>
      )}

      {document.notes && (
        <DocumentSection title="Additional notes">
          <p className="whitespace-pre-line">{document.notes}</p>
        </DocumentSection>
      )}
    </>
  );
}

// --------------------------------------------------
// Main document preview
// --------------------------------------------------

interface DocumentPreviewProps {
  document: PreviewDocument;
  onDownloadPdf?: () => void;
  downloading?: boolean;
  className?: string;
}

export function DocumentPreview({
  document,
  onDownloadPdf,
  downloading = false,
  className = "",
}: DocumentPreviewProps) {
  return (
    <div className={className}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h2 className="text-base font-semibold text-[var(--color-text-primary)]">
            Document preview
          </h2>

          {document.status && <StatusBadge status={document.status} />}
        </div>

        {onDownloadPdf && (
          <Button
            variant="outline"
            onClick={onDownloadPdf}
            loading={downloading}
            leftIcon={<span aria-hidden="true">↓</span>}
          >
            Download PDF
          </Button>
        )}
      </div>

      <article className="mx-auto w-full max-w-4xl rounded-xl border border-[var(--color-border)] bg-white p-5 shadow-[var(--shadow-card)] sm:p-10">
        {document.type === "invoice" ? (
          <InvoicePreview document={document} />
        ) : (
          <ProposalPreview document={document} />
        )}

        <footer className="mt-10 border-t border-[var(--color-border)] pt-5 text-center text-xs text-[var(--color-text-secondary)]">
          Thank you for your business.
        </footer>
      </article>
    </div>
  );
}