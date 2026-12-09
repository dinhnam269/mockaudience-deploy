"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Layers, Loader2, RefreshCw, Users } from "lucide-react";
import { getCampaignAggregateReport, type AggregateReportRead, type ReportPoint } from "@/lib/api";

interface AggregateReportPanelProps {
  campaignId: number | string;
  personaCount?: number;
}

function getPointText(item: string | ReportPoint): string {
  return typeof item === "string" ? item : item.point;
}

export function AggregateReportPanel({ campaignId, personaCount }: AggregateReportPanelProps) {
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
        err instanceof Error ? err.message : "Chưa tải được báo cáo tổng hợp đa nhóm từ BE-10 (/aggregate-report).",
      );
    } finally {
      setIsLoading(false);
    }
  }, [campaignId]);

  useEffect(() => {
    void loadAggregate();
  }, [loadAggregate]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center rounded-xl border border-indigo-100 bg-indigo-50/40 p-8 text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-400">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-indigo-600" />
        Đang tổng hợp báo cáo đa nhóm...
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/80 p-4 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-200">
        <div className="flex items-start gap-2">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <span>{error}</span>
        </div>
        <button
          type="button"
          onClick={() => void loadAggregate()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-amber-800 transition hover:bg-amber-100 dark:border-amber-500/40 dark:bg-slate-800 dark:text-amber-200"
        >
          <RefreshCw className="h-3 w-3" />
          <span>Thử tải lại</span>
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
          <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-950/60 dark:text-indigo-300">
            <Layers className="h-3 w-3" />
            Báo cáo tổng hợp đa nhóm
          </span>
          {typeof groupCount === "number" && (
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {groupCount} nhóm thảo luận
            </span>
          )}
          {typeof totalPersonas === "number" && (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              <Users className="h-3 w-3" />
              {totalPersonas} Persona
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => void loadAggregate()}
          className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-indigo-700 transition hover:bg-indigo-50 print:hidden dark:border-slate-700 dark:bg-slate-800 dark:text-indigo-300"
        >
          <RefreshCw className="h-3 w-3" />
          <span>Làm mới</span>
        </button>
      </div>

      {/* KPI tổng hợp */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-3.5 dark:border-slate-700 dark:bg-slate-800/60">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">% muốn mua trung bình</div>
          <div className="mt-1 text-2xl font-bold text-indigo-700 dark:text-indigo-300">{avgIntent}%</div>
        </div>

        <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-3.5 dark:border-slate-700 dark:bg-slate-800/60">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Phân bổ quyết định tổng</div>
          <div className="mt-1 text-base font-bold text-slate-900 dark:text-white">
            {buy} Mua / {consider} Cân nhắc / {notBuy} Không mua
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">Tổng {totalDecisions} phản hồi chốt vòng cuối</div>
        </div>
      </div>

      {/* Biểu đồ phân bổ tổng */}
      <div className="space-y-2.5 rounded-xl border border-indigo-100 bg-indigo-50/35 p-3.5 dark:border-slate-700 dark:bg-slate-800/45">
        <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
          {buyPct > 0 && <div className="h-full bg-emerald-500" style={{ width: `${buyPct}%` }} />}
          {considerPct > 0 && <div className="h-full bg-amber-400" style={{ width: `${considerPct}%` }} />}
          {notBuyPct > 0 && <div className="h-full bg-rose-500" style={{ width: `${notBuyPct}%` }} />}
        </div>
        <div className="flex flex-wrap justify-between gap-2 text-[11px] font-medium">
          <span className="text-emerald-700 dark:text-emerald-300">Mua: {buyPct}%</span>
          <span className="text-amber-700 dark:text-amber-300">Cân nhắc: {considerPct}%</span>
          <span className="text-rose-700 dark:text-rose-300">Không mua: {notBuyPct}%</span>
        </div>
      </div>

      {/* Top ưu / nhược điểm của tất cả các nhóm */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Top ưu điểm nổi bật ({topPros.length})
          </h4>
          {topPros.length === 0 ? (
            <p className="text-xs text-slate-400">Chưa có dữ liệu ưu điểm tổng hợp.</p>
          ) : (
            <ul className="space-y-2">
              {topPros.map((item, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2 rounded-xl border border-indigo-100 bg-indigo-50/30 p-3 text-xs leading-relaxed text-slate-700 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-200"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span>{getPointText(item)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="space-y-2">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Top nhược điểm nổi bật ({topCons.length})
          </h4>
          {topCons.length === 0 ? (
            <p className="text-xs text-slate-400">Chưa có dữ liệu nhược điểm tổng hợp.</p>
          ) : (
            <ul className="space-y-2">
              {topCons.map((item, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2 rounded-xl border border-indigo-100 bg-indigo-50/30 p-3 text-xs leading-relaxed text-slate-700 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-200"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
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
