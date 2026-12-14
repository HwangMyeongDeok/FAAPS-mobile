/**
 * Date/time helpers shared by every screen.
 *
 * FAAPS is a Vietnamese university system: every timestamp the backend
 * sends is meant to be read in Asia/Ho_Chi_Minh (UTC+7, no DST). The device
 * may sit in any timezone, and Hermes' Intl does not reliably support the
 * `timeZone` option, so the conversion is done with an explicit offset
 * instead of `toLocaleString({ timeZone })`.
 *
 * Rules:
 *   · a string WITHOUT a zone suffix ("2026-10-25T09:00:00", "2026-10-25")
 *     is already local wall-clock time in Vietnam → used as-is;
 *   · a string WITH a zone ("…Z", "…+07:00") is an instant → shifted to
 *     UTC+7 before formatting;
 *   · "now" and relative labels are computed from the same clock.
 */

/** Asia/Ho_Chi_Minh is UTC+7 all year round (no daylight saving). */
export const VN_UTC_OFFSET_MINUTES = 7 * 60;

export const VN_TIME_ZONE = "Asia/Ho_Chi_Minh";

const HAS_ZONE = /(?:Z|[+-]\d{2}:?\d{2})$/i;
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/** Parses a backend timestamp into a Date, honouring the rules above. */
export function parseServerDate(value: string | Date | null | undefined): Date | null {
  if (value == null) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  const raw = value.trim();
  if (!raw) return null;
  // A bare "2026-10-25" is a Vietnam calendar day: anchor it at Vietnam
  // midnight (a date with an offset but no time is not a valid Date string).
  if (DATE_ONLY.test(raw)) {
    const day = new Date(`${raw}T00:00:00+07:00`);
    return Number.isNaN(day.getTime()) ? null : day;
  }
  const normalized = raw.includes(" ") && !raw.includes("T") ? raw.replace(" ", "T") : raw;
  // Without a zone the string is already Vietnam wall-clock time, and
  // `new Date("2026-10-25T09:00:00")` parses it in the device timezone.
  const date = new Date(HAS_ZONE.test(normalized) ? normalized : `${normalized}${offsetSuffix()}`);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** "+07:00" / "-05:00" suffix for the *device* timezone, so zone-less strings stay wall-clock. */
function offsetSuffix(): string {
  const offset = -new Date().getTimezoneOffset();
  const sign = offset >= 0 ? "+" : "-";
  const abs = Math.abs(offset);
  return `${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/** The Vietnam wall-clock parts of an instant. */
function vnParts(date: Date) {
  const shifted = new Date(date.getTime() + VN_UTC_OFFSET_MINUTES * 60_000);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hours: shifted.getUTCHours(),
    minutes: shifted.getUTCMinutes(),
    seconds: shifted.getUTCSeconds(),
    weekday: shifted.getUTCDay(),
  };
}

export const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
export const MONTH_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
] as const;
export const MONTH_LONG = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
] as const;

/** "07:42 30/09/2026" */
export function formatDateTime(value: string | Date | null | undefined): string {
  const d = parseServerDate(value);
  if (!d) return "—";
  const p = vnParts(d);
  return `${pad(p.hours)}:${pad(p.minutes)} ${pad(p.day)}/${pad(p.month)}/${p.year}`;
}

/** "30/09/2026" */
export function formatDate(value: string | Date | null | undefined): string {
  const d = parseServerDate(value);
  if (!d) return "—";
  const p = vnParts(d);
  return `${pad(p.day)}/${pad(p.month)}/${p.year}`;
}

/** "09:00" */
export function formatTime(value: string | Date | null | undefined): string {
  const d = parseServerDate(value);
  if (!d) return "—";
  const p = vnParts(d);
  return `${pad(p.hours)}:${pad(p.minutes)}`;
}

/** "Mon, Oct 25, 2026" */
export function formatLongDay(value: string | Date | null | undefined): string {
  const d = parseServerDate(value);
  if (!d) return "—";
  const p = vnParts(d);
  return `${WEEKDAY_SHORT[p.weekday]}, ${MONTH_SHORT[p.month - 1]} ${pad(p.day)}, ${p.year}`;
}

/** "Mon, Oct 25" */
export function formatColumnDay(value: string | Date | null | undefined): string {
  const d = parseServerDate(value);
  if (!d) return "—";
  const p = vnParts(d);
  return `${WEEKDAY_SHORT[p.weekday]}, ${MONTH_SHORT[p.month - 1]} ${p.day}`;
}

/** "Thursday, December 10, 2026" */
export function formatFullDay(value: string | Date | null | undefined): string {
  const d = parseServerDate(value);
  if (!d) return "—";
  const p = vnParts(d);
  const weekday = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][p.weekday];
  return `${weekday}, ${MONTH_LONG[p.month - 1]} ${p.day}, ${p.year}`;
}

/** "2026-10-25" key in Vietnam time (the backend's LocalDate format). */export function toDateKey(value: string | Date): string {
  const d = parseServerDate(value);
  if (!d) return "";
  const p = vnParts(d);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

/** "2026-10-25T09:00:00" — local Vietnam date-time, the format booking expects. */
export function toIsoLocal(value: string | Date): string {
  const d = parseServerDate(value);
  if (!d) return "";
  const p = vnParts(d);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hours)}:${pad(p.minutes)}:00`;
}

/** Today's date key in Vietnam time. */
export function todayKey(): string {
  return toDateKey(new Date());
}

/** Parses a "yyyy-MM-dd" key into a Date at Vietnam midnight. */
export function fromDateKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, (m ?? 1) - 1, d ?? 1, 0, 0, 0) - VN_UTC_OFFSET_MINUTES * 60_000);
}

