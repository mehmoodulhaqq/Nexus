
import type { ReactNode } from "react";

import { requireUser } from "@/lib/auth";
import { AppShell } from "@/components/app-shell";

export default async function AuthenticatedLayout({
  children,
}: {
  children: ReactNode;
}) {
  await requireUser();

  return <AppShell>{children}</AppShell>;
}
