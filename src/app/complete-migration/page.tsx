
"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, ShieldCheck } from "lucide-react";

import { createClient } from "@/lib/supabase/browser";
import { migrateGuestWorkspace } from "@/lib/guest/migrate";
import {
  readGuestValue,
  removeGuestValue,
} from "@/lib/guest/storage";

export default function CompleteMigrationPage() {
  const router = useRouter();
  const started = useRef(false);

  const [message, setMessage] = useState(
    "Checking your account...",
  );
  const [error, setError] = useState("");

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    async function completeMigration() {
      try {
        const params = new URLSearchParams(window.location.search);
        const requestedNext = params.get("next");

        const next =
          requestedNext &&
          requestedNext.startsWith("/") &&
          !requestedNext.startsWith("//")
            ? requestedNext
            : "/dashboard";

        const migrationPending = readGuestValue<boolean>(
          "migration-pending",
          false,
        );

        // Normal sign-ins should never merge guest data automatically.
        if (!migrationPending) {
          router.replace(next);
          return;
        }

        setMessage("Verifying your account...");

        const supabase = createClient();

        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError || !user) {
          throw new Error(
            "Your session could not be verified. Please sign in again.",
          );
        }

        setMessage("Moving your workspace to your account...");

        const result = await migrateGuestWorkspace(
          supabase,
          user.id,
        );

        removeGuestValue("migration-pending");

        setMessage(
          `Successfully moved ${result.migratedRecords} records and ${result.migratedAttachments} attachments.`,
        );

        router.replace(next);
        router.refresh();
      } catch (migrationError) {
        console.error("Guest workspace migration failed:", migrationError);

        setError(
          migrationError instanceof Error
            ? migrationError.message
            : "Your workspace could not be migrated. Please try again.",
        );
      }
    }

    void completeMigration();
  }, [router]);

  function retry() {
    started.current = false;
    setError("");
    setMessage("Retrying workspace migration...");

    // Re-run the migration after the component reloads.
    window.location.reload();
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#FAF9FD] px-5 py-12">
      <div className="w-full max-w-md rounded-2xl border border-border bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-soft text-primary">
          {error ? (
            <ShieldCheck size={26} />
          ) : (
            <LoaderCircle size={26} className="animate-spin" />
          )}
        </div>

        <h1 className="mt-5 font-heading text-xl font-bold text-text-main">
          {error ? "Migration needs attention" : "Setting up your workspace"}
        </h1>

        <p className="mt-3 text-sm leading-6 text-text-secondary">
          {error || message}
        </p>

        {error ? (
          <button
            type="button"
            onClick={retry}
            className="mt-6 w-full rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-white transition hover:bg-primary-hover"
          >
            Try again
          </button>
        ) : (
          <p className="mt-6 text-xs text-text-secondary">
            Please keep this page open while we transfer your data.
          </p>
        )}
      </div>
    </main>
  );
}