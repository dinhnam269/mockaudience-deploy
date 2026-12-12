"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Coins,
  Cpu,
  FileBarChart2,
  FileText,
  Layers,
  ListChecks,
  Loader2,
  MessageSquarePlus,
  Play,
  Printer,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  Users,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AggregateReportPanel } from "@/components/AggregateReportPanel";
import { useCurrency } from "@/components/CurrencyContext";
import { useLanguage } from "@/components/LanguageContext";
import { EmotionBadge, PersonaAvatar } from "@/components/PersonaAvatar";
import { Roundtable2D } from "@/components/Roundtable2D";
import {
  confirmSessionBudget,
  getCampaign,
  getSession,
  getSessionMessages,
  getSessionReport,
  interjectSession,
  restoreCampaign,
  resumeSession,
  softDeleteCampaign,
  startSession,
  stopSession,
  type CampaignRead,
  type DecisionType,
  type MessageRead,
  type RecommendedFix,
  type ReportRead,
  type SentimentType,
  type SessionRead,
  type SessionStatus,
} from "@/lib/api";

interface SessionMetaPreview {
  product_name?: string;
  price?: string;
  persona_count?: number;
  rounds?: number;
}

const DECISION_BADGE: Record<DecisionType, { label: string; className: string }> = {
  buy: {
    label: "Mua",
    className:
      "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-300",
  },
  consider: {
    label: "Cân nhắc",
    className:
      "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-950/50 dark:text-amber-300",
  },
  not_buy: {
    label: "Không mua",
    className:
      "border-red-200 bg-red-50 text-red-700 dark:border-red-500/30 dark:bg-red-950/50 dark:text-red-300",
  },
};

const SENTIMENT_BADGE: Record<SentimentType, { label: string; className: string }> = {
  positive: {
    label: "Tích cực",
    className:
      "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-300",
  },
  neutral: {
    label: "Trung lập",
    className:
      "border-[#E5E7EB] bg-[#F0F7F5] dark:bg-slate-800 text-[#0F5146] dark:border-slate-700 dark:border-slate-700 dark:text-slate-300",
  },
  negative: {
    label: "Tiêu cực",
    className:
      "border-red-200 bg-red-50 text-red-700 dark:border-red-500/30 dark:bg-red-950/50 dark:text-red-300",
  },
};

function formatTime(isoString: string): string {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return isoString;
  return d.toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function getStatusBadge(status: SessionStatus) {
  switch (status) {
    case "running":
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-300">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-600" />
          </span>
          Đang chạy
        </span>
      );
    case "completed":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-300">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
          Hoàn thành
        </span>
      );
    case "stopped_user":
    case "stopped_budget":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700 dark:border-amber-500/30 dark:bg-amber-950/50 dark:text-amber-300">
          {status === "stopped_budget" ? "Dừng do ngân sách" : "Đã dừng"}
        </span>
      );
    case "failed":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700 dark:border-red-500/30 dark:bg-red-950/50 dark:text-red-300">
          Thất bại
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-[#E5E7EB] bg-[#F0F7F5] dark:bg-slate-800 px-2.5 py-0.5 text-xs font-semibold text-[#0F5146] dark:border-slate-700 dark:border-slate-700 dark:text-slate-300">
          Chờ xác nhận
        </span>
      );
  }
}

