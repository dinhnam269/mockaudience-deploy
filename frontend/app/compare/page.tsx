"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowLeftRight,
  CheckCircle2,
  GitCompareArrows,
  Loader2,
  TrendingDown,
  TrendingUp,
  Trophy,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import {
  compareSessions,
  type CompareSessionSnapshot,
  type ReportPoint,
  type SessionCompareRead,
} from "@/lib/api";

function getPointText(item: string | ReportPoint): string {
  return typeof item === "string" ? item : item.point;
}

function SessionCompareColumn({
  label,
  data,
  otherPoints,
  isWinner,
}: {
  label: string;
  data: CompareSessionSnapshot;
  otherPoints: { pros: Set<string>; cons: Set<string> };
  isWinner: boolean;
}) {
  const buy = data.decision_breakdown?.buy ?? 0;
  const consider = data.decision_breakdown?.consider ?? 0;
  const notBuy = data.decision_breakdown?.not_buy ?? 0;
  const total = buy + consider + notBuy;
  const denom = total > 0 ? total : 1;
  const buyPct = Math.round((buy / denom) * 1000) / 10;
  const considerPct = Math.round((consider / denom) * 1000) / 10;
  const notBuyPct = Math.round((notBuy / denom) * 1000) / 10;

  const pros = data.pros ?? [];
  const cons = data.cons ?? [];

  return (
    <section
      className={`space-y-4 rounded-2xl border bg-white p-5 shadow-xs dark:bg-slate-900 ${
        isWinner
          ? "border-emerald-300 ring-2 ring-emerald-500/15 dark:border-emerald-500/40"
          : "border-indigo-100 dark:border-slate-800"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
              {label} • #{data.session_id}
            </span>
            {isWinner && (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-300">
                <Trophy className="h-3 w-3" /> Vượt trội hơn
              </span>
            )}
          </div>
          <h2 className="mt-2 text-sm font-bold text-slate-900 dark:text-white">
            {data.product_name || `Phiên #${data.session_id}`}
          </h2>
          {(data.price || data.message) && (
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {data.price ? `Giá: ${data.price}` : ""}
              {data.price && data.message ? " • " : ""}
              {data.message || ""}
            </p>
          )}
        </div>

        <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 px-3.5 py-2 text-right dark:border-slate-700 dark:bg-slate-800/70">
          <div className="text-[10px] font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Tỷ lệ muốn mua
          </div>
          <div className="text-xl font-extrabold text-indigo-700 dark:text-indigo-300">
            {data.purchase_intent_rate}%
          </div>
        </div>
      </div>

      {/* Phân bổ quyết định */}
      {data.decision_breakdown && (
        <div className="space-y-2 rounded-xl border border-indigo-100 bg-indigo-50/35 p-3 dark:border-slate-700 dark:bg-slate-800/45">
          <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
            {buyPct > 0 && <div className="h-full bg-emerald-500" style={{ width: `${buyPct}%` }} />}
            {considerPct > 0 && <div className="h-full bg-amber-400" style={{ width: `${considerPct}%` }} />}
            {notBuyPct > 0 && <div className="h-full bg-rose-500" style={{ width: `${notBuyPct}%` }} />}
          </div>
          <div className="flex flex-wrap justify-between gap-2 text-[11px] font-medium">
            <span className="text-emerald-700 dark:text-emerald-300">
              Mua: {buy} ({buyPct}%)
            </span>
            <span className="text-amber-700 dark:text-amber-300">
              Cân nhắc: {consider} ({considerPct}%)
            </span>
            <span className="text-rose-700 dark:text-rose-300">
              Không mua: {notBuy} ({notBuyPct}%)
            </span>
          </div>
        </div>
      )}

      {/* Điểm khen */}
      <div className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Điểm khen ({pros.length})
        </h3>
        {pros.length === 0 ? (
          <p className="text-xs text-slate-400">Chưa có điểm khen.</p>
        ) : (
          <ul className="space-y-2">
            {pros.map((item, idx) => {
              const text = getPointText(item);
              const isUnique = !otherPoints.pros.has(text.trim().toLowerCase());
              return (
                <li
                  key={idx}
                  className={`flex items-start justify-between gap-2 rounded-xl border p-2.5 text-xs leading-relaxed ${
                    isUnique
                      ? "border-emerald-200 bg-emerald-50/50 text-slate-800 dark:border-emerald-500/30 dark:bg-emerald-950/30 dark:text-slate-100"
                      : "border-indigo-100 bg-indigo-50/25 text-slate-700 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-200"
                  }`}
                >
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <span>{text}</span>
                  </div>
                  {isUnique && (
                    <span className="shrink-0 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300">
                      Khác biệt
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Điểm chê */}
      <div className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Điểm chê ({cons.length})
        </h3>
        {cons.length === 0 ? (
          <p className="text-xs text-slate-400">Chưa có điểm chê.</p>
        ) : (
          <ul className="space-y-2">
            {cons.map((item, idx) => {
              const text = getPointText(item);
              const isUnique = !otherPoints.cons.has(text.trim().toLowerCase());
              return (
                <li
                  key={idx}
                  className={`flex items-start justify-between gap-2 rounded-xl border p-2.5 text-xs leading-relaxed ${
                    isUnique
                      ? "border-rose-200 bg-rose-50/50 text-slate-800 dark:border-rose-500/30 dark:bg-rose-950/30 dark:text-slate-100"
                      : "border-indigo-100 bg-indigo-50/25 text-slate-700 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-200"
                  }`}
                >
                  <div className="flex items-start gap-2">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500" />
                    <span>{text}</span>
                  </div>
                  {isUnique && (
                    <span className="shrink-0 rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700 dark:bg-rose-900/60 dark:text-rose-300">
                      Khác biệt
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}

export default function CompareSessionsPage() {
  const [sessionA, setSessionA] = useState("");
  const [sessionB, setSessionB] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SessionCompareRead | null>(null);

  const runCompare = useCallback(async (idA: string, idB: string) => {
    const cleanA = idA.trim();
    const cleanB = idB.trim();
    if (!cleanA || !cleanB) {
      setError("Vui lòng nhập đầy đủ cả Session A và Session B.");
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const data = await compareSessions(cleanA, cleanB);
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể so sánh 2 phiên thảo luận.");
      setResult(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const search = new URLSearchParams(window.location.search);
    const a = search.get("a");
    const b = search.get("b");
    if (a) setSessionA(a);
    if (b) setSessionB(b);
    if (a && b) {
      void runCompare(a, b);
    }
  }, [runCompare]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void runCompare(sessionA, sessionB);
  }

  const delta =
    result !== null
      ? (result.purchase_intent_delta ??
        result.intent_delta ??
        Math.round((result.session_b.purchase_intent_rate - result.session_a.purchase_intent_rate) * 10) / 10)
      : 0;

  const winner =
    result?.winner ??
    (result
      ? delta > 0
        ? "b"
        : delta < 0
          ? "a"
          : "tie"
      : "tie");

  const conclusion =
    result?.conclusion ??
    result?.summary ??
    (result
      ? delta > 0
        ? `Phiên B (#${result.session_b.session_id}) có tỷ lệ muốn mua cao hơn Phiên A (#${result.session_a.session_id}) +${delta}%.`
        : delta < 0
          ? `Phiên A (#${result.session_a.session_id}) có tỷ lệ muốn mua cao hơn Phiên B (#${result.session_b.session_id}) +${Math.abs(delta)}%.`
          : `Hai phiên có tỷ lệ muốn mua tương đương nhau (${result.session_a.purchase_intent_rate}%).`
      : "");

  const prosSetA = new Set((result?.session_a.pros ?? []).map((p) => getPointText(p).trim().toLowerCase()));
  const consSetA = new Set((result?.session_a.cons ?? []).map((c) => getPointText(c).trim().toLowerCase()));
  const prosSetB = new Set((result?.session_b.pros ?? []).map((p) => getPointText(p).trim().toLowerCase()));
  const consSetB = new Set((result?.session_b.cons ?? []).map((c) => getPointText(c).trim().toLowerCase()));

  return (
    <AppShell breadcrumb="So sánh A/B" currentStep={4}>
      <div className="space-y-6">
        {/* Form chọn 2 phiên */}
        <section className="space-y-4 rounded-2xl border border-indigo-100 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-xs">
              <GitCompareArrows className="h-4 w-4" />
            </span>
            <div>
              <h1 className="text-base font-bold text-slate-900 dark:text-white">
                So sánh A/B giữa 2 phiên thảo luận
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Chọn 2 Session ID (VD: trước và sau khi chỉnh giá/thông điệp theo Actionable Fix-It) để đối chiếu hiệu quả.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <div>
              <label htmlFor="session-a-input" className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Phiên A (Session ID)
              </label>
              <input
                id="session-a-input"
                type="text"
                value={sessionA}
                onChange={(e) => setSessionA(e.target.value)}
                placeholder="VD: 1"
                className="w-full rounded-lg border border-indigo-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="session-b-input" className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Phiên B (Session ID)
              </label>
              <input
                id="session-b-input"
                type="text"
                value={sessionB}
                onChange={(e) => setSessionB(e.target.value)}
                placeholder="VD: 2"
                className="w-full rounded-lg border border-indigo-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 text-xs font-semibold text-white shadow-xs transition hover:from-indigo-500 hover:to-violet-500 disabled:opacity-60"
            >
              {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowLeftRight className="h-4 w-4" />}
              <span>So sánh ngay</span>
            </button>
          </form>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-950/40 dark:text-red-300"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
              <span>{error}</span>
            </div>
          )}
        </section>

        {/* Kết quả so sánh */}
        {result && (
          <div className="space-y-5">
            {/* Banner chênh lệch & kết luận trực quan */}
            <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-50/80 to-violet-50/80 p-5 dark:border-indigo-500/30 dark:from-indigo-950/40 dark:to-slate-900">
              <div className="space-y-1">
                <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                  Kết luận so sánh A/B
                </div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">{conclusion}</p>
              </div>

              <div className="flex items-center gap-2 rounded-xl border border-indigo-200 bg-white px-4 py-2.5 dark:border-slate-700 dark:bg-slate-800">
                {delta > 0 ? (
                  <TrendingUp className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                ) : delta < 0 ? (
                  <TrendingDown className="h-5 w-5 text-rose-500" />
                ) : (
                  <ArrowLeftRight className="h-5 w-5 text-indigo-500" />
                )}
                <div>
                  <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                    Chênh lệch (B so với A)
                  </div>
                  <div
                    className={`text-lg font-extrabold ${
                      delta > 0
                        ? "text-emerald-600 dark:text-emerald-400"
                        : delta < 0
                          ? "text-rose-600 dark:text-rose-400"
                          : "text-indigo-600 dark:text-indigo-300"
                    }`}
                  >
                    {delta > 0 ? `+${delta}%` : `${delta}%`}
                  </div>
                </div>
              </div>
            </section>

            {/* 2 cột cạnh nhau */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <SessionCompareColumn
                label="Phiên A"
                data={result.session_a}
                otherPoints={{ pros: prosSetB, cons: consSetB }}
                isWinner={winner === "a"}
              />
              <SessionCompareColumn
                label="Phiên B"
                data={result.session_b}
                otherPoints={{ pros: prosSetA, cons: consSetA }}
                isWinner={winner === "b"}
              />
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
