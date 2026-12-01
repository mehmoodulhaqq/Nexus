import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

function getSafeRedirectPath(
  next: string | null,
  origin: string,
): string {
  if (!next || !next.startsWith("/") || next.startsWith("//")) {
    return "/dashboard";
  }

  try {
    const destination = new URL(next, origin);

    if (destination.origin !== origin) {
      return "/dashboard";
    }

    return (
      destination.pathname +
      destination.search +
      destination.hash
    );
  } catch {
    return "/dashboard";
  }
}

function redirectToSignIn(origin: string) {
  return NextResponse.redirect(
    new URL("/sign-in?error=auth_callback_failed", origin),
  );
}

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);

  const code = requestUrl.searchParams.get("code");
  const next = requestUrl.searchParams.get("next");
  const signupFlow = requestUrl.searchParams.get("signup") === "1";
  const migrationRequested =
    signupFlow && requestUrl.searchParams.get("migrate") === "1";

  const authError =
    requestUrl.searchParams.get("error") ||
    requestUrl.searchParams.get("error_description");

  if (authError || !code) {
    return redirectToSignIn(requestUrl.origin);
  }

  const redirectPath = getSafeRedirectPath(
    next,
    requestUrl.origin,
  );

  const supabase = await createClient();

  const { error: exchangeError } =
    await supabase.auth.exchangeCodeForSession(code);

  if (exchangeError) {
    return redirectToSignIn(requestUrl.origin);
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return redirectToSignIn(requestUrl.origin);
  }

  let destination = redirectPath;

  if (redirectPath === "/dashboard") {
    const businessName = user.user_metadata?.business_name;

    if (
      typeof businessName !== "string" ||
      !businessName.trim()
    ) {
      destination = "/setup";
    }
  }

  if (!migrationRequested) {
    return NextResponse.redirect(new URL(destination, requestUrl.origin));
  }

  const migrationUrl = new URL("/complete-migration", requestUrl.origin);
  migrationUrl.searchParams.set("next", destination);
  migrationUrl.searchParams.set("migrate", "1");
  return NextResponse.redirect(migrationUrl);
}
