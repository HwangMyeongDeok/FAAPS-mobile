/**
 * Appointment status vocabulary, ported from faaps-fe `AppointmentBits.tsx`.
 *
 * Brand = upcoming/active advising, success = completed, warning =
 * pending/ending/awaiting, danger = rejected/no-show, neutral = closed or
 * expired. An ACCEPTED appointment is time-aware: it reads "Starting soon",
 * "Advising", "Ending soon" or "Needs review" depending on the clock.
 *
 * Unknown statuses (a newer backend, a typo) fall back to a neutral badge with
 * the raw status as the label, so the list never crashes.
 *
 * The badge itself is `components/StatusBadge.tsx`; this file stays pure so it
 * can be unit-tested.
 */
import type { BadgeTone } from "@/components/ui/AppBadge";
import { parseServerDate } from "@/lib/date";

const STARTING_SOON_MS = 15 * 60 * 1000;
const ENDING_SOON_MS = 5 * 60 * 1000;

/** Every status the backend writes on `advising_sessions`. */
export const BOOKING_STATUSES = [
  "PENDING",
  "ACCEPTED",
  "EXPIRED",
  "AWAITING_REPORT",
  "REJECTED",
  "CANCELLED",
  "COMPLETED",
  "NO_SHOW",
  "RESOLVED",
] as const;

export type BookingStatus = (typeof BOOKING_STATUSES)[number];

/** Web `STATUS_TONES`, mapped onto the mobile badge tones. */
const STATUS_TONES: Record<string, BadgeTone> = {
  PENDING: "warning",
  ACCEPTED: "primary",
  EXPIRED: "neutral",
  AWAITING_REPORT: "warning",
  REJECTED: "danger",
  CANCELLED: "neutral",
  COMPLETED: "success",
  NO_SHOW: "danger",
};

export const BOOKING_STATUS_LABEL: Record<string, string> = {
  PENDING: "Pending",
  ACCEPTED: "Coming soon",
  EXPIRED: "Expired",
  AWAITING_REPORT: "Awaiting report",
  REJECTED: "Rejected",
  CANCELLED: "Cancelled",
  COMPLETED: "Completed",
  NO_SHOW: "No-show",
};

/** "SCHEDULED" is an older row value for an accepted session. */
const STATUS_ALIASES: Record<string, string> = { SCHEDULED: "ACCEPTED", IN_PROGRESS: "ACCEPTED" };

export function normalizeStatus(status: string | null | undefined): string {
  const raw = (status ?? "").toUpperCase();
  return STATUS_ALIASES[raw] ?? raw;
}

export function statusToneOf(status: string | null | undefined): BadgeTone {
  return STATUS_TONES[normalizeStatus(status)] ?? "neutral";
}

export function statusLabelOf(status: string | null | undefined): string {
  const key = normalizeStatus(status);
  return BOOKING_STATUS_LABEL[key] ?? (key ? key.replace(/_/g, " ") : "Unknown");
}

export interface AcceptedDisplay {
  label: string;
  tone: BadgeTone;
  /** Shows a pulsing dot while the session is live. */
  live?: boolean;
}

export function resolveAcceptedDisplay(
  startTime?: string | null,
  endTime?: string | null,
  nowMs: number = Date.now(),
): AcceptedDisplay {
  if (!startTime) return { label: BOOKING_STATUS_LABEL.ACCEPTED, tone: "primary" };
  const startMs = parseServerDate(startTime)?.getTime() ?? Number.NaN;
  if (Number.isNaN(startMs)) return { label: BOOKING_STATUS_LABEL.ACCEPTED, tone: "primary" };
  const endMs = endTime ? (parseServerDate(endTime)?.getTime() ?? Number.NaN) : Number.NaN;

  if (!Number.isNaN(endMs) && nowMs > endMs) return { label: "Needs review", tone: "warning" };
  if (nowMs >= startMs) {
    if (!Number.isNaN(endMs) && endMs - nowMs <= ENDING_SOON_MS) {
      return { label: "Ending soon", tone: "warning" };
    }
    return { label: "Advising", tone: "primary", live: true };
  }
  if (startMs - nowMs <= STARTING_SOON_MS) return { label: "Starting soon", tone: "primary" };
  return { label: BOOKING_STATUS_LABEL.ACCEPTED, tone: "primary" };
}

/** Consultation format label, ported from web `getConsultationFormat`. */
export function consultationFormat(mode?: string | null): string {
  switch ((mode ?? "").toUpperCase()) {
    case "OFFLINE":
      return "In person";
    case "MEET":
      return "Google Meet";
    case "CHAT":
      return "Chat";
    default:
      return "—";
  }
}

/** Time range + duration of an appointment, shown on the cards. */
export function formatAppointmentTime(
  startTime: string,
  endTime: string,
): { timeRange: string; minutes: number | null } {
  const start = parseServerDate(startTime);
  const end = parseServerDate(endTime);
  const minutes = start && end ? Math.round((end.getTime() - start.getTime()) / 60_000) : null;
  return {
    timeRange: `${wallClock(startTime)} – ${wallClock(endTime)}`,
    minutes: minutes && minutes > 0 ? minutes : null,
  };
}

/**
 * "HH:mm" straight from the backend text.
 *
 * Appointment timestamps are Vietnam wall-clock strings without a zone; going
 * through the device clock would shift them on a device outside UTC+7.
 */
export function wallClock(iso: string | null | undefined): string {
  const match = /T(\d{2}):(\d{2})/.exec(iso ?? "");
  if (match) return `${match[1]}:${match[2]}`;
  return "—";
}

/** True while an appointment is still open (PENDING/ACCEPTED) and not finished. */
export function isUpcoming(item: { status: string; endTime: string }, nowMs: number): boolean {
  const key = normalizeStatus(item.status);
  if (key !== "PENDING" && key !== "ACCEPTED") return false;
  const end = parseServerDate(item.endTime)?.getTime() ?? 0;
  return end >= nowMs;
}

/** Splits like web: open appointments first (soonest first), then history (newest first). */
export function splitAppointments<T extends { status: string; startTime: string; endTime: string }>(
  items: T[],
  nowMs: number,
): { upcoming: T[]; history: T[] } {
  const upcoming: T[] = [];
  const history: T[] = [];
  for (const item of items) {
    if (isUpcoming(item, nowMs)) upcoming.push(item);
    else history.push(item);
  }
  upcoming.sort((a, b) => a.startTime.localeCompare(b.startTime));
  history.sort((a, b) => b.startTime.localeCompare(a.startTime));
  return { upcoming, history };
}
