import Link from "next/link";
import type { ReactNode } from "react";
import { CopyrightNotice } from "@/components/copyright-notice";
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  BriefcaseBusiness,
  Check,
  CheckCircle2,
  CircleDollarSign,
  FileText,
  FolderKanban,
  Layers3,
  LayoutDashboard,
  MessageSquareText,
  Sparkles,
  Users,
  Wallet,
  Zap,
} from "lucide-react";

const features = [
  {
    icon: FolderKanban,
    title: "Projects, without the guesswork",
    description:
      "Keep deliverables, deadlines, and progress together. Always know what is moving and what needs your attention.",
    color: "bg-primary-soft text-primary-hover",
  },
  {
    icon: Users,
    title: "Clients in one place",
    description:
      "Keep contact details, project history, and important notes close at hand. Every relationship has its context.",
    color: "bg-[#EDF3FF] text-[#557FC4]",
  },
  {
    icon: FileText,
    title: "Proposals and invoices",
    description:
      "Create professional documents, track what you have sent, and keep the paperwork for every project organised.",
    color: "bg-[#FFF5E5] text-[#B7791F]",
  },
  {
    icon: Wallet,
    title: "A clearer view of money",
    description:
      "Track invoices, payments, and outstanding balances so you can see how your business is doing.",
    color: "bg-[#EAF7F0] text-[#238A62]",
  },
  {
    icon: BarChart3,
    title: "Insights that make sense",
    description:
      "See revenue, expenses, projects, and clients in a straightforward overview built for everyday decisions.",
    color: "bg-[#FCEEF5] text-[#C16C91]",
  },
  {
    icon: MessageSquareText,
    title: "A hand with the words",
    description:
      "Draft client emails with help from AI. Review, edit, and send them yourself whenever you are ready.",
    color: "bg-[#F0F2FF] text-[#6876C9]",
  },
];

const steps = [
  {
    number: "01",
    title: "Open your workspace",
    description:
      "Start exploring as a guest. You do not need to create an account just to get started.",
  },
  {
    number: "02",
    title: "Bring your work together",
    description:
      "Add clients, projects, proposals, invoices, and expenses as your business needs them.",
  },
  {
    number: "03",
    title: "See the bigger picture",
    description:
      "Get a clearer view of your workload and business without jumping between different tools.",
  },
];

function Logo() {
  return (
    <Link
      href="/"
      className="inline-flex items-center gap-2.5"
      aria-label="Nexus home"
    >
      <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-white shadow-[0_5px_14px_rgba(155,138,251,0.25)]">
        <Layers3 size={19} strokeWidth={2.2} />
      </span>

      <span className="font-heading text-[21px] font-extrabold tracking-[-0.8px] text-text-main">
        nexus<span className="text-primary">.</span>
      </span>
    </Link>
  );
}

function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#E9E5FF] bg-white px-3.5 py-2 text-[10px] font-bold uppercase tracking-[1.5px] text-primary-hover shadow-sm">
      <span className="size-1.5 rounded-full bg-primary" />
      {children}
    </div>
  );
}

