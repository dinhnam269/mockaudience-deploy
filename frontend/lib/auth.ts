import type { UserRole } from "./api";

export interface AuthUser {
  id: number | string;
  email: string;
  full_name: string;
  role: UserRole;
  token_quota: number;
  tokens_consumed: number;
}

export interface StoredAuth {
  access_token: string;
  user: AuthUser;
}

const AUTH_STORAGE_KEY = "mockaudience_auth_v1";
export const AUTH_CHANGE_EVENT = "mockaudience-auth-change";

function emitAuthChange(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
}

export function getStoredAuth(): StoredAuth | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredAuth;
    if (!parsed || typeof parsed !== "object" || !parsed.access_token || !parsed.user) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveStoredAuth(auth: StoredAuth): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(auth));
    emitAuthChange();
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function clearStoredAuth(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(AUTH_STORAGE_KEY);
    emitAuthChange();
  } catch {
    // Ignore storage errors
  }
}
