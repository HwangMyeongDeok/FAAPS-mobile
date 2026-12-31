/** Setup wizard, study-plan order and roadmap terms. */
import { firstIncompleteStep, isTerminalOnboardingError, setupStateOf, stepFromError } from "@/modules/onboarding/steps";
import { validateBoard, type PlanItem } from "@/modules/planning/utils/validateBoard";
import { nextTerm, shortTermCode, termLabel } from "@/modules/study-journey/helpers/customRoadmapPreview";
import { validateAttachment } from "@/lib/api/ai";
import { buildGraduationTermOptions } from "@/modules/study-journey/helpers/graduationTerms";
import { trendInsights, trendPoints } from "@/modules/transcript/format";
import type { StudentProfile, TranscriptRow } from "@/types";

const item = (code: string, semesterNumber: number, prerequisites: PlanItem["prerequisites"] = []): PlanItem => ({
  courseId: code, code, name: code, credits: 3, semesterNumber, prerequisites,
});

test("the wizard opens the first step still to do", () => {
  const profile = (over: object) => ({ ...over }) as StudentProfile;
  expect(firstIncompleteStep(setupStateOf(undefined))).toBe("profile");
  expect(firstIncompleteStep(setupStateOf(profile({ studentCode: "SE182965" })))).toBe("curriculum");
  const chosen = profile({ studentCode: "SE182965", curriculumVersionId: "1" });
  expect(firstIncompleteStep(setupStateOf(chosen))).toBe("flm");
  expect(firstIncompleteStep(setupStateOf(chosen, { flmSaved: true }))).toBe("transcript");
  expect(firstIncompleteStep(setupStateOf(chosen, { flmSaved: true, transcriptRows: 5 }))).toBe("finish");
});

test("backend sentences lead to the step they are about", () => {
  expect(stepFromError(409, "Choose your major and curriculum before finishing the setup.")).toBe("curriculum");
  expect(stepFromError(409, "Choose your specialization and electives before finishing the setup.")).toBe("flm");
  expect(stepFromError(409, "Import your transcript (.xlsx) before finishing the setup.")).toBe("transcript");
  expect(stepFromError(409, "This Student ID is already registered")).toBe("profile");
  expect(stepFromError(500, "Boom")).toBeNull();
  expect(isTerminalOnboardingError(409, "Your academic profile is already set up")).toBe(true);
});

test("a prerequisite must come in an earlier term", () => {
  const pre = [{ code: "PRF192", groupNo: 1 }];
  expect(validateBoard([item("PRF192", 1), item("PRO192", 2, pre)], new Set())).toEqual([]);
  expect(validateBoard([item("PRF192", 2), item("PRO192", 2, pre)], new Set())).toHaveLength(1);
  expect(validateBoard([item("PRF192", 0), item("PRO192", 2, pre)], new Set())).toHaveLength(1);
  expect(validateBoard([item("PRO192", 2, pre)], new Set(["PRF192"]))).toEqual([]);
  expect(validateBoard([item("PRO192", 0, pre)], new Set())).toEqual([]);
});

test("a prerequisite outside the curriculum, or in a finished term, never blocks", () => {
  expect(validateBoard([item("OJT202", 6, [{ code: "JPD133", groupNo: 1 }])], new Set())).toEqual([]);
  const late = [item("PRF192", 3), item("PRO192", 2, [{ code: "PRF192", groupNo: 1 }])];
  expect(validateBoard(late, new Set(), 3)).toEqual([]);
  expect(validateBoard(late, new Set(), 2)).toHaveLength(1);
});

test("one group is OR, several groups are AND", () => {
  const or = [{ code: "A", groupNo: 1 }, { code: "B", groupNo: 1 }];
  expect(validateBoard([item("B", 1), item("C", 2, or)], new Set())).toEqual([]);
  const and = [{ code: "A", groupNo: 1 }, { code: "B", groupNo: 2 }];
  expect(validateBoard([item("A", 2), item("B", 1), item("C", 2, and)], new Set())).toHaveLength(1);
});

test("roadmap terms", () => {
  expect(nextTerm("SP2026")).toBe("SU2026");
  expect(nextTerm("FA2026")).toBe("SP2027");
  expect(termLabel("SU2026")).toBe("Summer 2026");
  expect(shortTermCode("FA2026")).toBe("FA26");
});

test("AI attachments: type and size", () => {
  expect(validateAttachment({ name: "Bang_diem.XLSX", size: 10 })).toBeNull();
  expect(validateAttachment({ name: "a.exe" })).toMatch(/Unsupported/);
  expect(validateAttachment({ name: "a.pdf", size: 11 * 1024 * 1024 })).toMatch(/10 MB/);
});

test("the term in progress does not count as credits not earned", () => {
  const term = (code: string, creditsEnrolled: number, creditsEarned: number, semesterGpa: number, cumulativeGpa: number, creditsInProgress = 0) => ({
    code, name: code, creditsEnrolled, creditsEarned, creditsInProgress, semesterGpa, cumulativeGpa, standing: null,
  });
  const insights = trendInsights(
    trendPoints([term("SP2026", 17, 17, 7.4, 7.4), term("SU2026", 15, 12, 5.2, 6.4), term("FA2026", 15, 0, 0, 6.4, 15)]),
  );
  expect(insights).toMatchObject({ termCount: 2, avgEarned: 14.5, notEarned: 3, termsNotEarned: 1 });

  // One course of the running term has a mark, the other four are still being studied.
  const running = trendInsights(trendPoints([term("SU2026", 17, 17, 7.4, 7.4), term("FA2026", 15, 3, 7.25, 7.4, 12)]));
  expect(running).toMatchObject({ termCount: 1, avgEarned: 17, notEarned: 0, termsNotEarned: 0 });
});

test("graduation terms start where the roadmap planner says they can", () => {
  const row = (courseCode: string, semesterCode: string) =>
    ({ courseCode, semesterCode, status: "PASSED" }) as TranscriptRow;
  const input = {
    transcriptByCode: new Map([
      ["CSI106", row("CSI106", "SP2025")],
      ["FRS301", row("FRS301", "FA2026")],
    ]),
    effectiveCurrentSem: 5,
    plannableCredits: 67,
    maxCreditsPerTerm: 21,
  };
  expect(buildGraduationTermOptions(input)[0].code).toBe("SP2028");
  const outlook = {
    startTerm: "SP2027", earliestTerm: "SU2028", recommendedTerm: "FA2028", remainingCredits: 67, maxCreditsPerTerm: 21,
  };
  const options = buildGraduationTermOptions({ ...input, outlook });
  expect(options[0].code).toBe("SU2028");
  expect(options.find((o) => o.recommended)?.code).toBe("FA2028");
});
