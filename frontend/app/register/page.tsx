"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Eye, EyeOff, Loader2, Sparkles, UserPlus } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { ThemeToggleButton } from "@/components/ThemeProvider";

const INPUT_CLASS =
  "w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F5146] focus:outline-none focus:ring-2 focus:ring-[#0F5146]/15 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:border-slate-700 dark:text-slate-300";

export default function RegisterPage() {
  const router = useRouter();
  const { register } = useAuth();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const cleanedName = fullName.trim();
    const cleanedEmail = email.trim().toLowerCase();

    if (cleanedName.length < 2) {
      setError("Họ và tên phải có ít nhất 2 ký tự.");
      return;
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cleanedEmail)) {
      setError("Email không đúng định dạng.");
      return;
    }
    if (password.length < 6) {
      setError("Mật khẩu phải có ít nhất 6 ký tự.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Mật khẩu xác nhận không khớp.");
      return;
    }

    setIsSubmitting(true);
    try {
      await register({
        full_name: cleanedName,
        email: cleanedEmail,
        password,
      });
      router.replace(`/login?registered=1&email=${encodeURIComponent(cleanedEmail)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đăng ký thất bại. Vui lòng thử lại.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF9F6] text-slate-900 dark:bg-[#0E1116] dark:text-slate-100">
      <header className="flex items-center justify-between px-4 py-4 sm:px-6">
        <Link href="/" className="text-xs font-semibold text-[#0F5146] hover:underline dark:border-slate-700 dark:text-slate-300">
          ← Trang giới thiệu
        </Link>
        <ThemeToggleButton />
      </header>

      <div className="flex flex-1 flex-col items-center justify-center px-4 py-8">
        <div className="w-full max-w-md space-y-6">
          {/* Brand */}
          <div className="flex flex-col items-center text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0F5146] text-white shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
              <Sparkles className="h-5 w-5" />
            </span>
            <h1 className="mt-3 text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              Tạo tài khoản MockAudience
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Đăng ký tài khoản Marketer (tặng sẵn 100.000 tokens dùng thử)
            </p>
          </div>

          {/* Form Card */}
          <section className="space-y-5 rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-[#141820]">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="reg-fullname"
                  className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Họ và tên
                </label>
                <input
                  id="reg-fullname"
                  type="text"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Nguyễn Quỳnh Anh"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label htmlFor="reg-email" className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Email
                </label>
                <input
                  id="reg-email"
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
                  htmlFor="reg-password"
                  className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Mật khẩu (tối thiểu 6 ký tự)
                </label>
                <div className="relative">
                  <input
                    id="reg-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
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

              <div>
                <label
                  htmlFor="reg-confirm"
                  className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Xác nhận mật khẩu
                </label>
                <div className="relative">
                  <input
                    id="reg-confirm"
                    type={showConfirm ? "text" : "password"}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Nhập lại mật khẩu..."
                    className={`${INPUT_CLASS} pr-10`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((prev) => !prev)}
                    aria-label={showConfirm ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-[#0F5146] dark:border-slate-700 dark:text-slate-300"
                  >
                    {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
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
                disabled={isSubmitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F5146] px-4 py-2.5 text-sm font-semibold text-white shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition hover:bg-[#0B3D35] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
                <span>{isSubmitting ? "Đang tạo tài khoản..." : "Đăng ký tài khoản"}</span>
              </button>
            </form>

            <div className="border-t border-[#E5E7EB] pt-4 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
              Đã có tài khoản?{" "}
              <Link href="/login" className="font-semibold text-[#0F5146] hover:underline dark:border-slate-700 dark:text-slate-300">
                Đăng nhập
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
