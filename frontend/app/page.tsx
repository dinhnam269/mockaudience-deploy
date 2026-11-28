"use client";

import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  FileBarChart2,
  MessageSquareText,
  ShieldCheck,
  Sparkles,
  Users,
  Zap,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { ThemeToggleButton } from "@/components/ThemeProvider";

const HIGHLIGHTS = [
  {
    icon: Users,
    title: "Khách hàng ảo chuẩn bối cảnh Việt",
    desc: "Kết hợp hồ sơ Nemotron-Personas-Vietnam và Meta-Agent tạo nhân vật có thu nhập, vùng miền và nỗi đau mua hàng chân thực.",
    tone: "bg-indigo-50 text-indigo-700 border-indigo-100 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-500/20",
  },
  {
    icon: MessageSquareText,
    title: "Thảo luận đa vòng & Chen câu hỏi",
    desc: "Quan sát 3–5 Persona tranh luận theo từng vòng, biểu cảm thay đổi theo cảm xúc và chen câu hỏi giữa phiên (US-07).",
    tone: "bg-violet-50 text-violet-700 border-violet-100 dark:bg-violet-950/50 dark:text-violet-300 dark:border-violet-500/20",
  },
  {
    icon: ShieldCheck,
    title: "Guardrails & Kiểm soát ngân sách",
    desc: "Chặn Prompt Injection tiếng Việt 2 lớp, chống lặp/thoát vai ngầm và chốt trần token trước khi chạy.",
    tone: "bg-rose-50 text-rose-700 border-rose-100 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-500/20",
  },
  {
    icon: FileBarChart2,
    title: "Báo cáo Insight có trích dẫn thật",
    desc: "Tự động tổng hợp tỷ lệ muốn mua, điểm khen/chê và gắn nút trích dẫn nhảy thẳng tới phát biểu gốc.",
    tone: "bg-emerald-50 text-emerald-700 border-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-500/20",
  },
];

const STEPS = [
  { step: "01", title: "Xây dựng Persona", desc: "Chọn từ thư viện mẫu hoặc mô tả để AI dựng chân dung." },
  { step: "02", title: "Tạo Chiến dịch", desc: "Tải ảnh sản phẩm, tài liệu .pdf/.txt và thông điệp quảng cáo." },
  { step: "03", title: "Duyệt Ngân sách", desc: "Xem ước tính token & chi phí USD trước khi bấm chạy." },
  { step: "04", title: "Thảo luận & Báo cáo", desc: "Theo dõi live, chen câu hỏi và xem Insight trích dẫn." },
];

export default function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="flex min-h-screen flex-col bg-[#f8f7ff] text-slate-900 dark:bg-[#090d1a] dark:text-slate-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-20 border-b border-indigo-100/80 bg-white/85 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/85">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm shadow-indigo-500/25">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <div className="text-sm font-bold tracking-tight text-slate-900 dark:text-white">MockAudience</div>
              <div className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400">Team P-167</div>
            </div>
          </Link>

          <nav className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/guide"
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-indigo-50 hover:text-indigo-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>Hướng dẫn</span>
            </Link>
            <ThemeToggleButton />
            {user ? (
              <Link
                href={user.role === "admin" ? "/admin" : "/personas"}
                className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:from-indigo-500 hover:to-violet-500"
              >
                <span>Vào ứng dụng</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:from-indigo-500 hover:to-violet-500"
              >
                <span>Đăng nhập</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </nav>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1">
        <section className="relative overflow-hidden px-4 py-16 sm:px-6 sm:py-24">
          <div className="pointer-events-none absolute inset-x-0 -top-24 mx-auto h-72 max-w-4xl rounded-full bg-gradient-to-r from-indigo-300/35 via-violet-300/35 to-fuchsia-200/30 blur-3xl dark:from-indigo-600/20 dark:via-violet-600/20 dark:to-fuchsia-600/10" />
          <div className="relative mx-auto max-w-4xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50/90 px-3.5 py-1 text-xs font-semibold text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-950/60 dark:text-indigo-300">
              <Zap className="h-3.5 w-3.5" />
              Nền tảng Focus Group Khách Hàng Ảo AI cho Thị Trường Việt Nam
            </span>
            <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl dark:text-white">
              Kiểm thử ý tưởng sản phẩm trước{" "}
              <span className="bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 bg-clip-text text-transparent dark:from-indigo-400 dark:via-violet-400 dark:to-fuchsia-400">
                khách hàng ảo đa tính cách
              </span>
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base dark:text-slate-300">
              MockAudience giúp Marketer và Product Team mô phỏng thảo luận nhóm tập trung trong vài phút: đọc ảnh sản
              phẩm, tài liệu PDF/TXT, tranh luận theo góc nhìn từng vùng miền và trích xuất Insight có dẫn chứng thật.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                href={user ? "/personas" : "/login"}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-3 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 transition hover:from-indigo-500 hover:to-violet-500"
              >
                <span>{user ? "Bắt đầu phiên thảo luận" : "Trải nghiệm Pilot ngay"}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/guide"
                className="inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-white px-6 py-3 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-50 dark:border-slate-700 dark:bg-slate-900 dark:text-indigo-300 dark:hover:bg-slate-800"
              >
                <BookOpen className="h-4 w-4" />
                <span>Xem Hướng dẫn Pilot</span>
              </Link>
            </div>
          </div>
        </section>

        {/* Highlights Grid */}
        <section className="mx-auto max-w-6xl px-4 pb-14 sm:px-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.title}
                  className="rounded-2xl border border-indigo-100 bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:border-indigo-200 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border ${item.tone}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <h2 className="mt-4 text-sm font-bold text-slate-900 dark:text-white">{item.title}</h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">{item.desc}</p>
                </article>
              );
            })}
          </div>
        </section>

        {/* 4-Step Flow */}
        <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
          <div className="rounded-3xl border border-indigo-100 bg-gradient-to-br from-indigo-50/80 via-white to-violet-50/80 p-6 sm:p-10 dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/40">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">Quy trình 4 bước khép kín</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Minh bạch chi phí trước khi chạy, an toàn Guardrails ở cả đầu vào và đầu ra.
                </p>
              </div>
              <Link
                href="/login"
                className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
              >
                Đăng nhập bằng tài khoản Demo →
              </Link>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map((s) => (
                <div
                  key={s.step}
                  className="rounded-2xl border border-indigo-100/90 bg-white/90 p-4 dark:border-slate-800 dark:bg-slate-900/90"
                >
                  <span className="inline-block rounded-lg bg-indigo-100 px-2 py-0.5 text-xs font-bold text-indigo-700 dark:bg-indigo-900/70 dark:text-indigo-300">
                    Bước {s.step}
                  </span>
                  <h3 className="mt-2.5 text-sm font-bold text-slate-900 dark:text-white">{s.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">{s.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-indigo-100 bg-white px-4 py-5 text-xs text-slate-500 sm:px-6 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <span className="font-medium">© 2026 MockAudience • Team P-167</span>
          <div className="flex items-center gap-4">
            <Link href="/" className="hover:text-indigo-600 dark:hover:text-indigo-400">
              Giới thiệu
            </Link>
            <Link href="/guide" className="hover:text-indigo-600 dark:hover:text-indigo-400">
              Hướng dẫn Pilot
            </Link>
            <Link href="/login" className="hover:text-indigo-600 dark:hover:text-indigo-400">
              Đăng nhập
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
