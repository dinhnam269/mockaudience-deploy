"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Check,
  ChevronRight,
  ClipboardList,
  LogOut,
  Menu,
  MessageSquareText,
  Sparkles,
  UserCircle2,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "./AuthProvider";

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
  const roleLabel = user?.role === "admin" ? "Admin" : "Marketer";

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between">
      <div>
        {/* Brand */}
        <div className="flex items-center justify-between border-b border-slate-200/80 px-4 py-4">
          <Link href="/personas" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white">
              <Sparkles className="h-4 w-4" />
            </span>
            <div className="leading-tight">
              <div className="text-sm font-bold tracking-tight text-slate-900">MockAudience</div>
              <div className="text-[11px] font-medium text-slate-500">AI Focus Group</div>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 md:hidden"
            aria-label="Đóng menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Workspace card */}
        <div className="px-3 pt-4">
          <div className="rounded-lg border border-slate-200/80 bg-slate-50/80 px-3 py-2">
            <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">Workspace</div>
            <div className="mt-0.5 text-xs font-semibold text-slate-800">P-167 Team • {roleLabel}</div>
          </div>
        </div>

        {/* Workflow Menu */}
        <div className="px-3 pt-5">
          <div className="px-2 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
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
                      ? "bg-slate-100 font-medium text-slate-900"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  {isActive && (
                    <span className="absolute bottom-1.5 left-0 top-1.5 w-[3px] rounded-r bg-slate-900" />
                  )}
                  <Icon className={`h-4 w-4 shrink-0 ${isActive ? "text-slate-900" : "text-slate-400"}`} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Bottom Sidebar Footer */}
      <div className="border-t border-slate-200/80 p-3 space-y-2">
        <div className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <UserCircle2 className="h-7 w-7 shrink-0 text-slate-400" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-xs font-semibold text-slate-800">{displayName}</span>
                <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                  {roleLabel}
                </span>
              </div>
              <div className="truncate text-[11px] text-slate-500">
                {user?.email || `X-User-Id: ${user?.id ?? 1}`}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={logout}
            title="Đăng xuất"
            aria-label="Đăng xuất"
            className="shrink-0 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-800"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
        {user && (
          <div className="px-2 text-[11px] text-slate-500">
            Quota: {user.tokens_consumed.toLocaleString("vi-VN")} /{" "}
            {user.token_quota.toLocaleString("vi-VN")} tokens
          </div>
        )}
        <p className="px-2 text-[11px] leading-relaxed text-slate-400 italic">
          Mô phỏng AI, tối đa 5 Persona × 5 vòng
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden md:fixed md:inset-y-0 md:left-0 md:z-30 md:flex md:w-60 md:flex-col md:border-r md:border-slate-200 md:bg-white">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <div className="fixed inset-0 bg-slate-900/30 backdrop-blur-xs" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-50 flex w-60 flex-col border-r border-slate-200 bg-white">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-h-screen flex-col md:pl-60">
        {/* Top Header */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 md:hidden"
              aria-label="Mở menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm">
              <span className="font-medium text-slate-500">MockAudience</span>
              <ChevronRight className="h-4 w-4 text-slate-400" />
              <span className="font-semibold text-slate-900">{breadcrumb}</span>
            </nav>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-xs text-slate-500 sm:inline">{displayName}</span>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 hover:text-slate-900"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Đăng xuất</span>
            </button>
          </div>
        </header>

        {/* Horizontal 4-Step Stepper */}
        <div className="border-b border-slate-200/80 bg-white/80 px-4 py-3 sm:px-6">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 sm:gap-3">
            {STEPPER_STEPS.map((item, idx) => {
              const isCompleted = item.step < currentStep;
              const isCurrent = item.step === currentStep;

              return (
                <div key={item.step} className="flex items-center gap-2 sm:gap-3">
                  <div
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition ${
                      isCompleted
                        ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
                        : isCurrent
                          ? "bg-slate-900 text-white shadow-xs"
                          : "border border-slate-200 bg-white text-slate-500"
                    }`}
                  >
                    {isCompleted ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <span>({item.step})</span>
                    )}
                    <span>{item.label}</span>
                  </div>
                  {idx < STEPPER_STEPS.length - 1 && (
                    <span className="hidden h-px w-4 bg-slate-300 sm:inline-block" />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Page Content */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">{children}</main>
      </div>
    </div>
  );
}
