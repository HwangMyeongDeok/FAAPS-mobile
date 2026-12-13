/** Small formatting helpers shared by the Study Journey components. */

/** `"2026-03-04T10:12:00"` → `"04 Mar 2026 · 10:12"`; the raw string when it does not parse. */
export function formatGenerated(iso: string | null | undefined, withTime = false): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const day = String(date.getDate()).padStart(2, "0");
  const month = date.toLocaleString("en-US", { month: "short" });
  const head = `${day} ${month} ${date.getFullYear()}`;
  if (!withTime) return head;
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  return `${head} · ${hh}:${mm}`;
}

/** `7` → `"7"`, `7.25` → `"7.25"`, `null` → `"—"`. */
export function scoreText(score: number | null | undefined): string {
  if (score == null) return "—";
  return Number.isInteger(score) ? String(score) : score.toFixed(2);
}

/** `2` → `"2 courses"`. */
export function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}
