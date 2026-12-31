/**
 * Time-window filtering and morning / afternoon / evening classification for appointment slots.
 *
 * Ported from faaps-fe `src/modules/appointment/utils/slotFilter.ts` with one
 * deliberate change: the time-of-day helpers read the "HH:mm" straight from
 * the backend string instead of going through `new Date(iso).getHours()`.
 *
 * The backend sends Vietnam wall-clock times without a zone
 * (`LocalDateTime.format(ISO_LOCAL_DATE_TIME)`), and the device may sit in
 * another timezone. Parsing the text keeps the slot at the time the advisor
 * published, on any device.
 */

import type { AvailableSlot } from "@/types";

export interface TimeWindow {
  /** "HH:mm" or "" for no lower bound */
  from: string;
  /** "HH:mm" or "" for no upper bound */
  to: string;
}

export const EMPTY_TIME_WINDOW: TimeWindow = { from: "", to: "" };

export type SlotPeriod = "morning" | "afternoon" | "evening";

export const SHIFT_ORDER: SlotPeriod[] = ["morning", "afternoon", "evening"];

/**
 * Toggles a shift while guaranteeing the resulting selection is always a non-empty contiguous range
 * (e.g. Morning+Afternoon, Afternoon+Evening, or all 3; never Morning+Evening without Afternoon).
 */
export function toggleContiguousShift(current: SlotPeriod[], clicked: SlotPeriod): SlotPeriod[] {
  const sorted = [...new Set(current)].sort((a, b) => SHIFT_ORDER.indexOf(a) - SHIFT_ORDER.indexOf(b));
  const targetIdx = SHIFT_ORDER.indexOf(clicked);
  if (sorted.length === 0) return [clicked];
  const firstIdx = SHIFT_ORDER.indexOf(sorted[0]);
  const lastIdx = SHIFT_ORDER.indexOf(sorted[sorted.length - 1]);

  if (sorted.includes(clicked)) {
    if (sorted.length === 1) return sorted;
    if (targetIdx === firstIdx || targetIdx === lastIdx) {
      return sorted.filter((s) => s !== clicked);
    }
    return [clicked];
  }

  if (targetIdx === firstIdx - 1 || targetIdx === lastIdx + 1) {
    return [...sorted, clicked].sort((a, b) => SHIFT_ORDER.indexOf(a) - SHIFT_ORDER.indexOf(b));
  }
  return [clicked];
}

