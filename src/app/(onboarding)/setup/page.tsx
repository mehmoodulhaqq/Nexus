
"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { createClient } from "@/lib/supabase/browser";

export default function SetupPage() {
  const router = useRouter();

  const [fullName, setFullName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    let active = true;

    async function checkSession() {
      try {
        const supabase = createClient();
        const { data, error: sessionError } =
          await supabase.auth.getUser();

        if (!active) return;

        if (sessionError || !data.user) {
          router.replace("/dashboard");
          return;
        }

        const metadata = data.user.user_metadata ?? {};

        setFullName(
          typeof metadata.full_name === "string"
            ? metadata.full_name
            : typeof metadata.name === "string"
              ? metadata.name
              : "",
        );

        setBusinessName(
          typeof metadata.business_name === "string"
            ? metadata.business_name
            : "",
        );

        setCheckingSession(false);
      } catch {
        if (active) {
          router.replace("/dashboard");
        }
      }
    }

    void checkSession();

    return () => {
      active = false;
    };
  }, [router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!fullName.trim() || !businessName.trim()) {
      setError("Please complete both fields.");
      return;
    }

    setLoading(true);

    try {
      const supabase = createClient();

      const { error: updateError } = await supabase.auth.updateUser({
        data: {
          full_name: fullName.trim(),
          business_name: businessName.trim(),
        },
      });

      if (updateError) {
        setError(updateError.message);
        return;
      }

      router.replace("/dashboard");
      router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (checkingSession) {
    return (
      <main className="flex min-h-screen items-center justify-center text-sm text-text-secondary">
        Preparing your workspace...
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-5 py-12">
      <div className="w-full max-w-lg rounded-2xl border border-border bg-white p-8 shadow-sm">
        <div className="mb-8">
          <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-xl font-bold text-white">
            N
          </div>

          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-primary">
            Workspace setup
          </p>

          <h1 className="font-heading text-2xl font-bold">
            Let&apos;s set up your business
          </h1>

          <p className="mt-2 text-sm text-text-secondary">
            Add a few details to personalize your Nexus workspace.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label
              htmlFor="fullName"
              className="mb-2 block text-sm font-medium"
            >
              Your name
            </label>

            <input
              id="fullName"
              required
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              className="w-full rounded-lg border border-border px-3 py-2.5 outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
              placeholder="Your full name"
            />
          </div>

          <div>
            <label
              htmlFor="businessName"
              className="mb-2 block text-sm font-medium"
            >
              Business or workspace name
            </label>

            <input
              id="businessName"
              required
              value={businessName}
              onChange={(event) => setBusinessName(event.target.value)}
              className="w-full rounded-lg border border-border px-3 py-2.5 outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
              placeholder="e.g. Mehmood Studio"
            />
          </div>

          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
          >
            {loading ? "Saving..." : "Finish setup"}
          </button>
        </form>
      </div>
    </main>
  );
}
