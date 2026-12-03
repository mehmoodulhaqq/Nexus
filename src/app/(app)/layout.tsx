
import { Suspense } from "react";
import type { ReactNode } from "react";

import { AppShell } from "@/components/app-shell";

export default function AppLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-background text-sm text-text-secondary" role="status">
          Loading your Nexus workspace…
        </main>
      }
    >
      <AppShell>{children}</AppShell>
    </Suspense>
  );
}
