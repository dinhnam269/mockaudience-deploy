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
  ShieldCheck,
  Sparkles,
  UserCircle2,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "./AuthProvider";
import { ThemeToggleButton } from "./ThemeProvider";

interface AppShellProps {
  breadcrumb: string;
  currentStep?: 1 | 2 | 3 | 4;
  children: React.ReactNode;
}

const WORKFLOW_NAV = [
  { href: "/personas", label: "1. Khách hàng ảo", icon: Users },
  { href: "/campaigns/new", label: "2. Tạo chiến dịch", icon: ClipboardList },
  { href: "/sessions", label: "3. Phòng thảo luận", icon: MessageSquareText },
];

const EXTRA_NAV = [
  { href: "/", label: "Giới thiệu", icon: Home },
  { href: "/compare", label: "So sánh A/B", icon: GitCompareArrows },
  { href: "/guide", label: "Hướng dẫn Pilot", icon: BookOpen },
  { href: "/admin", label: "Quản trị Admin", icon: ShieldCheck },
];

const STEPPER_STEPS = [
  { step: 1, label: "Khách hàng ảo" },
  { step: 2, label: "Tạo chiến dịch" },
  { step: 3, label: "Ngân sách" },
  { step: 4, label: "Thảo luận & Báo cáo" },
] as const;

