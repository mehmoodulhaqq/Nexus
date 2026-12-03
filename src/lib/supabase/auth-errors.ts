type AuthErrorLike = {
  name?: string;
  message?: string;
};

/** Returns true when Supabase has no stored session for a guest visitor. */
export function isMissingAuthSession(
  error: AuthErrorLike | null | undefined,
): boolean {
  if (!error) return false;

  const message = error.message?.toLowerCase() ?? "";

  return (
    error.name === "AuthSessionMissingError" ||
    message.includes("auth session missing") ||
    message.includes("session_not_found")
  );
}
