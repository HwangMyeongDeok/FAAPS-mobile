/**
 * What a student may do in one appointment at a given moment.
 *
 * Same rules as web `chatWindow.ts` / `ActiveSessionPane.tsx`, and the same
 * windows the backend enforces (`AppointmentChatService`,
 * `AppointmentFeedbackService.rate`).
 */
import { formatLongDay, parseServerDate } from "@/lib/date";
import type { BookedAppointment } from "@/types";
import { wallClockTime } from "./format";

type Session = Pick<BookedAppointment, "status" | "startTime" | "endTime">;

const MINUTE = 60_000;
/** The chat takes messages from 5 minutes before the start… */
export const CHAT_OPENS_BEFORE_MS = 5 * MINUTE;
/** …until 15 minutes after the end. */
export const CHAT_CLOSES_AFTER_MS = 15 * MINUTE;
const RATING_DAYS_MS = 7 * 24 * 60 * MINUTE;

const CLOSED = new Set(["COMPLETED", "NO_SHOW", "CANCELLED", "REJECTED", "EXPIRED"]);

const startOf = (s: Session) => parseServerDate(s.startTime)?.getTime() ?? NaN;
const endOf = (s: Session) => parseServerDate(s.endTime)?.getTime() ?? NaN;

/** Whether the student can write, and the sentence shown when they cannot. */
export function chatWindow(session: Session, now: number): { open: boolean; reason: string | null } {
  if (CLOSED.has(session.status)) return { open: false, reason: "This session is closed. The chat is read-only." };
  if (session.status === "PENDING") {
    return {
      open: false,
      reason: "Waiting for your advisor to confirm. The chat opens 5 minutes before the session starts.",
    };
  }
  if (now < startOf(session) - CHAT_OPENS_BEFORE_MS) {
    return {
      open: false,
      reason: `The chat opens 5 minutes before ${wallClockTime(session.startTime)} on ${formatLongDay(session.startTime)}.`,
    };
  }
  if (now > endOf(session) + CHAT_CLOSES_AFTER_MS) {
    return { open: false, reason: "The chat closed 15 minutes after the session ended." };
  }
  return { open: true, reason: null };
}

const JOIN_OPENS_BEFORE_MS = 15 * MINUTE;
const JOIN_CLOSES_AFTER_MS = 15 * MINUTE;

/** Whether the student may enter the Google Meet room, and the sentence shown when they cannot. Same as web. */
export function meetJoinState(session: Session, now: number): { open: boolean; note: string | null } {
  if (session.status === "PENDING") return { open: false, note: "You can join once your advisor confirms this booking." };
  if (session.status === "IN_PROGRESS") return { open: true, note: null };
  if (session.status !== "ACCEPTED" && session.status !== "SCHEDULED") return { open: false, note: "This session is closed." };
  if (now < startOf(session) - JOIN_OPENS_BEFORE_MS) {
    return {
      open: false,
      note: `Join opens 15 minutes before ${wallClockTime(session.startTime)} on ${formatLongDay(session.startTime)}.`,
    };
  }
  if (now > endOf(session) + JOIN_CLOSES_AFTER_MS) return { open: false, note: "This session has ended." };
  return { open: true, note: null };
}

/** `AppointmentChangeWindow.MIN_LEAD_MINUTES`: later than this, only the advisor can change the session. */
const CHANGE_LEAD_MS = 30 * MINUTE;

/** Whether the student may still cancel the request or move it to another time. */
export function canChange(session: Pick<BookedAppointment, "status" | "startTime">, now: number): boolean {
  return session.status === "PENDING" && (parseServerDate(session.startTime)?.getTime() ?? NaN) - now > CHANGE_LEAD_MS;
}

/** True once the session has something to look back on: report and rating. */
export function feedbackOpen(session: Session, now: number): boolean {
  if (session.status === "AWAITING_REPORT" || session.status === "COMPLETED") return true;
  return session.status === "ACCEPTED" && now >= startOf(session);
}

/** A rating is accepted for seven days after the end. */
export function canRate(session: Session, now: number): boolean {
  return feedbackOpen(session, now) && now <= endOf(session) + RATING_DAYS_MS;
}

/** Only web links from the advisor may leave the app. */
export function meetingUrl(link: string | null | undefined): string | null {
  const url = (link ?? "").trim();
  return /^https?:\/\/\S+$/i.test(url) ? url : null;
}
