/**
 * Auth-related user notices.
 *
 * Ported from faaps-fe `src/shared/lib/authErrors.ts`. The web version
 * navigates to `/login?error=…`; on mobile the same notice is rendered by
 * the sign-in screen from the auth store (`sessionExpired`), so only the
 * messages are kept here.
 */
import { apiErrorStatus, apiErrorCode } from "./apiError";

export interface LoginNotice {
  title: string;
  message: string;
  tone: "error" | "info";
}

/** Shown after the refresh attempt failed and the user was signed out. */
export const SESSION_EXPIRED_NOTICE: LoginNotice = {
  title: "Your session has ended",
  message: "For your security you were signed out. Please sign in again to continue.",
  tone: "info",
};

/**
 * The generic wrong-credentials notice. Also used when the credentials were
 * correct but the account's role is not one this student-only app supports:
 * the app must not reveal which half was right.
 */
export const INVALID_CREDENTIALS_NOTICE: LoginNotice = {
  title: "Could not sign in",
  message: "Invalid credentials. Please check your email and password.",
  tone: "error",
};

/** Turns a failed sign-in request into text the user can act on. */
export const loginErrorNotice = (error: unknown): LoginNotice => {
  const title = "Could not sign in";
  const status = apiErrorStatus(error);
  const code = apiErrorCode(error);
  const backendMessage =
    error instanceof Error && error.message ? error.message : undefined;

  // Machine codes first: several (inactive, locked, rate-limited) arrive
  // with 403/423/429 and must not fall through to the generic branches.
  if (code === "ACCOUNT_INACTIVE") {
    return {
      title: "Account is not active",
      message: "This account is suspended or inactive. Contact an administrator.",
      tone: "error",
    };
  }
  if (code === "ACCOUNT_LOCKED" || code === "ACCOUNT_LOCKED_TEMPORARILY" || status === 423) {
    return {
      title: "Account locked",
      message: backendMessage ?? "Too many failed attempts. Please try again later or contact an administrator.",
      tone: "error",
    };
  }
  if (code === "RATE_LIMITED" || status === 429) {
    return {
      title,
      message: backendMessage ?? "Too many attempts. Please wait a few minutes and try again.",
      tone: "error",
    };
  }
  if (code === "INVALID_REFRESH_TOKEN") {
    return SESSION_EXPIRED_NOTICE;
  }

  if (status === 0) {
    return {
      title: "Cannot reach the server",
      message: backendMessage ?? "Check your connection and try again.",
      tone: "error",
    };
  }
  if (code === "INVALID_CREDENTIALS" || status === 401) {
    return INVALID_CREDENTIALS_NOTICE;
  }
  if (code === "ACCOUNT_STORAGE_UNAVAILABLE" || status >= 500) {
    return {
      title: "Sign-in is temporarily unavailable",
      message: "The server could not process the request. Please try again shortly.",
      tone: "error",
    };
  }
  if (status === 403) {
    return { title, message: "The request was rejected. Please try again.", tone: "error" };
  }
  if (error instanceof Error && error.message) {
    return { title, message: error.message, tone: "error" };
  }
  return { title, message: "Could not sign in. Please try again.", tone: "error" };
};

/**
 * Notices for the `?error=` codes the backend puts on the Google sign-in
 * redirect. Same wording as the web login page.
 */
const GOOGLE_NOTICES: Record<string, LoginNotice> = {
  "google-sign-in-failed": {
    title: "Google sign-in did not finish",
    message: "Google could not complete the sign-in, or it was cancelled. Please try again.",
    tone: "error",
  },
  "google-email-unverified": {
    title: "Google email not verified",
    message: "Your Google account email is not verified. Verify it with Google, then sign in again.",
    tone: "error",
  },
  "google-account-conflict": {
    title: "Account conflict",
    message:
      "This Google account cannot be linked to your FAAPS account automatically. Contact an administrator to fix the link.",
    tone: "error",
  },
  "account-disabled": {
    title: "Account is not active",
    message: "Your account is suspended or inactive. Contact an administrator to restore access.",
    tone: "error",
  },
  "account-store-unavailable": {
    title: "Sign-in is temporarily unavailable",
    message: "The account service cannot be reached right now. Please try again in a few minutes.",
    tone: "error",
  },
};

export const googleRedirectErrorNotice = (code: string): LoginNotice =>
  GOOGLE_NOTICES[code] ?? GOOGLE_NOTICES["google-sign-in-failed"];

/** A failed `POST /api/auth/mobile/exchange`. */
export const googleExchangeErrorNotice = (error: unknown): LoginNotice => {
  if (apiErrorStatus(error) === 400) {
    return {
      title: "Google sign-in expired",
      message: "The sign-in took too long or was already used. Please try again.",
      tone: "error",
    };
  }
  // An advisor/admin account: there is no password to keep secret here.
  if (apiErrorCode(error) === "INVALID_CREDENTIALS") {
    return {
      title: "Students only",
      message: "The FAAPS app is for students. Use the FAAPS website with this Google account.",
      tone: "error",
    };
  }
  return loginErrorNotice(error);
};
