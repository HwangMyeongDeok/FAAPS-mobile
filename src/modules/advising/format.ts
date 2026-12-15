import { formatRelative } from "@/lib/date";
import { BRAND_INK, BRAND_TINT } from "@/theme/colors";

/** Brand text/tint tokens (re-exported so this module stays the one import). */
export const ORANGE = BRAND_INK;
export const ORANGE_DEEP = BRAND_INK;
export const ORANGE_TINT = BRAND_TINT;

export const STATUS_LABEL: Record<string, string> = {
  PENDING: "Pending",
  OPEN: "Open",
  IN_PROGRESS: "In progress",
  RESOLVED: "Resolved",
  CANCELLED: "Cancelled",
  REJECTED: "Rejected",
  ARCHIVED: "Archived",
};

/** Statuses after which the backend refuses new messages (same as web). */
const CLOSED_TICKET_STATUSES = new Set(["RESOLVED", "REJECTED", "CANCELLED", "ARCHIVED"]);

export function isClosedTicket(status: string | null | undefined): boolean {
  return CLOSED_TICKET_STATUSES.has(String(status ?? "").toUpperCase());
}

export type TicketFilter = "ALL" | "PENDING" | "IN_PROGRESS" | "CLOSED";

/** Status filter of the ticket list, same groups as the web table. */
export function matchesTicketFilter(status: string, filter: TicketFilter): boolean {
  if (filter === "ALL") return true;
  if (filter === "CLOSED") return isClosedTicket(status);
  return status === filter;
}

export function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(-2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
}

export function timeAgo(iso: string): string {
  return formatRelative(iso);
}
