import { create, isAxiosError, isCancel, type AxiosRequestConfig, type Method } from "axios";

import { config } from "@/config/api";

/**
 * One error type for every failed request.
 *
 * `kind` lets the UI tell apart:
 *   · "http"    → the server answered with a status code
 *   · "offline" → the request is known to be offline
 *   · "network" → no response arrived; host reachability is unknown
 *   · "timeout" → the request took too long
 */
export type ApiErrorKind = "http" | "offline" | "network" | "timeout";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly body?: unknown,
    public readonly code?: string,
    public readonly kind: ApiErrorKind = "http",
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function isNotFoundError(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}

export function isOfflineError(error: unknown): boolean {
  return error instanceof ApiError && error.kind === "offline";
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
const client = create({ baseURL, withCredentials: true, timeout: config.requestTimeoutMs });
const safeMethods = new Set(["GET", "HEAD"]);

let csrfToken: CsrfToken | null = null;
let csrfPromise: Promise<CsrfToken> | null = null;
let refreshPromise: Promise<boolean> | null = null;

/**
 * Global error observer, registered once by the root layout.
 * It mirrors the web client's `handleApiError` interceptor: shared code
 * reports failures without depending on the UI layer.
 */
type ApiErrorListener = (error: ApiError, path: string) => void;
let apiErrorListener: ApiErrorListener | null = null;

export function setApiErrorListener(listener: ApiErrorListener | null): void {
  apiErrorListener = listener;
}

function reportApiError(error: ApiError, path: string): void {
  try {
    apiErrorListener?.(error, path);
  } catch {
    /* a failing listener must never mask the original error */
  }
}

/**
 * Called when the refresh attempt failed: the session is gone for good.
 * The root layout subscribes to this to send the user back to sign-in with
 * a "session expired" message (never in a loop).
 */
type SessionExpiredListener = () => void;
const sessionExpiredListeners = new Set<SessionExpiredListener>();

export function onSessionExpired(listener: SessionExpiredListener): () => void {
  sessionExpiredListeners.add(listener);
  return () => sessionExpiredListeners.delete(listener);
}

function notifySessionExpired(): void {
  for (const listener of sessionExpiredListeners) listener();
}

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

function errorCode(body: unknown): string | undefined {
  if (body && typeof body === "object") {
    const code = (body as Record<string, unknown>).code;
    if (typeof code === "string" && code.trim()) return code;
  }
  return undefined;
}

/** Turns an axios failure into an ApiError, keeping host reachability distinct from internet access. */
function toApiError(error: unknown, method: string, path: string, requestUrl: string): ApiError {
  if (isAxiosError(error)) {
    const status = error.response?.status ?? 0;
    const body = error.response?.data;

    if (status === 0) {
      const timedOut =
        error.code === "ECONNABORTED" ||
        error.code === "ETIMEDOUT" ||
        /timeout/i.test(error.message ?? "");
      if (timedOut) {
        return new ApiError(
          0,
          `The request to ${requestUrl} timed out. Please check that the server is reachable and try again.`,
          undefined,
          "TIMEOUT",
          "timeout",
        );
      }
      const detail = [error.code, error.message].filter(Boolean).join(": ");
      return new ApiError(
        0,
        `Cannot reach the server at ${requestUrl}${detail ? ` (${detail})` : ""}. Check the server and network, then try again.`,
        body,
        error.code ?? "NETWORK",
        "network",
      );
    }

    return new ApiError(
      status,
      errorMessage(status, body, error.message || `${method} ${path} failed`),
      body,
      errorCode(body),
    );
  }
  return new ApiError(0, error instanceof Error ? error.message : `${method} ${path} failed`);
}

/**
 * Paths that must never trigger the refresh interceptor.
 *
 * `/auth/me` and `/auth/refresh` are the bootstrap calls themselves: a 401
 * there means "not signed in", and refreshing in response would recurse
 * (refresh → 401 → refresh …).
 */
const NO_REFRESH_PATHS = ["/api/auth/me", "/api/auth/refresh"];

function isNoRefreshPath(path: string): boolean {
  const clean = path.split("?")[0];
  return NO_REFRESH_PATHS.some((p) => clean === p);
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
  const requestUrl = client.getUri(requestConfig);
  if (__DEV__ && method === "POST" && path === "/api/auth/login") {
    console.info("[http] Login request URL:", requestUrl);
  }
  try {
    const result = await client.request<TResponse>(requestConfig);
    if (result.status === 204) return undefined as TResponse;
    // Spring answers a null result with 200 and an empty body, which axios
    // hands over as "". Callers test for null, so give them null.
    return (response === "json" && (result.data as unknown) === "" ? null : result.data) as TResponse;
  } catch (error) {
    // A cancelled request (AbortSignal) is not a failure: the caller asked for
    // it and checks for it itself. Keep the original error so its code
    // (CANCELED) survives instead of becoming a fake "network" error.
    if (isCancel(error)) throw error;
    if (__DEV__ && isAxiosError(error) && !error.response) {
      const errno =
        error && typeof error === "object" && "errno" in error ? error.errno : undefined;
      console.error("[http] Request failed before receiving a response", {
        method,
        code: error.code,
        message: error.message,
        errno,
        config: {
          url: error.config?.url,
          baseURL: error.config?.baseURL,
        },
        requestUrl,
      });
    }
    throw toApiError(error, method, path, requestUrl);
  }
}

/**
 * Renews the session cookie from the refresh cookie.
 *
 * Single-flight: the refresh token rotates on every use, so two parallel
 * calls would invalidate each other. Concurrent 401s therefore await the
 * same promise.
 */
export function refreshSession(): Promise<boolean> {
  refreshPromise ??= (async () => {
    try {
      const csrf = await getCsrfToken(true);
      await client.post("/api/auth/refresh", null, {
        headers: { [csrf.headerName]: csrf.token, Accept: "application/json" },
      });
      // The CSRF token belongs to the old session; fetch the new one.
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
    const fail = (err: unknown): never => {
      if (err instanceof ApiError) reportApiError(err, path);
      throw err;
    };

    if (!(error instanceof ApiError) || opts.skipRefresh || isNoRefreshPath(path)) return fail(error);

    const isWrite = !safeMethods.has(opts.method ?? "GET");

    // 401 → the session cookie expired: refresh once, then replay once.
    if (error.status === 401) {
      if (!(await refreshSession())) {
        notifySessionExpired();
        return fail(error);
      }
      try {
        return await send<TResponse>(path, { ...(opts as RequestOptions<unknown>), skipRefresh: true });
      } catch (retryError) {
        return fail(retryError);
      }
    }

    // 403 on a write → almost always a stale CSRF token (another request or
    // session rotated it). Only retry when the body carries no business
    // code: ACCESS_DENIED / ACCOUNT_INACTIVE would fail again identically.
    if (error.status === 403 && isWrite && !error.code) {
      try {
        const csrf = await getCsrfToken(true);
        return await send<TResponse>(path, {
          ...(opts as RequestOptions<unknown>),
          headers: { ...(opts.headers ?? {}), [csrf.headerName]: csrf.token },
          skipRefresh: true,
        });
      } catch (retryError) {
        return fail(retryError);
      }
    }

    return fail(error);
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