export function parseTimeMinutes(hhmm: string): number | null {
  if (!hhmm || !/^\d{2}:\d{2}$/.test(hhmm)) return null;
  const [h, m] = hhmm.split(":").map(Number);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

/**
 * "HH:mm" of a backend timestamp, read from the text itself.
 * "2026-12-01T09:00:00" -> 540 minutes. Without a "T" it falls back to Date.
 */
function minutesOf(iso: string): number {
  const match = /T(\d{2}):(\d{2})/.exec(iso);
  if (match) return Number(match[1]) * 60 + Number(match[2]);
  const d = new Date(iso);
  return d.getHours() * 60 + d.getMinutes();
}

export function slotStartMinutes(iso: string): number {
  return minutesOf(iso);
}

export function slotEndMinutes(iso: string): number {
  const mins = minutesOf(iso);
  return mins === 0 ? 24 * 60 : mins;
}

export function hasActiveTimeWindow(window?: TimeWindow): boolean {
  return Boolean(window && (window.from.trim() || window.to.trim()));
}

export function matchesTimeWindow(slot: AvailableSlot, window?: TimeWindow): boolean {
  if (!hasActiveTimeWindow(window)) return true;
  const fromMin = parseTimeMinutes(window!.from);
  const toMin = parseTimeMinutes(window!.to);
  const start = slotStartMinutes(slot.startTime);
  const end = slotEndMinutes(slot.endTime);
  // Match any slot overlapping [from, to) so odd times (e.g. 07:13) snap to the shift containing them (07:00–07:30).
  if (fromMin != null && end <= fromMin) return false;
  if (toMin != null && start >= toMin) return false;
  return true;
}

export function filterSlotsByWindow(slots: AvailableSlot[], window?: TimeWindow): AvailableSlot[] {
  const filtered = hasActiveTimeWindow(window) ? slots.filter((s) => matchesTimeWindow(s, window)) : slots;
  return [...filtered].sort((a, b) => a.startTime.localeCompare(b.startTime));
}

/** Hours each part of the day covers, the same split the advisor calendar uses. */
export const SHIFT_HOURS: Record<SlotPeriod, { from: string; to: string }> = {
  morning: { from: "00:00", to: "12:00" },
  afternoon: { from: "12:00", to: "17:00" },
  evening: { from: "17:00", to: "24:00" },
};

export function classifySlotPeriod(startIso: string): SlotPeriod {
  const h = Math.floor(minutesOf(startIso) / 60);
  if (h < 12) return "morning";
  if (h < 17) return "afternoon";
  return "evening";
}

/** Asia/Ho_Chi_Minh is UTC+7 all year round. */
const VN_OFFSET_MINUTES = 7 * 60;

/** Minutes since midnight in Vietnam, whatever the device clock says. */
export function vietnamNowMinutes(now: Date = new Date()): number {
  const utcMinutes = now.getUTCHours() * 60 + now.getUTCMinutes();
  return (utcMinutes + VN_OFFSET_MINUTES) % (24 * 60);
}

/**
 * Drops today's slots that are too close to be booked.
 *
 * The backend applies the same rule (`AppointmentChangeWindow.MIN_LEAD_MINUTES`
 * = 30) when it builds the list and again when it saves the booking. Filtering
 * here too keeps a slot from being offered right after it expires, and uses
 * Vietnam time so a device in another timezone agrees with the server.
 */
export function filterPastSlots(
  slots: AvailableSlot[],
  dateKey: string,
  todayKey: string,
  leadMinutes = 30,
  now: Date = new Date(),
): AvailableSlot[] {
  if (dateKey !== todayKey) return slots;
  const cutoff = vietnamNowMinutes(now) + leadMinutes;
  return slots.filter((slot) => slotStartMinutes(slot.startTime) >= cutoff);
}

function sameInstant(a: string, b: string): boolean {
  return a.trim() === b.trim() || new Date(a).getTime() === new Date(b).getTime();
}

export const MAX_CONTIGUOUS_SLOTS = 4;

/**
 * Toggles a time slot while enforcing a single contiguous range (each slot's endTime === next slot's startTime)
 * up to `maxSlots` (default 4).
 * - Clicking a slot further along (e.g. slot 2 then slot 5) automatically fills all contiguous slots in between
 *   as long as there are no gaps and the total count does not exceed `maxSlots`.
 * - Clicking an edge deselects it; clicking an interior slot collapses to that slot.
 * - If a gap exists between the current selection and the clicked slot, starts a fresh selection at the clicked slot.
 */
export function toggleContiguousSlot(
  selectedStartTimes: string[],
  clickedStartTime: string,
  allSlots: AvailableSlot[],
  maxSlots = MAX_CONTIGUOUS_SLOTS,
): string[] {
  const sortedAll = [...allSlots].sort((a, b) => a.startTime.localeCompare(b.startTime));
  const indexByStart = new Map(sortedAll.map((s, idx) => [s.startTime, idx]));
  const clickedIdx = indexByStart.get(clickedStartTime);
  if (clickedIdx === undefined) return selectedStartTimes;

  const currentIndices = selectedStartTimes
    .map((t) => indexByStart.get(t))
    .filter((i): i is number => i !== undefined)
    .sort((a, b) => a - b);

  if (currentIndices.length === 0) return [clickedStartTime];

  const existingPos = currentIndices.indexOf(clickedIdx);
  if (existingPos >= 0) {
    if (currentIndices.length === 1) return [];
    if (existingPos === 0 || existingPos === currentIndices.length - 1) {
      return currentIndices.filter((_, i) => i !== existingPos).map((i) => sortedAll[i].startTime);
    }
    return [clickedStartTime];
  }

  const startIdx = Math.min(currentIndices[0], clickedIdx);
  const endIdx = Math.max(currentIndices[currentIndices.length - 1], clickedIdx);
  const span = sortedAll.slice(startIdx, endIdx + 1);

  let contiguous = true;
  for (let i = 0; i < span.length - 1; i++) {
    if (!sameInstant(span[i].endTime, span[i + 1].startTime)) {
      contiguous = false;
      break;
    }
  }

  if (!contiguous) return [clickedStartTime];
  if (span.length > maxSlots) return currentIndices.map((i) => sortedAll[i].startTime);
  return span.map((s) => s.startTime);
}
