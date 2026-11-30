
import "server-only";

import React from "react";
import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  renderToBuffer,
} from "@react-pdf/renderer";

export interface InvoicePDFItem {
  id?: string;
  description: string;
  quantity: number;
  rate: number;
  amount: number;
}

export interface InvoicePDFData {
  invoice_number: string;
  status: string;
  issue_date: string;
  due_date: string;
  currency: string;

  subtotal: number;
  discount_amount: number;
  tax_amount: number;
  total: number;
  amount_paid: number;

  notes?: string | null;
  payment_terms?: string | null;

  business_snapshot: {
    business_name?: string;
    email?: string | null;
    phone?: string | null;
    website?: string | null;
    address?: string | null;
    city?: string | null;
    country?: string | null;
    tax_number?: string | null;
  };

  client_snapshot: {
    name?: string;
    company?: string | null;
    email?: string | null;
    phone?: string | null;
    address?: string | null;
  };

  items: InvoicePDFItem[];
}

const styles = StyleSheet.create({
  page: {
    paddingTop: 42,
    paddingBottom: 48,
    paddingHorizontal: 44,
    fontFamily: "Helvetica",
    fontSize: 9,
    color: "#242235",
    backgroundColor: "#FFFFFF",
  },

  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    paddingBottom: 22,
    borderBottomWidth: 1,
    borderBottomColor: "#EAE8F1",
  },

  businessName: {
    fontSize: 17,
    fontFamily: "Helvetica-Bold",
    marginBottom: 7,
  },

  muted: {
    color: "#777487",
    lineHeight: 1.6,
  },

  documentLabel: {
    fontSize: 23,
    fontFamily: "Helvetica-Bold",
    color: "#8B7CF6",
    textAlign: "right",
  },

  documentNumber: {
    marginTop: 7,
    fontSize: 10,
    textAlign: "right",
  },

  section: {
    marginTop: 24,
  },

  sectionLabel: {
    fontSize: 8,
    color: "#777487",
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: 8,
  },

  clientName: {
    fontSize: 11,
    fontFamily: "Helvetica-Bold",
    marginBottom: 4,
  },

  detailsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 20,
  },

  detailsColumn: {
    flex: 1,
  },

  table: {
    marginTop: 28,
  },

  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#F0EDFF",
    paddingVertical: 10,
    paddingHorizontal: 9,
    color: "#4F46A5",
    fontFamily: "Helvetica-Bold",
  },

  tableRow: {
    flexDirection: "row",
    paddingVertical: 11,
    paddingHorizontal: 9,
    borderBottomWidth: 1,
    borderBottomColor: "#F0EEF5",
  },

  description: {
    flex: 4,
    paddingRight: 10,
  },

  quantity: {
    flex: 1,
    textAlign: "right",
  },

  rate: {
    flex: 1.5,
    textAlign: "right",
  },

  amount: {
    flex: 1.5,
    textAlign: "right",
  },

  totals: {
    marginTop: 20,
    marginLeft: "auto",
    width: 220,
  },

  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 5,
  },

  grandTotal: {
    borderTopWidth: 1,
    borderTopColor: "#EAE8F1",
    marginTop: 6,
    paddingTop: 10,
    fontSize: 12,
    fontFamily: "Helvetica-Bold",
  },

  balance: {
    color: "#8B7CF6",
    fontFamily: "Helvetica-Bold",
  },

  notes: {
    marginTop: 24,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: "#EAE8F1",
  },

  footer: {
    position: "absolute",
    bottom: 22,
    left: 44,
    right: 44,
    borderTopWidth: 1,
    borderTopColor: "#EAE8F1",
    paddingTop: 8,
    color: "#9996A8",
    fontSize: 8,
    textAlign: "center",
  },
});

function money(value: number, currency: string) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

