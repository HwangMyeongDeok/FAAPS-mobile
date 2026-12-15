import { formatRelative } from "@/lib/date";
import { BRAND_INK, BRAND_TINT } from "@/theme/colors";

/** Brand text/tint tokens (re-exported so this module stays the one import). */
export const ORANGE = BRAND_INK;
export const ORANGE_DEEP = BRAND_INK;
export const ORANGE_TINT = BRAND_TINT;

export const KIND_LABEL: Record<string, string> = {
  PLAN_STATUS: "Study plan",
  MESSAGE: "Message",
  ADVISOR_REQUEST: "Advisor",
  REMINDER: "Reminder",
  WARNING: "Warning",
  APPOINTMENT: "Appointment",
  INFO: "System",
};

export const KIND_DOT: Record<string, string> = {
  PLAN_STATUS: ORANGE,
  MESSAGE: "#2563EB",
  ADVISOR_REQUEST: "#2563EB",
  REMINDER: "#10B981",
  WARNING: "#EF4444",
  APPOINTMENT: "#10B981",
  INFO: "#9CA3AF",
};

export type NotificationFilter = "all" | "unread";

export function timeAgo(iso: string): string {
  return formatRelative(iso);
}
