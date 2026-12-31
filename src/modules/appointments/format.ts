/**
 * Appointments module — date helpers and constants.
 *
 * Everything date-related now delegates to `src/lib/date.ts` so the whole
 * app renders timestamps in Asia/Ho_Chi_Minh (UTC+7). Only the appointment
 * specific helpers stay here.
 */
import {
  MONTH_SHORT,
  WEEKDAY_SHORT,
  formatColumnDay as sharedColumnDay,
  formatLongDay as sharedLongDay,
  formatTime as sharedTime,
  fromDateKey,
  monthCells as sharedMonthCells,
  toDateKey,
} from "@/lib/date";

import { BRAND_INK, BRAND_TINT } from "@/theme/colors";

/** Brand text/tint tokens (re-exported so this module stays the one import). */
export const ORANGE = BRAND_INK;
export const ORANGE_DEEP = BRAND_INK;
export const ORANGE_TINT = BRAND_TINT;

export const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

export const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export const QUICK_REASONS = [
  "Study plan advice",
  "Choosing a specialization",
  "Registering for next semester",
  "Improving my GPA / retaking a course",
  "Internship & career direction",
];

export const CANCEL_REASONS = [
  "Unexpected class conflict",
  "Already discussed over messages",
  "I want a different time slot",
  "Personal reason",
];

export const CONSULTATION_MODE_LABEL: Record<string, string> = {
  CHAT: "Chat",
  MEET: "Google Meet",
  OFFLINE: "In person",
};

/** "2026-10-25" key in Vietnam time. */
export function toISODate(d: Date): string {
  return toDateKey(d);
}

/** Parses "yyyy-MM-dd" into a Date at Vietnam midnight. */
export function parseISO(s: string): Date {
  return fromDateKey(s);
}

/** "Thursday, December 10, 2026" */
export function longDate(dateStr: string): string {
  return sharedLongDay(dateStr);
}

export function shortDate(dateStr: string): { day: string; mon: string; dow: string } {
  const key = toDateKey(dateStr);
  const [y, month, day] = key.split("-").map(Number);
  const weekday = new Date(Date.UTC(y ?? 1970, (month ?? 1) - 1, day ?? 1)).getUTCDay();
  return {
    day: String(day ?? "").padStart(2, "0"),
    mon: MONTH_SHORT[(month ?? 1) - 1] ?? "",
    dow: WEEKDAY_SHORT[weekday] ?? "",
  };
}

/** Extract the time part of an ISO local date-time ("2026-11-12T09:00:00"). */
export function timeOf(iso: string): string {
  return sharedTime(iso);
}

/**
 * "HH:mm" read straight from the backend text.
 *
 * Appointment timestamps are Vietnam wall-clock strings without a zone
 * (`2026-11-12T09:00:00`). `timeOf` converts them through the device clock
 * first, which shifts them on a device outside UTC+7. Slots are shown and
 * sent back exactly as the advisor published them, so their text is what the
 * student must see.
 */
export function wallClockTime(iso: string | null | undefined): string {
  const match = /T(\d{2}):(\d{2})/.exec(iso ?? "");
  if (match) return `${match[1]}:${match[2]}`;
  return sharedTime(iso ?? "");
}


/** Extract the date part of an ISO local date-time. */
export function dateOf(iso: string): string {
  return iso.split("T")[0];
}

export function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(-2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
}

/** 42 calendar cells for the month containing `cursor` — the week starts on Monday. */
export function monthCells(cursor: Date): Date[] {
  return sharedMonthCells(cursor);
}

/** "Mon, Oct 25" */
export function columnDay(d: Date): string {
  return sharedColumnDay(d);
}