export function AppShell({ breadcrumb, currentStep = 1, children }: AppShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, logout } = useAuth();

  const displayName = user?.full_name?.trim() || user?.email || "Marketer Demo";
  const isAdmin = user?.role === "admin";
  const roleLabel = isAdmin ? "Admin" : "Marketer";

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white dark:bg-slate-900">
      <div>
        {/* Brand */}
        <div className="flex items-center justify-between border-b border-indigo-100 px-4 py-4 dark:border-slate-800">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm shadow-indigo-500/25">
              <Sparkles className="h-4 w-4" />
            </span>
            <div className="leading-tight">
              <div className="text-sm font-bold tracking-tight text-slate-900 dark:text-white">MockAudience</div>
              <div className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400">AI Focus Group</div>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1 text-slate-400 hover:bg-indigo-50 hover:text-indigo-700 md:hidden dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Đóng menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Workspace card */}
        <div className="px-3 pt-4">
          <div className="rounded-xl border border-indigo-100 bg-gradient-to-r from-indigo-50/90 via-violet-50/70 to-fuchsia-50/60 px-3 py-2.5 dark:border-indigo-500/20 dark:from-indigo-950/60 dark:via-violet-950/50 dark:to-slate-900">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-indigo-500 dark:text-indigo-400">
              Workspace
            </div>
            <div className="mt-0.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
              P-167 Team • {roleLabel}
            </div>
          </div>
        </div>

        {/* Workflow Menu */}
        <div className="px-3 pt-5">
          <div className="px-2 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            WORKFLOW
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
                      ? "bg-indigo-50 font-semibold text-indigo-900 dark:bg-indigo-950/70 dark:text-indigo-200"
                      : "text-slate-600 hover:bg-violet-50/70 hover:text-indigo-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                  }`}
                >
                  {isActive && (
                    <span className="absolute bottom-1.5 left-0 top-1.5 w-[3px] rounded-r bg-gradient-to-b from-indigo-600 to-violet-600" />
                  )}
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? "text-indigo-600 dark:text-indigo-400" : "text-slate-400 dark:text-slate-500"
                    }`}
                  />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="mt-5 px-2 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            HỆ THỐNG &amp; PILOT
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
                      ? "bg-violet-50 font-semibold text-violet-900 dark:bg-violet-950/60 dark:text-violet-200"
                      : "text-slate-600 hover:bg-violet-50/70 hover:text-indigo-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? "text-violet-600 dark:text-violet-400" : "text-slate-400 dark:text-slate-500"
                      }`}
                    />
                    <span>{item.label}</span>
                  </span>
                  {item.href === "/admin" && (
                    <span className="rounded-full bg-violet-100 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700 dark:bg-violet-900/60 dark:text-violet-300">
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
      <div className="space-y-2 border-t border-indigo-100 p-3 dark:border-slate-800">
        <div className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <UserCircle2 className="h-7 w-7 shrink-0 text-indigo-500 dark:text-indigo-400" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                  {displayName}
                </span>
                <span
                  className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                    isAdmin
                      ? "bg-violet-100 text-violet-700 dark:bg-violet-900/70 dark:text-violet-200"
                      : "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/70 dark:text-indigo-200"
                  }`}
                >
                  {roleLabel}
                </span>
              </div>
              <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                {user?.email || `X-User-Id: ${user?.id ?? 1}`}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={logout}
            title="Đăng xuất"
            aria-label="Đăng xuất"
            className="shrink-0 rounded-lg p-1.5 text-slate-400 transition hover:bg-indigo-50 hover:text-indigo-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
        {user && (
          <div className="px-2 text-[11px] text-slate-500 dark:text-slate-400">
            Quota: {user.tokens_consumed.toLocaleString("vi-VN")} /{" "}
            {user.token_quota.toLocaleString("vi-VN")} tokens
          </div>
        )}
        <p className="px-2 text-[11px] italic leading-relaxed text-slate-400 dark:text-slate-500">
          Mô phỏng AI, tối đa 5 Persona × 5 vòng
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f8f7ff] text-slate-900 transition-colors dark:bg-[#090d1a] dark:text-slate-100">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden print:hidden md:fixed md:inset-y-0 md:left-0 md:z-30 md:flex md:w-64 md:flex-col md:border-r md:border-indigo-100 md:bg-white dark:md:border-slate-800 dark:md:bg-slate-900">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-50 flex w-64 flex-col border-r border-indigo-100 bg-white dark:border-slate-800 dark:bg-slate-900">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-h-screen flex-col md:pl-64 print:pl-0">
        {/* Top Header */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-indigo-100 bg-white/90 px-4 backdrop-blur-md print:hidden sm:px-6 dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-indigo-50 md:hidden dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Mở menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm">
              <Link
                href="/"
                className="font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300"
              >
                MockAudience
              </Link>
              <ChevronRight className="h-4 w-4 text-slate-400" />
              <span className="font-semibold text-slate-900 dark:text-white">{breadcrumb}</span>
            </nav>
          </div>
          <div className="flex items-center gap-2.5">
            <ThemeToggleButton />
            <span className="hidden text-xs text-slate-500 sm:inline dark:text-slate-400">{displayName}</span>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-100 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-indigo-50 hover:text-indigo-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Đăng xuất</span>
            </button>
          </div>
        </header>

        {/* Horizontal 4-Step Stepper */}
        <div className="border-b border-indigo-100/80 bg-white/75 px-4 py-3 print:hidden sm:px-6 dark:border-slate-800 dark:bg-slate-900/60">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 sm:gap-3">
            {STEPPER_STEPS.map((item, idx) => {
              const isCompleted = item.step < currentStep;
              const isCurrent = item.step === currentStep;

              return (
                <div key={item.step} className="flex items-center gap-2 sm:gap-3">
                  <div
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition ${
                      isCompleted
                        ? "border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-950/60 dark:text-emerald-300"
                        : isCurrent
                          ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-xs shadow-indigo-500/20"
                          : "border border-indigo-100 bg-white text-slate-500 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-400"
                    }`}
                  >
                    {isCompleted ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <span>({item.step})</span>
                    )}
                    <span>{item.label}</span>
                  </div>
                  {idx < STEPPER_STEPS.length - 1 && (
                    <span className="hidden h-px w-4 bg-indigo-200 sm:inline-block dark:bg-slate-700" />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Page Content */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 print:max-w-none print:p-0 sm:px-6">{children}</main>

        {/* Footer */}
        <footer className="border-t border-indigo-100 bg-white/80 px-4 py-4 text-xs text-slate-500 print:hidden sm:px-6 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-400">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
            <span>© 2026 MockAudience • Team P-167</span>
            <div className="flex items-center gap-4">
              <Link href="/" className="hover:text-indigo-600 dark:hover:text-indigo-400">
                Giới thiệu
              </Link>
              <Link href="/guide" className="hover:text-indigo-600 dark:hover:text-indigo-400">
                Hướng dẫn sử dụng
              </Link>
              <Link href="/admin" className="hover:text-indigo-600 dark:hover:text-indigo-400">
                Admin Dashboard
              </Link>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
