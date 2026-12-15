/**
 * Learning plans module — pure helpers shared by the screens and cards.
 */
import { formatDate, fromDateKey, todayKey } from "@/lib/date";

import { BRAND_INK, BRAND_TINT } from "@/theme/colors";

/** Brand text/tint tokens (re-exported so this module stays the one import). */
export const ORANGE = BRAND_INK;
export const ORANGE_DEEP = BRAND_INK;
export const ORANGE_TINT = BRAND_TINT;

/** "30/09/2026" — the backend sends a `LocalDate` as `yyyy-MM-dd`. */
export function formatDueDate(dueDate: string | null): string | null {
  if (!dueDate) return null;
  const formatted = formatDate(dueDate);
  return formatted === "—" ? dueDate : formatted;
}

/**
 * How far along a plan is, as a 0–100 percentage.
 *
 * A plan with no tasks counts as 0 % — the backend always creates a plan
 * with at least one task, but an empty list must not divide by zero.
 */
export function progressOf(tasks: { completed: boolean }[]): {
  total: number;
  completed: number;
  percent: number;
} {
  const total = tasks.length;
  const completed = tasks.filter((t) => t.completed).length;
  const percent = total === 0 ? 0 : Math.round((completed / total) * 100);
  return { total, completed, percent };
}

/** "2 of 5 tasks done" */
export function progressLabel(completed: number, total: number): string {
  return `${completed}/${total} task${total === 1 ? "" : "s"} done`;
}

/**
 * Whether a task is overdue: it has a due date, it is not done, and the
 * date has already passed.
 */
export function isOverdue(dueDate: string | null, completed: boolean): boolean {
  if (!dueDate || completed) return false;
  return dueDate < todayKey();
}

/** "Today", "Tomorrow" or "30/09/2026" — a friendly due-date label. */
export function dueLabel(dueDate: string | null): string | null {
  if (!dueDate) return null;
  const today = fromDateKey(todayKey());
  const due = fromDateKey(dueDate);
  const diffDays = Math.round((due.getTime() - today.getTime()) / 86_400_000);
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Tomorrow";
  if (diffDays === -1) return "Yesterday";
  return formatDueDate(dueDate);
}

// ---------------------------------------------------------------------------
// Editing — same limits and messages as the web task form.
// ---------------------------------------------------------------------------

export const MAX_TASKS = 100;
export const TITLE_MAX = 255;
export const DESCRIPTION_MAX = 10_000;
export const URL_MAX = 1_000;

export interface TaskDraft {
  title: string;
  description: string;
  dueDate: string;
  resourceUrl: string;
}

export const EMPTY_DRAFT: TaskDraft = { title: "", description: "", dueDate: "", resourceUrl: "" };

export type TaskDraftErrors = Partial<Record<keyof TaskDraft, string>>;

/** "example.com/notes" → "https://example.com/notes"; "" stays "". */
export function normalizeUrl(raw: string): string {
  const value = raw.trim();
  if (!value) return "";
  return /^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`;
}

/** An http(s) link whose host has a dot. */
export function isValidUrl(raw: string): boolean {
  const match = /^https?:\/\/([^/?#\s]+)(?:[/?#]\S*)?$/i.exec(normalizeUrl(raw));
  return !!match && match[1].includes(".") && !match[1].startsWith(".") && !match[1].endsWith(".");
}

function isRealDate(value: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return false;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.getUTCFullYear() === Number(m[1]) && d.getUTCMonth() === Number(m[2]) - 1 && d.getUTCDate() === Number(m[3]);
}

export function validateTaskDraft(draft: TaskDraft): TaskDraftErrors {
  const errors: TaskDraftErrors = {};
  const title = draft.title.trim();
  if (!title) errors.title = "Give the task a title";
  else if (title.length > TITLE_MAX) errors.title = "Keep the title under 255 characters";
  if (draft.description.trim().length > DESCRIPTION_MAX)
    errors.description = "Keep the description under 10,000 characters";
  if (draft.dueDate && !isRealDate(draft.dueDate)) errors.dueDate = "Pick a valid deadline";
  const url = draft.resourceUrl.trim();
  if (url.length > URL_MAX) errors.resourceUrl = "Keep the link under 1,000 characters";
  else if (url && !isValidUrl(url)) errors.resourceUrl = "Enter a valid link, e.g. https://example.com/notes";
  return errors;
}

/** Trimmed, empty → null: what the backend stores. */
export function draftToInput(draft: TaskDraft) {
  const trim = (v: string) => v.trim() || null;
  return {
    title: draft.title.trim(),
    description: trim(draft.description),
    dueDate: draft.dueDate || null,
    resourceUrl: draft.resourceUrl.trim() ? normalizeUrl(draft.resourceUrl) : null,
  };
}

export function taskToDraft(task: {
  title: string;
  description: string | null;
  dueDate: string | null;
  resourceUrl: string | null;
}): TaskDraft {
  return {
    title: task.title,
    description: task.description ?? "",
    dueDate: task.dueDate ?? "",
    resourceUrl: task.resourceUrl ?? "",
  };
}

/** "https://example.com/notes" → "example.com/notes" */
export function displayUrl(url: string): string {
  return url.replace(/^https?:\/\//i, "").replace(/\/$/, "");
}

/** Whether a yyyy-MM-dd deadline is before today (Vietnam time). */
export function isPastDate(dateKey: string): boolean {
  return !!dateKey && dateKey < todayKey();
}
