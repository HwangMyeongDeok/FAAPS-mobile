/** Study plan: curriculum terms land in the student's own semesters. */
import { hasEnded, termSemesters } from "@/modules/planning/utils/termSemesters";
import { computeEffectiveCurrentSem } from "@/modules/study-journey/helpers/graduationTerms";
import type { CurriculumCourse, PlanSemester, TranscriptRow } from "@/types";

const sem = (code: string, startDate: string, endDate: string): PlanSemester => ({ id: code, code, name: code, startDate, endDate });
// Like the seeded list: it starts years earlier and has no Summer 2027.
const semesters = [
  sem("FA2027", "2027-09-01", "2027-12-31"), sem("FA2019", "2019-09-01", "2019-12-31"),
  sem("SP2027", "2027-01-04", "2027-04-24"), sem("FA2026", "2026-09-07", "2026-12-26"),
  sem("SU2026", "2026-05-01", "2026-08-31"),
];
const curriculumTerm = new Map([["A1", 1], ["A4", 4], ["A5", 5]]);
const base = { semesters, curriculumTerm, today: "2026-12-27", count: 9 };
const row = (courseCode: string, semesterCode: string, status: string) => ({ courseCode, semesterCode, status });
const codes = (terms: PlanSemester[]) => terms.map((t) => t.code);

test("the current term is the latest transcript semester", () => {
  const terms = termSemesters({ ...base, currentTerm: 5, transcript: [row("A4", "SU2026", "PASSED"), row("A5", "FA2026", "IN_PROGRESS")] });
  expect(codes(terms)).toEqual(["SU2025", "FA2025", "SP2026", "SU2026", "FA2026", "SP2027", "SU2027", "FA2027", "SP2028"]);
  // A semester the school has not created yet keeps its name but has no id.
  expect(terms[6]).toMatchObject({ id: "", name: "Summer 2027", startDate: "2027-05-01" });
  expect(terms[5].id).toBe("SP2027");
});

test("a fully graded latest semester moves the current term to the next one", () => {
  const terms = termSemesters({ ...base, currentTerm: 5, transcript: [row("A4", "FA2026", "PASSED")] });
  expect(terms[4].code).toBe("SP2027");
});

test("without a transcript the running or next semester is used", () => {
  expect(termSemesters({ ...base, currentTerm: 1, transcript: [] })[0].code).toBe("SP2027");
  expect(termSemesters({ ...base, semesters: [], currentTerm: null, transcript: [] })[0].code).toBe("FA2026");
});

test("ended semesters are recognised", () => {
  expect(hasEnded(semesters[3], "2026-12-27")).toBe(true);
  expect(hasEnded(semesters[3], "2026-12-26")).toBe(false);
  expect(hasEnded(undefined, "2026-12-27")).toBe(false);
});

describe("computeEffectiveCurrentSem", () => {
  it("counts a requirement met by a substitute course as passed", () => {
    const course = (code: string, semesterNumber: number, satisfiedViaCode: string | null = null) =>
      ({ code, semesterNumber, satisfiedViaCode }) as unknown as CurriculumCourse;
    const passed = new Map([["AAA101", { status: "PASSED" } as TranscriptRow]]);
    const courses = [course("AAA101", 1), course("BBB101", 1, "BBB102"), course("CCC201", 2)];

    expect(computeEffectiveCurrentSem(courses, passed, 1)).toBe(2);
    expect(computeEffectiveCurrentSem([course("AAA101", 1), course("BBB101", 1), course("CCC201", 2)], passed, 1)).toBe(1);
  });
});
