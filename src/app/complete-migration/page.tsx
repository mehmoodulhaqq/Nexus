"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, ShieldCheck } from "lucide-react";

import { createClient } from "@/lib/supabase/browser";
import { migrateGuestWorkspace } from "@/lib/guest/migrate";
import { removeGuestValue } from "@/lib/guest/storage";

function getNextPath(): string {
  const requested = new URLSearchParams(window.location.search).get("next");
  return requested && requested.startsWith("/") && !requested.startsWith("//")
    ? requested
    : "/dashboard";
}

export default function CompleteMigrationPage() {
  const router = useRouter();
  const [next, setNext] = useState("/dashboard");
  const [checking, setChecking] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    void Promise.resolve().then(() => {
      const params = new URLSearchParams(window.location.search);
      const destination = getNextPath();
      setNext(destination);

      // A migration link is issued only by the explicit signup flow. A normal
      // login or a stale browser flag can never start a transfer.
      if (params.get("migrate") !== "1") {
        router.replace(destination);
        return;
      }

      setChecking(false);
    });
  }, [router]);

  async function confirmMigration() {
    setError("");
    setRunning(true);

    try {
      const supabase = createClient();
      const { data: { user }, error: authError } = await supabase.auth.getUser();

      if (authError || !user) {
        throw new Error("Your session could not be verified. Please sign in again.");
      }

      const result = await migrateGuestWorkspace(supabase, user.id);
      removeGuestValue("migration-pending");
      setMessage(
        `Transferred ${result.migratedRecords} records and ${result.migratedAttachments} attachments.`,
      );
      router.replace(next);
      router.refresh();
    } catch (migrationError) {
      setError(
        migrationError instanceof Error
          ? migrationError.message
          : "Your workspace could not be migrated. Your guest data is still saved in this browser.",
      );
    } finally {
      setRunning(false);
    }
  }

  function continueWithoutMigration() {
    removeGuestValue("migration-pending");
    router.replace(next);
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#FAF9FD] px-5 py-12">
      <section className="w-full max-w-md rounded-2xl border border-border bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-soft text-primary">
          {checking || running ? (
            <LoaderCircle size={26} className="animate-spin" />
          ) : error ? (
            <ShieldCheck size={26} />
          ) : (
            <ShieldCheck size={26} />
          )}
        </div>

        <h1 className="mt-5 font-heading text-xl font-bold text-text-main">
          {running ? "Transferring your workspace" : error ? "Transfer needs attention" : "Transfer your guest workspace?"}
        </h1>

        <p className="mt-3 text-sm leading-6 text-text-secondary" role={error ? "alert" : "status"}>
          {checking
            ? "Checking your account..."
            : error || message || "Your guest workspace will be copied into this account. Guest data is cleared only after every record and attachment transfers successfully."}
        </p>

        {!checking && !running && !message && !error && (
          <div className="mt-6 grid gap-3">
            <button
              type="button"
              onClick={() => void confirmMigration()}
              className="w-full rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-white transition hover:bg-primary-hover"
            >
              Transfer workspace
            </button>
            <button
              type="button"
              onClick={continueWithoutMigration}
              className="w-full rounded-lg border border-border px-4 py-3 text-sm font-semibold text-text-main transition hover:bg-surface-subtle"
            >
              Continue without transferring
            </button>
          </div>
        )}

        {error && !running && (
          <div className="mt-3 grid gap-3">
            <button
              type="button"
              onClick={() => void confirmMigration()}
              className="w-full rounded-lg border border-primary px-4 py-3 text-sm font-semibold text-primary hover:bg-primary-soft"
            >
              Try transfer again
            </button>
            <button
              type="button"
              onClick={continueWithoutMigration}
              className="w-full rounded-lg border border-border px-4 py-3 text-sm font-semibold text-text-main hover:bg-surface-subtle"
            >
              Continue without transferring
            </button>
          </div>
        )}
      </section>
    </main>
  );
}
