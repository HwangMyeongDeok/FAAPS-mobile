import type { TranscriptRow } from "@/types";
import tokens from "@/theme/tokens.json";
import { BRAND_INK, BRAND_TINT } from "@/theme/colors";

/** Brand text/tint tokens (re-exported so this module stays the one import). */
export const ORANGE = BRAND_INK;
export const ORANGE_DEEP = BRAND_INK;
export const ORANGE_TINT = BRAND_TINT;

/** One grade band: its surface, its ink, and the words that carry the meaning. */
export interface GradeTone {
  bg: string;
  fg: string;
  /** Written meaning, so the band never relies on colour alone. */
  label: string;
}

/**
 * Grade bands, from the semantic tokens rather than hand-picked hex.
 *
 * Each band returns a label as well as two colours: a score badge alone is
 * colour-coded, so callers print `label` next to it.
 */
export function gradeTone(grade: number | null, isDark: boolean): GradeTone {
  const t = isDark ? tokens.color.dark : tokens.color.light;
  // No score yet (still studying) is neutral, not a fail.
  if (grade == null) {
    return { bg: t.neutralTint, fg: t.inkMuted, label: "Not graded" };
  }
  if (grade >= 8) return { bg: t.successTint, fg: t.success, label: "Excellent" };
  if (grade >= 6.5) return { bg: t.brandTint, fg: t.brandInk, label: "Good" };
  if (grade >= 5) return { bg: t.warningTint, fg: t.warning, label: "Pass" };
  return { bg: t.dangerTint, fg: t.danger, label: "Not passed" };
}

/** The semesters of the transcript, newest first, with their rows. */
export interface TranscriptSemester {
  key: string;
  label: string;
  code: string;
  rows: TranscriptRow[];
  credits: number;
  earnedCredits: number;
  gpa: number | null;
}

export function groupBySemester(rows: TranscriptRow[]): TranscriptSemester[] {
  const map = new Map<string, TranscriptRow[]>();
  for (const row of rows) {
    const arr = map.get(row.semesterCode) ?? [];
    arr.push(row);
    map.set(row.semesterCode, arr);
  }
  return Array.from(map.entries()).map(([code, list]) => {
    const credits = list.reduce((s, r) => s + r.credits, 0);
    const earnedCredits = list.reduce((s, r) => s + (r.creditsEarned ?? 0), 0);
    return {
      key: code,
      label: list[0]?.semesterName ?? code,
      code,
      rows: list,
      credits,
      earnedCredits,
      gpa: weightedGpa(list),
    };
  });
}

export function gpaLabel(gpa: number | null): string {
  if (gpa == null) return "No GPA yet";
  if (gpa >= 8) return "Excellent";
  if (gpa >= 6.5) return "Good";
  if (gpa >= 5) return "Average";
  return "Needs improvement";
}

// ---------------------------------------------------------------------------
// GPA — the backend's rule (TranscriptScoreRecalculator), so app and web agree:
// credit-weighted on the 0–10 scale, only PASSED/FAILED rows that have a final
// score, every attempt counted, rounded to 2 decimals.
// ---------------------------------------------------------------------------

/** Whether a transcript row counts towards GPA. */
export function countsForGpa(row: TranscriptRow): boolean {
  return (
    row.finalScore != null &&
    row.credits > 0 &&
    (row.status === "PASSED" || row.status === "FAILED")
  );
}

/** Credit-weighted GPA of some rows, or null when none of them is graded. */
export function weightedGpa(rows: TranscriptRow[]): number | null {
  let credits = 0;
  let weighted = 0;
  for (const r of rows) {
    if (!countsForGpa(r)) continue;
    credits += r.credits;
    weighted += (r.finalScore as number) * r.credits;
  }
  return credits === 0 ? null : Math.round((weighted / credits) * 100) / 100;
}

/**
 * A term's GPA from `/progress`, or null when the term is not graded yet.
 * The backend reports 0.00 for a term still in progress (nothing graded,
 * nothing earned), which must not plot as a real 0.
 */
export function gradedSemesterGpa(s: { semesterGpa: number | null; creditsEarned: number }): number | null {
  if (s.semesterGpa == null) return null;
  if (s.semesterGpa === 0 && s.creditsEarned === 0) return null;
  return s.semesterGpa;
}

/** "FA2024" → "FA24"; anything else unchanged. */
export function shortTermCode(code: string): string {
  const m = /^([A-Za-z]{2})(\d{2})(\d{2})$/.exec(code);
  return m ? `${m[1]}${m[3]}` : code;
}

