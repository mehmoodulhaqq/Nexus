
"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";

const supabase = createClient();

function GoogleIcon() {
  return (
    <svg
      viewBox="0 0 48 48"
      aria-hidden="true"
      className="h-5 w-5"
    >
      <path
        fill="#FFC107"
        d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.7c3.9-3.6 6-8.8 6-15Z"
      />
      <path
        fill="#FF3D00"
        d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.7-5.1c-1.8 1.2-4 1.9-6.8 1.9-5.2 0-9.6-3.5-11.2-8.2H5.9v5.2A20 20 0 0 0 24 44Z"
      />
      <path
        fill="#4CAF50"
        d="M12.8 27.7a12 12 0 0 1 0-7.4v-5.2H5.9a20 20 0 0 0 0 17.8l6.9-5.2Z"
      />
      <path
        fill="#1976D2"
        d="M24 12.1c3 0 5.7 1 7.8 3.1l5.8-5.8A19.4 19.4 0 0 0 24 4 20 20 0 0 0 5.9 15.1l6.9 5.2c1.6-4.7 6-8.2 11.2-8.2Z"
      />
    </svg>
  );
}

export default function SignUpPage() {
  const router = useRouter();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [canResend, setCanResend] = useState(false);
  const [resending, setResending] = useState(false);

  const emailRedirectTo = () =>
    `${window.location.origin}/callback?next=/dashboard`;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setMessage("");
    setCanResend(false);
    setLoading(true);

    try {
      // Check whether the visitor already has a guest session.
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) {
        throw userError;
      }

      if (user?.is_anonymous) {
        // Upgrade the existing guest account.
        // This preserves the user's Supabase ID and workspace data.
        const { data, error: updateError } =
          await supabase.auth.updateUser(
  {
    email: email.trim(),
    password,
    data: {
      full_name: name.trim(),
    },
  },
  {
    emailRedirectTo: emailRedirectTo(),
  },
);

        if (updateError) {
          throw updateError;
        }

        // Email verification may be required.
        if (!data.user?.email_confirmed_at) {
          setCanResend(true);
          setMessage(
            "Your account details have been saved. Please check your email to confirm your address.",
          );
          return;
        }

        router.replace("/dashboard");
        router.refresh();
        return;
      }

      // Normal registration for visitors without a guest session.
      const { data, error: signUpError } =
        await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              full_name: name.trim(),
            },
            emailRedirectTo: emailRedirectTo(),
          },
        });

      if (signUpError) {
        throw signUpError;
      }

      if (data.session) {
        router.replace("/dashboard");
        router.refresh();
        return;
      }

      setCanResend(true);
      setMessage(
        "Your account has been created. Please check your inbox and confirm your email address before signing in.",
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while creating your account.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleSignUp() {
    setError("");
    setMessage("");
    setGoogleLoading(true);

    try {
      // Google OAuth does not automatically upgrade an anonymous user.
      // Do not silently replace the guest session and lose its workspace.
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) {
        throw userError;
      }

      if (user?.is_anonymous) {
        setError(
          "Google sign-up cannot safely upgrade your guest workspace yet. Please use email and password to preserve your existing data.",
        );
        return;
      }

      const { error: oauthError } =
        await supabase.auth.signInWithOAuth({
          provider: "google",
          options: {
            redirectTo: emailRedirectTo(),
            queryParams: {
              access_type: "offline",
              prompt: "consent",
            },
          },
        });

      if (oauthError) {
        throw oauthError;
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not connect to Google.",
      );
      setGoogleLoading(false);
    }
  }

  async function handleResend() {
    setError("");
    setMessage("");
    setResending(true);

    try {
      const { error: resendError } = await supabase.auth.resend({
        type: "signup",
        email: email.trim(),
        options: {
          emailRedirectTo: emailRedirectTo(),
        },
      });

      if (resendError) {
        throw resendError;
      }

      setMessage(
        "A new verification email has been requested. Please check your inbox.",
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not resend the verification email.",
      );
    } finally {
      setResending(false);
    }
  }

  const busy = loading || googleLoading;

  return (
    <main className="flex min-h-screen items-center justify-center px-5 py-12">
      <div className="w-full max-w-md rounded-2xl border border-border bg-white p-8 shadow-sm">
        <div className="mb-8">
          <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-xl font-bold text-white">
            N
          </div>

          <h1 className="font-heading text-2xl font-bold">
            Create your account
          </h1>

          <p className="mt-2 text-sm text-text-secondary">
            Set up your private business workspace with Nexus.
            Already using Nexus as a guest? Your existing workspace
            will stay connected when you register with email.
          </p>
        </div>

        <button
          type="button"
          onClick={handleGoogleSignUp}
          disabled={busy}
          className="flex w-full items-center justify-center gap-3 rounded-lg border border-border bg-white px-4 py-3 text-sm font-semibold text-text-main transition hover:bg-[#FAF9FD] disabled:cursor-not-allowed disabled:opacity-60"
        >
          <GoogleIcon />
          {googleLoading
            ? "Connecting to Google..."
            : "Continue with Google"}
        </button>

        <div className="my-6 flex items-center gap-3">
          <div className="h-px flex-1 bg-border" />
          <span className="text-xs text-text-secondary">
            OR SIGN UP WITH EMAIL
          </span>
          <div className="h-px flex-1 bg-border" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label
              htmlFor="name"
              className="mb-2 block text-sm font-medium"
            >
              Your name
            </label>

            <input
              id="name"
              required
              autoComplete="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              disabled={busy}
              className="w-full rounded-lg border border-border px-3 py-2.5 outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
              placeholder="Your full name"
            />
          </div>

          <div>
            <label
              htmlFor="email"
              className="mb-2 block text-sm font-medium"
            >
              Email address
            </label>

            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              disabled={busy}
              className="w-full rounded-lg border border-border px-3 py-2.5 outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
              placeholder="you@example.com"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="mb-2 block text-sm font-medium"
            >
              Password
            </label>

            <input
              id="password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              disabled={busy}
              className="w-full rounded-lg border border-border px-3 py-2.5 outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
              placeholder="At least 8 characters"
            />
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

          {!canResend && (
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-white transition hover:bg-primary-hover disabled:opacity-60"
            >
              {loading ? "Creating account..." : "Create account"}
            </button>
          )}
        </form>

        {canResend && (
          <button
            type="button"
            onClick={handleResend}
            disabled={resending}
            className="mt-4 w-full rounded-lg border border-primary px-4 py-3 text-sm font-semibold text-primary hover:bg-primary-soft disabled:opacity-60"
          >
            {resending ? "Sending..." : "Resend verification email"}
          </button>
        )}

        <p className="mt-6 text-center text-sm text-text-secondary">
          Already have an account?{" "}
          <Link
            href="/sign-in"
            className="font-semibold text-primary hover:underline"
          >
            Sign in
          </Link>
        </p>

        <p className="mt-4 text-center text-sm text-text-secondary">
          <Link
            href="/dashboard"
            className="font-medium text-primary hover:underline"
          >
            Continue using Nexus as a guest
          </Link>
        </p>
      </div>
    </main>
  );
}
