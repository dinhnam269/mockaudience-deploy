"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, MessageSquareText, Play, Plus } from "lucide-react";
import { AppShell } from "@/components/AppShell";

export default function SessionsIndexPage() {
  const router = useRouter();
  const [sessionId, setSessionId] = useState("");

  function handleOpen(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = sessionId.trim();
    if (!cleaned) return;
    router.push(`/sessions/${cleaned}`);
  }

  return (
    <AppShell breadcrumb="Phòng thảo luận" currentStep={4}>
      <div className="mx-auto max-w-2xl space-y-5 py-4">
        {/* Card mở nhanh phiên mẫu */}
        <section className="rounded-xl border border-slate-200/80 bg-white p-6 shadow-xs space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white">
                <MessageSquareText className="h-5 w-5" />
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-base font-bold text-slate-900">Phòng thảo luận Focus Group</h1>
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                    <CheckCircle2 className="h-3 w-3" /> Demo sẵn sàng
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  Mở nhanh phiên mẫu đã hoàn thành 3 vòng (9 câu hội thoại + Báo cáo trích dẫn) hoặc nhập Session ID.
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
            <div>
              <div className="text-sm font-semibold text-slate-900">
                Phiên #demo-1 • Bình giữ nhiệt thông minh SmartFlask
              </div>
              <div className="mt-0.5 text-xs text-slate-500">
                450.000đ • 3 Persona × 3 vòng • 9.850 tokens • Intent 33.3%
              </div>
            </div>
            <Link
              href="/sessions/demo-1"
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
            >
              <Play className="h-3.5 w-3.5" />
              <span>Mở phiên /sessions/demo-1</span>
            </Link>
          </div>
        </section>

        {/* Card nhập ID bất kỳ */}
        <section className="rounded-xl border border-slate-200/80 bg-white p-6 shadow-xs space-y-4">
          <h2 className="text-sm font-semibold text-slate-900">Mở phiên theo Session ID</h2>
          <form onSubmit={handleOpen} className="flex gap-2">
            <input
              type="text"
              value={sessionId}
              onChange={(e) => setSessionId(e.target.value)}
              placeholder="Nhập Session ID (ví dụ: demo-1 hoặc 1)"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
            />
            <button
              type="submit"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800"
            >
              <span>Mở phiên</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-500">
            <span>Muốn tự chạy lại từ đầu với cấu hình riêng?</span>
            <Link
              href="/campaigns/new"
              className="inline-flex items-center gap-1 font-semibold text-slate-900 hover:underline"
            >
              <Plus className="h-3.5 w-3.5" /> Tạo chiến dịch mới
            </Link>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
