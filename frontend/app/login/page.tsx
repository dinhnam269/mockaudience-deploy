"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2, LogIn, ShieldCheck, Sparkles, UserCheck } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { LanguageSwitcher, useLanguage } from "@/components/LanguageContext";
import { ThemeToggleButton } from "@/components/ThemeProvider";

const INPUT_CLASS =
  "w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F5146] focus:outline-none focus:ring-2 focus:ring-[#0F5146]/15 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:border-slate-700 dark:text-slate-300";

function safeNextPath(raw: string | null, defaultPath: string): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
    return defaultPath;
  }
  return raw;
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login } = useAuth();
  const { t } = useLanguage();

  const justRegistered = searchParams.get("registered") === "1";
  const initialEmail = searchParams.get("email") || "";

  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [quickRoleLoading, setQuickRoleLoading] = useState<"marketer" | "admin" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError("Vui lòng nhập đầy đủ Email và Mật khẩu.");
      return;
    }

    setIsSubmitting(true);
    try {
      const loggedUser = await login({ email: email.trim(), password });
      const fallback = loggedUser.role === "admin" ? "/admin" : "/personas";
      router.replace(safeNextPath(searchParams.get("next"), fallback));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đăng nhập thất bại. Vui lòng thử lại.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleQuickLogin(role: "marketer" | "admin") {
    setError(null);
    const demoEmail = role === "admin" ? "admin@example.test" : "marketer@example.test";
    const demoPassword = "demo1234";
    setEmail(demoEmail);
    setPassword(demoPassword);
    setQuickRoleLoading(role);
    try {
      const loggedUser = await login({ email: demoEmail, password: demoPassword });
      const fallback = loggedUser.role === "admin" ? "/admin" : "/personas";
      router.replace(safeNextPath(searchParams.get("next"), fallback));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đăng nhập nhanh thất bại.");
    } finally {
      setQuickRoleLoading(null);
    }
  }

  const busy = isSubmitting || quickRoleLoading !== null;

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF9F6] text-slate-900 dark:bg-[#0E1116] dark:text-slate-100">
      <header className="flex items-center justify-between px-4 py-4 sm:px-6">
        <Link
          href="/"
          className="text-xs font-semibold text-[#0F5146] hover:underline dark:text-emerald-400"
        >
          {t.login.backHome}
        </Link>
        <div className="flex items-center gap-2.5">
          <Link
            href="/guide"
            className="text-xs font-medium text-[#374151] hover:text-[#0F5146] dark:text-slate-300 dark:hover:text-emerald-400"
          >
            {t.nav.guide}
          </Link>
          <LanguageSwitcher />
          <ThemeToggleButton />
        </div>
      </header>

      <div className="flex flex-1 flex-col items-center justify-center px-4 py-8">
        <div className="w-full max-w-md space-y-6">
          {/* Brand */}
          <div className="flex flex-col items-center text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0F5146] text-white shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
              <Sparkles className="h-5 w-5" strokeWidth={1.75} />
            </span>
            <h1 className="font-editorial mt-3 text-2xl font-semibold tracking-tight text-[#111827] dark:text-white">
              {t.login.title}
            </h1>
            <p className="mt-1 text-xs text-[#6B7280] dark:text-slate-400">{t.login.subtitle}</p>
          </div>

          {/* Form Card */}
          <section className="space-y-5 rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-[#141820]">
            {justRegistered && (
              <div
                role="status"
                className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-medium text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-300"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>Đăng ký tài khoản thành công! Vui lòng nhập mật khẩu để đăng nhập.</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="login-email" className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Email
                </label>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ban@company.com"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Mật khẩu
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Nhập mật khẩu..."
                    className={`${INPUT_CLASS} pr-10`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-[#0F5146] dark:border-slate-700 dark:text-slate-300"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-red-200/80 bg-red-50/90 px-3 py-2 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-950/50 dark:text-red-300"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F5146] px-4 py-2.5 text-sm font-semibold text-white shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition hover:bg-[#0B3D35] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} /> : <LogIn className="h-4 w-4" strokeWidth={1.75} />}
                <span>{isSubmitting ? t.login.submittingBtn : t.login.submitBtn}</span>
              </button>
            </form>

            {/* 2 nút đăng nhập nhanh JWT thật */}
            <div className="space-y-2.5 rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] p-3.5 text-xs dark:border-slate-700 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#111827] dark:text-slate-100">{t.login.quickTitle}</span>
                <span className="font-mono text-[10px] text-[#0F5146] dark:text-emerald-400">demo1234</span>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleQuickLogin("marketer")}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-semibold text-[#111827] transition hover:border-[#0F5146] hover:bg-[#F0F7F5] disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                >
                  {quickRoleLoading === "marketer" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.75} />
                  ) : (
                    <UserCheck className="h-3.5 w-3.5 text-[#0F5146] dark:text-emerald-400" strokeWidth={1.75} />
                  )}
                  <span>{t.login.quickMarketer}</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleQuickLogin("admin")}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0F5146] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#0B3D35] disabled:opacity-60"
                >
                  {quickRoleLoading === "admin" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.75} />
                  ) : (
                    <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.75} />
                  )}
                  <span>{t.login.quickAdmin}</span>
                </button>
              </div>
              <div className="flex flex-wrap justify-between gap-1 text-[10px] text-[#6B7280] dark:text-slate-400">
                <span>marketer@example.test</span>
                <span>admin@example.test</span>
              </div>
            </div>

            <div className="border-t border-[#E5E7EB] pt-4 text-center text-xs text-[#6B7280] dark:border-slate-800 dark:text-slate-400">
              {t.login.noAccount}{" "}
              <Link href="/register" className="font-semibold text-[#0F5146] hover:underline dark:text-emerald-400">
                {t.login.registerNow}
              </Link>
            </div>
          </section>
        </div>
      </div>

      <footer className="py-4 text-center text-xs text-slate-500 dark:text-slate-400">
        © 2026 MockAudience • Team P-167
      </footer>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#FAF9F6] text-sm text-slate-500 dark:bg-[#0E1116] dark:text-slate-400">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#0F5146]" />
          <span>Đang tải...</span>
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
