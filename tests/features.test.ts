/** Features brought over from web: moving a session, course marks, import versions, the next-term Draft. */
import { activeImportId, type TranscriptImportHistoryEntry } from "@/lib/api/transcript-import";
import type { BlockPlacement } from "@/lib/api/curriculum";
import { rankAdvisors } from "@/modules/appointments/advisorList";
import { studentMayReschedule } from "@/modules/appointments/changeWindow";
import {
  blockOf,
  buildDraftState,
  planAdd,
  planClear,
  planRemove,
  type DraftInput,
  type DraftState,
} from "@/modules/curriculum/draft/rules";
import { computeGrades, criteriaLabel, parseMark } from "@/modules/learning-plans/gradeMath";
import { buildTranscriptMap, nextCalendarTerm } from "@/modules/study-journey/helpers/graduationTerms";
import type { AdvisorOption, CurriculumCourse, TranscriptRow } from "@/types";
import type { GradeColumn } from "@/types/course-learning-plan";

test("only an unconfirmed session, more than 30 minutes ahead, can be changed", () => {
  // Vietnam wall-clock time: 09:00 there is 02:00 UTC.
  const s = { status: "PENDING", startTime: "2026-12-28T09:00:00" } as const;
  const at = (iso: string) => Date.parse(iso);
  expect(studentMayReschedule(s.status, s.startTime, at("2026-12-28T01:29:00Z"))).toBe(true);
  expect(studentMayReschedule(s.status, s.startTime, at("2026-12-28T01:30:00Z"))).toBe(false);
  expect(studentMayReschedule("ACCEPTED", s.startTime, at("2026-12-27T00:00:00Z"))).toBe(false);
});

test("the advisor list puts yours first, then the free ones, and finds names without accents", () => {
  const a = (id: string, fullName: string, assigned = false) => ({ id, fullName, email: `${id}@fe.edu.vn`, assigned }) as AdvisorOption;
  const all = [a("busy", "An Lê"), a("free", "Bình Đỗ"), a("mine", "Vũ Tuấn Lan", true)];
  const ids = (q: string) => rankAdvisors(all, { busy: 0, free: 3, mine: 0 }, q).map((x) => x.id);
  expect(ids("")).toEqual(["mine", "free", "busy"]);
  expect(ids("do binh")).toEqual(["free"]);
  expect(ids("nobody")).toEqual([]);
});

test("marks: average, criteria and what the final exam still needs", () => {
  const col = (key: string, weight: number, extra: Partial<GradeColumn> = {}): GradeColumn => ({
    key, name: key, category: "", weight, minScore: null, mustBePositive: true, finalExam: false, score: null, meetsCriteria: true, ...extra,
  });
  const cols = [col("lab", 40), col("pt", 20), col("fe", 40, { mustBePositive: false, minScore: 4, finalExam: true })];
  expect(computeGrades(cols, { lab: 7, pt: 6, fe: 6 }, 5)).toMatchObject({ average: 6.4, status: "PASSED" });
  expect(computeGrades(cols, { lab: 10, pt: 10, fe: 3 }, 5)).toMatchObject({ status: "FAILED", issues: ["fe needs at least 4"] });
  expect(computeGrades(cols, { lab: 5, pt: 4, fe: null }, 5)).toMatchObject({ average: 4.67, neededOnFinal: 5.5 });
  expect([parseMark("7,5"), parseMark(""), parseMark("11"), criteriaLabel(cols[2])]).toEqual([7.5, null, NaN, "≥ 4"]);
});

test("the version in use is the last one confirmed, not the last uploaded", () => {
  const e = (id: string, status: string, confirmedAt: string | null) => ({ id, status, confirmedAt }) as TranscriptImportHistoryEntry;
  expect(activeImportId([e("new", "PREVIEW", null), e("a", "CONFIRMED", "2026-12-01T08:00:00"), e("b", "CONFIRMED", "2026-12-20T08:00:00")])).toBe("b");
  expect(activeImportId([])).toBeNull();
});

/* ── The Draft ─────────────────────────────────────────────────────────── */

