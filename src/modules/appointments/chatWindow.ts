import { formatDate, formatTime, parseServerDate } from "@/lib/date";

export const CHAT_ENABLE_BEFORE_MS = 5 * 60_000;
export const CHAT_ENABLE_AFTER_MS = 15 * 60_000;

export const CLOSED_CHAT_STATUSES = new Set([
  "COMPLETED",
  "NO_SHOW",
  "CANCELLED",
  "REJECTED",
  "EXPIRED",
]);

export interface ChatWindowState {
  enabled: boolean;
  readOnly: boolean;
  reason: string | null;
}

/**
 * Ported from faaps-fe `utils/chatWindow.ts`, with one mobile correction:
 * appointment `startTime`/`endTime` are zone-less Vietnam wall-clock strings,
 * so they must go through `parseServerDate` (web's `new Date()` reads them in
 * the device timezone and would disagree with the backend off UTC+7).
 */
export function getChatWindowState(
  appointment: { status: string; startTime: string; endTime: string },
  nowMs: number,
): ChatWindowState {
  const status = String(appointment.status);
  if (CLOSED_CHAT_STATUSES.has(status)) {
    return { enabled: false, readOnly: true, reason: "This appointment chat is read-only." };
  }
  if (status === "PENDING") {
    return {
      enabled: false,
      readOnly: false,
      reason: "Waiting for advisor confirmation. Chat unlocks 5 minutes before the session starts.",
    };
  }
  const startMs = parseServerDate(appointment.startTime)?.getTime();
  const endMs = parseServerDate(appointment.endTime)?.getTime();
  if (startMs == null || endMs == null || Number.isNaN(startMs) || Number.isNaN(endMs)) {
    return { enabled: false, readOnly: false, reason: "Chat is currently unavailable." };
  }
  const openMs = startMs - CHAT_ENABLE_BEFORE_MS;
  const closeMs = endMs + CHAT_ENABLE_AFTER_MS;
  if (nowMs < openMs) {
    return {
      enabled: false,
      readOnly: false,
      reason: `Chat unlocks 5 minutes before ${formatDate(appointment.startTime)} at ${formatTime(appointment.startTime)}.`,
    };
  }
  if (nowMs > closeMs) {
    return {
      enabled: false,
      readOnly: false,
      reason: "Chat closed 15 minutes after the session ended.",
    };
  }
  return { enabled: true, readOnly: false, reason: null };
}

/** Student rating eligibility, mirroring BE `AppointmentFeedbackService.rate` + web `ActiveSessionPane`. */
export function getRatingWindowState(
  appointment: { status: string; startTime: string; endTime: string },
  nowMs: number,
): { unlocked: boolean; expired: boolean } {
  const endMs = parseServerDate(appointment.endTime)?.getTime() ?? Number.NaN;
  const expired = !Number.isNaN(endMs) && nowMs > endMs + 7 * 86_400_000;
  const startMs = parseServerDate(appointment.startTime)?.getTime() ?? Number.NaN;
  const hasStarted = !Number.isNaN(startMs) && nowMs >= startMs;
  const unlocked =
    ["AWAITING_REPORT", "COMPLETED", "RESOLVED"].includes(appointment.status) ||
    (appointment.status === "ACCEPTED" && hasStarted);
  return { unlocked, expired };
}