const STANDING_LABEL: Record<string, string> = {
  GOOD: "Good standing",
  GOOD_STANDING: "Good standing",
  DEAN_LIST: "Dean list",
  WARNING: "Warning",
  PROBATION: "Probation",
  SUSPENDED: "Suspended",
};

export function standingLabel(standing: string | null | undefined): string | null {
  if (!standing) return null;
  return STANDING_LABEL[standing.toUpperCase()] ?? standing;
}

export interface TrendPoint {
  code: string;
  label: string;
  name: string;
  gpa: number | null;
  cumulative: number | null;
  earned: number;
  enrolled: number;
  inProgress: number;
  standing: string | null;
}

/** One point per term (oldest first, the backend order); terms with nothing to show are dropped. */
export function trendPoints(
  semesters: {
    code: string;
    name: string;
    creditsEnrolled: number;
    creditsEarned: number;
    creditsInProgress: number;
    semesterGpa: number | null;
    cumulativeGpa: number | null;
    standing: string | null;
  }[],
): TrendPoint[] {
  return semesters
    .map((s) => ({
      code: s.code,
      label: shortTermCode(s.code || s.name),
      name: s.name || s.code,
      gpa: gradedSemesterGpa(s),
      cumulative: s.cumulativeGpa != null && s.cumulativeGpa > 0 ? s.cumulativeGpa : null,
      earned: s.creditsEarned,
      enrolled: s.creditsEnrolled,
      inProgress: s.creditsInProgress,
      standing: s.standing,
    }))
    .filter((p) => p.gpa != null || p.cumulative != null || p.enrolled > 0);
}

/** The insight tiles above the chart. */
export function trendInsights(points: TrendPoint[]) {
  const graded = points.filter((p) => p.gpa != null);
  const latest = graded[graded.length - 1] ?? null;
  const previous = graded[graded.length - 2] ?? null;
  const best = graded.reduce<TrendPoint | null>((b, p) => (b == null || (p.gpa ?? 0) > (b.gpa ?? 0) ? p : b), null);
  // Credits still being studied are not lost, and a term that is not finished would pull the average down.
  const withCredits = graded.filter((p) => p.enrolled > 0 && p.inProgress === 0);
  const avgEarned =
    withCredits.length === 0 ? 0 : withCredits.reduce((s, p) => s + p.earned, 0) / withCredits.length;
  const missed = graded.map((p) => p.enrolled - p.earned - p.inProgress).filter((credits) => credits > 0);
  const notEarned = missed.reduce((s, credits) => s + credits, 0);
  const termsNotEarned = missed.length;
  return {
    latest,
    delta: latest && previous ? Math.round(((latest.gpa ?? 0) - (previous.gpa ?? 0)) * 100) / 100 : null,
    previous,
    best,
    avgEarned: Math.round(avgEarned * 10) / 10,
    termCount: withCredits.length,
    notEarned,
    termsNotEarned,
  };
}

/** Y axis for GPA: whole numbers, ±0.5 padding, inside 0–10, at least 3 points tall. */
export function gpaAxis(values: number[]): { min: number; max: number } {
  if (values.length === 0) return { min: 0, max: 10 };
  let min = Math.max(0, Math.floor(Math.min(...values) - 0.5));
  let max = Math.min(10, Math.ceil(Math.max(...values) + 0.5));
  while (max - min < 3) {
    if (min > 0) min -= 1;
    else if (max < 10) max += 1;
    else break;
  }
  return { min, max };
}

export type CourseScoreState = "PASSED" | "FAILED" | "STUDYING" | "NOT_TAKEN";

export interface CourseScore {
  key: string;
  code: string;
  credits: number;
  score: number | null;
  state: CourseScoreState;
  attempt: number;
}

/** A term's courses for the score columns: best score first, ungraded last. */
export function termCourseScores(rows: TranscriptRow[]): CourseScore[] {
  return rows
    .map((r) => {
      const status = r.status.toUpperCase();
      const state: CourseScoreState =
        status === "PASSED" || status === "EXEMPTED"
          ? "PASSED"
          : status === "FAILED" || status === "NOT_PASSED"
            ? "FAILED"
            : status === "IN_PROGRESS" || status === "STUDYING"
              ? "STUDYING"
              : "NOT_TAKEN";
      return {
        key: r.id,
        code: r.courseCode,
        credits: r.credits,
        score: r.finalScore,
        state,
        attempt: r.attemptNumber,
      };
    })
    .sort((a, b) => {
      if (a.score == null && b.score == null) return a.code.localeCompare(b.code);
      if (a.score == null) return 1;
      if (b.score == null) return -1;
      return b.score - a.score;
    });
}