const course = (code: string, semesterNumber: number, credits = 3): CurriculumCourse => ({
  courseId: code, code, name: code, credits, semesterNumber, mandatory: true, groupName: null,
});
const row = (courseCode: string, status: string, semesterCode = "FA2026"): TranscriptRow => ({
  id: courseCode, courseCode, courseName: "", credits: 3, semesterCode, semesterName: "", finalScore: null, status, attemptNumber: 1, creditsEarned: 0,
});
const place = (courseCode: string, blockCode = "BLOCK_10W", planMode: BlockPlacement["planMode"] = "DRAFT"): BlockPlacement => ({
  courseCode, semesterNumber: 99, blockCode, planMode, note: null,
});
const draftOf = (rows: TranscriptRow[], placements: BlockPlacement[] = [], over: Partial<DraftInput> = {}) =>
  buildDraftState({
    courses: [course("ECI101", 5), course("DCD301", 7), course("MIP201", 7), course("OJT202", 7), course("NXT401", 8)],
    placements,
    transcript: buildTranscriptMap(rows),
    prerequisites: { DCD301: ["ECI101"] },
    config: undefined,
    currentSemester: 7,
    ...over,
  });
const codes = (list: DraftState["draft"]) => list.map((c) => c.code);
const pick = (s: DraftState, code: string) => s.all.find((c) => c.code === code)!;
const failed = [row("ECI101", "FAILED")];

test("the Draft starts with this term's courses whose prerequisites are passed", () => {
  const blocked = draftOf(failed);
  expect(codes(blocked.draft)).toEqual(["MIP201", "OJT202"]);
  expect(codes(blocked.pool)).toEqual(["ECI101", "DCD301"]);
  expect(codes(draftOf([row("ECI101", "PASSED")]).draft)).toEqual(["DCD301", "MIP201", "OJT202"]);
  // A course already moved to a real later term stays there.
  const later: BlockPlacement = { ...place("MIP201"), semesterNumber: 8, planMode: "DEFERRED" };
  expect(codes(draftOf(failed, [later]).draft)).toEqual(["OJT202"]);
});

test("a course needs its prerequisite earlier: passed, or in an earlier block", () => {
  expect(planAdd(draftOf(failed), pick(draftOf(failed), "DCD301"))).toMatchObject({ ok: false });
  const s = draftOf(failed, [place("ECI101")]);
  expect(planAdd(s, pick(s, "DCD301"), s.blocks[0])).toMatchObject({ ok: false });
  // Without a chosen block it finds the one that works.
  expect(planAdd(s, pick(s, "DCD301"))).toMatchObject({ ok: true, block: { code: "BLOCK_3W" } });
});

test("adding or removing a prerequisite takes the courses that need it out", () => {
  const s = draftOf(failed, [place("DCD301")]);
  expect(planAdd(s, pick(s, "ECI101"))).toMatchObject({
    ok: true,
    ejected: ["DCD301"],
    // DCD301 is a course of this term: it must be saved as left out, or it would come back.
    change: { upserts: [{ courseCode: "ECI101", planMode: "DRAFT" }, { courseCode: "DCD301", planMode: "EXCLUDED" }] },
  });
  const both = draftOf(failed, [place("ECI101"), place("DCD301", "BLOCK_3W")]);
  expect(planRemove(both, pick(both, "ECI101"))).toMatchObject({
    alsoLeft: ["DCD301"],
    change: { removeCodes: ["ECI101"], upserts: [{ courseCode: "DCD301" }] },
  });
});

test("fixed courses stay, a full block is refused", () => {
  const s = draftOf(failed);
  expect(planAdd(s, pick(s, "OJT202"))).toMatchObject({ ok: false });
  expect(planClear(s).upserts?.map((u) => u.courseCode)).toEqual(["MIP201"]);
  const courses = ["AAA101", "BBB101", "CCC101"].map((code) => course(code, 5));
  const full = draftOf([], [place("AAA101", "BLOCK_3W"), place("BBB101", "BLOCK_3W")], { courses });
  expect(blockOf(full, full.draft[0]).code).toBe("BLOCK_3W");
  expect(planAdd(full, pick(full, "CCC101"), full.blocks[2])).toMatchObject({ ok: false, error: "Block 3W is full (max 2 courses)." });
});

test("the next term follows the latest one studied; an English alias counts", () => {
  expect(nextCalendarTerm([row("A", "PASSED", "SU2026"), row("B", "PASSED", "FA2026")], new Date(2026, 11, 29))).toBe("SP2027");
  expect(nextCalendarTerm([row("A", "PASSED", "SP2026")], new Date(2026, 3, 1))).toBe("SU2026");
  // The transcript stops at SP2026 but the year is almost over: SU2026 can no longer be planned.
  expect(nextCalendarTerm([row("A", "PASSED", "SP2026")], new Date(2026, 11, 29))).toBe("SP2027");
  expect(nextCalendarTerm([], new Date(2027, 0, 10))).toBe("SP2027");
  expect(nextCalendarTerm([], new Date(2027, 0, 22))).toBe("SU2027");
  expect(buildTranscriptMap([row("TRS601", "PASSED")]).get("LUK6")?.courseCode).toBe("TRS601");
});
