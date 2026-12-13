/**
 * Mirrors the backend AppointmentChangeWindow: students cannot cancel or
 * reschedule close to the start or during it.
 *
 * Ported from faaps-fe `src/modules/appointment/utils/changeWindow.ts`. One
 * difference: web parses the start with `new Date(startIso)`, which reads a
 * zone-less string in the *device* timezone while the backend compares in
 * server (Vietnam) time. `parseServerDate` treats a zone-less timestamp as
 * Vietnam wall-clock time, so the lock here agrees with the server on a device
 * set to any timezone.
 */
import { parseServerDate } from "@/lib/date";

/** Must match AppointmentChangeWindow.MIN_LEAD_MINUTES on the backend (also the minimum booking lead time). */
export const STUDENT_CHANGE_LEAD_MINUTES = 30;

export type StudentChangeLock = "none" | "starting-soon" | "in-session";

export function studentChangeLock(startIso: string, nowMs: number): StudentChangeLock {
  const parsed = parseServerDate(startIso);
  if (!parsed) return "in-session";
  const startMs = parsed.getTime();
  if (nowMs >= startMs) return "in-session";
  return startMs - nowMs <= STUDENT_CHANGE_LEAD_MINUTES * 60_000 ? "starting-soon" : "none";
}

/** Mirrors AppointmentChangeWindow.STUDENT_CANCELLABLE_STATUS: once accepted, only the advisor can cancel. */
export function studentMayCancel(status: string | null | undefined): boolean {
  return status === "PENDING";
}

/** True when the student may still move the appointment (PENDING and outside the lead window). */
export function studentMayReschedule(status: string | null | undefined, startIso: string, nowMs: number): boolean {
  return studentMayCancel(status) && studentChangeLock(startIso, nowMs) === "none";
}

/** Sentence shown next to the lock icon. */
export const CHANGE_LOCK_REASON =
  "Appointments can't be cancelled or rescheduled within 30 minutes of the start or during the session.";

export const CHANGE_LOCK_LABEL: Record<Exclude<StudentChangeLock, "none">, string> = {
  "starting-soon": "Starts soon, changes locked",
  "in-session": "In session, changes locked",
};
