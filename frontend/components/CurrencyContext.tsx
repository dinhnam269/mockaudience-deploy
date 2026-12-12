"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export type Currency = "VND" | "USD";

const STORAGE_KEY = "mockaudience_currency";
const VND_PER_USD = 25500;

interface CurrencyContextValue {
  currency: Currency;
  setCurrency: (currency: Currency) => void;
  formatCost: (usd: number) => string;
}

const CurrencyContext = createContext<CurrencyContextValue | undefined>(undefined);

export function formatSystemCurrency(usd: number, currency: Currency): string {
  const safeUsd = Number.isFinite(usd) ? Math.max(0, usd) : 0;
  if (currency === "VND") {
    const vnd = Math.round(safeUsd * VND_PER_USD);
    return `${vnd.toLocaleString("vi-VN")}đ`;
  }
  return `$${safeUsd.toFixed(4)}`;
}

export function CurrencyProvider({ children }: { children: React.ReactNode }) {
  // Mặc định hiển thị VND cho thị trường Việt Nam nếu người dùng chưa chọn trong localStorage.
  const [currency, setCurrencyState] = useState<Currency>("VND");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "VND" || saved === "USD") {
        setCurrencyState(saved);
      }
    } catch {
      // Ignore storage read errors
    }
  }, []);

  const setCurrency = useCallback((next: Currency) => {
    setCurrencyState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage write errors
    }
  }, []);

  const formatCost = useCallback(
    (usd: number) => formatSystemCurrency(usd, currency),
    [currency],
  );

  const value = useMemo<CurrencyContextValue>(
    () => ({ currency, setCurrency, formatCost }),
    [currency, setCurrency, formatCost],
  );

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
}

export function useCurrency(): CurrencyContextValue {
  const ctx = useContext(CurrencyContext);
  if (!ctx) {
    throw new Error("useCurrency phải được sử dụng bên trong CurrencyProvider.");
  }
  return ctx;
}

export function CurrencySwitcher() {
  const { currency, setCurrency } = useCurrency();
  return (
    <div
      className="inline-flex items-center rounded-lg border border-[#E5E7EB] bg-[#FAF9F6] p-0.5 text-[11px] font-semibold dark:border-slate-700 dark:bg-slate-900"
      role="group"
      aria-label="Currency selector"
    >
      {(["VND", "USD"] as const).map((item) => {
        const active = currency === item;
        return (
          <button
            key={item}
            type="button"
            onClick={() => setCurrency(item)}
            className={`rounded-md px-2 py-1 transition ${
              active
                ? "bg-[#0F5146] text-white"
                : "text-[#6B7280] hover:text-[#111827] dark:text-slate-400 dark:hover:text-white"
            }`}
          >
            {item}
          </button>
        );
      })}
    </div>
  );
}