/** "about 2 hours ago" */
export function formatRelative(value: string | Date | null | undefined): string {
  const d = parseServerDate(value);
  if (!d) return "—";
  const diffMs = Date.now() - d.getTime();
  const future = diffMs < 0;
  const abs = Math.abs(diffMs);

  const units: [number, string][] = [
    [365 * 24 * 3600_000, "year"],
    [30 * 24 * 3600_000, "month"],
    [7 * 24 * 3600_000, "week"],
    [24 * 3600_000, "day"],
    [3600_000, "hour"],
    [60_000, "minute"],
  ];
  for (const [size, name] of units) {
    if (abs >= size) {
      const n = Math.floor(abs / size);
      const label = `${n} ${name}${n === 1 ? "" : "s"}`;
      return future ? `in ${label}` : `${label} ago`;
    }
  }
  return "just now";
}

/** Adds `days` calendar days, keeping wall-clock time. */
export function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

/** Monday of the week containing `date`, in Vietnam time. */
export function startOfWeek(date: Date): Date {
  const p = vnParts(date);
  const utcMidnight = new Date(Date.UTC(p.year, p.month - 1, p.day));
  const weekday = utcMidnight.getUTCDay(); // 0 = Sunday
  const offset = weekday === 0 ? -6 : 1 - weekday;
  return addDays(utcMidnight, offset);
}

/** The 7 days (Mon → Sun) of the week containing `date`. */
export function weekDays(date: Date): Date[] {
  const monday = startOfWeek(date);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/** "yyyy-MM-dd" keys of the week containing `date`. */
export function weekDateKeys(date: Date): string[] {
  return weekDays(date).map(toDateKey);
}

/** Minutes between two timestamps (rounded). Null when invalid. */
export function durationMinutes(start: string, end: string): number | null {
  const a = parseServerDate(start);
  const b = parseServerDate(end);
  if (!a || !b) return null;
  const ms = b.getTime() - a.getTime();
  return ms > 0 ? Math.round(ms / 60_000) : null;
}

/** "09:00 – 09:30" for a slot. Falls back to just the start when the end is missing. */
export function formatSlotRange(start: string, end?: string): string {
  if (!end) return formatTime(start);
  return `${formatTime(start)} – ${formatTime(end)}`;
}

/** "07:42 30/09/2026" for a value that is already a Vietnam wall-clock string. */
export const formatWallClock = formatDateTime;

/** 42 calendar cells for the month containing `cursor` — the week starts on Monday. */
export function monthCells(cursor: Date): Date[] {
  const p = vnParts(cursor);
  const first = new Date(Date.UTC(p.year, p.month - 1, 1));
  const lead = (first.getUTCDay() + 6) % 7; // Mon = 0
  const start = addDays(first, -lead);
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}
