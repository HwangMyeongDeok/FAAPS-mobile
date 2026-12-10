import { formatRelative } from "@/lib/date";

export const ORANGE = "#F37021";
export const ORANGE_DEEP = "#B45309";

export const STATUS_LABEL: Record<string, string> = {
  PENDING: "Pending",
  OPEN: "Open",
  IN_PROGRESS: "In progress",
  RESOLVED: "Resolved",
  CANCELLED: "Cancelled",
  ARCHIVED: "Archived",
};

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