function ProductPreview() {
  const bars = [34, 48, 39, 62, 53, 76, 58, 88, 67, 78, 59, 96];

  const stats = [
    {
      label: "Total revenue",
      value: "$8,420",
      note: "+12.8%",
      icon: CircleDollarSign,
      tone: "text-[#238A62] bg-[#EAF7F0]",
    },
    {
      label: "Active projects",
      value: "08",
      note: "2 due soon",
      icon: FolderKanban,
      tone: "text-primary-hover bg-primary-soft",
    },
    {
      label: "Outstanding",
      value: "$1,250",
      note: "3 invoices",
      icon: FileText,
      tone: "text-[#B7791F] bg-[#FFF5E5]",
    },
    {
      label: "Total clients",
      value: "24",
      note: "4 this month",
      icon: Users,
      tone: "text-[#557FC4] bg-[#EDF3FF]",
    },
  ];

  const navigation = [
    { icon: LayoutDashboard, label: "Overview" },
    { icon: FolderKanban, label: "Projects" },
    { icon: Users, label: "Clients" },
    { icon: FileText, label: "Invoices" },
    { icon: Wallet, label: "Expenses" },
    { icon: BarChart3, label: "Reports" },
  ];

  return (
    <div className="relative mx-auto w-full max-w-[590px]">
      <div className="absolute -inset-6 rounded-[36px] bg-[radial-gradient(ellipse_at_center,rgba(174,158,255,0.27),transparent_68%)] blur-2xl" />

      <div className="absolute -right-3 -top-5 z-10 hidden items-center gap-2 rounded-2xl border border-white bg-white px-4 py-3 shadow-[0_12px_35px_rgba(48,39,91,0.12)] sm:flex">
        <span className="flex size-8 items-center justify-center rounded-xl bg-[#EAF7F0] text-[#238A62]">
          <CheckCircle2 size={17} />
        </span>

        <span>
          <span className="block text-[10px] text-[#89869A]">
            Your workflow
          </span>
          <span className="block text-[12px] font-bold text-text-main">
            All in one place
          </span>
        </span>
      </div>

      <div className="relative rounded-[22px] border border-[#E8E5F2] bg-white p-3 shadow-[0_28px_80px_rgba(53,43,100,0.15)] sm:rounded-[26px] sm:p-4">
        <div className="flex items-center justify-between border-b border-[#F0EEF5] px-2 pb-3">
          <div className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-lg bg-primary text-white">
              <Layers3 size={14} />
            </span>

            <span className="text-[12px] font-extrabold tracking-tight text-[#28263B]">
              nexus
            </span>
          </div>

          <div className="flex gap-1.5">
            <span className="size-2 rounded-full bg-[#F2B66D]" />
            <span className="size-2 rounded-full bg-primary" />
            <span className="size-2 rounded-full bg-[#9BD5B8]" />
          </div>
        </div>

        <div className="grid grid-cols-[92px_1fr] gap-3 pt-3 sm:grid-cols-[125px_1fr] sm:gap-4">
          <aside className="border-r border-[#F0EEF5] pr-2">
            {navigation.map(({ icon: Icon, label }, index) => (
              <div
                key={label}
                className={`mb-2 flex items-center gap-2 rounded-lg px-2 py-2 text-[9px] sm:px-2.5 sm:text-[10px] ${
                  index === 0
                    ? "bg-[#F1EEFF] font-bold text-primary-hover"
                    : "text-[#8B899B]"
                }`}
              >
                <Icon size={12} />
                {label}
              </div>
            ))}

            <div className="mt-7 rounded-xl bg-[#F8F6FF] p-2.5">
              <Sparkles size={13} className="mb-2 text-primary" />
              <p className="text-[8px] font-semibold leading-relaxed text-text-secondary sm:text-[9px]">
                Your work, all in one place.
              </p>
            </div>
          </aside>

          <div className="min-w-0">
            <div className="mb-3">
              <p className="text-[8px] text-[#9290A0] sm:text-[9px]">
                YOUR WORKSPACE
              </p>

              <h3 className="mt-1 font-heading text-[15px] font-extrabold tracking-[-0.7px] text-[#28263B] sm:text-[19px]">
                Good morning.
              </h3>

              <p className="mt-0.5 text-[8px] text-[#9290A0] sm:text-[9px]">
                Here is your business at a glance.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {stats.map(
                ({ label, value, note, icon: Icon, tone }) => (
                  <div
                    key={label}
                    className="rounded-xl border border-[#EFEDF4] p-2.5 sm:p-3"
                  >
                    <div className="mb-2 flex items-center justify-between gap-1">
                      <span className="text-[8px] text-[#89869A] sm:text-[9px]">
                        {label}
                      </span>

                      <span
                        className={`flex size-5 items-center justify-center rounded-md ${tone}`}
                      >
                        <Icon size={11} />
                      </span>
                    </div>

                    <p className="font-heading text-[16px] font-extrabold tracking-[-0.7px] text-[#28263B] sm:text-[19px]">
                      {value}
                    </p>

                    <p className="mt-1 text-[8px] font-semibold text-text-secondary">
                      {note}
                    </p>
                  </div>
                )
              )}
            </div>

            <div className="mt-2.5 rounded-xl border border-[#EFEDF4] p-2.5 sm:p-3">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <p className="text-[9px] font-bold text-[#343146] sm:text-[10px]">
                    Revenue overview
                  </p>
                  <p className="mt-0.5 text-[8px] text-[#9290A0]">
                    A snapshot of your business
                  </p>
                </div>

                <span className="rounded-md border border-[#EFEDF4] px-2 py-1 text-[8px] text-text-secondary">
                  This year
                </span>
              </div>

              <div className="flex h-[76px] items-end gap-1.5 border-b border-[#F0EEF5] px-1 sm:h-[92px] sm:gap-2">
                {bars.map((height, index) => (
                  <div
                    key={index}
                    className="flex h-full flex-1 items-end"
                  >
                    <div
                      className={`w-full rounded-t-[3px] ${
                        index === 11 ? "bg-primary" : "bg-[#E7E2FF]"
                      }`}
                      style={{ height: `${height}%` }}
                    />
                  </div>
                ))}
              </div>

              <div className="mt-1.5 flex justify-between text-[7px] text-[#A19EAE] sm:text-[8px]">
                <span>JAN</span>
                <span>MAR</span>
                <span>MAY</span>
                <span>JUL</span>
                <span>SEP</span>
                <span>DEC</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function HomePage() {
  return (
    <main className="overflow-hidden bg-background text-text-main">
      {/* Navigation */}
      <header className="sticky top-0 z-30 border-b border-[#ECEAF3] bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex h-[72px] max-w-[1200px] items-center justify-between px-5 sm:px-8">
          <Logo />

          <nav
            className="hidden items-center gap-8 md:flex"
            aria-label="Main navigation"
          >
            <Link
              href="#features"
              className="text-[13px] font-medium text-text-secondary transition hover:text-primary-hover"
            >
              Features
            </Link>

            <Link
              href="#how-it-works"
              className="text-[13px] font-medium text-text-secondary transition hover:text-primary-hover"
            >
              How it works
            </Link>

            <Link
              href="#why-nexus"
              className="text-[13px] font-medium text-text-secondary transition hover:text-primary-hover"
            >
              Why Nexus
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/sign-in"
              className="hidden rounded-xl px-4 py-2.5 text-[13px] font-semibold text-[#5F5B72] transition hover:bg-[#F7F5FC] sm:inline-flex"
            >
              Log in
            </Link>

            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-[12px] font-bold text-white shadow-[0_5px_14px_rgba(155,138,251,0.22)] transition hover:-translate-y-0.5 hover:bg-primary-hover sm:px-5 sm:text-[13px]"
            >
              Open Nexus <ArrowUpRight size={15} />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative isolate px-5 pb-16 pt-12 sm:px-8 sm:pb-20 sm:pt-16 lg:flex lg:min-h-[calc(100svh-72px)] lg:flex-col lg:justify-center lg:pb-10 lg:pt-10">
        <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_78%_28%,rgba(192,180,255,0.28),transparent_34%),radial-gradient(ellipse_at_12%_12%,rgba(226,220,255,0.42),transparent_28%)]" />

        <div className="mx-auto grid w-full max-w-[1200px] items-center gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-8">
          <div className="max-w-[560px]">
            <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-[#E7E2FF] bg-white/80 px-3.5 py-2 text-[10px] font-bold tracking-[1.2px] text-[#7164C8] shadow-sm">
              <span className="flex size-5 items-center justify-center rounded-full bg-primary-soft">
                <Sparkles size={11} />
              </span>
              THE WORKSPACE FOR INDEPENDENT WORK
            </div>

            <h1 className="font-heading text-[46px] font-extrabold leading-[1.04] tracking-[-2.8px] text-text-main sm:text-[62px] sm:tracking-[-3.5px] lg:text-[68px]">
              Your work deserves
              <span className="mt-1 block text-primary">
                a better system.
              </span>
            </h1>

            <p className="mt-7 max-w-[475px] text-[15px] leading-[1.85] text-text-secondary sm:text-[16px]">
              Projects, clients, invoices, and finances — bring the moving
              parts of your freelance business into one calm, organised
              workspace.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/dashboard"
                className="group inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-primary px-6 text-[13px] font-bold text-white shadow-[0_9px_24px_rgba(155,138,251,0.27)] transition hover:-translate-y-0.5 hover:bg-primary-hover"
              >
                Explore Nexus for free
                <ArrowRight
                  size={16}
                  className="transition group-hover:translate-x-1"
                />
              </Link>

              <Link
                href="#features"
                className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl border border-[#E7E4EF] bg-white/80 px-6 text-[13px] font-bold text-[#555267] transition hover:border-[#CFC8F7] hover:bg-white"
              >
                Explore the features <ArrowUpRight size={15} />
              </Link>
            </div>

            <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-[11px] font-medium text-[#89869A]">
              <span className="inline-flex items-center gap-1.5">
                <Check size={13} className="text-[#238A62]" />
                No account needed to start
              </span>

              <span className="inline-flex items-center gap-1.5">
                <Check size={13} className="text-[#238A62]" />
                Free to explore
              </span>
            </div>
          </div>

          <div className="relative px-1 py-4 sm:px-5 sm:py-8">
            <ProductPreview />
          </div>
        </div>

        <div className="mx-auto mt-12 grid max-w-[1200px] grid-cols-2 gap-5 border-t border-[#EAE7F1] pt-7 text-center sm:grid-cols-4 sm:text-left lg:mt-10">
          {[
            "One organised workspace",
            "A clearer daily overview",
            "Less admin to juggle",
            "You stay in control",
          ].map((item, index) => (
            <div
              key={item}
              className="flex items-center justify-center gap-2.5 sm:justify-start"
            >
              <span className="font-mono text-[10px] font-bold text-[#A49BCF]">
                0{index + 1}
              </span>

              <span className="text-[11px] font-semibold text-text-secondary sm:text-[12px]">
                {item}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section
        id="features"
        className="scroll-mt-20 bg-white px-5 py-20 sm:px-8 sm:py-28"
      >
        <div className="mx-auto max-w-[1200px]">
          <div className="mx-auto max-w-[650px] text-center">
            <Eyebrow>Everything in sync</Eyebrow>

            <h2 className="font-heading text-[34px] font-extrabold leading-[1.16] tracking-[-1.7px] text-text-main sm:text-[46px] sm:tracking-[-2.2px]">
              The essentials of your business.
              <span className="text-primary"> Finally together.</span>
            </h2>

            <p className="mt-5 text-[14px] leading-[1.85] text-text-secondary sm:text-[15px]">
              Stop piecing your workflow together across different tools. Give
              your day-to-day work a place of its own.
            </p>
          </div>

          <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map(
              ({ icon: Icon, title, description, color }, index) => (
                <article
                  key={title}
                  className="group rounded-2xl border border-[#ECEAF2] bg-white p-7 transition duration-300 hover:-translate-y-1 hover:border-[#DCD5FF] hover:shadow-[0_18px_45px_rgba(56,45,105,0.07)] sm:p-8"
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`flex size-11 items-center justify-center rounded-[14px] ${color}`}
                    >
                      <Icon size={20} strokeWidth={1.8} />
                    </span>

                    <span className="font-mono text-[10px] font-semibold tracking-wider text-[#C2BECE]">
                      0{index + 1}
                    </span>
                  </div>

                  <h3 className="mt-7 font-heading text-[17px] font-extrabold tracking-[-0.5px] text-[#2A283D]">
                    {title}
                  </h3>

                  <p className="mt-3 text-[13px] leading-[1.85] text-[#858294]">
                    {description}
                  </p>
                </article>
              )
            )}
          </div>
        </div>
      </section>

      {/* Why Nexus */}
      <section
        id="why-nexus"
        className="scroll-mt-20 px-5 py-20 sm:px-8 sm:py-28"
      >
        <div className="mx-auto grid max-w-[1100px] items-center gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
          <div>
            <Eyebrow>A little less chaos</Eyebrow>

            <h2 className="font-heading text-[34px] font-extrabold leading-[1.16] tracking-[-1.7px] text-text-main sm:text-[45px] sm:tracking-[-2.2px]">
              Spend your energy on the work, not the admin.
            </h2>

            <p className="mt-6 text-[14px] leading-[1.9] text-text-secondary sm:text-[15px]">
              Running a freelance business means keeping track of much more
              than the work itself. Nexus brings those details together, so
              you can spend less time searching and more time doing.
            </p>

            <Link
              href="/dashboard"
              className="mt-8 inline-flex items-center gap-2 text-[13px] font-bold text-primary-hover transition hover:gap-3"
            >
              Take a look around <ArrowRight size={16} />
            </Link>
          </div>

          <div className="relative">
            <div className="absolute -inset-4 rounded-[30px] bg-[#EDE9FF] opacity-70 blur-2xl" />

            <div className="relative rounded-[24px] border border-[#E7E3F1] bg-white p-6 shadow-[0_22px_65px_rgba(54,44,102,0.08)] sm:p-9">
              <div className="flex items-center justify-between border-b border-[#F0EEF5] pb-5">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[1.3px] text-[#9B97AA]">
                    Your workspace
                  </p>

                  <h3 className="mt-1 font-heading text-[19px] font-extrabold tracking-[-0.7px]">
                    A clearer picture.
                  </h3>
                </div>

                <span className="flex size-10 items-center justify-center rounded-xl bg-primary-soft text-primary-hover">
                  <Zap size={19} />
                </span>
              </div>

              <div className="space-y-3 py-5">
                {[
                  {
                    icon: BriefcaseBusiness,
                    title: "Projects",
                    detail: "Know what is moving and what is next",
                    tone: "bg-primary-soft text-primary-hover",
                  },
                  {
                    icon: Users,
                    title: "Clients",
                    detail: "Keep every relationship in context",
                    tone: "bg-[#EDF3FF] text-[#557FC4]",
                  },
                  {
                    icon: FileText,
                    title: "Invoices",
                    detail: "See what is sent and what is due",
                    tone: "bg-[#FFF5E5] text-[#B7791F]",
                  },
                  {
                    icon: BarChart3,
                    title: "Finances",
                    detail: "Understand how your business is doing",
                    tone: "bg-[#EAF7F0] text-[#238A62]",
                  },
                ].map(({ icon: Icon, title, detail, tone }) => (
                  <div
                    key={title}
                    className="flex items-center gap-3 rounded-xl border border-[#F0EEF5] p-3.5"
                  >
                    <span
                      className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${tone}`}
                    >
                      <Icon size={18} />
                    </span>

                    <div className="min-w-0 flex-1">
                      <p className="text-[12px] font-bold text-[#343146]">
                        {title}
                      </p>

                      <p className="mt-0.5 text-[10px] text-[#9290A0] sm:text-[11px]">
                        {detail}
                      </p>
                    </div>

                    <CheckCircle2
                      size={15}
                      className="shrink-0 text-[#9A8EF0]"
                    />
                  </div>
                ))}
              </div>

              <div className="rounded-xl bg-[#F8F6FF] px-4 py-3.5 text-[11px] font-semibold text-[#655AAE]">
                One workspace. A little more breathing room.
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section
        id="how-it-works"
        className="scroll-mt-20 bg-white px-5 py-20 sm:px-8 sm:py-28"
      >
        <div className="mx-auto max-w-[1200px]">
          <div className="mx-auto max-w-[620px] text-center">
            <Eyebrow>Simple by design</Eyebrow>

            <h2 className="font-heading text-[34px] font-extrabold tracking-[-1.7px] text-text-main sm:text-[44px] sm:tracking-[-2px]">
              Get going in three steps.
            </h2>

            <p className="mt-4 text-[14px] leading-[1.8] text-text-secondary">
              No complicated setup. Just a better place to keep your work
              moving.
            </p>
          </div>

          <div className="mt-14 grid gap-8 md:grid-cols-3 md:gap-10">
            {steps.map((step, index) => (
              <div
                key={step.number}
                className="relative border-t border-[#EAE7F1] pt-7"
              >
                <span className="font-mono text-[12px] font-bold tracking-wider text-primary">
                  {step.number}
                </span>

                <h3 className="mt-5 font-heading text-[19px] font-extrabold tracking-[-0.6px] text-[#2A283D]">
                  {step.title}
                </h3>

                <p className="mt-3 max-w-[330px] text-[13px] leading-[1.9] text-[#858294]">
                  {step.description}
                </p>

                {index < 2 && (
                  <ArrowRight
                    className="absolute right-0 top-7 hidden text-[#C9C3E5] md:block"
                    size={18}
                  />
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="px-5 py-20 sm:px-8 sm:py-28">
        <div className="relative mx-auto max-w-[1200px] overflow-hidden rounded-[28px] bg-[#28243F] px-7 py-14 text-center sm:rounded-[34px] sm:px-14 sm:py-20">
          <div className="pointer-events-none absolute -left-20 -top-36 size-[360px] rounded-full bg-primary/25 blur-[85px]" />

          <div className="pointer-events-none absolute -bottom-48 -right-20 size-[400px] rounded-full bg-[#6555C8]/25 blur-[90px]" />

          <div className="relative mx-auto max-w-[650px]">
            <span className="mx-auto mb-6 flex size-12 items-center justify-center rounded-2xl border border-white/10 bg-white/10 text-[#C9C0FF]">
              <Sparkles size={21} />
            </span>

            <p className="text-[10px] font-bold uppercase tracking-[2px] text-[#BDB4F8]">
              Make room for better work
            </p>

            <h2 className="mt-4 font-heading text-[34px] font-extrabold leading-[1.15] tracking-[-1.7px] text-white sm:text-[48px] sm:tracking-[-2.4px]">
              Ready to bring it all together?
            </h2>

            <p className="mx-auto mt-5 max-w-[480px] text-[14px] leading-[1.85] text-[#C5C1D4]">
              Take a look around Nexus. Start as a guest, explore your
              workspace, and create an account only when you are ready.
            </p>

            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Link
                href="/dashboard"
                className="inline-flex min-h-[51px] items-center justify-center gap-2 rounded-xl bg-white px-6 text-[13px] font-bold text-[#5F53B0] transition hover:-translate-y-0.5 hover:bg-[#F3F0FF]"
              >
                Explore Nexus <ArrowUpRight size={16} />
              </Link>

              <Link
                href="/sign-up"
                className="inline-flex min-h-[51px] items-center justify-center rounded-xl border border-white/20 px-6 text-[13px] font-bold text-white transition hover:bg-white/10"
              >
                Create an account
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#EAE7F1] bg-white px-5 py-8 sm:px-8">
        <div className="mx-auto flex max-w-[1200px] flex-col items-center justify-between gap-5 sm:flex-row">
          <div>
            <Logo />
            <p className="mt-2 text-[11px] text-[#9290A0]">
              Your business, in one place.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-6 text-[11px] font-semibold text-text-secondary">
            <Link href="#features" className="transition hover:text-primary-hover">
              Features
            </Link>

            <Link href="/sign-in" className="transition hover:text-primary-hover">
              Log in
            </Link>

            <Link href="/sign-up" className="transition hover:text-primary-hover">
              Create account
            </Link>

            <Link href="/dashboard" className="transition hover:text-primary-hover">
              Open Nexus
            </Link>
          </div>

          <CopyrightNotice />
        </div>
      </footer>
    </main>
  );
}
