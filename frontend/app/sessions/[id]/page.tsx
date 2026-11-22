"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Coins,
  Cpu,
  FileBarChart2,
  ListChecks,
  Loader2,
  Play,
  ShieldCheck,
  Square,
  Users,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import {
  confirmSessionBudget,
  getCampaign,
  getSession,
  getSessionMessages,
  getSessionReport,
  startSession,
  stopSession,
  type DecisionType,
  type MessageRead,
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
    className: "border-emerald-200 bg-emerald-50 text-emerald-700",
  },
  consider: {
    label: "Cân nhắc",
    className: "border-amber-200 bg-amber-50 text-amber-700",
  },
  not_buy: {
    label: "Không mua",
    className: "border-red-200 bg-red-50 text-red-700",
  },
};

const SENTIMENT_BADGE: Record<SentimentType, { label: string; className: string }> = {
  positive: {
    label: "Tích cực",
    className: "border-emerald-200 bg-emerald-50 text-emerald-700",
  },
  neutral: {
    label: "Trung lập",
    className: "border-slate-200 bg-slate-100 text-slate-700",
  },
  negative: {
    label: "Tiêu cực",
    className: "border-red-200 bg-red-50 text-red-700",
  },
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0 || !parts[0]) return "?";
  return parts[parts.length - 1][0].toUpperCase();
}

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
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-600" />
          </span>
          Đang chạy
        </span>
      );
    case "completed":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
          Hoàn thành
        </span>
      );
    case "stopped_user":
    case "stopped_budget":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
          {status === "stopped_budget" ? "Dừng do ngân sách" : "Đã dừng"}
        </span>
      );
    case "failed":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700">
          Thất bại
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
          Chờ xác nhận
        </span>
      );
  }
}

