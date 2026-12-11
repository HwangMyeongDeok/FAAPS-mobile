/**
 * Best-effort readable message from a failed API call.
 *
 * Ported from faaps-fe `src/shared/lib/apiError.ts`, but built on the
 * mobile `ApiError` instead of axios: the backend answers with
 * `{ success, code, message }` (see `common/dto/ApiError`).
 */
import { ApiError, isOfflineError } from "./http";

interface ErrorBody {
  error?: string;
  message?: string;
  code?: string;
  fieldErrors?: Record<string, string>;
}

export const DEFAULT_ERROR_MESSAGE = "Something went wrong. Please try again.";

/** Human message for any thrown error. */
export const apiErrorMessage = (error: unknown, fallback = DEFAULT_ERROR_MESSAGE): string => {
  if (error instanceof ApiError) {
    // The device is offline: never present it as a server failure.
    if (isOfflineError(error)) {
      return error.code === "TIMEOUT"
        ? "The server took too long to respond. Please try again."
        : "No connection. Check your network and try again.";
    }
    const data = error.body as ErrorBody | undefined;
    const fields = data?.fieldErrors ? Object.values(data.fieldErrors).filter(Boolean) : [];
    // "Validation failed" alone says nothing; the field messages do.
    if (fields.length > 0 && (!data?.message || data.message === "Validation failed")) {
      return fields.join(" ");
    }
    return data?.error ?? data?.message ?? error.message ?? fallback;
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
};

/** The machine-readable backend code (`INVALID_CREDENTIALS`, `ACCESS_DENIED`, …). */
export const apiErrorCode = (error: unknown): string | undefined => {
  if (error instanceof ApiError) return error.code;
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" && code.trim() ? code : undefined;
};

/** HTTP status, or 0 when the request never reached the server. */
export const apiErrorStatus = (error: unknown): number =>
  error instanceof ApiError ? error.status : 0;
