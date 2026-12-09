"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import {
  ApiError,
  getCurrentUser,
  loginUser,
  registerUser,
  type LoginPayload,
  type RegisterPayload,
  type UserRead,
} from "@/lib/api";
import {
  AUTH_CHANGE_EVENT,
  clearStoredAuth,
  getStoredAuth,
  saveStoredAuth,
} from "@/lib/auth";

interface AuthContextValue {
  user: UserRead | null;
  token: string | null;
  isLoading: boolean;
  login: (payload: LoginPayload) => Promise<UserRead>;
  register: (payload: RegisterPayload) => Promise<UserRead>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);
const PUBLIC_ROUTES = new Set(["/", "/examples", "/guide", "/login", "/register"]);
const AUTH_ONLY_ROUTES = new Set(["/login", "/register"]);
const USE_MOCK = process.env.NEXT_PUBLIC_USE_MOCK === "true";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const router = useRouter();

  const [user, setUser] = useState<UserRead | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const isPublicRoute = PUBLIC_ROUTES.has(pathname);
  const isAuthOnlyRoute = AUTH_ONLY_ROUTES.has(pathname);

  useEffect(() => {
    let active = true;

    async function hydrate() {
      const stored = getStoredAuth();
      if (!stored) {
        if (active) {
          setUser(null);
          setToken(null);
          setIsLoading(false);
        }
        return;
      }

      if (active) {
        setUser(stored.user);
        setToken(stored.access_token);
      }

      if (!USE_MOCK) {
        try {
          const freshUser = await getCurrentUser();
          if (!active) return;
          setUser(freshUser);
          saveStoredAuth({ access_token: stored.access_token, user: freshUser });
        } catch (err) {
          if (!active) return;
          if (err instanceof ApiError && err.status === 401) {
            clearStoredAuth();
            setUser(null);
            setToken(null);
          }
        }
      }

      if (active) {
        setIsLoading(false);
      }
    }

    void hydrate();

    function syncFromStorage() {
      const latest = getStoredAuth();
      setUser(latest?.user ?? null);
      setToken(latest?.access_token ?? null);
    }

    window.addEventListener("storage", syncFromStorage);
    window.addEventListener(AUTH_CHANGE_EVENT, syncFromStorage);
    return () => {
      active = false;
      window.removeEventListener("storage", syncFromStorage);
      window.removeEventListener(AUTH_CHANGE_EVENT, syncFromStorage);
    };
  }, []);

  useEffect(() => {
    if (isLoading) return;
    if (!user && !isPublicRoute) {
      const nextQuery = pathname && pathname !== "/" ? `?next=${encodeURIComponent(pathname)}` : "";
      router.replace(`/login${nextQuery}`);
    } else if (user && isAuthOnlyRoute) {
      router.replace(user.role === "admin" ? "/admin" : "/personas");
    }
  }, [isAuthOnlyRoute, isLoading, isPublicRoute, pathname, router, user]);

  const login = useCallback(async (payload: LoginPayload): Promise<UserRead> => {
    const res = await loginUser(payload);
    saveStoredAuth({ access_token: res.access_token, user: res.user });
    setUser(res.user);
    setToken(res.access_token);
    return res.user;
  }, []);

  const register = useCallback(async (payload: RegisterPayload): Promise<UserRead> => {
    const res = await registerUser(payload);
    return res.user;
  }, []);

  const logout = useCallback(() => {
    clearStoredAuth();
    setUser(null);
    setToken(null);
    router.replace("/login");
  }, [router]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      isLoading,
      login,
      register,
      logout,
    }),
    [isLoading, login, logout, register, token, user],
  );

  const shouldGate = !isPublicRoute && (isLoading || !user);

  return (
    <AuthContext.Provider value={value}>
      {shouldGate ? (
        <div className="flex min-h-screen items-center justify-center bg-[#FAF9F6] text-sm text-slate-500 dark:bg-[#0E1116] dark:text-slate-400">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#0F5146] dark:border-slate-700 dark:text-slate-300" />
          <span>Đang kiểm tra phiên đăng nhập...</span>
        </div>
      ) : (
        children
      )}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth phải được sử dụng bên trong AuthProvider.");
  }
  return ctx;
}
