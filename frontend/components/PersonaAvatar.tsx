"use client";

import type { EmotionType } from "@/lib/api";

interface PersonaAvatarProps {
  name: string;
  emotion?: EmotionType;
  size?: "sm" | "md";
}

const EMOTION_CONFIG: Record<
  EmotionType,
  {
    label: string;
    ringClass: string;
    bgHex: string;
    faceHex: string;
    badgeClass: string;
  }
> = {
  positive: {
    label: "Hào hứng",
    ringClass: "ring-emerald-300 dark:ring-emerald-500/60",
    bgHex: "#d1fae5",
    faceHex: "#047857",
    badgeClass:
      "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-950/60 dark:text-emerald-300",
  },
  neutral: {
    label: "Trung lập",
    ringClass: "ring-[#E5E7EB] dark:border-slate-700 dark:text-slate-300",
    bgHex: "#e0e7ff",
    faceHex: "#4338ca",
    badgeClass:
      "border-[#E5E7EB] bg-[#F0F7F5] dark:bg-slate-800 text-[#0F5146] dark:border-slate-700 dark:border-slate-700 dark:text-slate-300",
  },
  negative: {
    label: "Băn khoăn / Phản đối",
    ringClass: "ring-rose-300 dark:ring-rose-500/60",
    bgHex: "#ffe4e6",
    faceHex: "#be123c",
    badgeClass:
      "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-950/60 dark:text-rose-300",
  },
};

export function PersonaAvatar({ name, emotion = "neutral", size = "md" }: PersonaAvatarProps) {
  const cfg = EMOTION_CONFIG[emotion] ?? EMOTION_CONFIG.neutral;
  const dim = size === "sm" ? "h-8 w-8" : "h-10 w-10";

  return (
    <div
      title={`${name} • Cảm xúc: ${cfg.label}`}
      aria-label={`Avatar ${name} (${emotion})`}
      data-emotion={emotion}
      className={`relative flex ${dim} shrink-0 items-center justify-center rounded-full ring-2 ${cfg.ringClass}`}
      style={{ backgroundColor: cfg.bgHex }}
    >
      <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true">
        {/* Đầu & vai tối giản kiểu 2D flat */}
        <circle cx="20" cy="17" r="9.5" fill="#ffffff" stroke={cfg.faceHex} strokeWidth="1.8" />
        <path
          d="M9.5 36.5 C10.5 30, 29.5 30, 30.5 36.5"
          fill={cfg.faceHex}
          fillOpacity="0.18"
          stroke={cfg.faceHex}
          strokeWidth="1.8"
          strokeLinecap="round"
        />

        {/* Mắt */}
        {emotion === "positive" ? (
          <>
            <path d="M15 16 Q16.5 14 18 16" fill="none" stroke={cfg.faceHex} strokeWidth="1.8" strokeLinecap="round" />
            <path d="M22 16 Q23.5 14 25 16" fill="none" stroke={cfg.faceHex} strokeWidth="1.8" strokeLinecap="round" />
          </>
        ) : emotion === "negative" ? (
          <>
            <line x1="14.5" y1="14" x2="18" y2="15.5" stroke={cfg.faceHex} strokeWidth="1.6" strokeLinecap="round" />
            <line x1="25.5" y1="14" x2="22" y2="15.5" stroke={cfg.faceHex} strokeWidth="1.6" strokeLinecap="round" />
            <circle cx="16.5" cy="17" r="1.2" fill={cfg.faceHex} />
            <circle cx="23.5" cy="17" r="1.2" fill={cfg.faceHex} />
          </>
        ) : (
          <>
            <circle cx="16.5" cy="16.2" r="1.3" fill={cfg.faceHex} />
            <circle cx="23.5" cy="16.2" r="1.3" fill={cfg.faceHex} />
          </>
        )}

        {/* Miệng theo emotion */}
        {emotion === "positive" && (
          <path
            d="M15.5 20.5 Q20 24.5 24.5 20.5"
            fill="none"
            stroke={cfg.faceHex}
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        )}
        {emotion === "neutral" && (
          <line x1="16.5" y1="21.5" x2="23.5" y2="21.5" stroke={cfg.faceHex} strokeWidth="1.8" strokeLinecap="round" />
        )}
        {emotion === "negative" && (
          <path
            d="M15.8 23 Q20 19.8 24.2 23"
            fill="none"
            stroke={cfg.faceHex}
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        )}
      </svg>
    </div>
  );
}

export function EmotionBadge({ emotion = "neutral" }: { emotion?: EmotionType }) {
  const cfg = EMOTION_CONFIG[emotion] ?? EMOTION_CONFIG.neutral;
  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${cfg.badgeClass}`}>
      {cfg.label}
    </span>
  );
}
