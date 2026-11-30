import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const next = requestUrl.searchParams.get("next");

  const redirectPath =
    next && next.startsWith("/") && !next.startsWith("//")
      ? next
      : "/dashboard";

  if (!code) {
    return NextResponse.redirect(
      new URL("/sign-in?error=auth_callback_failed", requestUrl.origin),
    );
  }

  const supabase = await createClient();

  const { error: exchangeError } =
    await supabase.auth.exchangeCodeForSession(code);

  if (exchangeError) {
    return NextResponse.redirect(
      new URL("/sign-in?error=auth_callback_failed", requestUrl.origin),
    );
  }

  // First-time users must complete workspace setup.
  let destination = redirectPath;

  if (redirectPath === "/dashboard") {
    const { data: { user } } = await supabase.auth.getUser();

    const businessName = user?.user_metadata?.business_name;

    if (
      typeof businessName !== "string" ||
      !businessName.trim()
    ) {
      destination = "/setup";
    }
  }

  return NextResponse.redirect(
    new URL(destination, requestUrl.origin),
  );
}