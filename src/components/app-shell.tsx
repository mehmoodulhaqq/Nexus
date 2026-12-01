
"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  FolderKanban,
  Users,
  ReceiptText,
  FileText,
  Sparkles,
  Settings,
  Menu,
  X,
  PanelLeftClose,
} from "lucide-react";

import { cn } from "@/lib/utils";

const navigation = [
  {
    label: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    label: "Projects",
    href: "/projects",
    icon: FolderKanban,
  },
  {
    label: "Clients",
    href: "/clients",
    icon: Users,
  },
  {
    label: "Invoices",
    href: "/invoices",
    icon: ReceiptText,
  },
  {
    label: "Proposals",
    href: "/proposals",
    icon: FileText,
  },
  {
    label: "AI Assistant",
    href: "/ai",
    icon: Sparkles,
  },
];

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const currentPage =
    navigation.find(
      (item) =>
        pathname === item.href ||
        pathname.startsWith(`${item.href}/`),
    ) ??
    {
      label: "Settings",
      href: "/settings",
      icon: Settings,
    };

  const pageUsesOwnContainer = [
    "/dashboard",
    "/ai",
    "/settings",
  ].includes(pathname);

  function closeMobileMenu() {
    setMobileMenuOpen(false);
  }

  return (
    <div className="min-h-screen bg-background">
      {mobileMenuOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={closeMobileMenu}
          className="fixed inset-0 z-40 bg-black/30 lg:hidden"
        />
      )}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-[250px] flex-col",
          "border-r border-border bg-white transition-transform duration-200",
          "lg:translate-x-0",
          mobileMenuOpen
            ? "translate-x-0"
            : "-translate-x-full",
        )}
      >
        <div className="flex h-[76px] items-center justify-between border-b border-border px-6">
          <Link
            href="/dashboard"
            onClick={closeMobileMenu}
            className="flex items-center gap-3"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-lg font-bold text-white">
              N
            </div>

            <span className="font-heading text-xl font-bold tracking-tight text-text-main">
              Nexus
            </span>
          </Link>

          <button
            type="button"
            onClick={closeMobileMenu}
            aria-label="Close menu"
            className="rounded-lg p-2 text-text-secondary hover:bg-surface-subtle lg:hidden"
          >
            <X size={18} />
          </button>
        </div>

        <div className="px-4 pt-7">
          <p className="mb-3 px-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-text-secondary">
            Workspace
          </p>

          <nav className="space-y-1">
            {navigation.map((item) => {
              const active =
                pathname === item.href ||
                pathname.startsWith(`${item.href}/`);

              const Icon = item.icon;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={closeMobileMenu}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2.5",
                    "text-[13px] font-medium transition-colors",
                    active
                      ? "bg-primary-soft text-primary"
                      : "text-text-secondary hover:bg-surface-subtle hover:text-text-main",
                  )}
                >
                  <Icon size={18} strokeWidth={1.8} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="mt-auto border-t border-border p-4">
          <Link
            href="/settings"
            onClick={closeMobileMenu}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2.5",
              "text-[13px] font-medium transition-colors",
              pathname.startsWith("/settings")
                ? "bg-primary-soft text-primary"
                : "text-text-secondary hover:bg-surface-subtle hover:text-text-main",
            )}
          >
            <Settings size={18} strokeWidth={1.8} />
            Settings
          </Link>

          <div className="mt-4 flex items-center gap-3 rounded-lg bg-surface-subtle p-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-soft font-semibold text-primary">
              M
            </div>

            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-text-main">
                My Workspace
              </p>
              <p className="text-xs text-text-secondary">
                Personal account
              </p>
            </div>
          </div>
        </div>
      </aside>

      <div className="min-h-screen lg:pl-[250px]">
        <header className="sticky top-0 z-30 flex h-[76px] items-center justify-between border-b border-border bg-white/95 px-5 backdrop-blur-sm sm:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
              className="rounded-lg p-2 text-text-secondary hover:bg-surface-subtle lg:hidden"
            >
              <Menu size={20} />
            </button>

            <div>
              <p className="font-heading text-base font-semibold text-text-main">
                {currentPage.label}
              </p>
              <p className="hidden text-xs text-text-secondary sm:block">
                Your business, in one place.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="hidden items-center gap-2 rounded-lg border border-border px-3 py-2 text-xs text-text-secondary sm:flex">
              <PanelLeftClose size={15} />
              Personal workspace
            </div>

            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary-soft text-sm font-semibold text-primary">
              M
            </div>
          </div>
        </header>

        <main className="min-h-[calc(100vh-76px)]">
          <div className={pageUsesOwnContainer ? undefined : "workspace-content"}>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
