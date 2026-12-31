/**
 * Which calendar semester each curriculum term of this student is.
 *
 * The school's semester list starts years before the student did and can have
 * gaps, so "term N is the N-th semester of the list" puts a K20 student's first
 * term in Fall 2019. Terms are counted from the student's latest transcript
 * semester instead, one calendar season at a time (SP → SU → FA).
 */
import type { PlanSemester, TranscriptRow } from "@/types";
import { nextTerm, termLabel } from "@/modules/study-journey/helpers/customRoadmapPreview";

/** `id` is "" when the school has not created that semester yet. */
export type TermSemester = PlanSemester;

const SEASONS = ["SP", "SU", "FA"] as const;
const SPANS = { SP: ["01-01", "04-30"], SU: ["05-01", "08-31"], FA: ["09-01", "12-31"] } as const;

function parse(code: string) {
  const m = /^(SP|SU|FA)(\d{4})$/.exec(code.trim().toUpperCase());
  return m ? { season: m[1] as (typeof SEASONS)[number], year: Number(m[2]) } : null;
}

/** A term as one number, so that adding 1 is the next season. */
function toIndex(code: string): number | null {
  const p = parse(code);
  return p ? p.year * 3 + SEASONS.indexOf(p.season) : null;
}

function fromIndex(index: number): string {
  return `${SEASONS[index % 3]}${Math.floor(index / 3)}`;
}

export function termSemesters(input: {
  semesters: PlanSemester[];
  transcript: Pick<TranscriptRow, "courseCode" | "semesterCode" | "status">[];
  /** Course code (upper case) → curriculum term. */
  curriculumTerm: Map<string, number>;
  currentTerm: number | null | undefined;
  /** Vietnam calendar day, "2026-12-27". */
  today: string;
  count: number;
}): TermSemester[] {
  const current = Math.max(1, input.currentTerm ?? 1);
  const byCode = new Map(input.semesters.map((s) => [s.code.trim().toUpperCase(), s]));

  let anchor: number | null = null;
  const taken = input.transcript.filter((r) => toIndex(r.semesterCode ?? "") !== null);
  if (taken.length > 0) {
    anchor = Math.max(...taken.map((r) => toIndex(r.semesterCode)!));
    const latest = taken.filter((r) => toIndex(r.semesterCode) === anchor);
    const studying = latest.some((r) => r.status.toUpperCase() === "IN_PROGRESS");
    const reached = Math.max(0, ...latest.map((r) => input.curriculumTerm.get(r.courseCode.toUpperCase()) ?? 0));
    // Everything of the latest semester is graded and the student moved on.
    if (!studying && current > reached) anchor = toIndex(nextTerm(fromIndex(anchor)))!;
  } else {
    // No transcript yet: the semester running today, or the next one to start.
    const open = [...input.semesters]
      .sort((a, b) => a.startDate.localeCompare(b.startDate))
      .find((s) => s.endDate >= input.today && toIndex(s.code) !== null);
    const month = Number(input.today.slice(5, 7));
    anchor = open
      ? toIndex(open.code)!
      : Number(input.today.slice(0, 4)) * 3 + Math.floor((month - 1) / 4);
  }

  return Array.from({ length: input.count }, (_, i) => {
    const code = fromIndex(anchor! + (i + 1 - current));
    const { season, year } = parse(code)!;
    return (
      byCode.get(code) ?? {
        id: "",
        code,
        name: termLabel(code),
        startDate: `${year}-${SPANS[season][0]}`,
        endDate: `${year}-${SPANS[season][1]}`,
      }
    );
  });
}

/** A finished semester can no longer be planned. */
export function hasEnded(semester: Pick<PlanSemester, "endDate"> | undefined, today: string): boolean {
  return !!semester && semester.endDate < today;
}
