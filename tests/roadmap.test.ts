/** Study journey: which roadmap a tab shows, and the score field. */
import { currentRoadmap, customTab, shownVersion } from "@/modules/study-journey/helpers/roadmapVersions";
import { buildTermOptions, parseScoreInput } from "@/modules/study-journey/helpers/customRoadmapPreview";
import type { AiRoadmap, AiRoadmapVersions } from "@/types/ai";

const plan = (id: string, generatedAt: string, ...codes: string[]) =>
  ({ id, generatedAt, semesters: codes.map((semesterCode) => ({ semesterCode, courses: [] })) }) as unknown as AiRoadmap;
const versions = (over: Partial<AiRoadmapVersions>): AiRoadmapVersions =>
  ({ activeKind: "SYSTEM", system: null, ai: null, custom: null, customBasedOn: null, ...over });

test("a tab never shows the roadmap of the other tab", () => {
  const onlySystem = versions({ system: plan("s", "2026-12-01T00:00:00") });
  expect(currentRoadmap(onlySystem, "SYSTEM")?.id).toBe("s");
  expect(currentRoadmap(onlySystem, "AI")).toBeNull();
});

test("the student's edit shows on the tab it was made from, until a newer plan replaces it", () => {
  const edited = versions({
    activeKind: "CUSTOM", customBasedOn: "AI",
    system: plan("s", "2026-12-01T00:00:00"), ai: plan("a", "2026-12-02T00:00:00"), custom: plan("c", "2026-12-03T00:00:00"),
  });
  expect(customTab(edited)).toBe("AI");
  expect(shownVersion(edited, "AI")).toBe("CUSTOM");
  expect(shownVersion(edited, "SYSTEM")).toBe("SYSTEM");
  expect(shownVersion({ ...edited, ai: plan("a2", "2026-12-04T00:00:00") }, "AI")).toBe("AI");
});

test("the editor offers the gaps between terms and two terms after the last", () => {
  expect(buildTermOptions(plan("s", "2026-12-01T00:00:00", "SP2027", "FA2027"))).toEqual([
    "SP2027", "SU2027", "FA2027", "SP2028", "SU2028",
  ]);
});

test("a score takes a comma or a point and stays within 0 to 10", () => {
  expect(parseScoreInput("7,5")).toEqual({ value: 7.5, invalid: false });
  expect(parseScoreInput("8.25").value).toBe(8.3);
  expect(parseScoreInput("11").invalid).toBe(true);
  expect(parseScoreInput("")).toEqual({ value: null, invalid: false });
});
