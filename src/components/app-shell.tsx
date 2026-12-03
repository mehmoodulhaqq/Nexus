
"use client";

import { useEffect, useState, type ReactNode } from "react";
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
  PanelLeftClose,
  MoreHorizontal,
  ChevronUp,
  ArrowUpRight,
  Menu,
  X,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/browser";

const navigation = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Projects", href: "/projects", icon: FolderKanban },
  { label: "Clients", href: "/clients", icon: Users },
  { label: "Invoices", href: "/invoices", icon: ReceiptText },
  { label: "Proposals", href: "/proposals", icon: FileText },
  { label: "AI Assistant", href: "/ai", icon: Sparkles },
];

const mobileNavigation = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Projects", href: "/projects", icon: FolderKanban },
  { label: "AI", href: "/ai", icon: Sparkles },
  { label: "Clients", href: "/clients", icon: Users },
];

const moreNavigation = [
  {
    label: "Invoices",
    href: "/invoices",
    icon: ReceiptText,
    description: "Manage your billing",
  },
  {
    label: "Proposals",
    href: "/proposals",
    icon: FileText,
    description: "Create and track proposals",
  },
  {
    label: "Settings",
    href: "/settings",
    icon: Settings,
    description: "Manage your workspace",
  },
];

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const pathname = usePathname();
  const isAIPage = pathname === "/ai";
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [identity, setIdentity] = useState({ name: "Guest workspace", initial: "G" });

  useEffect(() => {
    let active = true;

    async function loadIdentity() {
      try {
        const supabase = createClient();
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          if (active) setIdentity({ name: "Guest workspace", initial: "G" });
          return;
        }

        const { data: profile } = await supabase
          .from("profiles")
          .select("full_name")
          .eq("id", user.id)
          .maybeSingle();

        const metadataName =
          user.user_metadata?.full_name || user.user_metadata?.name;
        const name =
          profile?.full_name?.trim() ||
          (typeof metadataName === "string" ? metadataName.trim() : "") ||
          user.email?.split("@")[0] ||
          "Your account";

        if (active) setIdentity({ name, initial: Array.from(name)[0]?.toUpperCase() || "U" });
      } catch {
        if (active) setIdentity({ name: "Your account", initial: "U" });
      }
    }

    void loadIdentity();
    let subscription: { unsubscribe: () => void } | undefined;
    try {
      const supabase = createClient();
      subscription = supabase.auth.onAuthStateChange(() => {
        window.setTimeout(() => void loadIdentity(), 0);
      }).data.subscription;
    } catch {
      // Guest mode can run without Supabase configuration.
    }

    return () => {
      active = false;
      subscription?.unsubscribe();
    };
  }, []);

  const pageUsesOwnContainer = [
    "/dashboard",
    "/ai",
    "/settings",
  ].includes(pathname);

  const isMoreActive = moreNavigation.some(
    (item) =>
      pathname === item.href ||
      pathname.startsWith(`${item.href}/`),
  );

  function closeMenus() {
    setMoreMenuOpen(false);
    setMobileMenuOpen(false);
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-[60] bg-slate-950/30 backdrop-blur-[2px] lg:hidden"
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-[70] flex w-[250px] flex-col pt-3 lg:pt-0",
          "border-r border-border bg-white transition-transform duration-200",
          "lg:translate-x-0",
          mobileMenuOpen
            ? "translate-x-0"
            : "-translate-x-full lg:translate-x-0",
        )}
      >
        {/* Brand */}
        <div className="flex h-[76px] items-center justify-between border-b border-border px-6">
          <Link
            href="/dashboard"
            onClick={closeMenus}
            className="group flex items-center gap-3"
          >
            <div className="relative flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-violet-600 to-purple-800 text-lg font-bold text-white shadow-md shadow-violet-200 transition-transform group-hover:scale-105">
              N
            </div>

            <div>
              <span className="block font-heading text-xl font-bold tracking-tight text-text-main">
                Nexus
              </span>
              <span className="block text-[10px] font-medium uppercase tracking-[0.16em] text-violet-600">
                Business workspace
              </span>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close menu"
            className="rounded-lg p-2 text-text-secondary transition-colors hover:bg-surface-subtle lg:hidden"
          >
            <X size={19} />
          </button>
        </div>

        {/* Navigation */}
        <div className="px-4 pt-8">
          <p className="mb-4 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-text-secondary">
            Workspace
          </p>

          <nav className="space-y-1.5">
            {navigation.map((item) => {
              const active =
                pathname === item.href ||
                pathname.startsWith(`${item.href}/`);

              const Icon = item.icon;
              const isAI = item.href === "/ai";

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={closeMenus}
                  className={cn(
                    "group relative flex items-center gap-3 rounded-xl px-3 py-3",
                    "text-[13px] font-medium transition-all duration-200",
                    active
                      ? "bg-violet-50 text-violet-700"
                      : "text-text-secondary hover:bg-violet-50/70 hover:text-violet-700",
                  )}
                >
                  {active && (
                    <span className="absolute bottom-2 left-0 top-2 w-[3px] rounded-r-full bg-violet-600" />
                  )}

                  <span
                    className={cn(
                      "flex h-8 w-8 items-center justify-center rounded-lg transition-all",
                      active
                        ? "bg-violet-100 text-violet-700"
                        : "bg-surface-subtle text-text-secondary group-hover:bg-violet-100 group-hover:text-violet-700",
                      isAI && !active && "text-violet-600",
                    )}
                  >
                    <Icon size={17} strokeWidth={2} />
                  </span>

                  <span className="flex-1">{item.label}</span>

                  {isAI && (
                    <span className="rounded-md bg-violet-100 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-violet-700">
                      AI
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Bottom */}
        <div className="mt-auto space-y-4 border-t border-border p-4">
          <Link
            href="/settings"
            onClick={closeMenus}
            className={cn(
              "flex items-center gap-3 rounded-xl px-3 py-3",
              "text-[13px] font-medium transition-colors",
              pathname.startsWith("/settings")
                ? "bg-violet-50 text-violet-700"
                : "text-text-secondary hover:bg-violet-50 hover:text-violet-700",
            )}
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-subtle">
              <Settings size={17} strokeWidth={1.9} />
            </span>
            Settings
          </Link>

          <div className="flex items-center gap-3 rounded-xl border border-violet-100 bg-gradient-to-br from-violet-50 to-white p-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 to-purple-800 text-sm font-bold text-white shadow-sm">
              {identity.initial}
            </div>

            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-text-main">
                {identity.name}
              </p>
              <p className="text-xs text-text-secondary">
                Personal account
              </p>
            </div>

            <ArrowUpRight size={15} className="text-violet-500" />
          </div>
        </div>
      </aside>

      {/* Main Application */}
      <div className="min-h-screen lg:pl-[250px]">
        {/* Sticky Top Bar */}
        <header className="sticky top-0 z-30 flex h-[76px] items-center justify-between border-b border-border bg-white/95 px-4 backdrop-blur-sm sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            {/* Mobile Menu Toggle */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-text-secondary transition-colors hover:bg-violet-50 hover:text-violet-700 lg:hidden"
            >
              <Menu size={21} />
            </button>

            {/* App Name */}
            <Link
              href="/dashboard"
              className="font-heading text-2xl font-extrabold leading-none tracking-tight text-text-main"
            >
              Nexus
            </Link>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <div className="hidden items-center gap-2 rounded-lg border border-border px-3 py-2 text-xs text-text-secondary sm:flex">
              <PanelLeftClose size={15} />
              Personal workspace
            </div>

            <div className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-violet-100 bg-violet-50 text-sm font-semibold text-violet-700">
              {identity.initial}
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main
          className={cn(
            isAIPage
              ? "h-[calc(100dvh-152px)] min-h-0 overflow-hidden pb-0 lg:h-[calc(100dvh-76px)]"
              : "min-h-[calc(100vh-76px)] pb-28 lg:pb-0",
          )}
        >
          <div
            className={cn(
              pageUsesOwnContainer ? undefined : "workspace-content",
              isAIPage && "h-full min-h-0",
            )}
          >
            {children}
          </div>
        </main>
      </div>

      {/* More Menu Backdrop */}
      {moreMenuOpen && (
        <button
          type="button"
          aria-label="Close more menu"
          onClick={() => setMoreMenuOpen(false)}
          className="fixed inset-0 z-40 bg-slate-950/20 backdrop-blur-[2px] lg:hidden"
        />
      )}

      {/* Mobile Bottom Navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-50 px-3 pb-[calc(env(safe-area-inset-bottom)+10px)] lg:hidden">
        {/* More Popup */}
        {moreMenuOpen && (
          <div className="absolute bottom-full right-3 mb-4 w-[min(280px,calc(100vw-24px))] overflow-hidden rounded-2xl border border-violet-100 bg-white p-2 shadow-[0_12px_50px_rgba(76,29,149,0.16)]">
            <div className="flex items-center justify-between px-3 pb-2 pt-3">
              <div>
                <p className="text-sm font-bold text-text-main">
                  More options
                </p>
                <p className="mt-0.5 text-[11px] text-text-secondary">
                  Manage your workspace
                </p>
              </div>

              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
                <Settings size={16} />
              </div>
            </div>

            <div className="space-y-1">
              {moreNavigation.map((item) => {
                const Icon = item.icon;

                const active =
                  pathname === item.href ||
                  pathname.startsWith(`${item.href}/`);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={closeMenus}
                    className={cn(
                      "flex items-center gap-3 rounded-xl p-3 transition-colors",
                      active
                        ? "bg-violet-50"
                        : "hover:bg-surface-subtle",
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                        active
                          ? "bg-violet-100 text-violet-700"
                          : "bg-surface-subtle text-text-secondary",
                      )}
                    >
                      <Icon size={19} strokeWidth={1.9} />
                    </span>

                    <span className="min-w-0 flex-1">
                      <span
                        className={cn(
                          "block text-sm font-semibold",
                          active
                            ? "text-violet-700"
                            : "text-text-main",
                        )}
                      >
                        {item.label}
                      </span>
                      <span className="mt-0.5 block text-[11px] text-text-secondary">
                        {item.description}
                      </span>
                    </span>

                    <ArrowUpRight
                      size={15}
                      className="text-text-secondary"
                    />
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        {/* Floating Navigation Bar */}
        <div className="relative mx-auto grid h-[76px] max-w-[520px] grid-cols-5 items-center rounded-[22px] border border-violet-100/80 bg-white/95 px-1 shadow-[0_8px_35px_rgba(76,29,149,0.12)] backdrop-blur-xl">
          {mobileNavigation.map((item) => {
            const Icon = item.icon;

            const active =
              pathname === item.href ||
              pathname.startsWith(`${item.href}/`);

            const isAI = item.href === "/ai";

            if (isAI) {
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={closeMenus}
                  className="flex h-full flex-col items-center justify-center gap-1"
                >
                  <span
                    className={cn(
                      "relative -mt-7 flex h-[52px] w-[52px] items-center justify-center rounded-[18px]",
                      "bg-gradient-to-br from-violet-500 via-violet-600 to-purple-800",
                      "text-white shadow-[0_7px_18px_rgba(124,58,237,0.35)]",
                      "transition-transform duration-200 active:scale-95",
                      active && "ring-4 ring-violet-100",
                    )}
                  >
                    <Sparkles size={23} strokeWidth={2} />
                    <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-white bg-fuchsia-300" />
                  </span>

                  <span
                    className={cn(
                      "text-[10px] font-bold",
                      active
                        ? "text-violet-700"
                        : "text-text-secondary",
                    )}
                  >
                    AI Assistant
                  </span>
                </Link>
              );
            }

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={closeMenus}
                className="flex h-full flex-col items-center justify-center gap-1"
              >
                <span
                  className={cn(
                    "flex h-9 w-10 items-center justify-center rounded-xl transition-all duration-200",
                    active
                      ? "bg-violet-100 text-violet-700"
                      : "text-slate-400 hover:bg-violet-50 hover:text-violet-600",
                  )}
                >
                  <Icon
                    size={20}
                    strokeWidth={active ? 2.3 : 1.8}
                  />
                </span>

                <span
                  className={cn(
                    "text-[10px] font-semibold",
                    active
                      ? "text-violet-700"
                      : "text-text-secondary",
                  )}
                >
                  {item.label}
                </span>
              </Link>
            );
          })}

          {/* More Button */}
          <button
            type="button"
            onClick={() => setMoreMenuOpen((open) => !open)}
            aria-expanded={moreMenuOpen}
            aria-label="More navigation options"
            className="flex h-full flex-col items-center justify-center gap-1"
          >
            <span
              className={cn(
                "flex h-9 w-10 items-center justify-center rounded-xl transition-all",
                isMoreActive || moreMenuOpen
                  ? "bg-violet-100 text-violet-700"
                  : "text-slate-400 hover:bg-violet-50 hover:text-violet-600",
              )}
            >
              {moreMenuOpen ? (
                <ChevronUp size={21} strokeWidth={2} />
              ) : (
                <MoreHorizontal size={21} strokeWidth={2} />
              )}
            </span>

            <span
              className={cn(
                "text-[10px] font-semibold",
                isMoreActive || moreMenuOpen
                  ? "text-violet-700"
                  : "text-text-secondary",
              )}
            >
              More
            </span>
          </button>
        </div>
      </nav>
    </div>
  );
}
