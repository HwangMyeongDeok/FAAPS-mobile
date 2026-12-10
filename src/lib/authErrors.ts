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

/** Turns a failed sign-in request into text the user can act on. */
export const loginErrorNotice = (error: unknown): LoginNotice => {
  const title = "Could not sign in";
  const status = apiErrorStatus(error);
  const code = apiErrorCode(error);

  if (status === 0) {
    return {
      title: "Cannot reach the server",
      message: "Check your connection and try again.",
      tone: "error",
    };
  }
  if (code === "INVALID_CREDENTIALS" || status === 401) {
    return { title, message: "Invalid email or password.", tone: "error" };
  }
  if (code === "ACCOUNT_INACTIVE") {
    return {
      title: "Account is not active",
      message: "This account is suspended or inactive. Contact an administrator.",
      tone: "error",
    };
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
