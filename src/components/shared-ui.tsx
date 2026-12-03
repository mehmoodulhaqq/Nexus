
"use client";

import {
  forwardRef,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";

// --------------------------------------------------
// Button
// --------------------------------------------------

type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  loading?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
}

const buttonVariants: Record<ButtonVariant, string> = {
  primary:
    "primary-action bg-[var(--color-primary)] !text-white hover:bg-[var(--color-primary-hover)]",
  secondary:
    "bg-[var(--color-primary-soft)] text-[var(--color-text-primary)] hover:bg-[var(--color-primary-tint)]",
  outline:
    "border border-[var(--color-border)] bg-white text-[var(--color-text-primary)] hover:bg-[var(--color-surface-subtle)]",
  ghost:
    "bg-transparent text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-text-primary)]",
  danger: "bg-[var(--color-danger)] text-white hover:opacity-90",
};

export function Button({
  children,
  variant = "primary",
  loading = false,
  leftIcon,
  rightIcon,
  disabled,
  className = "",
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${buttonVariants[variant]} ${className}`}
      {...props}
    >
      {loading ? (
        <span
          aria-hidden="true"
          className="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent"
        />
      ) : (
        leftIcon
      )}

      {children}
      {!loading && rightIcon}
    </button>
  );
}

// --------------------------------------------------
// Icon button
// --------------------------------------------------

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
}

export function IconButton({
  label,
  className = "",
  ...props
}: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`inline-flex h-9 w-9 items-center justify-center rounded-lg text-sm text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
      {...props}
    />
  );
}

// --------------------------------------------------
// Input
// --------------------------------------------------

export function Input({
  className = "",
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={`h-10 w-full rounded-lg border border-[var(--color-border)] bg-white px-3 text-sm text-[var(--color-text-primary)] outline-none transition placeholder:text-[var(--color-text-secondary)] focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary-soft)] disabled:cursor-not-allowed disabled:bg-[var(--color-surface-subtle)] ${className}`}
      {...props}
    />
  );
}

// --------------------------------------------------
// Textarea
// --------------------------------------------------

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement>
>(function Textarea({ className = "", ...props }, ref) {
  return (
    <textarea
      ref={ref}
      className={`w-full rounded-lg border border-[var(--color-border)] bg-white px-3 py-2.5 text-sm text-[var(--color-text-primary)] outline-none transition placeholder:text-[var(--color-text-secondary)] focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary-soft)] disabled:cursor-not-allowed disabled:bg-[var(--color-surface-subtle)] ${className}`}
      {...props}
    />
  );
});

// --------------------------------------------------
// Select
// --------------------------------------------------

export interface SelectOption {
  label: string;
  value: string;
  disabled?: boolean;
}

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  options: SelectOption[];
  placeholder?: string;
}

export function Select({
  options,
  placeholder,
  className = "",
  ...props
}: SelectProps) {
  return (
    <select
      className={`h-10 w-full rounded-lg border border-[var(--color-border)] bg-white px-3 text-sm text-[var(--color-text-primary)] outline-none transition focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary-soft)] disabled:cursor-not-allowed disabled:bg-[var(--color-surface-subtle)] ${className}`}
      {...props}
    >
      {placeholder && (
        <option value="" disabled>
          {placeholder}
        </option>
      )}

      {options.map((option) => (
        <option
          key={option.value}
          value={option.value}
          disabled={option.disabled}
        >
          {option.label}
        </option>
      ))}
    </select>
  );
}

// --------------------------------------------------
// Form field
// --------------------------------------------------

interface FormFieldProps {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
}

export function FormField({
  label,
  htmlFor,
  error,
  hint,
  required,
  children,
  className = "",
}: FormFieldProps) {
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label
        htmlFor={htmlFor}
        className="text-sm font-medium text-[var(--color-text-primary)]"
      >
        {label}
        {required && <span className="ml-1 text-[var(--color-danger)]">*</span>}
      </label>

      {children}

      {error && (
        <p className="text-xs text-[var(--color-danger)]" role="alert">
          {error}
        </p>
      )}

      {!error && hint && (
        <p className="text-xs text-[var(--color-text-secondary)]">{hint}</p>
      )}
    </div>
  );
}

// --------------------------------------------------
// Status badge
// --------------------------------------------------

type StatusTone = "success" | "warning" | "danger" | "info" | "neutral";

const statusTones: Record<string, StatusTone> = {
  paid: "success",
  completed: "success",
  accepted: "success",
  active: "success",

  pending: "warning",
  sent: "warning",
  "partially paid": "warning",
  "in progress": "warning",

  overdue: "danger",
  declined: "danger",
  cancelled: "danger",

  draft: "neutral",
  "not started": "neutral",

  "on hold": "info",
};

const toneClasses: Record<StatusTone, string> = {
  success:
    "bg-green-50 text-[var(--color-success)] ring-1 ring-inset ring-green-200",
  warning:
    "bg-amber-50 text-[var(--color-warning)] ring-1 ring-inset ring-amber-200",
  danger:
    "bg-red-50 text-[var(--color-danger)] ring-1 ring-inset ring-red-200",
  info: "bg-blue-50 text-[var(--color-info)] ring-1 ring-inset ring-blue-200",
  neutral:
    "bg-[var(--color-surface-subtle)] text-[var(--color-text-secondary)] ring-1 ring-inset ring-[var(--color-border)]",
};

interface StatusBadgeProps {
  status: string;
  tone?: StatusTone;
  className?: string;
}

export function StatusBadge({
  status,
  tone,
  className = "",
}: StatusBadgeProps) {
  const normalized = status.toLowerCase().replaceAll("_", " ");
  const selectedTone = tone ?? statusTones[normalized] ?? "neutral";

  const label = normalized.replace(/\b\w/g, (character) =>
    character.toUpperCase(),
  );

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${toneClasses[selectedTone]} ${className}`}
    >
      {label}
    </span>
  );
}

// --------------------------------------------------
// Metric card
// --------------------------------------------------

interface MetricCardProps {
  title: string;
  value: string;
  description?: string;
  icon?: ReactNode;
  trend?: string;
  className?: string;
}

export function MetricCard({
  title,
  value,
  description,
  icon,
  trend,
  className = "",
}: MetricCardProps) {
  return (
    <section
      className={`rounded-xl border border-[var(--color-border)] bg-white p-5 shadow-[var(--shadow-card)] ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-[var(--color-text-secondary)]">
            {title}
          </p>

          <p className="mt-2 text-2xl font-semibold tracking-tight text-[var(--color-text-primary)]">
            {value}
          </p>
        </div>

        {icon && (
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
            {icon}
          </div>
        )}
      </div>

      {(description || trend) && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[var(--color-text-secondary)]">
          {trend && (
            <span className="font-medium text-[var(--color-success)]">
              {trend}
            </span>
          )}
          {description && <span>{description}</span>}
        </div>
      )}
    </section>
  );
}

// --------------------------------------------------
// Empty state
// --------------------------------------------------

interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
  icon?: ReactNode;
  className?: string;
}

export function EmptyState({
  title,
  description,
  action,
  icon,
  className = "",
}: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--color-border)] bg-white px-6 py-12 text-center ${className}`}
    >
      {icon && (
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
          {icon}
        </div>
      )}

      <h3 className="text-base font-semibold text-[var(--color-text-primary)]">
        {title}
      </h3>

      <p className="mt-2 max-w-sm text-sm leading-6 text-[var(--color-text-secondary)]">
        {description}
      </p>

      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
