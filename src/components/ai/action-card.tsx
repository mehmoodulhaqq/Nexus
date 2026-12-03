"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, ExternalLink, LoaderCircle, X } from "lucide-react";
import type { PendingAIAction } from "@/lib/ai/tools";

type ActionCardProps = {
  action: PendingAIAction;
  onConfirm: (action: PendingAIAction) => void;
  onCancel: () => void;
  saving?: boolean;
};

type ActionResult = { message: string; url: string; record?: Record<string, unknown> };

const ACTION_LABELS: Record<string, string> = {
  create_client: "Create client",
  create_project: "Create project",
  create_proposal: "Create proposal draft",
  create_invoice: "Create invoice draft",
  update_client: "Update client",
  update_project: "Update project",
  update_proposal: "Update proposal",
  update_invoice: "Update invoice",
};

export function AIActionCard({
  action,
  onConfirm,
  onCancel,
  saving = false,
}: ActionCardProps) {
  const [json, setJson] = useState(() => JSON.stringify(action.args, null, 2));
  const [parseError, setParseError] = useState("");

  function confirm() {
    try {
      const args: unknown = JSON.parse(json);
      if (!args || typeof args !== "object" || Array.isArray(args)) {
        throw new Error("Enter a JSON object to review this action.");
      }
      setParseError("");
      onConfirm({ name: action.name, args: args as Record<string, unknown> });
    } catch (error) {
      setParseError(error instanceof Error ? error.message : "Invalid JSON.");
    }
  }

  return (
    <section className="mx-auto w-full max-w-3xl rounded-xl border border-primary/30 bg-white p-4 shadow-sm sm:p-5" aria-label="Review AI action">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-primary">Review before saving</p>
          <h3 className="mt-1 font-semibold text-text-main">{ACTION_LABELS[action.name] ?? "Review action"}</h3>
          <p className="mt-1 text-xs text-text-secondary">Edit the draft below, then confirm to save it to your workspace.</p>
        </div>
        <button type="button" onClick={onCancel} disabled={saving} aria-label="Cancel action" className="rounded-lg p-2 text-text-secondary hover:bg-primary-soft disabled:opacity-50">
          <X size={17} />
        </button>
      </div>
      <label htmlFor="ai-action-json" className="mb-2 mt-4 block text-xs font-medium text-text-main">Action details (JSON)</label>
      <textarea
        id="ai-action-json"
        value={json}
        onChange={(event) => setJson(event.target.value)}
        disabled={saving}
        rows={Math.min(14, Math.max(5, json.split("\n").length))}
        className="w-full rounded-lg border border-border bg-[#FCFBFE] p-3 font-mono text-xs leading-5 text-text-main outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:opacity-60"
        spellCheck={false}
      />
      {parseError && <p role="alert" className="mt-2 text-xs text-danger">{parseError}</p>}
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <button type="button" onClick={onCancel} disabled={saving} className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-text-secondary hover:bg-[#FAF8FF] disabled:opacity-50">Cancel</button>
        <button type="button" onClick={confirm} disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition hover:bg-primary-hover disabled:opacity-60">
          {saving ? <LoaderCircle size={15} className="animate-spin" /> : <Check size={15} />}
          {saving ? "Saving..." : "Confirm and save"}
        </button>
      </div>
    </section>
  );
}

export function AIActionResultCard({ result }: { result: ActionResult }) {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm">
      <p className="font-medium text-green-900">{result.message}</p>
      <Link href={result.url} className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline">
        Open record <ExternalLink size={14} />
      </Link>
    </div>
  );
}
