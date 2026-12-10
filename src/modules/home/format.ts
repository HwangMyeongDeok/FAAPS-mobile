/**
 * Home module — pure helpers shared by the dashboard sections.
 */
import { formatFullDay, formatRelative } from "@/lib/date";

export const ORANGE = "#F37021";
export const ORANGE_DEEP = "#B45309";

export function getGreeting(): string {
  // Vietnam wall-clock hour, not the device's.
  const h = new Date(Date.now() + 7 * 3600_000).getUTCHours();
  if (h < 11) return "Good morning";
  if (h < 14) return "Good afternoon";
  if (h < 18) return "Good evening";
  return "Good night";
}

export function firstName(full: string | null | undefined): string {
  const parts = (full ?? "").trim().split(/\s+/).filter(Boolean);
  return parts[parts.length - 1] ?? (full ?? "");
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

export function gpaRank(gpa: number | null): { label: string; color: string; bg: string } {
  const value = gpa ?? 0;
  if (value >= 8) return { label: "Excellent", color: "#047857", bg: "rgba(255,255,255,0.22)" };
  if (value >= 6.5) return { label: "Good", color: "#FFFFFF", bg: "rgba(255,255,255,0.22)" };
  if (value >= 5) return { label: "Average", color: "#FFFFFF", bg: "rgba(255,255,255,0.22)" };
  return { label: "Needs improvement", color: "#FFFFFF", bg: "rgba(0,0,0,0.22)" };
}

export const NOTIFICATION_DOT: Record<string, string> = {
  PLAN_STATUS: ORANGE,
  MESSAGE: "#2563EB",
  ADVISOR_REQUEST: "#2563EB",
  REMINDER: "#10B981",
  WARNING: "#EF4444",
  INFO: "#9CA3AF",
};

export const NOTIFICATION_LABEL: Record<string, string> = {
  PLAN_STATUS: "Study plan",
  MESSAGE: "Message",
  ADVISOR_REQUEST: "Advisor",
  REMINDER: "Reminder",
  WARNING: "Warning",
  INFO: "System",
};

export function timeAgo(iso: string | null | undefined): string {
  return iso ? formatRelative(iso) : "";
}
