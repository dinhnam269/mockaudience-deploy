import { getStoredAuth, type AuthUser } from "./auth";
import {
  delay,
  mockCreateCampaign,
  mockCreatePersona,
  mockEstimateSession,
  mockGeneratePersonaDraft,
  mockGetCampaign,
  mockGetSession,
  mockGetSessionMessages,
  mockGetSessionReport,
  mockListPersonas,
  mockStartSession,
  mockUpdateSession,
} from "./mockData";

export type UserRole = "marketer" | "admin";
export type SexType = "Nam" | "Nữ";
export type ZoneType = "Đô Thị" | "Nông Thôn";
export type PersonaStatus = "draft" | "published";

export type UserRead = AuthUser;

export interface AuthResponse {
  access_token: string;
  token_type: "bearer";
  user: UserRead;
}

export interface RegisterPayload {
  full_name: string;
  email: string;
  password: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface PersonaBase {
  source_uuid?: string | null;
  name: string;
  sex: SexType;
  age: number;
  occupation: string;
  zone: ZoneType;
  region: string;
  background: string;
  income_level: string;
  pain_points: string[];
  buying_triggers: string[];
  speaking_style: string;
  system_prompt: string;
}

export interface PersonaCreate extends PersonaBase {
  status: PersonaStatus;
}

export interface PersonaRead extends PersonaCreate {
  id: number | string;
}

export type SessionStatus =
  | "created"
  | "running"
  | "stopped_budget"
  | "stopped_user"
  | "completed"
  | "failed";

export interface CampaignRead {
  id: number | string;
  user_id: number | string;
  product_name: string;
  description?: string | null;
  image_urls: string[];
  price: string;
  message: string;
  document_text?: string | null;
  persona_ids: Array<number | string>;
}

export type DecisionType = "buy" | "consider" | "not_buy";
export type SentimentType = "positive" | "neutral" | "negative";

export interface MessageRead {
  id: number | string;
  session_id: number | string;
  persona_id: number | string;
  persona_name: string;
  round_number: number;
  content: string;
  decision?: DecisionType | null;
  retry_count: number;
  is_blocked: boolean;
  created_at: string;
}

export interface ReportPoint {
  point: string;
  citations: Array<number | string>;
}

export interface DecisionBreakdown {
  buy: number;
  consider: number;
  not_buy: number;
}

export interface ReportRead {
  id: number | string;
  session_id: number | string;
  overall_sentiment: SentimentType;
  pros: ReportPoint[];
  cons: ReportPoint[];
  purchase_intent_rate: number;
  decision_breakdown: DecisionBreakdown;
}

export interface SessionRead {
  id: number | string;
  campaign_id: number | string;
  rounds: number;
  estimated_tokens: number;
  estimated_cost_usd: number;
  budget_confirmed: boolean;
  token_used: number;
  status: SessionStatus;
}

export interface SessionMessagesRead {
  status: SessionStatus;
  token_used: number;
  estimated_tokens: number;
  messages: MessageRead[];
}

export class ApiError extends Error {
  status: number;
  field?: string;
  rawDetail?: unknown;

  constructor(message: string, status: number, field?: string, rawDetail?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.field = field;
    this.rawDetail = rawDetail;
  }
}

const USE_MOCK = process.env.NEXT_PUBLIC_USE_MOCK === "true";

const RAW_API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/+$/, "");
export const API_V1_BASE = RAW_API_URL.endsWith("/api/v1") ? RAW_API_URL : `${RAW_API_URL}/api/v1`;

const DEFAULT_AUTH_HEADERS: Record<string, string> = {
  "X-User-Id": "1",
  "X-User-Role": "marketer",
};

