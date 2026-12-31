/**
 * Auth service — sign in / sign out / session bootstrap.
 *
 * The backend authenticates with an HTTP session (`JSESSIONID`) plus a
 * refresh cookie. Everything here therefore relies on the platform cookie
 * jar; there is no token to attach to requests.
 */
import { ApiError, clearCsrfToken, http, isOfflineError, refreshSession } from "@/lib/http";
import { Platform } from "react-native";
import type {
  AuthCredentials,
  AuthSession,
  ForgotPasswordResult,
  ResetPasswordResult,
} from "@/types";

/**
 * Sign in with an FPT email address and a password.
 *
 * The backend responds with the `AuthSession` and sets the session cookies.
 */
export async function signIn(credentials: AuthCredentials): Promise<AuthSession> {
  const session = await http.post<AuthSession>("/api/auth/login", {
    email: credentials.email,
    password: credentials.password,
  });
  return session;
}

/**
 * `POST /api/auth/mobile/exchange` — trade the one-time code from the Google
 * sign-in redirect for a session. Same response and cookies as `/auth/login`.
 */
export async function exchangeGoogleCode(code: string, verifier: string): Promise<AuthSession> {
  return http.post<AuthSession>("/api/auth/mobile/exchange", { code, verifier });
}

/**
 * Sign out — invalidates the server session.
 *
 * The backend exposes `POST /api/auth/logout` (Spring Security `logoutUrl`),
 * which invalidates the HTTP session, revokes the refresh token and clears
 * its cookie. It is a state-changing call, so it needs the CSRF token like
 * any other write request.
 *
 * Unlike the previous implementation this does NOT swallow the failure:
 * the caller must know when the server session is still alive. Local state
 * is cleared by the caller either way.
 */
export async function signOut(): Promise<void> {
  try {
    await http.post<void>("/api/auth/logout");
  } catch (error) {
    // A 401 means the session was already gone: logout has succeeded in
    // effect, so it is not an error worth surfacing. Anything else (a real
    // 403 CSRF rejection, a network failure) propagates: the caller must
    // not pretend the server session was closed.
    if (!(error instanceof ApiError) || error.status !== 401) throw error;
  } finally {
    clearCsrfToken();
  }
}

/** The current session, or null when the cookie has expired. */
export async function getCurrentSession(): Promise<AuthSession | null> {
  try {
    return await http.get<AuthSession>("/api/auth/me", { skipRefresh: true });
  } catch {
    return null;
  }
}

/**
 * Restore the session from the refresh cookie after the app was closed.
 * Returns null when the refresh token is gone or expired.
 */
export async function restoreSession(): Promise<AuthSession | null> {
  try {
    return await http.post<AuthSession>("/api/auth/refresh", undefined, {
      skipRefresh: true,
    });
  } catch {
    return null;
  }
}

/**
 * Bootstrap the session in the order the web client uses:
 *
 *   1. `GET /auth/me`   → the session cookie may still be alive
 *   2. on 401 only     → `POST /auth/refresh` (the refresh cookie survives
 *                        app restarts, the session cookie does not)
 *
 * Doing the refresh first would rotate the refresh token on every launch
 * for nothing, and two launches racing would invalidate each other.
 */
export async function bootstrapSession(): Promise<AuthSession | null> {
  const current = await getCurrentSession();
  if (current) return current;
  return restoreSession();
}

export type BootstrapResult =
  | { kind: "authenticated"; session: AuthSession }
  | { kind: "unauthenticated" }
  /** No response from the server (offline / unreachable / 5xx): keep the snapshot. */
  | { kind: "unreachable" };

/**
 * Bootstrap that tells "signed out" apart from "server unreachable", so a
 * cold start without network does not wipe a perfectly good snapshot.
 */
export async function bootstrapSessionDetailed(): Promise<BootstrapResult> {
  try {
    const session = await http.get<AuthSession>("/api/auth/me", { skipRefresh: true });
    return { kind: "authenticated", session };
  } catch (error) {
    if (isOfflineError(error) || (error instanceof ApiError && error.status === 0)) {
      return { kind: "unreachable" };
    }
    if (error instanceof ApiError && error.status >= 500) {
      return { kind: "unreachable" };
    }
    const restored = await restoreSession();
    return restored ? { kind: "authenticated", session: restored } : { kind: "unauthenticated" };
  }
}

/**
 * `POST /api/auth/change-password` — set a new password.
 * For the forced change (default password) the backend accepts the call
 * without the current password; `mustChangePassword` in the session is
 * what allows that server-side.
 */
export async function changePassword(newPassword: string, currentPassword?: string): Promise<void> {
  await http.post<void>("/api/auth/change-password", {
    ...(currentPassword ? { currentPassword } : {}),
    newPassword,
  });
}

export { refreshSession, isOfflineError };

/**
 * `POST /api/auth/forgot-password` — ask the backend to email a reset link.
 *
 * Public endpoint (no session needed). The backend always answers with the
 * same generic message, so a successful call never reveals whether the
 * email exists — the UI must show that message verbatim.
 */
export async function forgotPassword(email: string): Promise<ForgotPasswordResult> {
  return http.post<ForgotPasswordResult>("/api/auth/forgot-password", {
    email: email.trim(),
    // Without this the email links to the web portal instead of opening the app.
    ...(Platform.OS === "web" ? {} : { client: "mobile" }),
  });
}

/**
 * `POST /api/auth/reset-password` — set a new password with a reset token.
 *
 * Public endpoint (no session needed). The token comes from the link the
 * backend emailed; it is single-use and expires after 30 minutes.
 */
export async function resetPassword(
  token: string,
  newPassword: string,
): Promise<ResetPasswordResult> {
  return http.post<ResetPasswordResult>("/api/auth/reset-password", {
    token: token.trim(),
    newPassword,
  });
}

/** `GET /api/auth/reset-password/validate` → whether the emailed token is still usable. */
export async function validateResetToken(token: string): Promise<{ valid: boolean }> {
  return http.get<{ valid: boolean }>(
    `/api/auth/reset-password/validate?token=${encodeURIComponent(token.trim())}`,
  );
}
