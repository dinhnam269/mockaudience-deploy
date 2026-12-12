"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  FileText,
  GitCompareArrows,
  History,
  Layers,
  Loader2,
  Play,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import { AggregateReportPanel } from "@/components/AggregateReportPanel";
import { AppShell } from "@/components/AppShell";
import { useCurrency } from "@/components/CurrencyContext";
import { useLanguage } from "@/components/LanguageContext";
import {
  listCampaigns,
  listSessions,
  restoreCampaign,
  softDeleteCampaign,
  type CampaignRead,
  type SessionHistoryItem,
  type SessionStatus,
} from "@/lib/api";

function formatDateTime(iso?: string | null): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export default function SessionsIndexPage() {
  const router = useRouter();
  const { t } = useLanguage();
  const { currency, setCurrency, formatCost } = useCurrency();

  const [sessions, setSessions] = useState<SessionHistoryItem[]>([]);
  const [isLoadingSessions, setIsLoadingSessions] = useState(true);
  const [sessionsError, setSessionsError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<SessionStatus | "">("");
  const [compareIds, setCompareIds] = useState<Array<number | string>>([]);

  const [sessionId, setSessionId] = useState("");
  const [campaigns, setCampaigns] = useState<CampaignRead[]>([]);
  const [isLoadingCampaigns, setIsLoadingCampaigns] = useState(true);
  const [busyCampaignId, setBusyCampaignId] = useState<string | null>(null);
  const [expandedAggregateId, setExpandedAggregateId] = useState<string | null>(null);
  const [campaignError, setCampaignError] = useState<string | null>(null);

  const fetchSessions = useCallback(async (status: SessionStatus | "", q: string) => {
    setIsLoadingSessions(true);
    setSessionsError(null);
    try {
      const data = await listSessions({ status, q, limit: 50, offset: 0 });
      setSessions(data);
    } catch (err) {
      setSessionsError(err instanceof Error ? err.message : "Không tải được lịch sử phiên.");
    } finally {
      setIsLoadingSessions(false);
    }
  }, []);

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
    void fetchSessions(statusFilter, searchQuery);
  }, [fetchSessions, statusFilter, searchQuery]);

  useEffect(() => {
    void fetchCampaigns();
  }, []);

  function toggleCompare(id: number | string) {
    setCompareIds((prev) => {
      const strId = String(id);
      if (prev.some((item) => String(item) === strId)) {
        return prev.filter((item) => String(item) !== strId);
      }
      if (prev.length >= 2) {
        return [prev[1], id];
      }
      return [...prev, id];
    });
  }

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

  function getStatusBadge(status: SessionStatus) {
    switch (status) {
      case "completed":
        return {
          label: t.sessionsPage.statusCompleted,
          cls: "border-[#A7F3D0] bg-[#ECFDF5] text-[#15803D] dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-300",
        };
      case "running":
        return {
          label: t.sessionsPage.statusRunning,
          cls: "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309] dark:border-amber-500/30 dark:bg-amber-950/50 dark:text-amber-300",
        };
      case "stopped_user":
      case "stopped_budget":
        return {
          label: t.sessionsPage.statusStopped,
          cls: "border-[#E5E7EB] bg-[#FAF9F6] text-[#374151] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300",
        };
      case "failed":
        return {
          label: t.sessionsPage.statusFailed,
          cls: "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] dark:border-red-500/30 dark:bg-red-950/50 dark:text-red-300",
        };
      default:
        return {
          label: t.sessionsPage.statusCreated,
          cls: "border-[#E5E7EB] bg-[#FAF9F6] text-[#6B7280] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400",
        };
    }
  }

  const activeCampaigns = campaigns.filter((c) => !c.deleted_at);
  const deletedCampaigns = campaigns.filter((c) => Boolean(c.deleted_at));

  return (
    <AppShell breadcrumb={t.sessionsPage.breadcrumb} currentStep={4}>
      <div className="mx-auto max-w-5xl space-y-6 py-4">
        {/* Header & Lịch sử các phiên thảo luận */}
        <section className="space-y-4 rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:border-slate-800 dark:bg-[#141820]">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0F5146] text-white">
                <History className="h-5 w-5" strokeWidth={1.75} />
              </span>
              <div>
                <h1 className="font-editorial text-xl font-semibold tracking-tight text-[#111827] dark:text-white">
                  {t.sessionsPage.historyTitle}
                </h1>
                <p className="mt-0.5 text-xs text-[#6B7280] dark:text-slate-400">{t.sessionsPage.historySubtitle}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Đổi đơn vị tiền tệ chi phí hệ thống */}
              <div className="inline-flex rounded-lg border border-[#E5E7EB] bg-[#FAF9F6] p-0.5 text-[11px] font-semibold dark:border-slate-700 dark:bg-slate-900">
                {(["VND", "USD"] as const).map((cur) => (
                  <button
                    key={cur}
                    type="button"
                    onClick={() => setCurrency(cur)}
                    className={`rounded-md px-2.5 py-1 transition ${
                      currency === cur
                        ? "bg-[#0F5146] text-white"
                        : "text-[#6B7280] hover:text-[#111827] dark:text-slate-400"
                    }`}
                  >
                    {cur}
                  </button>
                ))}
              </div>

              <Link
                href="/campaigns/new"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F5146] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0B3D35]"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>{t.sessionsPage.createOwnBtn}</span>
              </Link>
            </div>
          </div>

          {/* Thanh tìm kiếm & lọc trạng thái */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E7EB] pt-4 dark:border-slate-800">
            <div className="relative min-w-[220px] flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF]"
                strokeWidth={1.75}
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.sessionsPage.searchPlaceholder}
                className="w-full rounded-lg border border-[#E5E7EB] bg-[#FAF9F6] py-1.5 pl-8 pr-3 text-xs text-[#111827] placeholder-[#9CA3AF] outline-none transition focus:border-[#0F5146] focus:bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { value: "", label: t.sessionsPage.filterAll },
                  { value: "completed", label: t.sessionsPage.statusCompleted },
                  { value: "running", label: t.sessionsPage.statusRunning },
                  { value: "stopped_user", label: t.sessionsPage.statusStopped },
                  { value: "failed", label: t.sessionsPage.statusFailed },
                ] as const
              ).map((item) => (
                <button
                  key={item.value || "all"}
                  type="button"
                  onClick={() => setStatusFilter(item.value)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                    statusFilter === item.value
                      ? "bg-[#0F5146] text-white"
                      : "border border-[#E5E7EB] bg-[#FAF9F6] text-[#374151] hover:border-[#0F5146] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Thanh chọn nhanh 2 phiên So sánh A/B */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] px-4 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-[#374151] dark:text-slate-300">
              <GitCompareArrows className="h-4 w-4 text-[#0F5146] dark:text-emerald-400" strokeWidth={1.75} />
              <span>
                {compareIds.length === 0
                  ? t.sessionsPage.compareHint
                  : `${compareIds.map((id) => `#${id}`).join(" vs ")}`}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {compareIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCompareIds([])}
                  className="rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] font-medium text-[#6B7280] hover:text-[#111827] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                >
                  {t.sessionsPage.clearSelectionBtn}
                </button>
              )}
              <button
                type="button"
                disabled={compareIds.length !== 2}
                onClick={() => router.push(`/compare?a=${compareIds[0]}&b=${compareIds[1]}`)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F5146] px-3 py-1 text-[11px] font-semibold text-white transition hover:bg-[#0B3D35] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <GitCompareArrows className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>{t.sessionsPage.compareSelectedBtn}</span>
              </button>
            </div>
          </div>

          {sessionsError && (
            <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#B91C1C] dark:border-red-500/30 dark:bg-red-950/40 dark:text-red-300">
              {sessionsError}
            </div>
          )}

          {isLoadingSessions && (
            <div className="flex items-center justify-center rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] p-10 text-xs text-[#6B7280] dark:border-slate-800 dark:bg-slate-900">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#0F5146]" strokeWidth={1.75} />
              <span>{t.common.loading}</span>
            </div>
          )}

          {!isLoadingSessions && !sessionsError && sessions.length === 0 && (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#E5E7EB] bg-[#FAF9F6] p-10 text-center dark:border-slate-700 dark:bg-slate-900/50">
              <History className="h-8 w-8 text-[#9CA3AF]" strokeWidth={1.5} />
              <h2 className="mt-3 text-sm font-semibold text-[#111827] dark:text-white">{t.sessionsPage.emptyTitle}</h2>
              <p className="mt-1 max-w-md text-xs text-[#6B7280] dark:text-slate-400">{t.sessionsPage.emptyDesc}</p>
              <Link
                href="/campaigns/new"
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#0F5146] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0B3D35]"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>{t.sessionsPage.createFirstBtn}</span>
              </Link>
            </div>
          )}

          {!isLoadingSessions && sessions.length > 0 && (
            <div className="space-y-2.5">
              {sessions.map((sess) => {
                const badge = getStatusBadge(sess.status);
                const isSelectedForCompare = compareIds.some((id) => String(id) === String(sess.id));
                return (
                  <article
                    key={String(sess.id)}
                    className={`flex flex-wrap items-center justify-between gap-4 rounded-xl border p-4 transition ${
                      isSelectedForCompare
                        ? "border-[#0F5146] bg-[#F0F7F5]/60 dark:border-emerald-500/40 dark:bg-emerald-950/20"
                        : "border-[#E5E7EB] bg-white hover:border-[#D1D5DB] dark:border-slate-800 dark:bg-[#141820]"
                    }`}
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <button
                        type="button"
                        onClick={() => toggleCompare(sess.id)}
                        aria-label={`Select #${sess.id} for compare`}
                        className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${
                          isSelectedForCompare
                            ? "border-[#0F5146] bg-[#0F5146] text-white"
                            : "border-[#D1D5DB] bg-white hover:border-[#0F5146] dark:border-slate-600 dark:bg-slate-800"
                        }`}
                      >
                        {isSelectedForCompare && <Check className="h-3 w-3" strokeWidth={2.2} />}
                      </button>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-[#6B7280] dark:text-slate-400">#{sess.id}</span>
                          <h3 className="truncate text-sm font-semibold text-[#111827] dark:text-white">
                            {sess.product_name}
                          </h3>
                          <span className="rounded-md border border-[#E5E7EB] bg-[#FAF9F6] px-2 py-0.5 text-[11px] font-semibold text-[#111827] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                            {sess.price}
                          </span>
                          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badge.cls}`}>
                            {badge.label}
                          </span>
                          {sess.is_batch && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-semibold text-[#15803D] dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-300">
                              <Layers className="h-2.5 w-2.5" strokeWidth={1.75} />
                              {t.sessionsPage.multiGroupBadge}
                            </span>
                          )}
                        </div>

                        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#6B7280] dark:text-slate-400">
                          <span className="inline-flex items-center gap-1">
                            <Users className="h-3 w-3" strokeWidth={1.75} />
                            {sess.persona_count} {t.sessionsPage.personaUnit} × {sess.rounds} {t.campaignNew.roundUnit}
                          </span>
                          {typeof sess.purchase_intent_rate === "number" && (
                            <span className="font-semibold text-[#0F5146] dark:text-emerald-400">
                              {t.sessionsPage.intentLabel}: {sess.purchase_intent_rate}%
                            </span>
                          )}
                          <span>
                            {t.sessionsPage.costLabel}:{" "}
                            <strong className="text-[#374151] dark:text-slate-200">
                              {formatCost(sess.total_cost_usd || sess.estimated_cost_usd || 0)}
                            </strong>
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" strokeWidth={1.75} />
                            {formatDateTime(sess.created_at)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <Link
                      href={`/sessions/${sess.id}`}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#0F5146] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#0B3D35]"
                    >
                      <span>{t.sessionsPage.viewResultBtn}</span>
                      <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </Link>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Mở nhanh phiên mẫu & Mở theo ID */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <section className="space-y-3 rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:border-slate-800 dark:bg-[#141820]">
            <div className="flex items-center justify-between gap-2">
              <div className="text-sm font-semibold text-[#111827] dark:text-white">#demo-1 • SmartFlask</div>
              <span className="inline-flex items-center gap-1 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-medium text-[#15803D]">
                <CheckCircle2 className="h-3 w-3" strokeWidth={1.75} /> {t.sessionsPage.demoReady}
              </span>
            </div>
            <p className="text-xs text-[#6B7280] dark:text-slate-400">{t.sessionsPage.demoDesc}</p>
            <Link
              href="/sessions/demo-1"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] px-3.5 py-2 text-xs font-semibold text-[#0F5146] transition hover:border-[#0F5146] dark:border-slate-700 dark:bg-slate-800 dark:text-emerald-300"
            >
              <Play className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>{t.sessionsPage.openDemoBtn}</span>
            </Link>
          </section>

          <section className="space-y-3 rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:border-slate-800 dark:bg-[#141820]">
            <h2 className="text-sm font-semibold text-[#111827] dark:text-white">{t.sessionsPage.openByIdTitle}</h2>
            <form onSubmit={handleOpen} className="flex gap-2">
              <input
                type="text"
                value={sessionId}
                onChange={(e) => setSessionId(e.target.value)}
                placeholder="demo-1 / 1"
                className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#0F5146] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <button
                type="submit"
                className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#0F5146] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#0B3D35]"
              >
                <span>{t.sessionsPage.openByIdBtn}</span>
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
              </button>
            </form>
          </section>
        </div>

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
                        <span className="rounded bg-[#F0F7F5] px-1.5 py-0.5 text-[10px] font-semibold text-[#0F5146] dark:bg-slate-800 dark:text-slate-300">
                          {camp.price}
                        </span>
                        {isMultiGroup && (
                          <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300">
                            <Layers className="h-2.5 w-2.5" /> {t.sessionsPage.multiGroupBadge} ({camp.persona_ids.length}{" "}
                            {t.sessionsPage.personaUnit})
                          </span>
                        )}
                        {camp.document_text && (
                          <span className="inline-flex items-center gap-1 rounded bg-[#FAF9F6] px-1.5 py-0.5 text-[10px] font-medium text-[#374151] dark:bg-slate-800 dark:text-slate-300">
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
                          className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#0F5146] transition hover:bg-[#F0F7F5] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                        >
                          <Layers className="h-3 w-3" />
                          <span>{isExpanded ? t.sessionsPage.hideAggregate : t.sessionsPage.showAggregate}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleSoftDelete(camp.id)}
                        disabled={busyCampaignId === String(camp.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:border-red-300 hover:text-red-600 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>{t.sessionsPage.softDeleteBtn}</span>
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
                    <span>{t.sessionsPage.restoreBtn}</span>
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
