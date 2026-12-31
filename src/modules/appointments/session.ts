/**
 * When the student may enter the Google Meet room, and which links may open.
 * Same rules as web `meetJoinState`. Chat and rating windows: `chatWindow.ts`;
 * cancel / reschedule: `changeWindow.ts`.
 */
import { formatLongDay, parseServerDate } from "@/lib/date";
import type { BookedAppointment } from "@/types";
import { wallClockTime } from "./format";

type Session = Pick<BookedAppointment, "status" | "startTime" | "endTime">;

const MINUTE = 60_000;
const startOf = (s: Session) => parseServerDate(s.startTime)?.getTime() ?? NaN;
const endOf = (s: Session) => parseServerDate(s.endTime)?.getTime() ?? NaN;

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

/** Only web links from the advisor may leave the app. */
export function meetingUrl(link: string | null | undefined): string | null {
  const url = (link ?? "").trim();
  return /^https?:\/\/\S+$/i.test(url) ? url : null;
}
