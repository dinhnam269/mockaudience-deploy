"use client";

import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  FileText,
  KeyRound,
  MessageSquarePlus,
  RotateCcw,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { LanguageSwitcher, useLanguage } from "@/components/LanguageContext";
import { ThemeToggleButton } from "@/components/ThemeProvider";

const PILOT_STEPS = [
  {
    num: "1",
    title: "Đăng nhập nhanh (1-click JWT)",
    detail:
      "Truy cập /login và chọn nút 'Đăng nhập nhanh: Marketer' (tạo chiến dịch & chạy phiên) hoặc 'Đăng nhập nhanh: Admin' (duyệt Persona, xem metrics & cấp quota tại /admin).",
  },
  {
    num: "2",
    title: "Chuẩn bị Khách hàng ảo (/personas)",
    detail:
      "Chọn từ thư viện Persona Việt Nam hoặc nhập mô tả ngắn để Meta-Agent sinh hồ sơ nháp. Tránh nhập chuỗi vô nghĩa như 'alo 123' hoặc lệnh ép khen sản phẩm vì Guardrails sẽ từ chối.",
  },
  {
    num: "3",
    title: "Tạo Chiến dịch & Upload tài liệu (/campaigns/new)",
    detail:
      "Điền tên sản phẩm, giá, thông điệp, tải 1–3 ảnh (.jpg/.png) và tùy chọn đính kèm 1 tài liệu thông số (.pdf hoặc .txt tối đa 5MB) để AI nhắc đúng thông số kỹ thuật khi thảo luận.",
  },
  {
    num: "4",
    title: "Xác nhận Ngân sách & Chạy phiên (/sessions/[id])",
    detail:
      "Kiểm tra ước tính token/USD ở Bước 3, điều chỉnh trần token nếu muốn rồi bấm Bắt đầu. Quan sát biểu cảm Avatar đổi theo emotion (positive/neutral/negative), chen câu hỏi giữa phiên (US-07), hoặc bấm Tiếp tục phiên nếu bị ngắt.",
  },
];

