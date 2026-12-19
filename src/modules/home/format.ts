/**
 * Home module — pure helpers shared by the dashboard sections.
 *
 * Every rule here mirrors the StudentPortal web page, so the numbers on the
 * app dashboard and on the web can never disagree.
 */
import { formatFullDay } from "@/lib/date";

/** Web `getGreeting`: the Vietnam wall-clock hour, not the device's. */
export function getGreeting(): string {
  const h = new Date(Date.now() + 7 * 3600_000).getUTCHours();
  if (h < 11) return "Good morning";
  if (h < 14) return "Good afternoon";
  if (h < 18) return "Good evening";
  return "Good night";
}

/**
 * Web precedence for the name in "Welcome back, …":
 * identity profile → auth user → academic profile → "Student".
 */
export function greetingName(
  identityName: string | null | undefined,
  authName: string | null | undefined,
  academicName: string | null | undefined,
): string {
  return identityName || authName || academicName || "Student";
}

export function initials(name: string | null | undefined): string {
  return (name ?? "")
    .split(" ")
    .filter(Boolean)
    .slice(-2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
}

export function today(): string {
  return formatFullDay(new Date());
}

/**
 * Web GPA display: `gpa ? gpa.toFixed(2) : '—'`.
 *
 * A real 0 therefore reads as "—": the backend reports 0 for a student with
 * nothing graded yet, and showing "0.00" would look like a failed average.
 */
export function gpaText(gpa: number | null | undefined): string {
  return gpa ? gpa.toFixed(2) : "—";
}

/** Web `STANDING_LABEL` + its title-cased fallback for unknown values. */
const STANDING_LABEL: Record<string, string> = {
  GOOD: "Good standing",
  GOOD_STANDING: "Good standing",
  PROBATION: "Academic probation",
  WARNING: "Warning",
  DEAN_LIST: "Dean list",
};

export function standingLabel(value: string | null | undefined): string {
  if (!value) return "—";
  return (
    STANDING_LABEL[value] ??
    value.replaceAll("_", " ").toLowerCase().replace(/^./, (c) => c.toUpperCase())
  );
}
