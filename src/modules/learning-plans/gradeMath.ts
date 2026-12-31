/**
 * Live result of the marks being typed, ported 1:1 from faaps-fe
 * `courseGradeMath.ts` (which mirrors `StudentCourseGradeService`): weighted
 * average, every column's own criteria, the pass mark, and the mark the final
 * exam still needs. The server stays the source of truth once saved.
 */
import type { CourseGradeSheet, GradeColumn } from "@/types/course-learning-plan";

export type GradeStatus = CourseGradeSheet["status"];

export interface GradeResult {
  average: number | null;
  complete: boolean;
  status: GradeStatus;
  issues: string[];
  neededOnFinal: number | null;
  /** Keys of columns whose mark breaks their criteria. */
  failingKeys: Set<string>;
}

const round2 = (n: number) => Math.round(n * 100) / 100;
const ceil2 = (n: number) => Math.ceil(n * 100 - 1e-9) / 100;

/** A typed mark: a number from 0 to 10, null when empty, NaN when not a valid mark. */
export function parseMark(raw: string): number | null {
  const t = raw.trim().replace(",", ".");
  if (t === "") return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 && n <= 10 ? n : Number.NaN;
}

export function meetsCriteria(column: GradeColumn, mark: number): boolean {
  if (column.mustBePositive) return mark > 0;
  return column.minScore == null || mark >= column.minScore;
}

export function criteriaLabel(column: GradeColumn): string {
  if (column.mustBePositive) return "> 0";
  return column.minScore == null ? "—" : `≥ ${column.minScore}`;
}

export function computeGrades(columns: GradeColumn[], marks: Record<string, number | null>, passMark: number): GradeResult {
  const total = columns.reduce((s, c) => s + c.weight, 0) || 1;
  let weighted = 0;
  let enteredWeight = 0;
  let entered = 0;
  let missingFinalWeight = 0;
  let finalMin = 0;
  let onlyFinalMissing = true;
  const issues: string[] = [];
  const failingKeys = new Set<string>();

  for (const c of columns) {
    const mark = marks[c.key];
    if (mark == null || Number.isNaN(mark)) {
      if (c.finalExam) {
        missingFinalWeight += c.weight;
        finalMin = Math.max(finalMin, c.minScore ?? 0);
      } else onlyFinalMissing = false;
      continue;
    }
    entered += 1;
    weighted += mark * c.weight;
    enteredWeight += c.weight;
    if (!meetsCriteria(c, mark)) {
      failingKeys.add(c.key);
      issues.push(c.mustBePositive ? `${c.name} must be above 0` : `${c.name} needs at least ${c.minScore}`);
    }
  }

  const complete = columns.length > 0 && entered === columns.length;
  const average = entered === 0 ? null : round2(weighted / (complete ? total : enteredWeight));
  let status: GradeStatus = "NOT_STARTED";
  if (complete && average != null) {
    if (average < passMark) issues.unshift(`Average ${average.toFixed(2)} is below the pass mark ${passMark}`);
    status = issues.length === 0 ? "PASSED" : "FAILED";
  } else if (entered > 0) status = "IN_PROGRESS";

  const neededOnFinal =
    !complete && entered > 0 && onlyFinalMissing && missingFinalWeight > 0
      ? Math.max(ceil2((passMark * total - weighted) / missingFinalWeight), finalMin, 0)
      : null;

  return { average, complete, status, issues, neededOnFinal, failingKeys };
}
