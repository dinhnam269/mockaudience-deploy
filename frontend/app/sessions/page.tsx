"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  FileText,
  Layers,
  Loader2,
  MessageSquareText,
  Play,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { AggregateReportPanel } from "@/components/AggregateReportPanel";
import { AppShell } from "@/components/AppShell";
import { useLanguage } from "@/components/LanguageContext";
import {
  listCampaigns,
  restoreCampaign,
  softDeleteCampaign,
  type CampaignRead,
} from "@/lib/api";

export default function SessionsIndexPage() {
  const router = useRouter();
  const { t } = useLanguage();
  const [sessionId, setSessionId] = useState("");
  const [campaigns, setCampaigns] = useState<CampaignRead[]>([]);
  const [isLoadingCampaigns, setIsLoadingCampaigns] = useState(true);
  const [busyCampaignId, setBusyCampaignId] = useState<string | null>(null);
  const [expandedAggregateId, setExpandedAggregateId] = useState<string | null>(null);
  const [campaignError, setCampaignError] = useState<string | null>(null);

  async function fetchCampaigns() {
    setIsLoadingCampaigns(true);
    setCampaignError(null);
    try {
      const data = await listCampaigns(true);
      setCampaigns(data);
    } catch (err) {
      setCampaignError(err instanceof Error ? err.message : "Không tải được danh sách Campaign.");
    } finally {
      setIsLoadingCampaigns(false);
    }
  }

  useEffect(() => {
    void fetchCampaigns();
  }, []);

  function handleOpen(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = sessionId.trim();
    if (!cleaned) return;
    router.push(`/sessions/${cleaned}`);
  }

  async function handleSoftDelete(id: number | string) {
    setBusyCampaignId(String(id));
    setCampaignError(null);
    try {
      const updated = await softDeleteCampaign(id);
      setCampaigns((prev) => prev.map((c) => (String(c.id) === String(id) ? updated : c)));
    } catch (err) {
      setCampaignError(err instanceof Error ? err.message : "Không thể xóa mềm Campaign.");
    } finally {
      setBusyCampaignId(null);
    }
  }

  async function handleRestore(id: number | string) {
    setBusyCampaignId(String(id));
    setCampaignError(null);
    try {
      const updated = await restoreCampaign(id);
      setCampaigns((prev) => prev.map((c) => (String(c.id) === String(id) ? updated : c)));
    } catch (err) {
      setCampaignError(err instanceof Error ? err.message : "Không thể khôi phục Campaign.");
    } finally {
      setBusyCampaignId(null);
    }
  }

  const activeCampaigns = campaigns.filter((c) => !c.deleted_at);
  const deletedCampaigns = campaigns.filter((c) => Boolean(c.deleted_at));

  return (
    <AppShell breadcrumb={t.sessionsPage.breadcrumb} currentStep={4}>
      <div className="mx-auto max-w-3xl space-y-5 py-4">
        {/* Card mở nhanh phiên mẫu */}
        <section className="space-y-4 rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:border-slate-800 dark:bg-[#141820]">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0F5146] text-white shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
                <MessageSquareText className="h-5 w-5" strokeWidth={1.75} />
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-base font-bold text-[#111827] dark:text-white">{t.sessionsPage.title}</h1>
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2 py-0.5 text-[11px] font-medium text-[#15803D] dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-300">
                    <CheckCircle2 className="h-3 w-3" strokeWidth={1.75} /> {t.sessionsPage.demoReady}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-[#6B7280] dark:text-slate-400">{t.sessionsPage.demoDesc}</p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] p-4 dark:border-slate-700 dark:bg-slate-800/60">
            <div>
              <div className="text-sm font-semibold text-[#111827] dark:text-white">
                #demo-1 • SmartFlask
              </div>
              <div className="mt-0.5 text-xs text-[#6B7280] dark:text-slate-400">
                450.000đ • 3 Persona × 3 {t.campaignNew.roundUnit} • 9.850 tokens • 33.3%
              </div>
            </div>
            <Link
              href="/sessions/demo-1"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F5146] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0B3D35]"
            >
              <Play className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>{t.sessionsPage.openDemoBtn}</span>
            </Link>
          </div>
        </section>

        {/* Card nhập ID bất kỳ */}
        <section className="space-y-4 rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:border-slate-800 dark:bg-[#141820]">
          <h2 className="text-sm font-semibold text-[#111827] dark:text-white">{t.sessionsPage.openByIdTitle}</h2>
          <form onSubmit={handleOpen} className="flex gap-2">
            <input
              type="text"
              value={sessionId}
              onChange={(e) => setSessionId(e.target.value)}
              placeholder="demo-1 / 1"
              className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#0F5146] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <button
              type="submit"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#0F5146] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#0B3D35]"
            >
              <span>{t.sessionsPage.openByIdBtn}</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </form>

          <div className="flex items-center justify-between border-t border-[#E5E7EB] pt-4 text-xs text-[#6B7280] dark:border-slate-800 dark:text-slate-400">
            <span>{t.sessionsPage.createOwnPrompt}</span>
            <Link
              href="/campaigns/new"
              className="inline-flex items-center gap-1 font-semibold text-[#0F5146] hover:underline dark:text-emerald-400"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={1.75} /> {t.sessionsPage.createOwnBtn}
            </Link>
          </div>
        </section>

        {/* Quản lý Campaign & Khôi phục xóa mềm (7 ngày) */}
        <section className="space-y-4 rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:border-slate-800 dark:bg-[#141820]">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#111827] dark:text-white">
              {t.sessionsPage.campaignsTitle} ({activeCampaigns.length})
            </h2>
            {isLoadingCampaigns && <Loader2 className="h-4 w-4 animate-spin text-[#0F5146]" strokeWidth={1.75} />}
          </div>

          {campaignError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-950/40 dark:text-red-300">
              {campaignError}
            </div>
          )}

          {!isLoadingCampaigns && activeCampaigns.length === 0 && (
            <p className="text-xs text-[#6B7280] dark:text-slate-400">{t.sessionsPage.noCampaigns}</p>
          )}

          <div className="space-y-2.5">
            {activeCampaigns.map((camp) => {
              const isMultiGroup = camp.persona_ids.length >= 6;
              const isExpanded = expandedAggregateId === String(camp.id);
              return (
              <div
                key={String(camp.id)}
                className="space-y-3 rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] p-3.5 dark:border-slate-800 dark:bg-slate-800/50"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-xs font-bold text-slate-900 dark:text-white">
                        #{camp.id} • {camp.product_name}
                      </span>
                      <span className="rounded bg-[#F0F7F5] dark:bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-[#0F5146] dark:border-slate-700 dark:text-slate-300">
                        {camp.price}
                      </span>
                      {isMultiGroup && (
                        <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300">
                          <Layers className="h-2.5 w-2.5" /> Đa nhóm ({camp.persona_ids.length} Persona)
                        </span>
                      )}
                      {camp.document_text && (
                        <span className="inline-flex items-center gap-1 rounded bg-[#FAF9F6] dark:bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium text-[#374151] dark:border-slate-700 dark:text-slate-300">
                          <FileText className="h-2.5 w-2.5" /> PDF/TXT
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">{camp.message}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {isMultiGroup && (
                      <button
                        type="button"
                        onClick={() => setExpandedAggregateId(isExpanded ? null : String(camp.id))}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#0F5146] transition hover:bg-[#F0F7F5] dark:border-slate-700 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300"
                      >
                        <Layers className="h-3 w-3" />
                        <span>{isExpanded ? "Ẩn báo cáo đa nhóm" : "Xem báo cáo đa nhóm"}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleSoftDelete(camp.id)}
                      disabled={busyCampaignId === String(camp.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:border-red-300 hover:text-red-600 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>Xóa mềm (7 ngày)</span>
                    </button>
                  </div>
                </div>
                {isMultiGroup && isExpanded && (
                  <div className="border-t border-[#E5E7EB] pt-3 dark:border-slate-700">
                    <AggregateReportPanel campaignId={camp.id} personaCount={camp.persona_ids.length} />
                  </div>
                )}
              </div>
              );
            })}
          </div>

          {deletedCampaigns.length > 0 && (
            <div className="space-y-2.5 border-t border-[#E5E7EB] pt-4 dark:border-slate-800">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                Chiến dịch đã xóa mềm — Có thể khôi phục trong 7 ngày ({deletedCampaigns.length})
              </h3>
              {deletedCampaigns.map((camp) => (
                <div
                  key={String(camp.id)}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/50 p-3.5 dark:border-amber-500/30 dark:bg-amber-950/30"
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-slate-900 dark:text-white">
                      #{camp.id} • {camp.product_name}
                    </div>
                    <div className="text-[11px] text-amber-700 dark:text-amber-300">
                      Đã đánh dấu xóa mềm • Giữ 7 ngày trước khi xóa vĩnh viễn
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleRestore(camp.id)}
                    disabled={busyCampaignId === String(camp.id)}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-60"
                  >
                    {busyCampaignId === String(camp.id) ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <RotateCcw className="h-3 w-3" />
                    )}
                    <span>Khôi phục Campaign</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