export default function SessionDetailPage() {
  const params = useParams<{ id: string }>();
  const sessionId = params.id;

  const [session, setSession] = useState<SessionRead | null>(null);
  const [meta, setMeta] = useState<SessionMetaPreview>({});
  const [messages, setMessages] = useState<MessageRead[]>([]);
  const [report, setReport] = useState<ReportRead | null>(null);
  const [isLoadingReport, setIsLoadingReport] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<"report" | "logs">("report");
  const [highlightedMsgId, setHighlightedMsgId] = useState<string | null>(null);
  const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [maxTokensInput, setMaxTokensInput] = useState<number>(0);
  const [isStarting, setIsStarting] = useState(false);
  const [isStopping, setIsStopping] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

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
        const campaign = await getCampaign(sess.campaign_id);
        setMeta({
          product_name: campaign.product_name,
          price: campaign.price,
          persona_count: campaign.persona_ids.length,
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
        <div className="flex items-center justify-center rounded-xl border border-slate-200/80 bg-white p-12 text-sm text-slate-500 shadow-xs">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Đang tải phiên #{sessionId}...
        </div>
      )}

      {!isLoading && loadError && (
        <div className="mx-auto max-w-xl rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{loadError}</span>
          </div>
        </div>
      )}

      {/* TRẠNG THÁI 1: Xác nhận ngân sách (Stepper Bước 3) */}
      {!isLoading && session && isBudgetStep && (
        <div className="mx-auto max-w-xl py-6">
          <section className="rounded-xl border border-slate-200/80 bg-white p-6 shadow-xs space-y-6">
            <div className="space-y-1 border-b border-slate-100 pb-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Phiên #{session.id} • Xác nhận ngân sách
              </div>
              <h1 className="text-lg font-bold text-slate-900">
                {meta.product_name || `Chiến dịch #${session.campaign_id}`}
              </h1>
              <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-slate-500">
                {meta.price && <span className="font-medium text-slate-700">Giá: {meta.price}</span>}
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" />
                  {meta.persona_count ? `${meta.persona_count} Persona` : "3–5 Persona"}
                </span>
                <span>• {session.rounds} vòng thảo luận</span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
                <label
                  htmlFor="max-tokens-input"
                  className="flex items-center gap-1.5 text-xs font-medium text-slate-500"
                >
                  <Cpu className="h-3.5 w-3.5" />
                  <span>Token tối đa</span>
                </label>
                <input
                  id="max-tokens-input"
                  type="number"
                  min={1000}
                  step={1000}
                  value={maxTokensInput}
                  onChange={(e) => setMaxTokensInput(Number(e.target.value) || 0)}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xl font-bold tracking-tight text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                />
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                  <Coins className="h-3.5 w-3.5" />
                  <span>Chi phí tối đa</span>
                </div>
                <div className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
                  ${((Math.max(0, maxTokensInput) * 0.6) / 1_000_000).toFixed(4)}
                </div>
              </div>
            </div>

            {actionError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-200/80 bg-red-50/90 px-3 py-2 text-xs text-red-700"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
                <span>{actionError}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleConfirmAndStart}
              disabled={isStarting}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isStarting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Đang khởi động phiên...</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  <span>Xác nhận ngân sách & Bắt đầu thảo luận</span>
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
          <section className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="truncate text-base font-bold text-slate-900">
                    {meta.product_name || `Chiến dịch #${session.campaign_id}`}
                  </h1>
                  {meta.price && (
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                      {meta.price}
                    </span>
                  )}
                  {getStatusBadge(session.status)}
                </div>

                {/* Thanh tiến độ token mảnh */}
                <div className="mt-2.5 flex items-center gap-3">
                  <div className="h-1.5 w-48 overflow-hidden rounded-full bg-slate-100 sm:w-64">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        session.status === "completed" ? "bg-emerald-600" : "bg-slate-900"
                      }`}
                      style={{ width: `${tokenProgress}%` }}
                    />
                  </div>
                  <span className="text-xs font-medium text-slate-500">
                    {session.token_used.toLocaleString("vi-VN")} /{" "}
                    {session.estimated_tokens.toLocaleString("vi-VN")} tokens ({tokenProgress}%)
                  </span>
                </div>
              </div>

              {session.status === "running" && (
                <button
                  type="button"
                  onClick={handleStop}
                  disabled={isStopping}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3.5 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-60"
                >
                  {isStopping ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Square className="h-3.5 w-3.5" />}
                  <span>Dừng phiên</span>
                </button>
              )}
            </div>

            {actionError && (
              <div className="mt-3 flex items-start gap-2 rounded-lg border border-red-200/80 bg-red-50 px-3 py-2 text-xs text-red-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
                <span>{actionError}</span>
              </div>
            )}
          </section>

          {/* 2 cột: 55% trái (Phòng chat) / 45% phải (Tabs Báo cáo & Chi tiết) */}
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[11fr_9fr]">
            {/* CỘT TRÁI (55%): Phòng chat */}
            <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <h2 className="text-sm font-semibold text-slate-900">Phòng thảo luận ({messages.length} lượt)</h2>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
                    ✓ input_safety
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
                    ✓ guardrails_passed
                  </span>
                </div>
              </div>

              {messages.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center text-sm text-slate-500">
                  {session.status === "running" ? (
                    <>
                      <Loader2 className="mb-2 h-5 w-5 animate-spin text-slate-400" />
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
                        <span className="h-px flex-1 bg-slate-200" />
                        <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-0.5 text-[11px] font-semibold text-slate-600">
                          Vòng {roundNumber}
                        </span>
                        <span className="h-px flex-1 bg-slate-200" />
                      </div>

                      <div className="space-y-3">
                        {roundMsgs.map((msg) => {
                          const isThinkingFallback =
                            msg.is_blocked || msg.content.includes("đang suy nghĩ thêm...");
                          const decisionBadge = msg.decision ? DECISION_BADGE[msg.decision] : null;
                          const isHighlighted = highlightedMsgId === String(msg.id);

                          return (
                            <div
                              key={String(msg.id)}
                              id={`msg-${msg.id}`}
                              className={`rounded-2xl p-4 transition-all duration-300 ${
                                isHighlighted
                                  ? "border-2 border-amber-400 bg-amber-50/90 ring-2 ring-amber-200/70"
                                  : "border border-transparent bg-slate-100/80"
                              }`}
                            >
                              <div className="flex items-start gap-3">
                                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">
                                  {getInitials(msg.persona_name)}
                                </div>

                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex items-center gap-2">
                                      <span className="text-sm font-semibold text-slate-900">
                                        {msg.persona_name}
                                      </span>
                                      {!isThinkingFallback && (
                                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200/80 bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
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
                                      isThinkingFallback ? "italic text-slate-400" : "text-slate-700"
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
            <aside className="rounded-xl border border-slate-200/80 bg-white shadow-xs overflow-hidden">
              {/* Thanh Tabs ngang */}
              <div className="flex border-b border-slate-200 bg-slate-50/70 px-4 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveTab("report")}
                  className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-semibold transition ${
                    activeTab === "report"
                      ? "border-slate-900 text-slate-900"
                      : "border-transparent text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <FileBarChart2 className="h-3.5 w-3.5" />
                  <span>Báo cáo tổng hợp</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("logs")}
                  className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-semibold transition ${
                    activeTab === "logs"
                      ? "border-slate-900 text-slate-900"
                      : "border-transparent text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <ListChecks className="h-3.5 w-3.5" />
                  <span>Chi tiết phiên & Token</span>
                </button>
              </div>

              <div className="p-5">
                {activeTab === "report" ? (
                  <div className="space-y-4">
                    {/* Trạng thái đang chạy */}
                    {session.status === "running" && (
                      <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-4 space-y-2.5">
                        <div className="text-xs font-semibold text-slate-800">Tiến trình phân tích</div>
                        <div className="flex items-center gap-2 text-xs text-emerald-700">
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                          <span>✓ Đọc ảnh & sản phẩm</span>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-slate-600">
                          <Loader2 className="h-4 w-4 animate-spin text-slate-500" />
                          <span>⏳ Đang thảo luận...</span>
                        </div>
                      </div>
                    )}

                    {/* Trạng thái dừng do hết ngân sách */}
                    {session.status === "stopped_budget" && !report && (
                      <div className="rounded-xl border border-amber-200 bg-amber-50/90 p-4 space-y-3">
                        <div className="flex items-start gap-2 text-xs font-medium text-amber-800">
                          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                          <span>Phiên đã dừng do hết ngân sách</span>
                        </div>
                        <button
                          type="button"
                          onClick={fetchReport}
                          disabled={isLoadingReport}
                          className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
                        >
                          {isLoadingReport && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                          <span>Xem báo cáo từ dữ liệu đã có</span>
                        </button>
                      </div>
                    )}

                    {isLoadingReport && (
                      <div className="flex items-center justify-center rounded-xl border border-slate-200/80 bg-slate-50 p-8 text-xs text-slate-500">
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Đang tổng hợp báo cáo Insight...
                      </div>
                    )}

                    {reportError && (
                      <div className="rounded-lg border border-red-200/80 bg-red-50 p-3 text-xs text-red-700">
                        {reportError}
                      </div>
                    )}

                    {/* Nội dung Báo cáo tổng hợp */}
                    {report && (
                      <div className="space-y-5">
                        {/* 3 thẻ KPI nhỏ ngang hàng */}
                        <div className="grid grid-cols-3 gap-2.5">
                          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
                            <div className="text-[11px] font-medium text-slate-500">Tỷ lệ muốn mua</div>
                            <div className="mt-1 text-xl font-bold text-slate-900">
                              {report.purchase_intent_rate}%
                            </div>
                          </div>

                          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
                            <div className="text-[11px] font-medium text-slate-500">Phân bổ</div>
                            <div className="mt-1 text-sm font-bold text-slate-900">
                              {report.decision_breakdown.buy} / {report.decision_breakdown.consider} /{" "}
                              {report.decision_breakdown.not_buy}
                            </div>
                            <div className="mt-0.5 text-[10px] text-slate-400">Mua / Cân nhắc / Không</div>
                          </div>

                          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
                            <div className="text-[11px] font-medium text-slate-500">Sentiment chung</div>
                            <div className="mt-1.5">
                              <span
                                className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                                  SENTIMENT_BADGE[report.overall_sentiment].className
                                }`}
                              >
                                {SENTIMENT_BADGE[report.overall_sentiment].label}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Lý do khen (pros) */}
                        <div className="space-y-2.5">
                          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                            Lý do khen ({report.pros.length})
                          </h3>
                          {report.pros.length === 0 ? (
                            <p className="text-xs text-slate-400">Chưa ghi nhận điểm khen nổi bật.</p>
                          ) : (
                            <ul className="space-y-2.5">
                              {report.pros.map((item, idx) => (
                                <li
                                  key={idx}
                                  className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3 space-y-2"
                                >
                                  <div className="flex items-start gap-2 text-xs leading-relaxed text-slate-700">
                                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                                    <span>{item.point}</span>
                                  </div>
                                  {item.citations.length > 0 && (
                                    <div className="flex flex-wrap gap-1.5 pl-6">
                                      {item.citations.map((cid) => (
                                        <button
                                          key={String(cid)}
                                          type="button"
                                          onClick={() => handleJumpToCitation(cid)}
                                          className="rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 transition hover:border-slate-900 hover:bg-slate-900 hover:text-white"
                                        >
                                          Trích dẫn #{cid}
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
                          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                            Lý do chê ({report.cons.length})
                          </h3>
                          {report.cons.length === 0 ? (
                            <p className="text-xs text-slate-400">Chưa ghi nhận điểm chê nổi bật.</p>
                          ) : (
                            <ul className="space-y-2.5">
                              {report.cons.map((item, idx) => (
                                <li
                                  key={idx}
                                  className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3 space-y-2"
                                >
                                  <div className="flex items-start gap-2 text-xs leading-relaxed text-slate-700">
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
                                          className="rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 transition hover:border-slate-900 hover:bg-slate-900 hover:text-white"
                                        >
                                          Trích dẫn #{cid}
                                        </button>
                                      ))}
                                    </div>
                                  )}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </div>
                    )}

                    {!report && !isLoadingReport && session.status !== "running" && session.status !== "stopped_budget" && (
                      <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center text-xs text-slate-500">
                        Chưa có báo cáo cho phiên này.
                      </div>
                    )}
                  </div>
                ) : (
                  /* Tab 2: Chi tiết phiên & Token */
                  <div className="space-y-4">
                    <div className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-xs">
                      <span className="font-medium text-slate-600">Tổng token tiêu thụ</span>
                      <span className="font-bold text-slate-900">
                        {session.token_used.toLocaleString("vi-VN")} /{" "}
                        {session.estimated_tokens.toLocaleString("vi-VN")}
                      </span>
                    </div>

                    {messages.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                        Chưa có log lượt chạy nào.
                      </div>
                    ) : (
                      <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200/80">
                        {messages.map((msg) => (
                          <li key={String(msg.id)}>
                            <button
                              type="button"
                              onClick={() => handleJumpToCitation(msg.id)}
                              className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs transition hover:bg-slate-50"
                            >
                              <span className="font-medium text-slate-800">
                                Vòng {msg.round_number} - {msg.persona_name}
                              </span>
                              <span className="flex shrink-0 items-center gap-2 text-[11px] text-slate-500">
                                <span
                                  className={`rounded px-1.5 py-0.5 font-medium ${
                                    msg.retry_count > 0
                                      ? "bg-amber-50 text-amber-700"
                                      : "bg-slate-100 text-slate-600"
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
