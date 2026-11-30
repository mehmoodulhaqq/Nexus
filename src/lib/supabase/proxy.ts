
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/types/database";

function isProtectedAppRoute(pathname: string) {
  const protectedRoutes = [
    "/dashboard",
    "/settings",
    "/clients",
    "/projects",
    "/invoices",
    "/proposals",
    "/ai",
    "/setup",
  ];

  return protectedRoutes.some(
    (route) =>
      pathname === route || pathname.startsWith(`${route}/`),
  );
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    throw new Error("Missing Supabase environment variables.");
  }

  const supabase = createServerClient<Database>(
    supabaseUrl,
    supabaseKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },

        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => {
            request.cookies.set(name, value);
          });

          supabaseResponse = NextResponse.next({
            request,
          });

          cookiesToSet.forEach(({ name, value, options }) => {
            supabaseResponse.cookies.set(name, value, options);
          });
        },
      },
    },
  );

  // Refresh and validate the current session.
  const { data, error } = await supabase.auth.getClaims();

  const hasSession = Boolean(data?.claims?.sub);

  if (error) {
    console.error(
      "Supabase session validation failed:",
      error.message,
    );
  }

  // Only create a guest session when there is no valid session
  // and the visitor is entering a protected application route.
  if (
    !error &&
    !hasSession &&
    isProtectedAppRoute(request.nextUrl.pathname)
  ) {
    const { error: guestError } =
      await supabase.auth.signInAnonymously();

    if (guestError) {
      console.error(
        "Could not create a guest session:",
        guestError.message,
      );
    }
  }

  return supabaseResponse;
}
