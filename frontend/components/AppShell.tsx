"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Check,
  ChevronRight,
  ClipboardList,
  GitCompareArrows,
  Home,
  LogOut,
  Menu,
  MessageSquareText,
  PlayCircle,
  ShieldCheck,
  Sparkles,
  UserCircle2,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "./AuthProvider";
import { CurrencySwitcher } from "./CurrencyContext";
import { LanguageSwitcher, useLanguage } from "./LanguageContext";
import { ThemeToggleButton } from "./ThemeProvider";

interface AppShellProps {
  breadcrumb: string;
  currentStep?: 1 | 2 | 3 | 4;
  children: React.ReactNode;
}

export function AppShell({ breadcrumb, currentStep = 1, children }: AppShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, logout } = useAuth();
  const { t } = useLanguage();

  const displayName = user?.full_name?.trim() || user?.email || "Marketer Demo";
  const isAdmin = user?.role === "admin";
  const roleLabel = isAdmin ? "Admin" : "Marketer";

  const WORKFLOW_NAV = [
    { href: "/personas", label: t.nav.personas, icon: Users },
    { href: "/campaigns/new", label: t.nav.newCampaign, icon: ClipboardList },
    { href: "/sessions", label: t.nav.sessions, icon: MessageSquareText },
  ];

  const EXTRA_NAV = [
    { href: "/", label: t.nav.home, icon: Home },
    { href: "/examples", label: t.nav.examples, icon: PlayCircle },
    { href: "/compare", label: t.nav.compare, icon: GitCompareArrows },
    { href: "/guide", label: t.nav.guide, icon: BookOpen },
    { href: "/admin", label: t.nav.admin, icon: ShieldCheck },
  ];

  const STEPPER_STEPS = [
    { step: 1, label: t.nav.step1 },
    { step: 2, label: t.nav.step2 },
    { step: 3, label: t.nav.step3 },
    { step: 4, label: t.nav.step4 },
  ] as const;

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white dark:bg-[#141820]">
      <div>
        {/* Brand */}
        <div className="flex items-center justify-between border-b border-[#E5E7EB] px-4 py-4 dark:border-slate-800">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0F5146] text-white">
              <Sparkles className="h-4 w-4" strokeWidth={1.75} />
            </span>
            <div className="leading-tight">
              <div className="text-sm font-bold tracking-tight text-[#111827] dark:text-white">MockAudience</div>
              <div className="text-[11px] font-medium text-[#6B7280] dark:text-slate-400">
                {t.common.brandSubtitle}
              </div>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1 text-[#6B7280] hover:bg-[#FAF9F6] hover:text-[#111827] md:hidden dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label={t.common.close}
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        {/* Workspace card */}
        <div className="px-3 pt-4">
          <div className="rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] px-3 py-2.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#6B7280] dark:text-slate-400">
              Workspace
            </div>
            <div className="mt-0.5 text-xs font-semibold text-[#111827] dark:text-slate-100">
              P-167 Team • {roleLabel}
            </div>
          </div>
        </div>

        {/* Workflow Menu */}
        <div className="px-3 pt-5">
          <div className="px-2 pb-2 text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] dark:text-slate-500">
            Workflow
          </div>
          <nav className="space-y-1">
            {WORKFLOW_NAV.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`relative flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors ${
                    isActive
                      ? "bg-[#F0F7F5] font-semibold text-[#0F5146] dark:bg-emerald-950/40 dark:text-emerald-300"
                      : "text-[#374151] hover:bg-[#FAF9F6] hover:text-[#111827] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                  }`}
                >
                  {isActive && (
                    <span className="absolute bottom-1.5 left-0 top-1.5 w-[3px] rounded-r bg-[#0F5146] dark:bg-emerald-400" />
                  )}
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? "text-[#0F5146] dark:text-emerald-400" : "text-[#6B7280] dark:text-slate-400"
                    }`}
                    strokeWidth={1.75}
                  />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="mt-5 px-2 pb-2 text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] dark:text-slate-500">
            Platform
          </div>
          <nav className="space-y-1">
            {EXTRA_NAV.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === "/" ? pathname === "/" : pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`relative flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm transition-colors ${
                    isActive
                      ? "bg-[#F0F7F5] font-semibold text-[#0F5146] dark:bg-emerald-950/40 dark:text-emerald-300"
                      : "text-[#374151] hover:bg-[#FAF9F6] hover:text-[#111827] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? "text-[#0F5146] dark:text-emerald-400" : "text-[#6B7280] dark:text-slate-400"
                      }`}
                      strokeWidth={1.75}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.href === "/admin" && (
                    <span className="shrink-0 rounded border border-[#E5E7EB] bg-[#FAF9F6] px-1.5 py-0.5 text-[10px] font-semibold text-[#374151] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      RBAC
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Bottom Sidebar Footer */}
      <div className="space-y-2 border-t border-[#E5E7EB] p-3 dark:border-slate-800">
        <div className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <UserCircle2 className="h-7 w-7 shrink-0 text-[#0F5146] dark:text-emerald-400" strokeWidth={1.75} />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-xs font-semibold text-[#111827] dark:text-slate-100">
                  {displayName}
                </span>
                <span className="shrink-0 rounded border border-[#E5E7EB] bg-[#FAF9F6] px-1.5 py-0.5 text-[10px] font-semibold text-[#374151] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  {roleLabel}
                </span>
              </div>
              <div className="truncate text-[11px] text-[#6B7280] dark:text-slate-400">
                {user?.email || `ID: ${user?.id ?? 1}`}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={logout}
            title={t.common.signOut}
            aria-label={t.common.signOut}
            className="shrink-0 rounded-lg p-1.5 text-[#6B7280] transition hover:bg-[#FAF9F6] hover:text-[#111827] dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <LogOut className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>
        {user && (
          <div className="px-2 text-[11px] text-[#6B7280] dark:text-slate-400">
            Quota: {user.tokens_consumed.toLocaleString("vi-VN")} /{" "}
            {user.token_quota.toLocaleString("vi-VN")} tokens
          </div>
        )}
        <p className="px-2 text-[11px] leading-relaxed text-[#6B7280] dark:text-slate-500">{t.nav.footerNote}</p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#111827] transition-colors dark:bg-[#0E1116] dark:text-slate-100">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden print:hidden md:fixed md:inset-y-0 md:left-0 md:z-30 md:flex md:w-64 md:flex-col md:border-r md:border-[#E5E7EB] md:bg-white dark:md:border-slate-800 dark:md:bg-[#141820]">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex print:hidden md:hidden">
          <div className="fixed inset-0 bg-black/30 backdrop-blur-xs" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-50 flex w-64 flex-col border-r border-[#E5E7EB] bg-white dark:border-slate-800 dark:bg-[#141820]">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-h-screen flex-col md:pl-64 print:pl-0">
        {/* Top Header */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-[#E5E7EB] bg-white/95 px-4 backdrop-blur-sm print:hidden sm:px-6 dark:border-slate-800 dark:bg-[#141820]/95">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#FAF9F6] md:hidden dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" strokeWidth={1.75} />
            </button>
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm">
              <Link
                href="/"
                className="font-medium text-[#0F5146] hover:underline dark:text-emerald-400"
              >
                MockAudience
              </Link>
              <ChevronRight className="h-4 w-4 text-[#9CA3AF]" strokeWidth={1.75} />
              <span className="font-semibold text-[#111827] dark:text-white">{breadcrumb}</span>
            </nav>
          </div>
          <div className="flex items-center gap-2">
            <CurrencySwitcher />
            <LanguageSwitcher />
            <ThemeToggleButton />
            <span className="hidden text-xs text-[#6B7280] lg:inline dark:text-slate-400">{displayName}</span>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs font-medium text-[#374151] transition hover:border-[#D1D5DB] hover:bg-[#FAF9F6] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span className="hidden sm:inline">{t.common.signOut}</span>
            </button>
          </div>
        </header>

        {/* Horizontal 4-Step Stepper */}
        <div className="border-b border-[#E5E7EB] bg-white/75 px-4 py-3 print:hidden sm:px-6 dark:border-slate-800 dark:bg-[#141820]/60">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 sm:gap-3">
            {STEPPER_STEPS.map((item, idx) => {
              const isCompleted = item.step < currentStep;
              const isCurrent = item.step === currentStep;

              return (
                <div key={item.step} className="flex items-center gap-2 sm:gap-3">
                  <div
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition ${
                      isCompleted
                        ? "border border-[#A7F3D0] bg-[#ECFDF5] text-[#15803D] dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-300"
                        : isCurrent
                          ? "bg-[#0F5146] text-white"
                          : "border border-[#E5E7EB] bg-white text-[#6B7280] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400"
                    }`}
                  >
                    {isCompleted ? (
                      <Check className="h-3.5 w-3.5 text-[#15803D] dark:text-emerald-400" strokeWidth={2} />
                    ) : (
                      <span>{item.step}.</span>
                    )}
                    <span>{item.label}</span>
                  </div>
                  {idx < STEPPER_STEPS.length - 1 && (
                    <span className="hidden h-px w-4 bg-[#E5E7EB] sm:inline-block dark:bg-slate-700" />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Page Content */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 print:max-w-none print:p-0 sm:px-6">{children}</main>

        {/* Footer */}
        <footer className="border-t border-[#E5E7EB] bg-white px-4 py-4 text-xs text-[#6B7280] print:hidden sm:px-6 dark:border-slate-800 dark:bg-[#141820] dark:text-slate-400">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
            <span>© 2026 {t.nav.sidebarNote}</span>
            <div className="flex items-center gap-4">
              <Link href="/" className="hover:text-[#0F5146] dark:hover:text-emerald-400">
                {t.nav.home}
              </Link>
              <Link href="/examples" className="hover:text-[#0F5146] dark:hover:text-emerald-400">
                {t.nav.examples}
              </Link>
              <Link href="/compare" className="hover:text-[#0F5146] dark:hover:text-emerald-400">
                {t.nav.compare}
              </Link>
              <Link href="/guide" className="hover:text-[#0F5146] dark:hover:text-emerald-400">
                {t.nav.guide}
              </Link>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
