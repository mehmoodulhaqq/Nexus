
export type DiscountType = "fixed" | "percent";

export interface InvoiceLineItemInput {
  quantity: number;
  unit_price: number;
}

export interface InvoiceCalculationInput {
  items: InvoiceLineItemInput[];
  discount_type?: DiscountType | null;
  discount_value?: number;
  tax_rate?: number;
}

export interface InvoiceTotals {
  subtotal: number;
  discount_amount: number;
  taxable_amount: number;
  tax_amount: number;
  total_amount: number;
}

export interface PaymentAmount {
  amount: number;
}

/**
 * Rounds a monetary value to two decimal places.
 */
export function roundMoney(value: number): number {
  if (!Number.isFinite(value)) {
    throw new Error("Financial values must be valid numbers.");
  }

  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Calculates one invoice line total.
 */
export function calculateLineTotal(
  quantity: number,
  unitPrice: number,
): number {
  if (!Number.isFinite(quantity) || quantity <= 0) {
    throw new Error("Quantity must be greater than zero.");
  }

  if (!Number.isFinite(unitPrice) || unitPrice < 0) {
    throw new Error("Unit price cannot be negative.");
  }

  return roundMoney(quantity * unitPrice);
}

/**
 * Calculates subtotal, discount, taxable amount, tax and final total.
 *
 * Tax is calculated after the discount.
 * A discount cannot reduce the taxable amount below zero.
 */
export function calculateInvoiceTotals(
  input: InvoiceCalculationInput,
): InvoiceTotals {
  const {
    items,
    discount_type = null,
    discount_value = 0,
    tax_rate = 0,
  } = input;

  if (!items.length) {
    throw new Error("An invoice must contain at least one line item.");
  }

  if (!Number.isFinite(discount_value) || discount_value < 0) {
    throw new Error("Discount cannot be negative.");
  }

  if (!Number.isFinite(tax_rate) || tax_rate < 0 || tax_rate > 100) {
    throw new Error("Tax rate must be between 0 and 100.");
  }

  const subtotal = roundMoney(
    items.reduce(
      (total, item) =>
        total + calculateLineTotal(item.quantity, item.unit_price),
      0,
    ),
  );

  let discountAmount = 0;

  if (discount_type === "fixed") {
    discountAmount = Math.min(discount_value, subtotal);
  }

  if (discount_type === "percent") {
    if (discount_value > 100) {
      throw new Error("Percentage discount cannot exceed 100%.");
    }

    discountAmount = subtotal * (discount_value / 100);
  }

  discountAmount = roundMoney(discountAmount);

  const taxableAmount = roundMoney(
    Math.max(0, subtotal - discountAmount),
  );

  const taxAmount = roundMoney(taxableAmount * (tax_rate / 100));

  const totalAmount = roundMoney(taxableAmount + taxAmount);

  return {
    subtotal,
    discount_amount: discountAmount,
    taxable_amount: taxableAmount,
    tax_amount: taxAmount,
    total_amount: totalAmount,
  };
}

/**
 * Adds all recorded payments for an invoice.
 */
export function calculateAmountPaid(
  payments: PaymentAmount[],
): number {
  return roundMoney(
    payments.reduce((total, payment) => {
      if (!Number.isFinite(payment.amount) || payment.amount < 0) {
        throw new Error("Payment amounts must be valid and non-negative.");
      }

      return total + payment.amount;
    }, 0),
  );
}

/**
 * Calculates the remaining invoice balance.
 */
export function calculateBalanceDue(
  totalAmount: number,
  amountPaid: number,
): number {
  if (totalAmount < 0 || amountPaid < 0) {
    throw new Error("Amounts cannot be negative.");
  }

  return roundMoney(Math.max(0, totalAmount - amountPaid));
}

/**
 * Returns the payment status based on the actual amounts.
 * Draft invoices remain drafts until explicitly issued.
 */
export function calculatePaymentStatus(
  totalAmount: number,
  amountPaid: number,
): "unpaid" | "partially_paid" | "paid" {
  if (totalAmount < 0 || amountPaid < 0) {
    throw new Error("Amounts cannot be negative.");
  }

  if (totalAmount === 0 || amountPaid >= totalAmount) {
    return "paid";
  }

  if (amountPaid > 0) {
    return "partially_paid";
  }

  return "unpaid";
}

/**
 * Determines whether an invoice is overdue.
 * The invoice must have a remaining balance and a past due date.
 */
export function isInvoiceOverdue(
  dueDate: string | null | undefined,
  balanceDue: number,
  today = new Date(),
): boolean {
  if (!dueDate || balanceDue <= 0) return false;

  const due = new Date(`${dueDate}T00:00:00`);
  const current = new Date(today);

  if (Number.isNaN(due.getTime())) return false;

  due.setHours(0, 0, 0, 0);
  current.setHours(0, 0, 0, 0);

  return due < current;
}

/**
 * Calculates a project's progress from completed tasks.
 */
export function calculateProjectProgress(
  totalTasks: number,
  completedTasks: number,
): number {
  if (totalTasks <= 0) return 0;

  const safeCompleted = Math.min(
    Math.max(completedTasks, 0),
    totalTasks,
  );

  return Math.round((safeCompleted / totalTasks) * 100);
}

/**
 * Sums numeric values safely.
 */
export function sumAmounts(amounts: number[]): number {
  return roundMoney(
    amounts.reduce((total, amount) => {
      if (!Number.isFinite(amount)) {
        throw new Error("All amounts must be valid numbers.");
      }

      return total + amount;
    }, 0),
  );
}
