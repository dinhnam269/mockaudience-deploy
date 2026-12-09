"use client";

import { useMemo, useState } from "react";
import { MessageSquareQuote, Package, Users } from "lucide-react";
import { useLanguage } from "@/components/LanguageContext";
import { EmotionBadge, PersonaAvatar } from "@/components/PersonaAvatar";
import type { EmotionType, MessageRead, SessionStatus } from "@/lib/api";

interface Roundtable2DProps {
  productName: string;
  price?: string;
  imageUrl?: string;
  status: SessionStatus;
  rounds: number;
  personaCount?: number;
  messages: MessageRead[];
  onSelectMessage?: (msgId: number | string) => void;
}

interface SeatInfo {
  key: string;
  personaName: string;
  emotion: EmotionType;
  latestMessage: MessageRead | null;
  stance: "support" | "critique" | "neutral";
}

function deriveStance(msg: MessageRead | null): "support" | "critique" | "neutral" {
  if (!msg) return "neutral";
  if (msg.decision === "buy" || msg.emotion === "positive") return "support";
  if (msg.decision === "not_buy" || msg.emotion === "negative") return "critique";
  return "neutral";
}

export function Roundtable2D({
  productName,
  price,
  imageUrl,
  status,
  rounds,
  personaCount = 3,
  messages,
  onSelectMessage,
}: Roundtable2DProps) {
  const { t } = useLanguage();
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const seats = useMemo<SeatInfo[]>(() => {
    const map = new Map<string, SeatInfo>();
    for (const msg of messages) {
      const key = String(msg.persona_id ?? msg.persona_name);
      const emotion: EmotionType = msg.emotion ?? "neutral";
      map.set(key, {
        key,
        personaName: msg.persona_name,
        emotion,
        latestMessage: msg,
        stance: deriveStance(msg),
      });
    }
    if (map.size > 0) {
      return Array.from(map.values()).slice(0, 5);
    }
    const count = Math.min(5, Math.max(3, personaCount));
    return Array.from({ length: count }, (_, idx) => ({
      key: `seat-${idx + 1}`,
      personaName: `Persona #${idx + 1}`,
      emotion: "neutral" as EmotionType,
      latestMessage: null,
      stance: "neutral" as const,
    }));
  }, [messages, personaCount]);

  const latestSpeakerKey =
    messages.length > 0
      ? String(messages[messages.length - 1].persona_id ?? messages[messages.length - 1].persona_name)
      : seats[0]?.key ?? null;

  const activeKey = selectedKey && seats.some((s) => s.key === selectedKey) ? selectedKey : latestSpeakerKey;
  const activeSeat = seats.find((s) => s.key === activeKey) ?? seats[0];

  const stanceBadge = (stance: SeatInfo["stance"]) => {
    if (stance === "support") {
      return {
        label: t.sessionDetail.stanceSupport,
        cls: "border-[#A7F3D0] bg-[#ECFDF5] text-[#15803D] dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-300",
      };
    }
    if (stance === "critique") {
      return {
        label: t.sessionDetail.stanceCritique,
        cls: "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] dark:border-red-500/30 dark:bg-red-950/50 dark:text-red-300",
      };
    }
    return {
      label: t.sessionDetail.stanceNeutral,
      cls: "border-[#E5E7EB] bg-[#FAF9F6] text-[#374151] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300",
    };
  };

  const currentRound =
    messages.length > 0 ? Math.max(...messages.map((m) => m.round_number || 1)) : 1;

  const snippet = activeSeat?.latestMessage?.content
    ? activeSeat.latestMessage.content.length > 170
      ? `${activeSeat.latestMessage.content.slice(0, 170)}…`
      : activeSeat.latestMessage.content
    : t.sessionDetail.waitingTurn;

  return (
    <section className="space-y-4 rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] print:hidden dark:border-slate-800 dark:bg-[#141820]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#E5E7EB] bg-[#FAF9F6] text-[#0F5146] dark:border-slate-700 dark:bg-slate-800 dark:text-emerald-400">
            <Users className="h-4 w-4" strokeWidth={1.75} />
          </span>
          <h2 className="text-sm font-bold text-[#111827] dark:text-white">{t.sessionDetail.roundtableTitle}</h2>
        </div>

        <div className="flex items-center gap-2 text-[11px] font-semibold">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 ${
              status === "running"
                ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#15803D] dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-300"
                : "border-[#E5E7EB] bg-[#FAF9F6] text-[#374151] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
            }`}
          >
            {status === "running" && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#15803D]" />}
            <span>{status === "running" ? t.sessionDetail.roundtableLive : t.sessionDetail.roundtableDone}</span>
          </span>
          <span className="rounded-full border border-[#E5E7EB] bg-[#FAF9F6] px-2.5 py-0.5 text-[#6B7280] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
            {t.sessionDetail.roundShort} {currentRound}/{rounds}
          </span>
        </div>
      </div>

      {/* 2D Roundtable Stage */}
      <div className="rounded-2xl border border-[#E5E7EB] bg-[#FAF9F6] p-4 dark:border-slate-800 dark:bg-[#0E1116]">
        {/* Top Row: Center Product Table */}
        <div className="mx-auto mb-4 flex max-w-xl items-center justify-between gap-3 rounded-xl border border-[#E5E7EB] bg-white px-4 py-3 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:border-slate-700 dark:bg-[#141820]">
          <div className="flex min-w-0 items-center gap-3">
            {imageUrl && !imgFailed ? (
              <img
                src={imageUrl}
                alt={productName}
                onError={() => setImgFailed(true)}
                className="h-11 w-11 shrink-0 rounded-lg border border-[#E5E7EB] object-cover dark:border-slate-700"
              />
            ) : (
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[#E5E7EB] bg-[#FAF9F6] text-[#0F5146] dark:border-slate-700 dark:bg-slate-800 dark:text-emerald-400">
                <Package className="h-5 w-5" strokeWidth={1.75} />
              </div>
            )}
            <div className="min-w-0">
              <div className="truncate text-xs font-bold text-[#111827] dark:text-white">{productName}</div>
              {price && (
                <div className="mt-0.5 text-[11px] font-semibold text-[#0F5146] dark:text-emerald-400">{price}</div>
              )}
            </div>
          </div>

          <span className="shrink-0 rounded-full border border-[#E5E7EB] bg-[#FAF9F6] px-2.5 py-1 text-[11px] font-semibold text-[#374151] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
            {seats.length} Personas
          </span>
        </div>

        {/* Persona Seats Grid around the Table */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {seats.map((seat) => {
            const isActive = seat.key === activeSeat?.key;
            const stanceInfo = stanceBadge(seat.stance);
            const isLatest = seat.key === latestSpeakerKey && messages.length > 0;

            return (
              <button
                key={seat.key}
                type="button"
                onClick={() => {
                  setSelectedKey(seat.key);
                  if (seat.latestMessage && onSelectMessage) {
                    onSelectMessage(seat.latestMessage.id);
                  }
                }}
                className={`flex flex-col justify-between gap-2.5 rounded-xl border p-3 text-left transition ${
                  isActive
                    ? "border-2 border-[#0F5146] bg-white ring-2 ring-[#0F5146]/15 dark:border-emerald-400 dark:bg-[#141820]"
                    : "border-[#E5E7EB] bg-white hover:border-[#D1D5DB] dark:border-slate-800 dark:bg-[#141820] dark:hover:border-slate-600"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <PersonaAvatar name={seat.personaName} emotion={seat.emotion} />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-[#111827] dark:text-white">
                        {seat.personaName}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1">
                        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${stanceInfo.cls}`}>
                          {stanceInfo.label}
                        </span>
                        <EmotionBadge emotion={seat.emotion} />
                      </div>
                    </div>
                  </div>
                  {isLatest && (
                    <span className="shrink-0 rounded-full bg-[#0F5146] px-2 py-0.5 text-[10px] font-semibold text-white">
                      {t.sessionDetail.speakingNow}
                    </span>
                  )}
                </div>

                <p className="line-clamp-2 text-[11px] leading-relaxed text-[#6B7280] dark:text-slate-400">
                  {seat.latestMessage ? seat.latestMessage.content : t.sessionDetail.waitingTurn}
                </p>
              </button>
            );
          })}
        </div>

        {/* Active Speaker Quote Spotlight */}
        {activeSeat && (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#0F5146]/30 bg-white px-4 py-3 dark:border-emerald-500/30 dark:bg-[#141820]">
            <MessageSquareQuote className="mt-0.5 h-4 w-4 shrink-0 text-[#0F5146] dark:text-emerald-400" strokeWidth={1.75} />
            <div className="min-w-0 flex-1 text-xs leading-relaxed text-[#374151] dark:text-slate-200">
              <span className="font-bold text-[#111827] dark:text-white">{activeSeat.personaName}</span>
              {activeSeat.latestMessage && (
                <span className="ml-1.5 text-[11px] text-[#6B7280] dark:text-slate-400">
                  ({t.sessionDetail.roundShort} {activeSeat.latestMessage.round_number})
                </span>
              )}
              <span className="mx-1.5 text-[#6B7280]">—</span>
              <span>&ldquo;{snippet}&rdquo;</span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
