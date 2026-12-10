/**
 * Runtime config resolved from Expo constants + environment variables.
 *
 * The app talks to the real FAAPS backend only. The base URL MUST be
 * provided by the environment:
 *
 *   • `EXPO_PUBLIC_API_BASE_URL` in `.env` / `.env.local` (takes precedence)
 *   • `extra.apiBaseUrl` in app.json (committed fallback)
 *
 * There is deliberately no built-in default any more: a silently guessed
 * host (10.0.2.2 / localhost) hides misconfiguration until every request
 * fails with a network error. When the value is missing the app shows a
 * blocking banner instead (see `isApiBaseUrlConfigured`).
 *
 * ⚠️ A physical device can never reach `localhost` — it points at the phone
 * itself. Use the computer's LAN IP (`ipconfig` → IPv4) instead, which is
 * exactly what `isLoopbackBaseUrl` detects for the banner.
 */
import Constants from "expo-constants";

const extra = (Constants.expoConfig?.extra ?? {}) as Record<string, unknown>;

/**
 * Normalise a base URL so that a trailing `/api` is not duplicated.
 *
 * Every service path in `src/lib/api/*` already starts with `/api`
 * (e.g. `/api/student/profile`) and the HTTP client concatenates
 * base + path. So a base of `http://host:8080/api` would produce
 * `http://host:8080/api/api/student/profile` → 404.
 *
 * Stripping the trailing `/api` makes both of these work:
 *   http://<your-lan-ip>:8080
 *   http://<your-lan-ip>:8080/api
 *
 * The result never ends with a slash.
 */
function normalizeBaseUrl(raw: string): string {
  let url = raw.trim();

  // Drop a trailing slash — `http://host:8080/` → `http://host:8080`.
  url = url.replace(/\/+$/, "");

  // Drop a trailing `/api` segment — the service paths already carry it.
  url = url.replace(/\/api$/i, "");

  return url;
}

/** The raw, un-normalised value from every source, in priority order. */
const rawBaseUrl =
  (process.env.EXPO_PUBLIC_API_BASE_URL as string | undefined)?.trim() ||
  (typeof extra.apiBaseUrl === "string" ? extra.apiBaseUrl.trim() : "");

/**
 * Base URL of the FAAPS backend — normalised, without a trailing slash and
 * without a trailing `/api` (see `normalizeBaseUrl`). Empty when the
 * environment does not configure one.
 */
export const apiBaseUrl = normalizeBaseUrl(rawBaseUrl);

/** False when no base URL was provided: the UI must block until it is set. */
export const isApiBaseUrlConfigured = apiBaseUrl.length > 0;

/**
 * True when the base URL points at a loopback address. On a physical
 * device that means the app cannot reach the backend, so the UI shows a
 * blocking banner instead of failing silently on every request.
 */
export const isLoopbackBaseUrl =
  /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:|\/|$)/i.test(apiBaseUrl);

export const config = {
  /** Base URL of the FAAPS backend ("" when unconfigured). */
  apiBaseUrl,
  /** Request timeout in ms. */
  requestTimeoutMs: 20_000,
  /** Timeout for the long-running AI generation calls. */
  aiTimeoutMs: 120_000,
} as const;
