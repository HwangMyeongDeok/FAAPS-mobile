import axios, { type AxiosRequestConfig, type Method } from "axios";
import { config } from "@/config/api";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly body?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function isNotFoundError(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}

export interface RequestOptions<TBody> {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: TBody;
  signal?: AbortSignal;
  headers?: Record<string, string>;
  timeoutMs?: number;
  skipCsrf?: boolean;
  skipRefresh?: boolean;
  response?: "json" | "binary";
}

export interface CsrfToken {
  headerName: string;
  token: string;
}

const baseURL = config.apiBaseUrl.replace(/\/+$/, "");
const client = axios.create({ baseURL, withCredentials: true, timeout: config.requestTimeoutMs });
const safeMethods = new Set(["GET", "HEAD"]);
let csrfToken: CsrfToken | null = null;
let csrfPromise: Promise<CsrfToken> | null = null;
let refreshPromise: Promise<boolean> | null = null;

export async function getCsrfToken(force = false): Promise<CsrfToken> {
  if (csrfToken && !force) return csrfToken;
  if (csrfPromise && !force) return csrfPromise;
  csrfPromise = (async () => {
    const { data } = await client.get<CsrfToken>("/api/auth/csrf", { headers: { Accept: "application/json" } });
    csrfToken = data;
    return data;
  })();
  try {
    return await csrfPromise;
  } finally {
    csrfPromise = null;
  }
}

export function clearCsrfToken(): void {
  csrfToken = null;
}

function errorMessage(status: number, body: unknown, fallback: string): string {
  if (body && typeof body === "object") {
    const record = body as Record<string, unknown>;
    const candidate = record.message ?? record.error ?? record.detail ?? record.title;
    if (typeof candidate === "string" && candidate.trim()) return candidate;
  }
  return fallback;
}

function toApiError(error: unknown, method: string, path: string): ApiError {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status ?? 0;
    const body = error.response?.data;
    return new ApiError(status, errorMessage(status, body, error.message || `${method} ${path} failed`), body);
  }
  return new ApiError(0, error instanceof Error ? error.message : `${method} ${path} failed`);
}

async function send<TResponse>(path: string, opts: RequestOptions<unknown>): Promise<TResponse> {
  const { method = "GET", body, signal, headers = {}, timeoutMs = config.requestTimeoutMs,
    skipCsrf = false, response = "json" } = opts;
  const requestHeaders: Record<string, string> = { Accept: "application/json", ...headers };
  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
  if (!isFormData && body !== undefined && body !== null && !requestHeaders["Content-Type"] && !requestHeaders["content-type"]) {
    requestHeaders["Content-Type"] = "application/json";
  }
  if (isFormData) {
    delete requestHeaders["Content-Type"];
    delete requestHeaders["content-type"];
  }
  if (!skipCsrf && !safeMethods.has(method)) {
    try {
      const csrf = await getCsrfToken();
      requestHeaders[csrf.headerName] = csrf.token;
    } catch {
      // The request will surface the backend's authentication/CSRF error.
    }
  }

  const requestConfig: AxiosRequestConfig = {
    url: path,
    method: method as Method,
    data: body,
    headers: requestHeaders,
    timeout: timeoutMs,
    signal,
    withCredentials: true,
    responseType: response === "binary" ? "blob" : "json",
    // Preserve explicitly fetched XSRF values; Axios otherwise may replace them from document.cookie.
    withXSRFToken: (cfg) => cfg.headers?.has?.("X-XSRF-TOKEN") ? false : undefined,
  };
  try {
    const result = await client.request<TResponse>(requestConfig);
    return result.status === 204 ? undefined as TResponse : result.data;
  } catch (error) {
    throw toApiError(error, method, path);
  }
}

export function refreshSession(): Promise<boolean> {
  refreshPromise ??= (async () => {
    try {
      const csrf = await getCsrfToken(true);
      await client.post("/api/auth/refresh", null, { headers: { [csrf.headerName]: csrf.token, Accept: "application/json" } });
      await getCsrfToken(true).catch(() => undefined);
      return true;
    } catch {
      clearCsrfToken();
      return false;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

export async function request<TResponse, TBody = unknown>(
  path: string,
  opts: RequestOptions<TBody> = {},
): Promise<TResponse> {
  try {
    return await send<TResponse>(path, opts as RequestOptions<unknown>);
  } catch (error) {
    const isAuthError = error instanceof ApiError && (error.status === 401 || error.status === 403) && !opts.skipRefresh;
    if (!isAuthError) throw error;
    if (!(await refreshSession())) throw error;
    if (!safeMethods.has(opts.method ?? "GET")) await getCsrfToken(true).catch(() => undefined);
    return send<TResponse>(path, { ...(opts as RequestOptions<unknown>), skipRefresh: true });
  }
}

export const http = {
  get: <T>(path: string, opts: Omit<RequestOptions<never>, "method" | "body"> = {}) =>
    request<T>(path, { ...opts, method: "GET" }),
  post: <T, TBody = unknown>(path: string, body?: TBody, opts: Omit<RequestOptions<TBody>, "method" | "body"> = {}) =>
    request<T, TBody>(path, { ...opts, method: "POST", body }),
  put: <T, TBody = unknown>(path: string, body?: TBody, opts: Omit<RequestOptions<TBody>, "method" | "body"> = {}) =>
    request<T, TBody>(path, { ...opts, method: "PUT", body }),
  patch: <T, TBody = unknown>(path: string, body?: TBody, opts: Omit<RequestOptions<TBody>, "method" | "body"> = {}) =>
    request<T, TBody>(path, { ...opts, method: "PATCH", body }),
  delete: <T>(path: string, opts: Omit<RequestOptions<never>, "method" | "body"> = {}) =>
    request<T>(path, { ...opts, method: "DELETE" }),
};
