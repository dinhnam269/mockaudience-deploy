"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Coins,
  Gauge,
  Loader2,
  MapPin,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  UserCheck,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import { useCurrency } from "@/components/CurrencyContext";
import { useLanguage } from "@/components/LanguageContext";
import {
  ApiError,
  approveAdminPersona,
  getAdminMetrics,
  getAdminPendingPersonas,
  listAdminUsers,
  updateAdminUserQuota,
  type AdminMetricsRead,
  type PersonaRead,
  type UserRead,
} from "@/lib/api";

type AdminTab = "personas" | "metrics" | "quotas";

export default function AdminDashboardPage() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const { formatCost } = useCurrency();
  const [activeTab, setActiveTab] = useState<AdminTab>("personas");

  const [pendingPersonas, setPendingPersonas] = useState<PersonaRead[]>([]);
  const [metrics, setMetrics] = useState<AdminMetricsRead | null>(null);
  const [users, setUsers] = useState<UserRead[]>([]);
  const [quotaDrafts, setQuotaDrafts] = useState<Record<string, number>>({});

  const [isLoading, setIsLoading] = useState(true);
  const [forbiddenError, setForbiddenError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [savingUserId, setSavingUserId] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const fetchAllAdminData = useCallback(async () => {
    if (!user) return;
    if (user.role !== "admin") {
      setForbiddenError("403 Forbidden — Chỉ tài khoản Admin mới có quyền truy cập Admin Dashboard.");
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setForbiddenError(null);
    setLoadError(null);

    try {
      const [pending, stats, userList] = await Promise.all([
        getAdminPendingPersonas(),
        getAdminMetrics(),
        listAdminUsers(),
      ]);
      setPendingPersonas(pending);
      setMetrics(stats);
      setUsers(userList);

      const drafts: Record<string, number> = {};
      for (const u of userList) {
        drafts[String(u.id)] = u.token_quota;
      }
      setQuotaDrafts(drafts);
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setForbiddenError(err.message || "403 Forbidden — Không có quyền truy cập Admin.");
      } else {
        setLoadError(err instanceof Error ? err.message : "Không thể tải dữ liệu quản trị.");
      }
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void fetchAllAdminData();
  }, [fetchAllAdminData]);

  async function handleApprovePersona(personaId: number | string) {
    setActionNotice(null);
    setLoadError(null);
    setApprovingId(String(personaId));
    try {
      const approved = await approveAdminPersona(personaId);
      setPendingPersonas((prev) => prev.filter((p) => String(p.id) !== String(personaId)));
      setMetrics((prev) => (prev ? { ...prev, pending_personas: Math.max(0, prev.pending_personas - 1) } : prev));
      setActionNotice(`Đã duyệt và xuất bản Persona "${approved.name}".`);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Không thể duyệt Persona.");
    } finally {
      setApprovingId(null);
    }
  }

  async function handleSaveQuota(userId: number | string) {
    const key = String(userId);
    const nextQuota = Number(quotaDrafts[key]);
    if (!Number.isFinite(nextQuota) || nextQuota < 0) {
      setLoadError("Giá trị token_quota phải là số nguyên không âm.");
      return;
    }
    setActionNotice(null);
    setLoadError(null);
    setSavingUserId(key);
    try {
      const updated = await updateAdminUserQuota(userId, Math.round(nextQuota));
      setUsers((prev) => prev.map((u) => (String(u.id) === key ? updated : u)));
      setActionNotice(`Đã cập nhật token_quota cho ${updated.email} thành ${updated.token_quota.toLocaleString("vi-VN")} tokens.`);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Không thể cập nhật token_quota.");
    } finally {
      setSavingUserId(null);
    }
  }

  return (
    <AppShell breadcrumb="Quản trị hệ thống (Admin)" currentStep={1}>
      {forbiddenError ? (
        <div className="mx-auto max-w-xl py-10">
          <section className="rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-sm dark:border-rose-500/30 dark:bg-[#141820]">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <h1 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">403 Forbidden — Truy cập bị từ chối</h1>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">{forbiddenError}</p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/personas"
                className="rounded-xl bg-[#0F5146] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0B3D35]"
              >
                Quay về Workspace Marketer
              </Link>
              <Link
                href="/login"
                className="rounded-xl border border-[#E5E7EB] px-4 py-2 text-xs font-semibold text-[#0F5146] hover:bg-[#F0F7F5] dark:border-slate-700 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Đổi tài khoản Admin
              </Link>
            </div>
          </section>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="font-editorial text-2xl font-semibold tracking-tight text-[#111827] dark:text-white">
                {t.admin.title}
              </h1>
              <p className="text-sm text-[#6B7280] dark:text-slate-400">{t.admin.subtitle}</p>
            </div>
            <button
              type="button"
              onClick={() => void fetchAllAdminData()}
              disabled={isLoading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F5146] transition hover:bg-[#F0F7F5] disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} strokeWidth={1.75} />
              <span>{t.admin.refreshBtn}</span>
            </button>
          </div>

          {/* 3 Tabs */}
          <div className="flex flex-wrap gap-2 border-b border-[#E5E7EB] pb-3 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setActiveTab("personas")}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                activeTab === "personas"
                  ? "bg-[#0F5146] text-white shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
                  : "border border-[#E5E7EB] bg-white text-[#374151] hover:bg-[#F0F7F5] dark:border-slate-800 dark:bg-[#141820] dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
            >
              <UserCheck className="h-4 w-4" strokeWidth={1.75} />
              <span>
                {t.admin.tabPersonas} ({pendingPersonas.length})
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("metrics")}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                activeTab === "metrics"
                  ? "bg-[#0F5146] text-white shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
                  : "border border-[#E5E7EB] bg-white text-[#374151] hover:bg-[#F0F7F5] dark:border-slate-800 dark:bg-[#141820] dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
            >
              <Activity className="h-4 w-4" strokeWidth={1.75} />
              <span>{t.admin.tabMetrics}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("quotas")}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                activeTab === "quotas"
                  ? "bg-[#0F5146] text-white shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
                  : "border border-[#E5E7EB] bg-white text-[#374151] hover:bg-[#F0F7F5] dark:border-slate-800 dark:bg-[#141820] dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
            >
              <Sliders className="h-4 w-4" strokeWidth={1.75} />
              <span>
                {t.admin.tabQuotas} ({users.length})
              </span>
            </button>
          </div>

          {actionNotice && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{actionNotice}</span>
            </div>
          )}

          {loadError && (
            <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700 dark:border-red-500/30 dark:bg-red-950/50 dark:text-red-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{loadError}</span>
            </div>
          )}

          {isLoading ? (
            <div className="flex items-center justify-center rounded-2xl border border-[#E5E7EB] bg-white p-12 text-sm text-slate-500 dark:border-slate-800 dark:bg-[#141820] dark:text-slate-400">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#0F5146]" />
              <span>Đang tải bảng điều khiển Admin...</span>
            </div>
          ) : (
            <>
              {/* TAB 1: Duyệt Persona */}
              {activeTab === "personas" && (
                <section className="space-y-4">
                  {pendingPersonas.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-[#E5E7EB] bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-[#141820] dark:text-slate-400">
                      Không có Persona bản nháp nào đang chờ duyệt.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      {pendingPersonas.map((p) => (
                        <article
                          key={String(p.id)}
                          className="flex flex-col justify-between rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:border-slate-800 dark:bg-[#141820]"
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <h3 className="text-sm font-bold text-slate-900 dark:text-white">{p.name}</h3>
                                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                                  {p.age} tuổi • {p.sex} • {p.occupation}
                                </p>
                              </div>
                              <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-300">
                                Chờ duyệt (draft)
                              </span>
                            </div>

                            <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                              <MapPin className="h-3.5 w-3.5 text-[#0F5146]" />
                              <span>
                                {p.zone} • {p.region} • Thu nhập: {p.income_level}
                              </span>
                            </div>

                            <p className="mt-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                              {p.background}
                            </p>

                            <div className="mt-3 flex flex-wrap gap-1.5">
                              {p.pain_points.map((pt, idx) => (
                                <span
                                  key={idx}
                                  className="rounded-md bg-[#F0F7F5] dark:bg-slate-800 px-2 py-0.5 text-[11px] text-[#0F5146] dark:border-slate-700 dark:text-slate-300"
                                >
                                  {pt}
                                </span>
                              ))}
                            </div>
                          </div>

                          <div className="mt-4 flex justify-end border-t border-[#E5E7EB] pt-3 dark:border-slate-800">
                            <button
                              type="button"
                              onClick={() => void handleApprovePersona(p.id)}
                              disabled={approvingId === String(p.id)}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F5146] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#0B3D35] disabled:opacity-60"
                            >
                              {approvingId === String(p.id) ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <CheckCircle2 className="h-3.5 w-3.5" />
                              )}
                              <span>Duyệt &amp; Xuất bản</span>
                            </button>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              )}

              {/* TAB 2: Giám sát Token Cost / Latency / Guardrails */}
              {activeTab === "metrics" && metrics && (
                <section className="space-y-5">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:border-slate-800 dark:bg-[#141820]">
                      <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                        <Coins className="h-4 w-4 text-[#0F5146] dark:border-slate-700 dark:text-slate-300" />
                        <span>Tổng Token &amp; Chi phí</span>
                      </div>
                      <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
                        {metrics.total_tokens_used.toLocaleString("vi-VN")}
                      </div>
                      <div className="mt-1 text-xs font-semibold text-[#0F5146] dark:border-slate-700 dark:text-slate-300">
                        ~{formatCost(metrics.estimated_total_cost_usd)}
                      </div>
                    </div>

                    <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:border-slate-800 dark:bg-[#141820]">
                      <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                        <Gauge className="h-4 w-4 text-[#0F5146] dark:border-slate-700 dark:text-slate-300" />
                        <span>Latency TB mỗi lượt</span>
                      </div>
                      <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
                        {metrics.avg_turn_latency_sec.toFixed(2)}s
                      </div>
                      <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        Trên {metrics.total_messages.toLocaleString("vi-VN")} tin nhắn
                      </div>
                    </div>

                    <div className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:border-slate-800 dark:bg-[#141820]">
                      <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                        <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                        <span>Guardrails Pass Rate</span>
                      </div>
                      <div className="mt-2 text-2xl font-bold text-emerald-700 dark:text-emerald-400">
                        {metrics.guardrail_pass_rate}%
                      </div>
                      <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        Retry: {metrics.total_retries} • Chặn: {metrics.blocked_messages}
                      </div>
                    </div>

                    <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:border-slate-800 dark:bg-[#141820]">
                      <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                        <Activity className="h-4 w-4 text-[#0F5146] dark:border-slate-700 dark:text-slate-300" />
                        <span>Phiên &amp; Chiến dịch</span>
                      </div>
                      <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
                        {metrics.completed_sessions} / {metrics.total_sessions}
                      </div>
                      <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {metrics.total_campaigns} chiến dịch • {metrics.failed_sessions} lỗi
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:border-slate-800 dark:bg-[#141820]">
                    <h2 className="text-sm font-bold text-slate-900 dark:text-white">Tóm tắt sức khỏe hệ thống</h2>
                    <div className="mt-4 space-y-3">
                      <div>
                        <div className="mb-1 flex justify-between text-xs">
                          <span className="text-slate-600 dark:text-slate-400">Tỷ lệ phản hồi vượt qua Guardrails</span>
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {metrics.guardrail_pass_rate}%
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-[#F0F7F5] dark:bg-slate-800">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500"
                            style={{ width: `${Math.min(100, metrics.guardrail_pass_rate)}%` }}
                          />
                        </div>
                      </div>
                      <div>
                        <div className="mb-1 flex justify-between text-xs">
                          <span className="text-slate-600 dark:text-slate-400">Tỷ lệ phiên hoàn thành</span>
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {metrics.total_sessions > 0
                              ? Math.round((metrics.completed_sessions / metrics.total_sessions) * 100)
                              : 100}
                            %
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-[#F0F7F5] dark:bg-slate-800">
                          <div
                            className="h-full rounded-full bg-[#0F5146]"
                            style={{
                              width: `${
                                metrics.total_sessions > 0
                                  ? Math.round((metrics.completed_sessions / metrics.total_sessions) * 100)
                                  : 100
                              }%`,
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </section>
              )}

              {/* TAB 3: Đặt token_quota */}
              {activeTab === "quotas" && (
                <section className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:border-slate-800 dark:bg-[#141820]">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[#E5E7EB] bg-[#F0F7F5] text-[11px] font-semibold uppercase tracking-wider text-[#0F5146] dark:border-slate-800 dark:bg-slate-800/70 dark:border-slate-700 dark:text-slate-300">
                        <tr>
                          <th className="px-4 py-3">Tài khoản</th>
                          <th className="px-4 py-3">Vai trò</th>
                          <th className="px-4 py-3">Đã tiêu thụ</th>
                          <th className="px-4 py-3">Hạn mức token_quota</th>
                          <th className="px-4 py-3 text-right">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E7EB] dark:divide-slate-800">
                        {users.map((u) => {
                          const key = String(u.id);
                          const pct =
                            u.token_quota > 0 ? Math.min(100, Math.round((u.tokens_consumed / u.token_quota) * 100)) : 0;
                          return (
                            <tr key={key} className="hover:bg-[#FAF9F6] dark:hover:bg-slate-800/40">
                              <td className="px-4 py-3">
                                <div className="font-semibold text-slate-900 dark:text-white">
                                  {u.full_name || "Chưa đặt tên"}
                                </div>
                                <div className="text-[11px] text-slate-500 dark:text-slate-400">{u.email}</div>
                              </td>
                              <td className="px-4 py-3">
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                    u.role === "admin"
                                      ? "bg-[#FAF9F6] dark:bg-slate-800 text-[#374151] dark:border-slate-700 dark:text-slate-300"
                                      : "bg-[#F0F7F5] dark:bg-slate-800 text-[#0F5146] dark:border-slate-700 dark:text-slate-300"
                                  }`}
                                >
                                  {u.role}
                                </span>
                              </td>
                              <td className="px-4 py-3">
                                <div className="font-medium text-slate-800 dark:text-slate-200">
                                  {u.tokens_consumed.toLocaleString("vi-VN")} ({pct}%)
                                </div>
                                <div className="mt-1 h-1.5 w-28 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                                  <div
                                    className="h-full rounded-full bg-[#0F5146]"
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                              </td>
                              <td className="px-4 py-3">
                                <input
                                  type="number"
                                  min={0}
                                  step={10000}
                                  value={quotaDrafts[key] ?? u.token_quota}
                                  onChange={(e) =>
                                    setQuotaDrafts((prev) => ({
                                      ...prev,
                                      [key]: Number(e.target.value) || 0,
                                    }))
                                  }
                                  className="w-36 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-[#0F5146] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                />
                              </td>
                              <td className="px-4 py-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => void handleSaveQuota(u.id)}
                                  disabled={savingUserId === key}
                                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F5146] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#0B3D35] disabled:opacity-60"
                                >
                                  {savingUserId === key && <Loader2 className="h-3 w-3 animate-spin" />}
                                  <span>Lưu Quota</span>
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      )}
    </AppShell>
  );
}
