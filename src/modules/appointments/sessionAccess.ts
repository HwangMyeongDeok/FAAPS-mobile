import { parseServerDate } from "@/lib/date";
import { meetJoinState, meetingUrl } from "./session";

/**
 * When the student may open the consultation room.
 *
 * Backend: chat is only served for CHAT appointments (`requireChat`), and both
 * chat and the meeting link only matter once the advisor accepted. So:
 *   · PENDING            → no room yet (advisor has not confirmed)
 *   · closed statuses    → the room stays as a read-only archive
 *   · ACCEPTED/AWAITING  → open (chat still enforces its own time window)
 */
const CLOSED_STATUSES = new Set(["COMPLETED", "NO_SHOW", "CANCELLED", "REJECTED", "EXPIRED", "RESOLVED"]);

export interface ConsultationAccess {
  /** The room can be opened at all. */
  available: boolean;
  /** One-line reason when it cannot. */
  reason: string | null;
  /** Advisors close the session; the student only watches it become read-only. */
  isClosed: boolean;
  isChat: boolean;
  isMeet: boolean;
  /** Any meeting link/room is worth showing. */
  hasMeeting: boolean;
}

export function consultationAccess(appointment: {
  status: string;
  consultationMode?: string | null;
  meetingLink?: string | null;
  location?: string | null;
  startTime: string;
  endTime: string;
}, nowMs: number): ConsultationAccess {
  const status = String(appointment.status).toUpperCase();
  const mode = (appointment.consultationMode ?? "").toUpperCase();
  const isChat = mode === "CHAT";
  const isMeet = mode === "MEET";
  const isClosed = CLOSED_STATUSES.has(status);
  const isOffline = mode === "OFFLINE";

  if (status === "PENDING") {
    return { available: false, reason: "Waiting for your advisor to confirm this appointment.", isClosed, isChat, isMeet, hasMeeting: false };
  }
  if (isOffline) {
    return { available: false, reason: "This is an in-person session — there is no online room.", isClosed, isChat, isMeet, hasMeeting: false };
  }
  if (!isChat && !isMeet) {
    return { available: false, reason: "The consultation format is not set yet.", isClosed, isChat, isMeet, hasMeeting: false };
  }

  const hasMeeting = isMeet && !!meetingUrl(appointment.meetingLink);
  // Google Meet has its own, wider window than the chat; see `meetJoinState`.
  if (isMeet) return { available: true, reason: meetJoinState(appointment, nowMs).note, isClosed, isChat, isMeet, hasMeeting };

  const startMs = parseServerDate(appointment.startTime)?.getTime() ?? Number.NaN;
  const tooEarly = !Number.isNaN(startMs) && nowMs < startMs - 5 * 60_000;
  return {
    available: true,
    reason: tooEarly && !isClosed ? "Chat opens 5 minutes before the start." : null,
    isClosed, isChat, isMeet, hasMeeting,
  };
}

/** Short label for the list-card quick action. */
export function consultationActionLabel(appointment: {
  status: string;
  consultationMode?: string | null;
  meetingLink?: string | null;
  startTime: string;
  endTime: string;
}, nowMs: number): string | null {
  const access = consultationAccess(appointment, nowMs);
  if (!access.available) return null;
  if (access.isMeet) return access.hasMeeting && !access.reason ? "Join meeting" : null;
  if (access.isClosed) return "View chat";
  return nowMs >= (parseServerDate(appointment.startTime)?.getTime() ?? 0) ? "Open chat" : "Chat room";
}
