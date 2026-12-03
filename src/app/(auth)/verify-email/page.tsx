"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { createClient } from "@/lib/supabase/browser";

export default function VerifyEmailPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [migrateWorkspace, setMigrateWorkspace] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setEmail(params.get("email") ?? "");
    setMigrateWorkspace(params.get("migrate") === "1");
  }, []);

  function getEmailRedirectTo() {
    const callback = new URL("/callback", window.location.origin);
    callback.searchParams.set("next", "/dashboard");
    callback.searchParams.set("signup", "1");
    if (migrateWorkspace) callback.searchParams.set("migrate", "1");
    return callback.toString();
  }

  function finishVerification() {
    router.replace(
      migrateWorkspace
        ? "/complete-migration?next=/setup&migrate=1"
        : "/setup",
    );
    router.refresh();
  }

  async function handleVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    setVerifying(true);

    try {
      const { error: verifyError } = await createClient().auth.verifyOtp({
        email: email.trim(),
        token: code,
        type: "signup",
      });

      if (verifyError) throw verifyError;
      finishVerification();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "We could not verify that code. Check it and try again.",
      );
    } finally {
      setVerifying(false);
    }
  }

  async function handleResend() {
    setError("");
    setMessage("");
    setResending(true);

    try {
      const { error: resendError } = await createClient().auth.resend({
        type: "signup",
        email: email.trim(),
        options: { emailRedirectTo: getEmailRedirectTo() },
      });

      if (resendError) throw resendError;
      setMessage("A new verification email is on its way. Check your inbox.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "We could not resend the verification email.",
      );
    } finally {
      setResending(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-5 py-12">
      <section className="w-full max-w-md rounded-2xl border border-border bg-white p-8 shadow-sm">
        <div className="mb-8">
          <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-xl font-bold text-white">
            N
          </div>
          <h1 className="font-heading text-2xl font-bold">Verify your email</h1>
          <p className="mt-2 text-sm leading-6 text-text-secondary">
            A verification email has been sent. Enter its six-digit code here,
            or open the confirmation link in the message.
          </p>
        </div>

        <form onSubmit={handleVerify} className="space-y-5">
          <div>
            <label htmlFor="email" className="mb-2 block text-sm font-medium">
              Email address
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              disabled={verifying || resending}
              className="w-full rounded-lg border border-border px-3 py-2.5 outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
              placeholder="you@example.com"
            />
          </div>

          <div>
            <label htmlFor="code" className="mb-2 block text-sm font-medium">
              Verification code
            </label>
            <input
              id="code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              value={code}
              onChange={(event) =>
                setCode(event.target.value.replace(/\D/g, "").slice(0, 6))
              }
              disabled={verifying || resending}
              className="w-full rounded-lg border border-border px-3 py-3 text-center text-xl tracking-[0.4em] outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
              placeholder="000000"
              aria-describedby="code-help"
            />
            <p id="code-help" className="mt-2 text-xs text-text-secondary">
              Check your inbox and spam folder for the code.
            </p>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-lg bg-red-50 p-3 text-sm text-danger"
            >
              {error}
            </p>
          )}
          {message && (
            <p
              role="status"
              className="rounded-lg bg-green-50 p-3 text-sm text-success"
            >
              {message}
            </p>
          )}

          <button
            type="submit"
            disabled={verifying || resending}
            className="w-full rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-white transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {verifying ? "Verifying..." : "Verify email"}
          </button>
        </form>

        <button
          type="button"
          onClick={handleResend}
          disabled={!email.trim() || verifying || resending}
          className="mt-3 w-full rounded-lg border border-primary px-4 py-3 text-sm font-semibold text-primary transition hover:bg-primary-soft disabled:cursor-not-allowed disabled:opacity-60"
        >
          {resending ? "Sending..." : "Resend verification email"}
        </button>

        <p className="mt-6 text-center text-sm text-text-secondary">
          Already verified?{" "}
          <Link
            href="/sign-in"
            className="font-semibold text-primary hover:underline"
          >
            Sign in
          </Link>
        </p>
      </section>
    </main>
  );
}
