"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Globe } from "lucide-react";
import { TRANSLATIONS, type Locale, type TranslationDict } from "@/i18n/translations";

const LOCALE_STORAGE_KEY = "mockaudience_locale_v1";

interface LanguageContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  t: TranslationDict;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("vi");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
      if (saved === "vi" || saved === "en" || saved === "ja") {
        setLocaleState(saved);
        document.documentElement.lang = saved;
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    document.documentElement.lang = next;
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const value = useMemo(
    () => ({
      locale,
      setLocale,
      t: TRANSLATIONS[locale],
    }),
    [locale, setLocale],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error("useLanguage must be used within LanguageProvider.");
  }
  return ctx;
}

const LOCALE_OPTIONS: ReadonlyArray<{ code: Locale; label: string }> = [
  { code: "vi", label: "VI" },
  { code: "en", label: "EN" },
  { code: "ja", label: "JA" },
];

export function LanguageSwitcher({ className = "" }: { className?: string }) {
  const { locale, setLocale } = useLanguage();

  return (
    <div
      role="group"
      aria-label="Language switcher"
      className={`inline-flex items-center gap-0.5 rounded-lg border border-[#E5E7EB] bg-white p-0.5 dark:border-slate-700 dark:bg-slate-900 ${className}`}
    >
      <Globe className="ml-1.5 mr-0.5 h-3.5 w-3.5 text-[#6B7280] dark:text-slate-400" strokeWidth={1.75} />
      {LOCALE_OPTIONS.map((opt) => {
        const active = locale === opt.code;
        return (
          <button
            key={opt.code}
            type="button"
            onClick={() => setLocale(opt.code)}
            className={`rounded-md px-2 py-1 text-[11px] font-semibold transition ${
              active
                ? "bg-[#0F5146] text-white"
                : "text-[#6B7280] hover:bg-[#FAF9F6] hover:text-[#111827] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