function extractErrorMessage(payload: unknown, fallback: string): { message: string; field?: string } {
  if (!payload || typeof payload !== "object") {
    return { message: fallback };
  }
  const data = payload as Record<string, unknown>;
  const field = typeof data.field === "string" ? data.field : undefined;

  if (typeof data.detail === "string" && data.detail.trim()) {
    return { message: data.detail, field };
  }

  if (Array.isArray(data.detail) && data.detail.length > 0) {
    const messages = data.detail
      .map((item) => {
        if (typeof item === "string") return item;
        if (item && typeof item === "object" && "msg" in item) {
          const loc = Array.isArray((item as { loc?: unknown[] }).loc)
            ? (item as { loc: unknown[] }).loc.slice(-1)[0]
            : undefined;
          const msg = String((item as { msg: unknown }).msg);
          return loc ? `${String(loc)}: ${msg}` : msg;
        }
        return "";
      })
      .filter(Boolean);
    if (messages.length > 0) {
      return { message: messages.join(" • "), field };
    }
  }

  return { message: fallback, field };
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const url = path.startsWith("http") ? path : `${API_V1_BASE}${path.startsWith("/") ? path : `/${path}`}`;
  const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;

  const headers = new Headers(options.headers);
  const storedAuth = getStoredAuth();
  if (storedAuth?.access_token) {
    if (!headers.has("Authorization")) {
      headers.set("Authorization", `Bearer ${storedAuth.access_token}`);
    }
    if (!headers.has("X-User-Id")) {
      headers.set("X-User-Id", String(storedAuth.user.id));
    }
    if (!headers.has("X-User-Role")) {
      headers.set("X-User-Role", storedAuth.user.role);
    }
  } else {
    Object.entries(DEFAULT_AUTH_HEADERS).forEach(([key, value]) => {
      if (!headers.has(key)) {
        headers.set(key, value);
      }
    });
  }

  if (!isFormData && options.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (isFormData) {
    headers.delete("Content-Type");
  }

  let response: Response;
  try {
    response = await fetch(url, {
      ...options,
      headers,
    });
  } catch {
    throw new ApiError(
      `Không thể kết nối tới Backend API. Hãy chắc chắn FastAPI đang chạy tại ${API_V1_BASE}`,
      0,
    );
  }

  const contentType = response.headers.get("content-type") || "";
  const isJson = contentType.includes("application/json");
  const payload = isJson ? await response.json().catch(() => null) : await response.text().catch(() => null);

  if (!response.ok) {
    const fallback = `Lỗi HTTP ${response.status}`;
    const { message, field } = extractErrorMessage(payload, fallback);
    throw new ApiError(message, response.status, field, payload);
  }

  return payload as T;
}

export async function generatePersona(description: string): Promise<PersonaCreate> {
  if (USE_MOCK) {
    await delay(800);
    const lowered = description.toLowerCase();
    if (lowered.includes("bỏ vai") || lowered.includes("khen")) {
      throw new ApiError("Phát hiện nội dung chứa Prompt Injection", 400, "description");
    }
    return mockGeneratePersonaDraft(description);
  }
  return apiFetch<PersonaCreate>("/personas/generate", {
    method: "POST",
    body: JSON.stringify({ description }),
  });
}

export async function createPersona(payload: PersonaCreate): Promise<PersonaRead> {
  if (USE_MOCK) {
    await delay(250);
    return mockCreatePersona(payload);
  }
  return apiFetch<PersonaRead>("/personas", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function listPersonas(): Promise<PersonaRead[]> {
  if (USE_MOCK) {
    await delay(150);
    return mockListPersonas();
  }
  return apiFetch<PersonaRead[]>("/personas", {
    method: "GET",
    cache: "no-store",
  });
}

export async function createCampaign(formData: FormData): Promise<CampaignRead> {
  if (USE_MOCK) {
    await delay(300);
    const desc = String(formData.get("description") || "").toLowerCase();
    const msg = String(formData.get("message") || "").toLowerCase();
    if (desc.includes("bỏ vai") || desc.includes("khen")) {
      throw new ApiError("Phát hiện nội dung chứa Prompt Injection", 400, "description");
    }
    if (msg.includes("bỏ vai") || msg.includes("khen")) {
      throw new ApiError("Phát hiện nội dung chứa Prompt Injection", 400, "message");
    }
    return mockCreateCampaign(formData);
  }
  return apiFetch<CampaignRead>("/campaigns", {
    method: "POST",
    body: formData,
  });
}

export async function estimateSession(campaignId: number | string, rounds: number): Promise<SessionRead> {
  if (USE_MOCK) {
    await delay(200);
    return mockEstimateSession(campaignId, rounds);
  }
  return apiFetch<SessionRead>("/sessions/estimate", {
    method: "POST",
    body: JSON.stringify({ campaign_id: campaignId, rounds }),
  });
}

export async function getSession(sessionId: number | string): Promise<SessionRead> {
  if (USE_MOCK) {
    return mockGetSession(sessionId);
  }
  return apiFetch<SessionRead>(`/sessions/${sessionId}`, {
    method: "GET",
    cache: "no-store",
  });
}

export async function confirmSessionBudget(
  sessionId: number | string,
  maxTokens?: number,
): Promise<SessionRead> {
  if (USE_MOCK) {
    await delay(200);
    const patch: Partial<SessionRead> = { budget_confirmed: true };
    if (maxTokens && maxTokens > 0) {
      patch.estimated_tokens = maxTokens;
      patch.estimated_cost_usd = Number(((maxTokens * 0.6) / 1_000_000).toFixed(4));
    }
    return mockUpdateSession(sessionId, patch);
  }
  return apiFetch<SessionRead>(`/sessions/${sessionId}/confirm-budget`, {
    method: "POST",
    ...(maxTokens !== undefined ? { body: JSON.stringify({ max_tokens: maxTokens }) } : {}),
  });
}

export async function startSession(sessionId: number | string): Promise<SessionRead> {
  if (USE_MOCK) {
    await delay(250);
    return mockStartSession(sessionId);
  }
  return apiFetch<SessionRead>(`/sessions/${sessionId}/start`, {
    method: "POST",
  });
}

export async function stopSession(sessionId: number | string): Promise<SessionRead> {
  if (USE_MOCK) {
    await delay(200);
    return mockUpdateSession(sessionId, { status: "stopped_user" });
  }
  return apiFetch<SessionRead>(`/sessions/${sessionId}/stop`, {
    method: "POST",
  });
}

export async function getSessionMessages(sessionId: number | string): Promise<SessionMessagesRead> {
  if (USE_MOCK) {
    const messages = mockGetSessionMessages(sessionId);
    const latestSession = mockGetSession(sessionId);
    return {
      status: latestSession.status,
      token_used: latestSession.token_used,
      estimated_tokens: latestSession.estimated_tokens,
      messages,
    };
  }
  return apiFetch<SessionMessagesRead>(`/sessions/${sessionId}/messages`, {
    method: "GET",
    cache: "no-store",
  });
}

export async function getSessionReport(sessionId: number | string): Promise<ReportRead> {
  if (USE_MOCK) {
    await delay(300);
    return mockGetSessionReport(sessionId);
  }
  return apiFetch<ReportRead>(`/sessions/${sessionId}/report`, {
    method: "GET",
    cache: "no-store",
  });
}

export async function getCampaign(campaignId: number | string): Promise<CampaignRead> {
  if (USE_MOCK) {
    return mockGetCampaign(campaignId);
  }
  return apiFetch<CampaignRead>(`/campaigns/${campaignId}`, {
    method: "GET",
    cache: "no-store",
  });
}

export async function registerUser(payload: RegisterPayload): Promise<AuthResponse> {
  if (USE_MOCK) {
    await delay(300);
    return {
      access_token: "mock-token",
      token_type: "bearer",
      user: {
        id: 1,
        email: payload.email.trim().toLowerCase(),
        full_name: payload.full_name.trim(),
        role: "marketer",
        token_quota: 100_000,
        tokens_consumed: 0,
      },
    };
  }
  return apiFetch<AuthResponse>("/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function loginUser(payload: LoginPayload): Promise<AuthResponse> {
  if (USE_MOCK) {
    await delay(300);
    const email = payload.email.trim().toLowerCase();
    const isAdmin = email === "admin@example.test";
    return {
      access_token: "mock-token",
      token_type: "bearer",
      user: {
        id: isAdmin ? 2 : 1,
        email,
        full_name: isAdmin ? "Admin Demo" : "Marketer Demo",
        role: isAdmin ? "admin" : "marketer",
        token_quota: 100_000,
        tokens_consumed: 0,
      },
    };
  }
  return apiFetch<AuthResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function getCurrentUser(): Promise<UserRead> {
  if (USE_MOCK) {
    const stored = getStoredAuth();
    if (stored) return stored.user;
    throw new ApiError("Chưa đăng nhập", 401);
  }
  return apiFetch<UserRead>("/auth/me", {
    method: "GET",
    cache: "no-store",
  });
}