export default function SessionDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { t } = useLanguage();
  const { formatCost } = useCurrency();
  const sessionId = params.id;

  const decisionBadgeMap: Record<DecisionType, { label: string; className: string }> = {
    buy: { label: t.common.buy, className: DECISION_BADGE.buy.className },
    consider: { label: t.common.consider, className: DECISION_BADGE.consider.className },
    not_buy: { label: t.common.notBuy, className: DECISION_BADGE.not_buy.className },
  };
  const sentimentBadgeMap: Record<SentimentType, { label: string; className: string }> = {
    positive: { label: t.common.positive, className: SENTIMENT_BADGE.positive.className },
    neutral: { label: t.common.neutral, className: SENTIMENT_BADGE.neutral.className },
    negative: { label: t.common.negative, className: SENTIMENT_BADGE.negative.className },
  };

  const [session, setSession] = useState<SessionRead | null>(null);
  const [campaign, setCampaign] = useState<CampaignRead | null>(null);
  const [meta, setMeta] = useState<SessionMetaPreview>({});
  const [messages, setMessages] = useState<MessageRead[]>([]);
  const [report, setReport] = useState<ReportRead | null>(null);
  const [isLoadingReport, setIsLoadingReport] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<"report" | "aggregate" | "logs">("report");
  const [highlightedMsgId, setHighlightedMsgId] = useState<string | null>(null);
  const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [maxTokensInput, setMaxTokensInput] = useState<number>(0);
  const [isStarting, setIsStarting] = useState(false);
  const [isStopping, setIsStopping] = useState(false);
  const [isResuming, setIsResuming] = useState(false);
  const [isTogglingDelete, setIsTogglingDelete] = useState(false);

  const [interjectInput, setInterjectInput] = useState("");
  const [isInterjecting, setIsInterjecting] = useState(false);
  const [interjectNotice, setInterjectNotice] = useState<string | null>(null);

  const [actionError, setActionError] = useState<string | null>(null);

  function formatCompetitorForPrefill(
    raw:
      | string
      | { name: string; price?: string | null; highlights?: string | null }
      | null
      | undefined,
  ): string {
    if (!raw) return "";
    if (typeof raw === "string") return raw.trim();
    const parts = [raw.name?.trim()];
    if (raw.price?.trim()) parts.push(`(${raw.price.trim()})`);
    if (raw.highlights?.trim()) parts.push(`— ${raw.highlights.trim()}`);
    return parts.filter(Boolean).join(" ");
  }

  function handleRetestWithFix(fix: RecommendedFix) {
    const nextPrice = fix.new_price?.trim() || campaign?.price || meta.price || "";
    const nextMessage = fix.new_message?.trim() || campaign?.message || "";
    const prefillPayload = {
      fixTitle: fix.title,
      product_name: campaign?.product_name || meta.product_name || "",
      description: campaign?.description || "",
      price: nextPrice,
      message: nextMessage,
      competitor_info: formatCompetitorForPrefill(campaign?.competitor_info),
      document_text: campaign?.document_text || "",
      image_urls: campaign?.image_urls ?? [],
      rounds: session?.rounds ?? 3,
      persona_ids:
        campaign?.persona_ids && campaign.persona_ids.length > 0
          ? campaign.persona_ids
          : session?.persona_ids ?? [],
    };
    try {
      sessionStorage.setItem("mockaudience_fix_prefill", JSON.stringify(prefillPayload));
    } catch {
      // Ignore storage errors and rely on query params
    }
    const search = new URLSearchParams();
    if (fix.new_price?.trim()) search.set("fix_price", fix.new_price.trim());
    if (fix.new_message?.trim()) search.set("fix_message", fix.new_message.trim());
    const qs = search.toString();
    router.push(qs ? `/campaigns/new?${qs}` : "/campaigns/new");
  }

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    };
  }, []);

  const loadSessionMeta = useCallback(
    async (sess: SessionRead) => {
      let cached: SessionMetaPreview = {};
      try {
        const raw = sessionStorage.getItem(`session_meta_${sessionId}`);
        if (raw) cached = JSON.parse(raw) as SessionMetaPreview;
      } catch {
        // Ignore storage errors
      }
      setMeta(cached);

      try {
        const loadedCampaign = await getCampaign(sess.campaign_id);
        setCampaign(loadedCampaign);
        setMeta({
          product_name: loadedCampaign.product_name,
          price: loadedCampaign.price,
          persona_count: loadedCampaign.persona_ids.length,
          rounds: sess.rounds,
        });
      } catch {
        // Fallback to cached sessionStorage metadata
      }
    },
    [sessionId],
  );

  const fetchReport = useCallback(async () => {
    setIsLoadingReport(true);
    setReportError(null);
    try {
      const rep = await getSessionReport(sessionId);
      setReport(rep);
    } catch (err) {
      setReportError(err instanceof Error ? err.message : "Không tải được báo cáo.");
    } finally {
      setIsLoadingReport(false);
    }
  }, [sessionId]);

  const fetchAll = useCallback(async () => {
    try {
      const sess = await getSession(sessionId);
      setSession(sess);
      setMaxTokensInput(sess.estimated_tokens);
      void loadSessionMeta(sess);

      if (sess.budget_confirmed || sess.status !== "created") {
        const res = await getSessionMessages(sessionId).catch(() => null);
        if (res) {
          setMessages(res.messages);
        }
      }
      if (sess.status === "completed") {
        await fetchReport();
      }
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Không tải được thông tin phiên thảo luận.");
    } finally {
      setIsLoading(false);
    }
  }, [fetchReport, loadSessionMeta, sessionId]);

  useEffect(() => {
    setIsLoading(true);
    setReport(null);
    setReportError(null);
    setMessages([]);
    setActionError(null);
    void fetchAll();
  }, [fetchAll]);

  // Auto-polling mỗi 1.5s khi status == "running"
  useEffect(() => {
    if (!session || session.status !== "running") return;

    const timer = setInterval(async () => {
      try {
        const msgRes = await getSessionMessages(sessionId);
        setMessages(msgRes.messages);
        setSession((prev) =>
          prev
            ? {
                ...prev,
                status: msgRes.status,
                token_used: msgRes.token_used,
                estimated_tokens: msgRes.estimated_tokens,
              }
            : prev,
        );
        if (msgRes.status === "completed") {
          void fetchReport();
        }
      } catch {
        // Keep polling on transient network errors
      }
    }, 1500);

    return () => clearInterval(timer);
  }, [fetchReport, session, sessionId]);

  async function handleConfirmAndStart() {
    setActionError(null);
    if (!Number.isFinite(maxTokensInput) || maxTokensInput < 1000) {
      setActionError("Token tối đa phải từ 1.000 trở lên.");
      return;
    }
    setIsStarting(true);
    try {
      await confirmSessionBudget(sessionId, maxTokensInput);
      const started = await startSession(sessionId);
      setSession(started);
      const res = await getSessionMessages(sessionId).catch(() => null);
      if (res) {
        setMessages(res.messages);
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Không thể bắt đầu phiên thảo luận.");
    } finally {
      setIsStarting(false);
    }
  }

  async function handleStop() {
    setActionError(null);
    setIsStopping(true);
    try {
      const stopped = await stopSession(sessionId);
      setSession(stopped);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Không thể dừng phiên thảo luận.");
    } finally {
      setIsStopping(false);
    }
  }

  async function handleResume() {
    if (!session) return;
    setActionError(null);
    setIsResuming(true);
    try {
      const needsBump = session.status === "stopped_budget" || session.token_used >= session.estimated_tokens;
      const bumpedMax = needsBump ? Math.max(session.estimated_tokens + 10000, session.token_used + 10000) : undefined;
      const resumed = await resumeSession(sessionId, bumpedMax);
      setSession(resumed);
      setReport(null);
      setReportError(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Không thể tiếp tục phiên thảo luận.");
    } finally {
      setIsResuming(false);
    }
  }

  async function handleInterject(e: React.FormEvent) {
    e.preventDefault();
    setActionError(null);
    setInterjectNotice(null);
    const cleaned = interjectInput.trim();
    if (cleaned.length < 3) {
      setActionError("Câu hỏi chen ngang phải có ít nhất 3 ký tự.");
      return;
    }

    setIsInterjecting(true);
    try {
      const updated = await interjectSession(sessionId, cleaned);
      setSession(updated);
      setInterjectInput("");
      setInterjectNotice(`Đã ghi nhận câu hỏi "${cleaned}". Các Persona sẽ trả lời trực tiếp ở vòng kế tiếp.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Không thể gửi câu hỏi chen ngang.");
    } finally {
      setIsInterjecting(false);
    }
  }

  async function handleToggleCampaignDelete() {
    if (!campaign) return;
    setActionError(null);
    setIsTogglingDelete(true);
    try {
      const updated = campaign.deleted_at
        ? await restoreCampaign(campaign.id)
        : await softDeleteCampaign(campaign.id);
      setCampaign(updated);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Không thể cập nhật trạng thái Campaign.");
    } finally {
      setIsTogglingDelete(false);
    }
  }

  function handleJumpToCitation(messageId: number | string) {
    const idStr = String(messageId);
    document.getElementById(`msg-${idStr}`)?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
    setHighlightedMsgId(idStr);
    if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = setTimeout(() => {
      setHighlightedMsgId(null);
    }, 2500);
  }

  const groupedRounds = useMemo(() => {
    const map = new Map<number, MessageRead[]>();
    for (const msg of messages) {
      const list = map.get(msg.round_number) || [];
      list.push(msg);
      map.set(msg.round_number, list);
    }
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [messages]);

  const isBudgetStep = session ? !session.budget_confirmed && session.status === "created" : true;
  const canResume =
    session && (session.status === "failed" || session.status === "stopped_user" || session.status === "stopped_budget");
  const canInterject = session && (session.status === "running" || session.status === "created");
  const tokenProgress =
    session && session.estimated_tokens > 0
      ? Math.min(100, Math.round((session.token_used / session.estimated_tokens) * 100))
      : 0;

  return (
    <AppShell
      breadcrumb={isBudgetStep ? "Xác nhận ngân sách" : "Thảo luận & Báo cáo"}
      currentStep={isBudgetStep ? 3 : 4}
    >
      {isLoading && (
        <div className="flex items-center justify-center rounded-2xl border border-[#E5E7EB] bg-white p-12 text-sm text-slate-500 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:border-slate-800 dark:bg-[#141820] dark:text-slate-400">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#0F5146]" /> Đang tải phiên #{sessionId}...
        </div>
      )}

      {!isLoading && loadError && (
        <div className="mx-auto max-w-xl rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-950/40 dark:text-red-300">
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{loadError}</span>
          </div>
        </div>
      )}

      {/* TRẠNG THÁI 1: Xác nhận ngân sách (Stepper Bước 3) */}
      {!isLoading && session && isBudgetStep && (
        <div className="mx-auto max-w-xl py-6">
          <section className="space-y-6 rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:border-slate-800 dark:bg-[#141820]">
            <div className="space-y-1 border-b border-[#E5E7EB] pb-4 dark:border-slate-800">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#0F5146] dark:border-slate-700 dark:text-slate-300">
                Phiên #{session.id} • Xác nhận ngân sách
              </div>
              <h1 className="text-lg font-bold text-slate-900 dark:text-white">
                {meta.product_name || `Chiến dịch #${session.campaign_id}`}
              </h1>
              <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-slate-500 dark:text-slate-400">
                {meta.price && (
                  <span className="font-medium text-slate-700 dark:text-slate-200">Giá: {meta.price}</span>
                )}
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3.5 w-3.5 text-[#0F5146]" />
                  {meta.persona_count ? `${meta.persona_count} Persona` : "3–5 Persona"}
                </span>
                <span>• {session.rounds} vòng thảo luận</span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] p-4 dark:border-slate-700 dark:bg-slate-800/70">
                <label
                  htmlFor="max-tokens-input"
                  className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400"
                >
                  <Cpu className="h-3.5 w-3.5 text-[#0F5146]" />
                  <span>Token tối đa</span>
                </label>
                <input
                  id="max-tokens-input"
                  type="number"
                  min={1000}
                  step={1000}
                  value={maxTokensInput}
                  onChange={(e) => setMaxTokensInput(Number(e.target.value) || 0)}
                  className="mt-1.5 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-xl font-bold tracking-tight text-slate-900 focus:border-[#0F5146] focus:outline-none dark:border-slate-700 dark:bg-[#141820] dark:text-white"
                />
              </div>

              <div className="rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] p-4 dark:border-slate-700 dark:bg-slate-800/70">
                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <Coins className="h-3.5 w-3.5 text-[#0F5146]" />
                  <span>Chi phí tối đa</span>
                </div>
                <div className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  {formatCost((Math.max(0, maxTokensInput) * 0.6) / 1_000_000)}
                </div>
              </div>
            </div>

            {actionError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-200/80 bg-red-50/90 px-3 py-2 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-950/40 dark:text-red-300"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
                <span>{actionError}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleConfirmAndStart}
              disabled={isStarting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F5146] px-4 py-2.5 text-sm font-semibold text-white shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition hover:bg-[#0B3D35] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isStarting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Đang khởi động phiên...</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  <span>Xác nhận ngân sách &amp; Bắt đầu thảo luận</span>
                </>
              )}
            </button>
          </section>
        </div>
      )}

      {/* TRẠNG THÁI 2: Phòng thảo luận & Báo cáo (Stepper Bước 4) */}
      {!isLoading && session && !isBudgetStep && (
        <div className="space-y-5">
          {/* Thanh Info bar gọn phía trên */}
          <section className="rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:border-slate-800 dark:bg-[#141820]">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="truncate text-base font-bold text-slate-900 dark:text-white">
                    {meta.product_name || `Chiến dịch #${session.campaign_id}`}
                  </h1>
                  {meta.price && (
                    <span className="rounded-md bg-[#F0F7F5] dark:bg-slate-800 px-2 py-0.5 text-xs font-medium text-[#0F5146] dark:border-slate-700 dark:text-slate-300">
                      {meta.price}
                    </span>
                  )}
                  {getStatusBadge(session.status)}
                  {campaign?.document_text && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#E5E7EB] bg-[#FAF9F6] dark:bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-[#374151] dark:border-slate-700 dark:text-slate-300">
                      <FileText className="h-3 w-3" />
                      Có tài liệu PDF/TXT
                    </span>
                  )}
                </div>

                {/* Thanh tiến độ token mảnh */}
                <div className="mt-2.5 flex items-center gap-3">
                  <div className="h-1.5 w-48 overflow-hidden rounded-full bg-[#F0F7F5] sm:w-64 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        session.status === "completed"
                          ? "bg-emerald-500"
                          : "bg-[#0F5146]"
                      }`}
                      style={{ width: `${tokenProgress}%` }}
                    />
                  </div>
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {session.token_used.toLocaleString("vi-VN")} /{" "}
                    {session.estimated_tokens.toLocaleString("vi-VN")} tokens ({tokenProgress}%)
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 print:hidden">
                {session.status === "running" && (
                  <button
                    type="button"
                    onClick={handleStop}
                    disabled={isStopping}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-red-300 bg-white px-3.5 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-60 dark:border-red-500/40 dark:bg-slate-800 dark:text-red-400 dark:hover:bg-red-950/30"
                  >
                    {isStopping ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Square className="h-3.5 w-3.5" />}
                    <span>Dừng phiên</span>
                  </button>
                )}

                {canResume && (
                  <button
                    type="button"
                    onClick={handleResume}
                    disabled={isResuming}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F5146] px-3.5 py-2 text-xs font-semibold text-white shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition hover:bg-[#0B3D35] disabled:opacity-60"
                  >
                    {isResuming ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RotateCcw className="h-3.5 w-3.5" />
                    )}
                    <span>Tiếp tục phiên</span>
                  </button>
                )}

                {campaign && (
                  <button
                    type="button"
                    onClick={handleToggleCampaignDelete}
                    disabled={isTogglingDelete}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition disabled:opacity-60 ${
                      campaign.deleted_at
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-300"
                        : "border-slate-200 bg-white text-slate-600 hover:border-red-300 hover:text-red-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:text-red-400"
                    }`}
                  >
                    {isTogglingDelete ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : campaign.deleted_at ? (
                      <RotateCcw className="h-3.5 w-3.5" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                    <span>{campaign.deleted_at ? "Khôi phục Campaign" : "Xóa mềm Campaign"}</span>
                  </button>
                )}
              </div>
            </div>

            {campaign?.deleted_at && (
              <div className="mt-3 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50/90 px-3 py-2 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-300">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>
                  Chiến dịch này đang ở trạng thái xóa mềm (lưu 7 ngày). Bạn có thể bấm{" "}
                  <strong>Khôi phục Campaign</strong> bất kỳ lúc nào.
                </span>
              </div>
            )}

            {actionError && (
              <div className="mt-3 flex items-start gap-2 rounded-lg border border-red-200/80 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-950/40 dark:text-red-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
                <span>{actionError}</span>
              </div>
            )}
          </section>

          {/* Thanh chuyển đổi giữa các nhóm con (Multi-Session Batch) */}
          {session.sibling_sessions && session.sibling_sessions.length >= 2 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E5E7EB] bg-white px-4 py-3 shadow-[0_1px_2px_rgba(0,0,0,0.04)] print:hidden dark:border-slate-800 dark:bg-[#141820]">
              <div className="flex flex-wrap items-center gap-2">
                {session.sibling_sessions.map((sib) => {
                  const isCurrentGroup = String(sib.session_id) === String(session.id);
                  const sibStatusText =
                    sib.status === "completed"
                      ? t.sessionDetail.statusCompleted
                      : sib.status === "running"
                        ? t.sessionDetail.statusRunning
                        : sib.status === "stopped_budget"
                          ? t.sessionDetail.statusStoppedBudget
                          : sib.status === "stopped_user"
                            ? t.sessionDetail.statusStopped
                            : sib.status === "failed"
                              ? t.sessionsPage.statusFailed
                              : t.sessionsPage.statusCreated;
                  return (
                    <button
                      key={String(sib.session_id)}
                      type="button"
                      onClick={() => {
                        if (!isCurrentGroup) {
                          router.push(`/sessions/${sib.session_id}`);
                        }
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                        isCurrentGroup
                          ? "bg-[#0F5146] text-white"
                          : "border border-[#E5E7EB] bg-[#FAF9F6] text-[#374151] hover:border-[#0F5146] hover:text-[#111827] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      }`}
                    >
                      <span>
                        {t.sessionDetail.groupLabel} {sib.group_index}
                      </span>
                      <span
                        className={`text-[10px] font-medium ${
                          isCurrentGroup ? "text-emerald-100" : "text-[#6B7280] dark:text-slate-400"
                        }`}
                      >
                        ({sibStatusText})
                      </span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setActiveTab("aggregate")}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  activeTab === "aggregate"
                    ? "bg-[#0F5146] text-white"
                    : "border border-[#A7F3D0] bg-[#ECFDF5] text-[#15803D] hover:bg-[#D1FAE5] dark:border-emerald-500/30 dark:bg-emerald-950/40 dark:text-emerald-300"
                }`}
              >
                <Layers className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>{t.sessionDetail.tabAggregate}</span>
              </button>
            </div>
          )}

          {/* Bàn tròn thảo luận 2D */}
          <Roundtable2D
            productName={meta.product_name || campaign?.product_name || `Chiến dịch #${session.campaign_id}`}
            price={meta.price || campaign?.price}
            imageUrl={campaign?.image_urls?.[0]}
            status={session.status}
            rounds={session.rounds}
            personaCount={session.persona_ids?.length || meta.persona_count || campaign?.persona_ids.length || 3}
            messages={messages}
            onSelectMessage={(msgId) => handleJumpToCitation(msgId)}
          />

          {/* 2 cột: 55% trái (Phòng chat) / 45% phải (Tabs Báo cáo & Chi tiết) */}
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[11fr_9fr]">
            {/* CỘT TRÁI (55%): Phòng chat */}
            <section className="space-y-5 rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:border-slate-800 dark:bg-[#141820]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-3 dark:border-slate-800">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Phòng thảo luận ({messages.length} lượt)
                </h2>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-300">
                    ✓ input_safety
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-300">
                    ✓ guardrails_passed
                  </span>
                </div>
              </div>

              {/* Ô Chen câu hỏi giữa phiên (US-07) */}
              {canInterject && (
                <form
                  onSubmit={handleInterject}
                  className="space-y-2 rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] dark:bg-slate-800 p-3.5 print:hidden dark:border-slate-700 dark:border-slate-700 dark:text-slate-300"
                >
                  <label
                    htmlFor="interject-input"
                    className="flex items-center gap-1.5 text-xs font-semibold text-[#0F5146] dark:border-slate-700 dark:text-slate-300"
                  >
                    <MessageSquarePlus className="h-3.5 w-3.5 text-[#0F5146] dark:border-slate-700 dark:text-slate-300" />
                    <span>Chen câu hỏi giữa phiên (US-07)</span>
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="interject-input"
                      type="text"
                      value={interjectInput}
                      onChange={(e) => setInterjectInput(e.target.value)}
                      placeholder="VD: Nếu giảm giá còn 350.000đ thì mọi người có mua ngay không?"
                      className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0F5146] focus:outline-none dark:border-slate-700 dark:bg-[#141820] dark:text-slate-100 dark:placeholder:text-slate-500"
                    />
                    <button
                      type="submit"
                      disabled={isInterjecting}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#0F5146] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#0B3D35] disabled:opacity-60"
                    >
                      {isInterjecting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                      <span>Gửi</span>
                    </button>
                  </div>
                  {(interjectNotice || session.pending_interject) && (
                    <p className="text-[11px] font-medium text-[#0F5146] dark:border-slate-700 dark:text-slate-300">
                      {interjectNotice || `Đang chờ vòng sau trả lời: "${session.pending_interject}"`}
                    </p>
                  )}
                </form>
              )}

              {messages.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                  {session.status === "running" ? (
                    <>
                      <Loader2 className="mb-2 h-5 w-5 animate-spin text-[#0F5146]" />
                      <p>Các Persona đang đọc thông tin sản phẩm và chuẩn bị phản hồi...</p>
                    </>
                  ) : (
                    <p>Chưa có tin nhắn nào trong phiên này.</p>
                  )}
                </div>
              ) : (
                <div className="space-y-6">
                  {groupedRounds.map(([roundNumber, roundMsgs]) => (
                    <div key={roundNumber} className="space-y-3">
                      <div className="flex items-center gap-3">
                        <span className="h-px flex-1 bg-[#F0F7F5] dark:bg-slate-800" />
                        <span className="rounded-full border border-[#E5E7EB] bg-[#F0F7F5] dark:bg-slate-800 px-3 py-0.5 text-[11px] font-semibold text-[#0F5146] dark:border-slate-700 dark:border-slate-700 dark:text-slate-300">
                          Vòng {roundNumber}
                        </span>
                        <span className="h-px flex-1 bg-[#F0F7F5] dark:bg-slate-800" />
                      </div>

                      <div className="space-y-3">
                        {roundMsgs.map((msg) => {
                          const isThinkingFallback =
                            msg.is_blocked || msg.content.includes("đang suy nghĩ thêm...");
                          const decisionBadge = msg.decision ? decisionBadgeMap[msg.decision] : null;
                          const isHighlighted = highlightedMsgId === String(msg.id);
                          const emotion = msg.emotion ?? "neutral";

                          return (
                            <div
                              key={String(msg.id)}
                              id={`msg-${msg.id}`}
                              className={`rounded-2xl p-4 transition-all duration-300 ${
                                isHighlighted
                                  ? "border-2 border-[#0F5146] bg-[#F0F7F5] dark:bg-emerald-950/30"
                                  : "border border-[#E5E7EB] bg-[#FAF9F6] dark:border-slate-800 dark:bg-[#141820]"
                              }`}
                            >
                              <div className="flex items-start gap-3">
                                <PersonaAvatar name={msg.persona_name} emotion={emotion} />

                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex flex-wrap items-center gap-2 print:hidden">
                                      <span className="text-sm font-semibold text-slate-900 dark:text-white">
                                        {msg.persona_name}
                                      </span>
                                      <EmotionBadge emotion={emotion} />
                                      {!isThinkingFallback && (
                                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200/80 bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-300">
                                          <ShieldCheck className="h-3 w-3" />
                                          guardrails_passed
                                        </span>
                                      )}
                                    </div>

                                    {decisionBadge && (
                                      <span
                                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${decisionBadge.className}`}
                                      >
                                        {decisionBadge.label}
                                      </span>
                                    )}
                                  </div>

                                  <p
                                    className={`mt-1.5 text-sm leading-relaxed ${
                                      isThinkingFallback
                                        ? "italic text-slate-400"
                                        : "text-slate-700 dark:text-slate-200"
                                    }`}
                                  >
                                    {msg.content}
                                  </p>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* CỘT PHẢI (45%): Tabs Báo cáo tổng hợp & Chi tiết phiên & Token */}
            <aside className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:border-slate-800 dark:bg-[#141820]">
              {/* Thanh Tabs ngang */}
              <div className="flex border-b border-[#E5E7EB] bg-[#FAF9F6] px-4 pt-2 print:hidden dark:border-slate-800 dark:bg-[#141820]">
                <button
                  type="button"
                  onClick={() => setActiveTab("report")}
                  className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-semibold transition ${
                    activeTab === "report"
                      ? "border-[#0F5146] text-[#0F5146] dark:border-emerald-400 dark:text-emerald-300"
                      : "border-transparent text-[#6B7280] hover:text-[#111827] dark:text-slate-400 dark:hover:text-slate-200"
                  }`}
                >
                  <FileBarChart2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>{t.sessionDetail.tabReport}</span>
                </button>
                {campaign && campaign.persona_ids.length >= 6 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab("aggregate")}
                    className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-semibold transition ${
                      activeTab === "aggregate"
                        ? "border-[#0F5146] text-[#0F5146] dark:border-emerald-400 dark:text-emerald-300"
                        : "border-transparent text-[#6B7280] hover:text-[#111827] dark:text-slate-400 dark:hover:text-slate-200"
                    }`}
                  >
                    <Layers className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>{t.sessionDetail.tabAggregate}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActiveTab("logs")}
                  className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-semibold transition ${
                    activeTab === "logs"
                      ? "border-[#0F5146] text-[#0F5146] dark:border-emerald-400 dark:text-emerald-300"
                      : "border-transparent text-[#6B7280] hover:text-[#111827] dark:text-slate-400 dark:hover:text-slate-200"
                  }`}
                >
                  <ListChecks className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>{t.sessionDetail.tabLogs}</span>
                </button>
              </div>

              <div className="p-5">
                {activeTab === "report" ? (
                  <div className="space-y-4">
                    {/* Trạng thái đang chạy */}
                    {session.status === "running" && (
                      <div className="space-y-2.5 rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] p-4 dark:border-slate-700 dark:bg-slate-800/60">
                        <div className="text-xs font-semibold text-slate-800 dark:text-white">Tiến trình phân tích</div>
                        <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300">
                          <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                          <span>✓ Đọc ảnh &amp; sản phẩm</span>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                          <Loader2 className="h-4 w-4 animate-spin text-[#0F5146]" />
                          <span>⏳ Đang thảo luận...</span>
                        </div>
                      </div>
                    )}

                    {/* Trạng thái dừng do hết ngân sách */}
                    {session.status === "stopped_budget" && !report && (
                      <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/90 p-4 dark:border-amber-500/30 dark:bg-amber-950/40">
                        <div className="flex items-start gap-2 text-xs font-medium text-amber-800 dark:text-amber-300">
                          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                          <span>Phiên đã dừng do hết ngân sách</span>
                        </div>
                        <button
                          type="button"
                          onClick={fetchReport}
                          disabled={isLoadingReport}
                          className="inline-flex items-center gap-2 rounded-lg bg-[#0F5146] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#0B3D35] disabled:opacity-60"
                        >
                          {isLoadingReport && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                          <span>Xem báo cáo từ dữ liệu đã có</span>
                        </button>
                      </div>
                    )}

                    {isLoadingReport && (
                      <div className="flex items-center justify-center rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] p-8 text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-400">
                        <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#0F5146]" /> Đang tổng hợp báo cáo Insight...
                      </div>
                    )}

                    {reportError && (
                      <div className="rounded-lg border border-red-200/80 bg-red-50 p-3 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-950/40 dark:text-red-300">
                        {reportError}
                      </div>
                    )}

                    {/* Nội dung Báo cáo tổng hợp */}
                    {report && (() => {
                      const buyCount = report.decision_breakdown.buy;
                      const considerCount = report.decision_breakdown.consider;
                      const notBuyCount = report.decision_breakdown.not_buy;
                      const totalDecisions = buyCount + considerCount + notBuyCount;
                      const denom = totalDecisions > 0 ? totalDecisions : 1;
                      const buyPct = Math.round((buyCount / denom) * 1000) / 10;
                      const considerPct = Math.round((considerCount / denom) * 1000) / 10;
                      const notBuyPct = Math.round((notBuyCount / denom) * 1000) / 10;
                      const recommendedFixes = report.recommended_fixes ?? [];

                      return (
                      <div className="space-y-5">
                        {/* Tiêu đề & Nút Xuất báo cáo PDF */}
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6B7280] dark:text-slate-400">
                            {t.sessionDetail.overviewTitle}
                          </h3>
                          <button
                            type="button"
                            onClick={() => window.print()}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#374151] transition hover:border-[#0F5146] hover:text-[#0F5146] print:hidden dark:border-slate-700 dark:bg-[#141820] dark:text-slate-200"
                          >
                            <Printer className="h-3.5 w-3.5" strokeWidth={1.75} />
                            <span>{t.sessionDetail.exportPdf}</span>
                          </button>
                        </div>

                        {/* 3 thẻ KPI nhỏ ngang hàng */}
                        <div className="grid grid-cols-3 gap-2.5">
                          <div className="rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] p-3 dark:border-slate-700 dark:bg-[#141820]">
                            <div className="text-[11px] font-medium text-[#6B7280] dark:text-slate-400">
                              {t.sessionDetail.purchaseIntent}
                            </div>
                            <div className="mt-1 text-xl font-bold text-[#0F5146] dark:text-emerald-400">
                              {report.purchase_intent_rate}%
                            </div>
                          </div>

                          <div className="rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] p-3 dark:border-slate-700 dark:bg-[#141820]">
                            <div className="text-[11px] font-medium text-[#6B7280] dark:text-slate-400">
                              {t.sessionDetail.distribution}
                            </div>
                            <div className="mt-1 text-sm font-bold text-[#111827] dark:text-white">
                              {buyCount} / {considerCount} / {notBuyCount}
                            </div>
                            <div className="mt-0.5 text-[10px] text-[#6B7280]">
                              {t.common.buy} / {t.common.consider} / {t.common.notBuy}
                            </div>
                          </div>

                          <div className="rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] p-3 dark:border-slate-700 dark:bg-[#141820]">
                            <div className="text-[11px] font-medium text-[#6B7280] dark:text-slate-400">
                              {t.sessionDetail.sentiment}
                            </div>
                            <div className="mt-1.5">
                              <span
                                className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                                  sentimentBadgeMap[report.overall_sentiment].className
                                }`}
                              >
                                {sentimentBadgeMap[report.overall_sentiment].label}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Biểu đồ tỷ lệ Mua / Cân nhắc / Không mua */}
                        <div className="space-y-3 rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] p-3.5 dark:border-slate-700 dark:bg-[#141820]">
                          <div className="flex items-center justify-between text-xs font-semibold text-[#111827] dark:text-slate-200">
                            <span>
                              {t.sessionDetail.decisionChart} ({totalDecisions} {t.sessionDetail.votesUnit})
                            </span>
                          </div>

                          {/* Thanh tỷ lệ gộp */}
                          <div className="flex h-3 w-full overflow-hidden rounded-full bg-[#E5E7EB] dark:bg-slate-700">
                            {buyPct > 0 && (
                              <div
                                className="h-full bg-[#15803D] transition-all duration-300"
                                style={{ width: `${buyPct}%` }}
                                title={`${t.common.buy}: ${buyPct}%`}
                              />
                            )}
                            {considerPct > 0 && (
                              <div
                                className="h-full bg-[#D97706] transition-all duration-300"
                                style={{ width: `${considerPct}%` }}
                                title={`${t.common.consider}: ${considerPct}%`}
                              />
                            )}
                            {notBuyPct > 0 && (
                              <div
                                className="h-full bg-[#B91C1C] transition-all duration-300"
                                style={{ width: `${notBuyPct}%` }}
                                title={`${t.common.notBuy}: ${notBuyPct}%`}
                              />
                            )}
                          </div>

                          {/* 3 thanh chi tiết */}
                          <div className="space-y-2 text-[11px]">
                            <div className="space-y-1">
                              <div className="flex justify-between font-medium text-[#15803D] dark:text-emerald-300">
                                <span>{t.common.buy}</span>
                                <span>
                                  {buyCount} ({buyPct}%)
                                </span>
                              </div>
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#ECFDF5] dark:bg-slate-700">
                                <div className="h-full rounded-full bg-[#15803D]" style={{ width: `${buyPct}%` }} />
                              </div>
                            </div>

                            <div className="space-y-1">
                              <div className="flex justify-between font-medium text-[#B45309] dark:text-amber-300">
                                <span>{t.common.consider}</span>
                                <span>
                                  {considerCount} ({considerPct}%)
                                </span>
                              </div>
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#FFFBEB] dark:bg-slate-700">
                                <div className="h-full rounded-full bg-[#D97706]" style={{ width: `${considerPct}%` }} />
                              </div>
                            </div>

                            <div className="space-y-1">
                              <div className="flex justify-between font-medium text-[#B91C1C] dark:text-red-300">
                                <span>{t.common.notBuy}</span>
                                <span>
                                  {notBuyCount} ({notBuyPct}%)
                                </span>
                              </div>
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#FEF2F2] dark:bg-slate-700">
                                <div className="h-full rounded-full bg-[#B91C1C]" style={{ width: `${notBuyPct}%` }} />
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Lý do khen (pros) */}
                        <div className="space-y-2.5">
                          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            {t.sessionDetail.pros} ({report.pros.length})
                          </h3>
                          {report.pros.length === 0 ? (
                            <p className="text-xs text-slate-400">{t.sessionDetail.noPros}</p>
                          ) : (
                            <ul className="space-y-2.5">
                              {report.pros.map((item, idx) => (
                                <li
                                  key={idx}
                                  className="space-y-2 rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] p-3 dark:border-slate-700 dark:bg-slate-800/40"
                                >
                                  <div className="flex items-start gap-2 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                                    <span>{item.point}</span>
                                  </div>
                                  {item.citations.length > 0 && (
                                    <div className="flex flex-wrap gap-1.5 pl-6">
                                      {item.citations.map((cid) => (
                                        <button
                                          key={String(cid)}
                                          type="button"
                                          onClick={() => handleJumpToCitation(cid)}
                                          className="rounded-md border border-[#E5E7EB] bg-white px-2 py-0.5 text-[11px] font-medium text-[#0F5146] transition hover:border-[#0F5146] hover:bg-[#0F5146] hover:text-white dark:border-slate-600 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-[#0F5146] dark:hover:text-white"
                                        >
                                          {t.sessionDetail.citationPrefix}{cid}
                                        </button>
                                      ))}
                                    </div>
                                  )}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>

                        {/* Lý do chê (cons) */}
                        <div className="space-y-2.5">
                          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            {t.sessionDetail.cons} ({report.cons.length})
                          </h3>
                          {report.cons.length === 0 ? (
                            <p className="text-xs text-slate-400">{t.sessionDetail.noCons}</p>
                          ) : (
                            <ul className="space-y-2.5">
                              {report.cons.map((item, idx) => (
                                <li
                                  key={idx}
                                  className="space-y-2 rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] p-3 dark:border-slate-700 dark:bg-slate-800/40"
                                >
                                  <div className="flex items-start gap-2 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
                                    <span>{item.point}</span>
                                  </div>
                                  {item.citations.length > 0 && (
                                    <div className="flex flex-wrap gap-1.5 pl-6">
                                      {item.citations.map((cid) => (
                                        <button
                                          key={String(cid)}
                                          type="button"
                                          onClick={() => handleJumpToCitation(cid)}
                                          className="rounded-md border border-[#E5E7EB] bg-white px-2 py-0.5 text-[11px] font-medium text-[#0F5146] transition hover:border-[#0F5146] hover:bg-[#0F5146] hover:text-white dark:border-slate-600 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-[#0F5146] dark:hover:text-white"
                                        >
                                          {t.sessionDetail.citationPrefix}{cid}
                                        </button>
                                      ))}
                                    </div>
                                  )}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>

                        {/* Gợi ý từ AI (Actionable Fix-It) */}
                        <div className="space-y-2.5">
                          <div className="flex items-center gap-1.5">
                            <Sparkles className="h-3.5 w-3.5 text-[#0F5146] dark:text-emerald-400" strokeWidth={1.75} />
                            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6B7280] dark:text-slate-400">
                              {t.sessionDetail.fixItHeading} ({recommendedFixes.length})
                            </h3>
                          </div>
                          {recommendedFixes.length === 0 ? (
                            <p className="text-xs text-[#6B7280]">{t.sessionDetail.noFixIt}</p>
                          ) : (
                            <ul className="space-y-3">
                              {recommendedFixes.map((fix, idx) => (
                                <li
                                  key={idx}
                                  className="space-y-2 rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] p-3.5 dark:border-slate-700 dark:bg-[#141820]"
                                >
                                  <div className="text-xs font-bold text-[#111827] dark:text-white">{fix.title}</div>

                                  {(fix.new_price || fix.new_message) && (
                                    <div className="flex flex-wrap gap-1.5 text-[11px]">
                                      {fix.new_price && (
                                        <span className="rounded-md border border-[#A7F3D0] bg-[#ECFDF5] px-2 py-0.5 font-semibold text-[#15803D] dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-300">
                                          {t.sessionDetail.newPrice}: {fix.new_price}
                                        </span>
                                      )}
                                      {fix.new_message && (
                                        <span className="rounded-md border border-[#E5E7EB] bg-white px-2 py-0.5 font-medium text-[#374151] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                                          {t.sessionDetail.newMessage}: &ldquo;{fix.new_message}&rdquo;
                                        </span>
                                      )}
                                    </div>
                                  )}

                                  <p className="text-xs leading-relaxed text-[#374151] dark:text-slate-300">
                                    {fix.reason}
                                  </p>

                                  <div className="pt-1 print:hidden">
                                    <button
                                      type="button"
                                      onClick={() => handleRetestWithFix(fix)}
                                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F5146] px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-[#0B3D35]"
                                    >
                                      <span>{t.sessionDetail.retestBtn}</span>
                                      <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                                    </button>
                                  </div>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </div>
                      );
                    })()}

                    {!report && !isLoadingReport && session.status !== "running" && session.status !== "stopped_budget" && (
                      <div className="rounded-xl border border-dashed border-[#E5E7EB] bg-[#FAF9F6] p-8 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-400">
                        {t.sessionDetail.noReportYet}
                      </div>
                    )}
                  </div>
                ) : activeTab === "aggregate" && campaign ? (
                  <AggregateReportPanel campaignId={campaign.id} personaCount={campaign.persona_ids.length} />
                ) : (
                  /* Tab 2: Chi tiết phiên & Token */
                  <div className="space-y-4">
                    <div className="flex items-center justify-between rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] p-3 text-xs dark:border-slate-700 dark:bg-slate-800/60">
                      <span className="font-medium text-slate-600 dark:text-slate-300">{t.sessionDetail.totalTokensUsed}</span>
                      <span className="font-bold text-slate-900 dark:text-white">
                        {session.token_used.toLocaleString("vi-VN")} /{" "}
                        {session.estimated_tokens.toLocaleString("vi-VN")} (
                        {formatCost((session.token_used * 0.6) / 1_000_000)})
                      </span>
                    </div>

                    {messages.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-[#E5E7EB] p-6 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                        Chưa có log lượt chạy nào.
                      </div>
                    ) : (
                      <ul className="divide-y divide-[#E5E7EB] rounded-xl border border-[#E5E7EB] dark:divide-slate-800 dark:border-slate-800">
                        {messages.map((msg) => (
                          <li key={String(msg.id)}>
                            <button
                              type="button"
                              onClick={() => handleJumpToCitation(msg.id)}
                              className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs transition hover:bg-[#FAF9F6] dark:hover:bg-slate-800/60"
                            >
                              <span className="font-medium text-slate-800 dark:text-slate-200">
                                Vòng {msg.round_number} - {msg.persona_name}
                              </span>
                              <span className="flex shrink-0 items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                                <span
                                  className={`rounded px-1.5 py-0.5 font-medium ${
                                    msg.retry_count > 0
                                      ? "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300"
                                      : "bg-[#F0F7F5] text-[#0F5146] dark:bg-slate-800 dark:text-slate-300"
                                  }`}
                                >
                                  Retry: {msg.retry_count} lần
                                </span>
                                <span className="inline-flex items-center gap-1 text-slate-400">
                                  <Clock className="h-3 w-3" />
                                  {formatTime(msg.created_at)}
                                </span>
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            </aside>
          </div>
        </div>
      )}
    </AppShell>
  );
}