export default function GuidePage() {
  const { t } = useLanguage();
  return (
    <div className="flex min-h-screen flex-col bg-[#FAF9F6] text-slate-900 dark:bg-[#0E1116] dark:text-slate-100">
      <header className="sticky top-0 z-20 border-b border-[#E5E7EB] bg-white/85 backdrop-blur-md dark:border-slate-800 dark:bg-[#141820]/85">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0F5146] text-white shadow-sm">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">MockAudience</div>
              <div className="text-[11px] font-medium text-[#0F5146] dark:text-emerald-400">{t.nav.guide}</div>
            </div>
          </Link>
          <div className="flex items-center gap-2.5">
            <LanguageSwitcher />
            <ThemeToggleButton />
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F5146] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#0B3D35]"
            >
              <span>{t.guide.openApp}</span>
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 space-y-8 px-4 py-10 sm:px-6">
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)] sm:p-8 dark:border-slate-800 dark:bg-[#141820]">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#F0F7F5] px-3 py-1 text-xs font-semibold text-[#0F5146] dark:border-slate-700 dark:bg-slate-800 dark:text-emerald-300">
            <BookOpen className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>{t.guide.badge}</span>
          </div>
          <h1 className="font-editorial mt-3 text-2xl font-semibold tracking-tight text-[#111827] sm:text-3xl dark:text-white">
            {t.guide.title}
          </h1>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#374151] dark:text-slate-300">
            {t.guide.subtitle}
          </p>
        </div>

        {/* Demo Accounts */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:border-slate-800 dark:bg-[#141820]">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0F5146] dark:border-slate-700 dark:text-slate-300">
              <KeyRound className="h-4 w-4" />
              Tài khoản Marketer (Pilot)
            </div>
            <div className="mt-2 font-mono text-sm font-semibold text-slate-900 dark:text-white">
              marketer@example.test / demo1234
            </div>
            <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
              Tạo Persona, tạo Chiến dịch kèm PDF/TXT, chạy phiên Focus Group. Bị chặn 403 nếu truy cập API/trang Admin.
            </p>
          </div>

          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:border-slate-800 dark:bg-[#141820]">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0F5146] dark:border-slate-700 dark:text-slate-300">
              <KeyRound className="h-4 w-4" />
              Tài khoản Admin (Quản trị)
            </div>
            <div className="mt-2 font-mono text-sm font-semibold text-slate-900 dark:text-white">
              admin@example.test / demo1234
            </div>
            <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
              Truy cập đầy đủ /admin: duyệt Persona nháp, giám sát Token Cost / Latency / Guardrails và đặt token_quota.
            </p>
          </div>
        </section>

        {/* 4 Steps */}
        <section className="space-y-4">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Quy trình thực hành nhanh</h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {PILOT_STEPS.map((item) => (
              <div
                key={item.num}
                className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:border-slate-800 dark:bg-[#141820]"
              >
                <div className="flex items-center gap-2.5">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#0F5146] text-xs font-bold text-white">
                    {item.num}
                  </span>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">{item.title}</h3>
                </div>
                <p className="mt-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">{item.detail}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Feature Checklist */}
        <section className="rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:border-slate-800 dark:bg-[#141820]">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Các tính năng nâng cao cần chú ý</h2>
          <ul className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <li className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300">
              <FileText className="mt-0.5 h-4 w-4 shrink-0 text-[#0F5146] dark:border-slate-700 dark:text-slate-300" />
              <span>
                <strong>Đọc tài liệu .pdf / .txt:</strong> File tối đa 5MB được trích xuất qua <code>pypdf</code> và đi
                qua kiểm tra Prompt Injection trước khi lưu vào <code>document_text</code>.
              </span>
            </li>
            <li className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300">
              <MessageSquarePlus className="mt-0.5 h-4 w-4 shrink-0 text-[#0F5146] dark:border-slate-700 dark:text-slate-300" />
              <span>
                <strong>Chen câu hỏi giữa phiên (US-07):</strong> Điều phối viên gửi câu hỏi bổ sung ngay khi phiên
                đang chạy; vòng kế tiếp toàn bộ Persona sẽ trả lời trực tiếp câu hỏi đó.
              </span>
            </li>
            <li className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300">
              <RotateCcw className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>
                <strong>Tiếp tục phiên &amp; Khôi phục Campaign:</strong> Khi phiên bị dừng/lỗi, bấm{" "}
                <em>Tiếp tục phiên</em> để chạy nối tiếp mà không mất tin nhắn cũ; Campaign xóa mềm có thể khôi phục
                trong 7 ngày.
              </span>
            </li>
            <li className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
              <span>
                <strong>Guardrails 2 lớp &amp; Lưu ý AI:</strong> AI có thể giữ quan điểm phản biện khi giá cao. Không hỗ
                trợ nội dung ép khen tuyệt đối hoặc vượt quá 5 Persona × 5 vòng.
              </span>
            </li>
          </ul>
          <div className="mt-5 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-xs text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-950/40 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>Mẹo: Bấm nút Sáng/Tối ở góc phải trên để chuyển giao diện theo môi trường làm việc.</span>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E5E7EB] bg-white px-4 py-5 text-xs text-slate-500 sm:px-6 dark:border-slate-800 dark:bg-[#141820] dark:text-slate-400">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3">
          <span className="font-medium">© 2026 MockAudience • Team P-167</span>
          <div className="flex items-center gap-4">
            <Link href="/" className="hover:text-[#0F5146] dark:border-slate-700 dark:text-slate-300">
              Giới thiệu
            </Link>
            <Link href="/personas" className="hover:text-[#0F5146] dark:border-slate-700 dark:text-slate-300">
              Vào Workspace
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
