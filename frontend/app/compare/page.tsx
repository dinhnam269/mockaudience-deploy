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
import { useLanguage } from "@/components/LanguageContext";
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
  const { t } = useLanguage();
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
      className={`space-y-4 rounded-2xl border bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:bg-[#141820] ${
        isWinner
          ? "border-[#0F5146] ring-1 ring-[#0F5146]/20 dark:border-emerald-500/40"
          : "border-[#E5E7EB] dark:border-slate-800"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded-full border border-[#E5E7EB] bg-[#FAF9F6] px-2.5 py-0.5 text-[11px] font-semibold text-[#374151] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
              {label} • #{data.session_id}
            </span>
            {isWinner && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2 py-0.5 text-[11px] font-semibold text-[#15803D] dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-300">
                <Trophy className="h-3 w-3" strokeWidth={1.75} /> {t.compare.winnerBadge}
              </span>
            )}
          </div>
          <h2 className="mt-2 text-sm font-bold text-[#111827] dark:text-white">
            {data.product_name || `#${data.session_id}`}
          </h2>
          {(data.price || data.message) && (
            <p className="mt-0.5 text-xs text-[#6B7280] dark:text-slate-400">
              {data.price || ""}
              {data.price && data.message ? " • " : ""}
              {data.message || ""}
            </p>
          )}
        </div>

        <div className="rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] px-3.5 py-2 text-right dark:border-slate-700 dark:bg-slate-900">
          <div className="text-[10px] font-medium uppercase tracking-wide text-[#6B7280] dark:text-slate-400">
            {t.sessionDetail.purchaseIntent}
          </div>
          <div className="text-xl font-bold text-[#0F5146] dark:text-emerald-400">
            {data.purchase_intent_rate}%
          </div>
        </div>
      </div>

      {/* Phân bổ quyết định */}
      {data.decision_breakdown && (
        <div className="space-y-2 rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] p-3.5 dark:border-slate-700 dark:bg-slate-900">
          <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#E5E7EB] dark:bg-slate-700">
            {buyPct > 0 && <div className="h-full bg-[#15803D]" style={{ width: `${buyPct}%` }} />}
            {considerPct > 0 && <div className="h-full bg-[#D97706]" style={{ width: `${considerPct}%` }} />}
            {notBuyPct > 0 && <div className="h-full bg-[#B91C1C]" style={{ width: `${notBuyPct}%` }} />}
          </div>
          <div className="flex flex-wrap justify-between gap-2 text-[11px] font-semibold">
            <span className="text-[#15803D] dark:text-emerald-300">
              {t.common.buy}: {buy} ({buyPct}%)
            </span>
            <span className="text-[#B45309] dark:text-amber-300">
              {t.common.consider}: {consider} ({considerPct}%)
            </span>
            <span className="text-[#B91C1C] dark:text-red-300">
              {t.common.notBuy}: {notBuy} ({notBuyPct}%)
            </span>
          </div>
        </div>
      )}

      {/* Điểm khen */}
      <div className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6B7280] dark:text-slate-400">
          {t.compare.prosHeading} ({pros.length})
        </h3>
        {pros.length === 0 ? (
          <p className="text-xs text-[#6B7280]">{t.sessionDetail.noPros}</p>
        ) : (
          <ul className="space-y-2">
            {pros.map((item, idx) => {
              const text = getPointText(item);
              const isUnique = !otherPoints.pros.has(text.trim().toLowerCase());
              return (
                <li
                  key={idx}
                  className={`flex items-start justify-between gap-2 rounded-xl border p-3 text-xs leading-relaxed ${
                    isUnique
                      ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#111827] dark:border-emerald-500/30 dark:bg-emerald-950/30 dark:text-slate-100"
                      : "border-[#E5E7EB] bg-[#FAF9F6] text-[#374151] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  }`}
                >
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#15803D] dark:text-emerald-400" strokeWidth={1.75} />
                    <span>{text}</span>
                  </div>
                  {isUnique && (
                    <span className="shrink-0 rounded border border-[#A7F3D0] bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#15803D] dark:border-emerald-500/30 dark:bg-slate-900 dark:text-emerald-300">
                      {t.compare.diffBadge}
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
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6B7280] dark:text-slate-400">
          {t.compare.consHeading} ({cons.length})
        </h3>
        {cons.length === 0 ? (
          <p className="text-xs text-[#6B7280]">{t.sessionDetail.noCons}</p>
        ) : (
          <ul className="space-y-2">
            {cons.map((item, idx) => {
              const text = getPointText(item);
              const isUnique = !otherPoints.cons.has(text.trim().toLowerCase());
              return (
                <li
                  key={idx}
                  className={`flex items-start justify-between gap-2 rounded-xl border p-3 text-xs leading-relaxed ${
                    isUnique
                      ? "border-[#FECACA] bg-[#FEF2F2] text-[#111827] dark:border-red-500/30 dark:bg-red-950/30 dark:text-slate-100"
                      : "border-[#E5E7EB] bg-[#FAF9F6] text-[#374151] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  }`}
                >
                  <div className="flex items-start gap-2">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B91C1C]" strokeWidth={1.75} />
                    <span>{text}</span>
                  </div>
                  {isUnique && (
                    <span className="shrink-0 rounded border border-[#FECACA] bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#B91C1C] dark:border-red-500/30 dark:bg-slate-900 dark:text-red-300">
                      {t.compare.diffBadge}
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
  const { t } = useLanguage();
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
        ? `#${result.session_b.session_id} (+${delta}%) > #${result.session_a.session_id}`
        : delta < 0
          ? `#${result.session_a.session_id} (+${Math.abs(delta)}%) > #${result.session_b.session_id}`
          : `${result.session_a.purchase_intent_rate}% = ${result.session_b.purchase_intent_rate}%`
      : "");

  const prosSetA = new Set((result?.session_a.pros ?? []).map((p) => getPointText(p).trim().toLowerCase()));
  const consSetA = new Set((result?.session_a.cons ?? []).map((c) => getPointText(c).trim().toLowerCase()));
  const prosSetB = new Set((result?.session_b.pros ?? []).map((p) => getPointText(p).trim().toLowerCase()));
  const consSetB = new Set((result?.session_b.cons ?? []).map((c) => getPointText(c).trim().toLowerCase()));

  return (
    <AppShell breadcrumb={t.compare.breadcrumb} currentStep={4}>
      <div className="space-y-6">
        {/* Form chọn 2 phiên */}
        <section className="space-y-4 rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:border-slate-800 dark:bg-[#141820]">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5E7EB] bg-[#FAF9F6] text-[#0F5146] dark:border-slate-700 dark:bg-slate-900 dark:text-emerald-400">
              <GitCompareArrows className="h-4 w-4" strokeWidth={1.75} />
            </span>
            <div>
              <h1 className="font-editorial text-lg font-semibold text-[#111827] dark:text-white">{t.compare.title}</h1>
              <p className="text-xs text-[#6B7280] dark:text-slate-400">{t.compare.subtitle}</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <div>
              <label htmlFor="session-a-input" className="mb-1 block text-xs font-medium text-[#374151] dark:text-slate-300">
                {t.compare.sessionALabel}
              </label>
              <input
                id="session-a-input"
                type="text"
                value={sessionA}
                onChange={(e) => setSessionA(e.target.value)}
                placeholder="1"
                className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#0F5146] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="session-b-input" className="mb-1 block text-xs font-medium text-[#374151] dark:text-slate-300">
                {t.compare.sessionBLabel}
              </label>
              <input
                id="session-b-input"
                type="text"
                value={sessionB}
                onChange={(e) => setSessionB(e.target.value)}
                placeholder="2"
                className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#0F5146] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#0F5146] px-5 text-xs font-semibold text-white transition hover:bg-[#0B3D35] disabled:opacity-60"
            >
              {isLoading ? <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} /> : <ArrowLeftRight className="h-4 w-4" strokeWidth={1.75} />}
              <span>{t.compare.compareBtn}</span>
            </button>
          </form>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#B91C1C] dark:border-red-500/30 dark:bg-red-950/40 dark:text-red-300"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#B91C1C]" strokeWidth={1.75} />
              <span>{error}</span>
            </div>
          )}
        </section>

        {/* Kết quả so sánh */}
        {result && (
          <div className="space-y-6">
            <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:border-slate-800 dark:bg-[#141820]">
              <div className="space-y-1">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#0F5146] dark:text-emerald-400">
                  {t.compare.conclusionHeading}
                </div>
                <p className="text-sm font-semibold text-[#111827] dark:text-white">{conclusion}</p>
              </div>

              <div className="flex items-center gap-2.5 rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] px-4 py-2.5 dark:border-slate-700 dark:bg-slate-900">
                {delta > 0 ? (
                  <TrendingUp className="h-5 w-5 text-[#15803D] dark:text-emerald-400" strokeWidth={1.75} />
                ) : delta < 0 ? (
                  <TrendingDown className="h-5 w-5 text-[#B91C1C]" strokeWidth={1.75} />
                ) : (
                  <ArrowLeftRight className="h-5 w-5 text-[#6B7280]" strokeWidth={1.75} />
                )}
                <div>
                  <div className="text-[10px] font-medium text-[#6B7280] dark:text-slate-400">
                    {t.compare.deltaLabel}
                  </div>
                  <div
                    className={`text-lg font-bold ${
                      delta > 0
                        ? "text-[#15803D] dark:text-emerald-400"
                        : delta < 0
                          ? "text-[#B91C1C] dark:text-red-400"
                          : "text-[#111827] dark:text-white"
                    }`}
                  >
                    {delta > 0 ? `+${delta}%` : `${delta}%`}
                  </div>
                </div>
              </div>
            </section>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <SessionCompareColumn
                label={t.compare.sessionA}
                data={result.session_a}
                otherPoints={{ pros: prosSetB, cons: consSetB }}
                isWinner={winner === "a"}
              />
              <SessionCompareColumn
                label={t.compare.sessionB}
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
