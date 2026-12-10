/**
 * Shared formatting helpers.
 *
 * Date/time values go through `src/lib/date.ts`, which pins every
 * timestamp to Asia/Ho_Chi_Minh (UTC+7) instead of the device timezone.
 */
import {
  formatDate,
  formatDateTime,
  formatRelative,
} from "@/lib/date";

export { formatDate, formatDateTime, formatRelative };

/** A GPA shown with two decimals, falling back to "—" */
export const formatGpa = (gpa?: number | null) =>
  gpa == null ? "—" : gpa.toFixed(2);

/** A credit count shown as "78 cr" */
export const formatCredits = (n: number) => `${n} cr`;

/** A percentage rounded for the progress bar */
export const formatPercent = (n: number, total: number) =>
  total === 0 ? 0 : Math.round((n / total) * 100);
