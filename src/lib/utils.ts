
import { clsx, type ClassValue } from "clsx";
import { format, formatDistanceToNow, parseISO } from "date-fns";
import { twMerge } from "tailwind-merge";

/**
 * Combines conditional class names and resolves Tailwind conflicts.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/**
 * Formats a numeric amount using the selected currency.
 */
export function formatCurrency(
  amount: number,
  currency = "USD",
  locale = "en-US",
): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(amount);
}

/**
 * Formats a date-only value (YYYY-MM-DD) or a valid date string.
 */
export function formatDate(
  value: string | Date | null | undefined,
  pattern = "dd MMM yyyy",
): string {
  if (!value) return "—";

  const date = value instanceof Date ? value : parseISO(value);

  if (Number.isNaN(date.getTime())) return "—";

  return format(date, pattern);
}

/**
 * Formats a date with its time.
 */
export function formatDateTime(
  value: string | Date | null | undefined,
): string {
  return formatDate(value, "dd MMM yyyy, hh:mm a");
}

/**
 * Returns a relative date such as "3 days ago".
 */
export function formatRelativeDate(
  value: string | Date | null | undefined,
): string {
  if (!value) return "—";

  const date = value instanceof Date ? value : parseISO(value);

  if (Number.isNaN(date.getTime())) return "—";

  return formatDistanceToNow(date, { addSuffix: true });
}

/**
 * Creates initials from a person's or business's name.
 */
export function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);

  if (words.length === 0) return "?";

  return words
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join("");
}

/**
 * Converts text into a URL-friendly slug.
 */
export function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Shortens text without cutting it in the middle of a word.
 */
export function truncateText(
  value: string,
  maxLength = 100,
): string {
  const text = value.trim();

  if (text.length <= maxLength) return text;

  const shortened = text.slice(0, maxLength).trimEnd();
  const lastSpace = shortened.lastIndexOf(" ");

  return `${shortened.slice(0, lastSpace > 0 ? lastSpace : maxLength)}…`;
}

/**
 * Converts bytes into a readable file size.
 */
export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "—";
  if (bytes === 0) return "0 Bytes";

  const units = ["Bytes", "KB", "MB", "GB", "TB"];
  const index = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1,
  );

  const size = bytes / 1024 ** index;

  return `${size.toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
}

/**
 * Converts a status value into a readable label.
 * Example: "partially_paid" -> "Partially Paid"
 */
export function formatStatusLabel(status: string): string {
  return status
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

/**
 * Safely converts a value into a finite number.
 */
export function toSafeNumber(value: unknown, fallback = 0): number {
  const number = Number(value);

  return Number.isFinite(number) ? number : fallback;
}
