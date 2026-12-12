"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Layers, Loader2, RefreshCw, Users } from "lucide-react";
import { useLanguage } from "@/components/LanguageContext";
import { getCampaignAggregateReport, type AggregateReportRead, type ReportPoint } from "@/lib/api";

interface AggregateReportPanelProps {
  campaignId: number | string;
  personaCount?: number;
}

function getPointText(item: string | ReportPoint): string {
  return typeof item === "string" ? item : item.point;
}

export function AggregateReportPanel({ campaignId, personaCount }: AggregateReportPanelProps) {
  const { t } = useLanguage();
  const [data, setData] = useState<AggregateReportRead | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAggregate = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await getCampaignAggregateReport(campaignId);
      setData(res);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : t.sessionDetail.aggregateLoadError,
      );
    } finally {
      setIsLoading(false);
    }
  }, [campaignId, t.sessionDetail.aggregateLoadError]);

  useEffect(() => {
    void loadAggregate();
  }, [loadAggregate]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] p-8 text-xs text-[#6B7280] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#0F5146]" strokeWidth={1.75} />
        {t.common.loading}
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-3 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-4 text-xs text-[#B45309] dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-200">
        <div className="flex items-start gap-2">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" strokeWidth={1.75} />
          <span>{error}</span>
        </div>
        <button
          type="button"
          onClick={() => void loadAggregate()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#FDE68A] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#B45309] transition hover:bg-[#FFFBEB] dark:border-amber-500/40 dark:bg-slate-800 dark:text-amber-200"
        >
          <RefreshCw className="h-3 w-3" strokeWidth={1.75} />
          <span>{t.common.refresh}</span>
        </button>
      </div>
    );
  }

  if (!data) return null;

  const avgIntent = data.average_purchase_intent_rate ?? data.purchase_intent_rate ?? 0;
  const buy = data.decision_breakdown?.buy ?? 0;
  const consider = data.decision_breakdown?.consider ?? 0;
  const notBuy = data.decision_breakdown?.not_buy ?? 0;
  const totalDecisions = buy + consider + notBuy;
  const denom = totalDecisions > 0 ? totalDecisions : 1;
  const buyPct = Math.round((buy / denom) * 1000) / 10;
  const considerPct = Math.round((consider / denom) * 1000) / 10;
  const notBuyPct = Math.round((notBuy / denom) * 1000) / 10;

  const topPros = data.top_pros ?? data.pros ?? [];
  const topCons = data.top_cons ?? data.cons ?? [];
  const groupCount = data.total_groups ?? data.total_sessions;
  const totalPersonas = data.total_personas ?? personaCount;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#FAF9F6] px-2.5 py-0.5 text-[11px] font-semibold text-[#0F5146] dark:border-slate-700 dark:bg-slate-900 dark:text-emerald-300">
            <Layers className="h-3 w-3" strokeWidth={1.75} />
            {t.sessionDetail.aggregateBadge}
          </span>
          {typeof groupCount === "number" && (
            <span className="text-[11px] font-medium text-[#6B7280] dark:text-slate-400">
              {groupCount} {t.sessionDetail.groupsUnit}
            </span>
          )}
          {typeof totalPersonas === "number" && (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#6B7280] dark:text-slate-400">
              <Users className="h-3 w-3" strokeWidth={1.75} />
              {totalPersonas} Personas
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => void loadAggregate()}
          className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#374151] transition hover:border-[#0F5146] print:hidden dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <RefreshCw className="h-3 w-3" strokeWidth={1.75} />
          <span>{t.common.refresh}</span>
        </button>
      </div>

      {/* KPI tổng hợp */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] p-3.5 dark:border-slate-700 dark:bg-slate-900">
          <div className="text-[11px] font-medium text-[#6B7280] dark:text-slate-400">{t.sessionDetail.avgIntent}</div>
          <div className="mt-1 text-2xl font-bold text-[#0F5146] dark:text-emerald-400">{avgIntent}%</div>
        </div>

        <div className="rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] p-3.5 dark:border-slate-700 dark:bg-slate-900">
          <div className="text-[11px] font-medium text-[#6B7280] dark:text-slate-400">{t.sessionDetail.totalDist}</div>
          <div className="mt-1 text-sm font-bold text-[#111827] dark:text-white">
            {buy} {t.common.buy} / {consider} {t.common.consider} / {notBuy} {t.common.notBuy}
          </div>
          <div className="mt-0.5 text-[11px] text-[#6B7280]">
            {totalDecisions} {t.sessionDetail.votesUnit}
          </div>
        </div>
      </div>

      {/* Biểu đồ phân bổ tổng */}
      <div className="space-y-2.5 rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] p-3.5 dark:border-slate-700 dark:bg-slate-900">
        <div className="flex h-3 w-full overflow-hidden rounded-full bg-[#E5E7EB] dark:bg-slate-700">
          {buyPct > 0 && <div className="h-full bg-[#15803D]" style={{ width: `${buyPct}%` }} />}
          {considerPct > 0 && <div className="h-full bg-[#D97706]" style={{ width: `${considerPct}%` }} />}
          {notBuyPct > 0 && <div className="h-full bg-[#B91C1C]" style={{ width: `${notBuyPct}%` }} />}
        </div>
        <div className="flex flex-wrap justify-between gap-2 text-[11px] font-semibold">
          <span className="text-[#15803D] dark:text-emerald-300">
            {t.common.buy}: {buyPct}%
          </span>
          <span className="text-[#B45309] dark:text-amber-300">
            {t.common.consider}: {considerPct}%
          </span>
          <span className="text-[#B91C1C] dark:text-red-300">
            {t.common.notBuy}: {notBuyPct}%
          </span>
        </div>
      </div>

      {/* Top ưu / nhược điểm của tất cả các nhóm */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-[#6B7280] dark:text-slate-400">
            {t.sessionDetail.topPros} ({topPros.length})
          </h4>
          {topPros.length === 0 ? (
            <p className="text-xs text-[#6B7280]">{t.sessionDetail.noPros}</p>
          ) : (
            <ul className="space-y-2">
              {topPros.map((item, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2 rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] p-3 text-xs leading-relaxed text-[#374151] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D] dark:text-emerald-400" strokeWidth={1.75} />
                  <span>{getPointText(item)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="space-y-2">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-[#6B7280] dark:text-slate-400">
            {t.sessionDetail.topCons} ({topCons.length})
          </h4>
          {topCons.length === 0 ? (
            <p className="text-xs text-[#6B7280]">{t.sessionDetail.noCons}</p>
          ) : (
            <ul className="space-y-2">
              {topCons.map((item, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2 rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] p-3 text-xs leading-relaxed text-[#374151] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#B91C1C]" strokeWidth={1.75} />
                  <span>{getPointText(item)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
