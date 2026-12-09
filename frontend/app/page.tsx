"use client";

import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  ClipboardList,
  Database,
  FileBarChart2,
  GitCompareArrows,
  Lock,
  MessageSquareText,
  PlayCircle,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { LanguageSwitcher, useLanguage } from "@/components/LanguageContext";
import { ThemeToggleButton } from "@/components/ThemeProvider";

export default function LandingPage() {
  const { user } = useAuth();
  const { t } = useLanguage();

  const THREE_STEPS = [
    {
      step: "01",
      icon: ClipboardList,
      title: t.landing.step1Title,
      desc: t.landing.step1Desc,
    },
    {
      step: "02",
      icon: MessageSquareText,
      title: t.landing.step2Title,
      desc: t.landing.step2Desc,
    },
    {
      step: "03",
      icon: FileBarChart2,
      title: t.landing.step3Title,
      desc: t.landing.step3Desc,
    },
  ];

  const METRICS = [
    {
      value: "11.98s",
      label: t.landing.metric1Label,
      detail: t.landing.metric1Detail,
      accent: "text-[#0F5146] dark:text-emerald-400",
    },
    {
      value: "-94.0%",
      label: t.landing.metric2Label,
      detail: t.landing.metric2Detail,
      accent: "text-[#15803D] dark:text-emerald-400",
    },
    {
      value: "100%",
      label: t.landing.metric3Label,
      detail: t.landing.metric3Detail,
      accent: "text-[#111827] dark:text-white",
    },
    {
      value: "70.8% – 95.8%",
      label: t.landing.metric4Label,
      detail: t.landing.metric4Detail,
      accent: "text-[#B45309] dark:text-amber-300",
    },
  ];

  const TRUST_ITEMS = [
    {
      icon: Lock,
      title: t.landing.trust1Title,
      desc: t.landing.trust1Desc,
    },
    {
      icon: Database,
      title: t.landing.trust2Title,
      desc: t.landing.trust2Desc,
    },
    {
      icon: ShieldCheck,
      title: t.landing.trust3Title,
      desc: t.landing.trust3Desc,
    },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF9F6] text-[#111827] dark:bg-[#0E1116] dark:text-slate-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-20 border-b border-[#E5E7EB] bg-white/95 backdrop-blur-sm dark:border-slate-800 dark:bg-[#141820]/95">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0F5146] text-white">
              <Sparkles className="h-4 w-4" strokeWidth={1.75} />
            </span>
            <div>
              <div className="text-sm font-bold tracking-tight text-[#111827] dark:text-white">MockAudience</div>
              <div className="text-[11px] font-medium text-[#6B7280] dark:text-slate-400">Team P-167 • AIP-06</div>
            </div>
          </Link>

          <nav className="flex items-center gap-2 sm:gap-2.5">
            <Link
              href="/examples"
              className="hidden items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#374151] transition hover:bg-[#FAF9F6] hover:text-[#111827] md:inline-flex dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <PlayCircle className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>{t.nav.examples}</span>
            </Link>
            <Link
              href="/compare"
              className="hidden items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#374151] transition hover:bg-[#FAF9F6] hover:text-[#111827] md:inline-flex dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <GitCompareArrows className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>{t.nav.compare}</span>
            </Link>
            <Link
              href="/guide"
              className="hidden items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#374151] transition hover:bg-[#FAF9F6] hover:text-[#111827] sm:inline-flex dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <BookOpen className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>{t.nav.guide}</span>
            </Link>
            <LanguageSwitcher />
            <ThemeToggleButton />
            {user ? (
              <Link
                href={user.role === "admin" ? "/admin" : "/campaigns/new"}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F5146] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#0B3D35]"
              >
                <span>{t.common.getStarted}</span>
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
              </Link>
            ) : (
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F5146] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#0B3D35]"
              >
                <span>{t.common.signIn}</span>
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
              </Link>
            )}
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {/* 1. Hero Section */}
        <section className="px-4 py-16 sm:px-6 sm:py-24">
          <div className="mx-auto max-w-4xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-3.5 py-1 text-xs font-medium text-[#374151] shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
              <Sparkles className="h-3.5 w-3.5 text-[#0F5146] dark:text-emerald-400" strokeWidth={1.75} />
              <span>{t.landing.badge}</span>
            </span>

            <h1 className="font-editorial mt-6 text-3xl font-semibold tracking-tight text-[#111827] sm:text-5xl sm:leading-[1.14] dark:text-white">
              {t.landing.heroTitlePrefix}
              <span className="text-[#0F5146] dark:text-emerald-400">{t.landing.heroTitleHighlight}</span>
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-sm leading-relaxed text-[#374151] sm:text-base dark:text-slate-300">
              {t.landing.heroDesc}
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                href={user ? "/campaigns/new" : "/login"}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0F5146] px-6 py-3 text-sm font-semibold text-white shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition hover:bg-[#0B3D35]"
              >
                <span>{t.landing.ctaTryNow}</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
              </Link>
              <Link
                href="/examples"
                className="inline-flex items-center gap-2 rounded-xl border border-[#E5E7EB] bg-white px-6 py-3 text-sm font-semibold text-[#111827] shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition hover:border-[#0F5146] hover:bg-[#FAF9F6] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
              >
                <PlayCircle className="h-4 w-4 text-[#0F5146] dark:text-emerald-400" strokeWidth={1.75} />
                <span>{t.landing.ctaExamples}</span>
              </Link>
            </div>
          </div>
        </section>

        {/* 2. 3 bước hoạt động trực quan */}
        <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
          <div className="mb-8 text-center">
            <h2 className="font-editorial text-2xl font-semibold tracking-tight text-[#111827] sm:text-3xl dark:text-white">
              {t.landing.stepsTitle}
            </h2>
            <p className="mt-1.5 text-xs text-[#6B7280] sm:text-sm dark:text-slate-400">{t.landing.stepsSubtitle}</p>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {THREE_STEPS.map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.step}
                  className="rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition hover:border-[#D1D5DB] dark:border-slate-800 dark:bg-[#141820]"
                >
                  <div className="flex items-center justify-between">
                    <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] text-[#0F5146] dark:border-slate-700 dark:bg-slate-900 dark:text-emerald-400">
                      <Icon className="h-5 w-5" strokeWidth={1.75} />
                    </div>
                    <span className="rounded-full border border-[#E5E7EB] bg-[#FAF9F6] px-2.5 py-0.5 text-xs font-semibold text-[#6B7280] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
                      {item.step}
                    </span>
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-[#111827] dark:text-white">{item.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#374151] sm:text-sm dark:text-slate-400">
                    {item.desc}
                  </p>
                </article>
              );
            })}
          </div>
        </section>

        {/* 3. Khối Số liệu nổi bật */}
        <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)] sm:p-10 dark:border-slate-800 dark:bg-[#141820]">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="font-editorial text-xl font-semibold tracking-tight text-[#111827] sm:text-2xl dark:text-white">
                  {t.landing.metricsTitle}
                </h2>
                <p className="mt-1 text-xs text-[#6B7280] dark:text-slate-400">{t.landing.metricsSubtitle}</p>
              </div>
              <Link
                href="/examples"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F5146] hover:underline dark:text-emerald-400"
              >
                <span>{t.landing.metricsLink}</span>
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {METRICS.map((m) => (
                <div
                  key={m.label}
                  className="rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] p-5 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className={`text-2xl font-bold tracking-tight sm:text-3xl ${m.accent}`}>{m.value}</div>
                  <div className="mt-1.5 text-xs font-semibold text-[#111827] dark:text-white">{m.label}</div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-[#6B7280] dark:text-slate-400">{m.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 4. Khối Niềm tin & Bảo mật doanh nghiệp (Enterprise Trust) */}
        <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)] sm:p-10 dark:border-slate-800 dark:bg-[#141820]">
            <div className="mb-8">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-0.5 text-[11px] font-semibold text-[#15803D] dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>{t.landing.trustBadge}</span>
              </span>
              <h2 className="font-editorial mt-3 text-xl font-semibold tracking-tight text-[#111827] sm:text-2xl dark:text-white">
                {t.landing.trustTitle}
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {TRUST_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] p-5 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] text-[#15803D] dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-400">
                      <Icon className="h-4 w-4" strokeWidth={1.75} />
                    </div>
                    <h3 className="mt-3 text-sm font-semibold text-[#111827] dark:text-white">{item.title}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#374151] dark:text-slate-400">{item.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#E5E7EB] bg-white px-4 py-6 text-xs text-[#6B7280] sm:px-6 dark:border-slate-800 dark:bg-[#141820] dark:text-slate-400">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <span className="font-medium">© 2026 {t.nav.sidebarNote}</span>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/examples" className="hover:text-[#0F5146] dark:hover:text-emerald-400">
              {t.nav.examples}
            </Link>
            <Link href="/compare" className="hover:text-[#0F5146] dark:hover:text-emerald-400">
              {t.nav.compare}
            </Link>
            <Link href="/guide" className="hover:text-[#0F5146] dark:hover:text-emerald-400">
              {t.nav.guide}
            </Link>
            <Link href="/login" className="hover:text-[#0F5146] dark:hover:text-emerald-400">
              {t.common.signIn}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