function dateLabel(value: string) {
  if (!value) return "—";

  const date = new Date(`${value.slice(0, 10)}T00:00:00`);

  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function line(
  label: string,
  value: string,
  key: string,
  valueStyle?: React.ComponentProps<typeof Text>["style"],
) {
  return React.createElement(
    View,
    { style: styles.totalRow, key },
    React.createElement(Text, { style: styles.muted }, label),
    React.createElement(Text, { style: valueStyle }, value),
  );
}

function InvoiceDocument({ invoice }: { invoice: InvoicePDFData }) {
  const business = invoice.business_snapshot || {};
  const client = invoice.client_snapshot || {};

  const balance = Math.max(
    0,
    Number(invoice.total) - Number(invoice.amount_paid),
  );

  const businessAddress = [
    business.address,
    business.city,
    business.country,
  ]
    .filter(Boolean)
    .join(", ");

  const elements = [
    React.createElement(
      View,
      { style: styles.header, key: "header" },
      React.createElement(
        View,
        { key: "business" },
        React.createElement(
          Text,
          { style: styles.businessName },
          business.business_name || "Your Business",
        ),
        business.email &&
          React.createElement(Text, { style: styles.muted }, business.email),
        business.phone &&
          React.createElement(Text, { style: styles.muted }, business.phone),
        businessAddress &&
          React.createElement(Text, { style: styles.muted }, businessAddress),
        business.website &&
          React.createElement(Text, { style: styles.muted }, business.website),
        business.tax_number &&
          React.createElement(
            Text,
            { style: styles.muted },
            `Tax number: ${business.tax_number}`,
          ),
      ),
      React.createElement(
        View,
        { key: "invoice-heading" },
        React.createElement(
          Text,
          { style: styles.documentLabel },
          "INVOICE",
        ),
        React.createElement(
          Text,
          { style: styles.documentNumber },
          `#${invoice.invoice_number}`,
        ),
        React.createElement(
          Text,
          { style: [styles.muted, { textAlign: "right" }] },
          invoice.status.toUpperCase(),
        ),
      ),
    ),

    React.createElement(
      View,
      { style: [styles.section, styles.detailsRow], key: "details" },
      React.createElement(
        View,
        { style: styles.detailsColumn },
        React.createElement(Text, { style: styles.sectionLabel }, "Bill to"),
        React.createElement(
          Text,
          { style: styles.clientName },
          client.name || "Client",
        ),
        client.company &&
          React.createElement(Text, { style: styles.muted }, client.company),
        client.email &&
          React.createElement(Text, { style: styles.muted }, client.email),
        client.phone &&
          React.createElement(Text, { style: styles.muted }, client.phone),
        client.address &&
          React.createElement(Text, { style: styles.muted }, client.address),
      ),
      React.createElement(
        View,
        { style: [styles.detailsColumn, { alignItems: "flex-end" }] },
        React.createElement(
          Text,
          { style: styles.sectionLabel },
          "Invoice details",
        ),
        React.createElement(
          Text,
          { style: styles.muted },
          `Issue date: ${dateLabel(invoice.issue_date)}`,
        ),
        React.createElement(
          Text,
          { style: styles.muted },
          `Due date: ${dateLabel(invoice.due_date)}`,
        ),
        React.createElement(
          Text,
          { style: styles.muted },
          `Currency: ${invoice.currency}`,
        ),
      ),
    ),

    React.createElement(
      View,
      { style: styles.table, key: "items" },
      React.createElement(
        View,
        { style: styles.tableHeader },
        React.createElement(Text, { style: styles.description }, "Description"),
        React.createElement(Text, { style: styles.quantity }, "Qty"),
        React.createElement(Text, { style: styles.rate }, "Rate"),
        React.createElement(Text, { style: styles.amount }, "Amount"),
      ),
      ...invoice.items.map((item, index) =>
        React.createElement(
          View,
          { style: styles.tableRow, key: item.id || `item-${index}` },
          React.createElement(
            Text,
            { style: styles.description },
            item.description,
          ),
          React.createElement(
            Text,
            { style: styles.quantity },
            String(item.quantity),
          ),
          React.createElement(
            Text,
            { style: styles.rate },
            money(item.rate, invoice.currency),
          ),
          React.createElement(
            Text,
            { style: styles.amount },
            money(item.amount, invoice.currency),
          ),
        ),
      ),
    ),

    React.createElement(
      View,
      { style: styles.totals, key: "totals" },
      line("Subtotal", money(invoice.subtotal, invoice.currency), "subtotal"),
      line(
        "Discount",
        `-${money(invoice.discount_amount, invoice.currency)}`,
        "discount",
      ),
      line("Tax", money(invoice.tax_amount, invoice.currency), "tax"),
      line(
        "Total",
        money(invoice.total, invoice.currency),
        "total",
        styles.grandTotal,
      ),
      line(
        "Paid",
        money(invoice.amount_paid, invoice.currency),
        "paid",
      ),
      line(
        "Balance due",
        money(balance, invoice.currency),
        "balance",
        styles.balance,
      ),
    ),

    invoice.payment_terms &&
      React.createElement(
        View,
        { style: styles.notes, key: "payment-terms" },
        React.createElement(
          Text,
          { style: { fontFamily: "Helvetica-Bold", marginBottom: 6 } },
          "Payment terms",
        ),
        React.createElement(
          Text,
          { style: styles.muted },
          invoice.payment_terms,
        ),
      ),

    invoice.notes &&
      React.createElement(
        View,
        { style: styles.notes, key: "notes" },
        React.createElement(
          Text,
          { style: { fontFamily: "Helvetica-Bold", marginBottom: 6 } },
          "Notes",
        ),
        React.createElement(Text, { style: styles.muted }, invoice.notes),
      ),

    React.createElement(
      Text,
      { style: styles.footer, fixed: true, key: "footer" },
      `${business.business_name || "Nexus"} · Thank you for your business`,
    ),
  ].filter(Boolean);

  return React.createElement(
    Document,
    { title: `Invoice ${invoice.invoice_number}` },
    React.createElement(
      Page,
      { size: "A4", style: styles.page },
      ...elements,
    ),
  );
}

/**
 * Generates a PDF buffer for an invoice.
 *
 * Call this from a server route or server action.
 * Do not import it into a client component.
 */
export async function generateInvoicePdf(
  invoice: InvoicePDFData,
): Promise<Buffer> {
  if (!invoice.invoice_number) {
    throw new Error("Invoice number is required.");
  }

  if (!/^[A-Z]{3}$/.test(invoice.currency)) {
    throw new Error("Invoice currency must be a three-letter code.");
  }

  if (!Array.isArray(invoice.items)) {
    throw new Error("Invoice items must be provided.");
  }

  const document = React.createElement(InvoiceDocument, {
    invoice,
  }) as unknown as React.ReactElement<
    React.ComponentProps<typeof Document>
  >;

  const pdfBuffer = await renderToBuffer(document);

  return Buffer.from(pdfBuffer);
}
