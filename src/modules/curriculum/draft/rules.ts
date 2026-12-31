/**
 * The Draft: the courses the student picks for the next term, and the rules
 * for adding and removing them.
 *
 * Ported from faaps-fe `learning/components/curriculum` (`curriculumBlockRules`,
 * `curriculumPrereqRules`, `curriculumDraftHelpers`, `useCurriculumScheduleActions`)
 * so both apps show the same Draft from the same saved placements. Only the
 * Draft is kept here: other terms are planned on the Study plan screen.
 */
import type { AcademicBlockConfig } from "@/lib/api/academic-blocks";
import type { BlockPlacement, BlockPlacementBatch } from "@/lib/api/curriculum";
import { classifyStatus, nextCalendarTerm } from "@/modules/study-journey/helpers/graduationTerms";
import type { CurriculumCourse, TranscriptRow } from "@/types";

/** Semester number the backend stores for "in the Draft" (or taken out of it). */
export const DRAFT_SEM = 99;

export interface TermBlock {
  code: string;
  shortName: string;
  blockType: string;
  maxCourses: number;
  maxCredits: number;
}

export interface DraftCourse extends CurriculumCourse {
  /** The curriculum term, with English prep and PE spread over the prep terms like web. */
  defaultSemester: number;
  placement?: BlockPlacement;
}

export interface DraftInput {
  courses: CurriculumCourse[];
  placements: BlockPlacement[];
  transcript: Map<string, TranscriptRow>;
  prerequisites: Record<string, string[]>;
  config: AcademicBlockConfig | undefined;
  currentSemester: number;
}

export interface DraftState {
  nextTerm: string;
  blocks: TermBlock[];
  draft: DraftCourse[];
  /** Courses that can still be picked: not passed, not studied now, not planned for a later term. */
  pool: DraftCourse[];
  credits: number;
  maxCourses: number;
  maxCredits: number;
  all: DraftCourse[];
  passed: Set<string>;
  prereqs: Map<string, Set<string>>;
  currentSemester: number;
  placements: BlockPlacement[];
}

const ENGLISH_PREP_RE = /^(PEN|TRS|LUK)\d+/i;
const OJT_RE = /^OJT/i;
const ORIENT_RE = /^OTP/i;
const CAPSTONE_RE = /490|_GRA_/i;
const PE_RE = /^(VOV|COV)\d+|^PHE_/i;
const PE_SEQ_RE = /^(VOV|COV)(\d+)$/i;

export const keyOf = (code: string) => code.trim().toUpperCase();

function termBlocks(config: AcademicBlockConfig | undefined): TermBlock[] {
  const active = (config?.blocks ?? []).filter((b) => b.active && b.blockType !== "PREP");
  if (active.length > 0) {
    return active.map((b) => ({
      code: b.code,
      shortName: /^BLOCK_\d+W$/i.test(b.code) ? `Block ${b.durationWeeks}W` : b.name.split("(")[0].trim() || b.name,
      blockType: b.blockType.toUpperCase(),
      maxCourses: Math.max(1, b.maxCourses),
      maxCredits: Math.max(0, b.maxCredits),
    }));
  }
  return [
    { code: "BLOCK_10W", shortName: "Block 10W", blockType: "MAIN", maxCourses: 6, maxCredits: 18 },
    { code: "BLOCK_5W", shortName: "Block 5W", blockType: "FAST", maxCourses: 3, maxCredits: 9 },
    { code: "BLOCK_3W", shortName: "Block 3W", blockType: "INTENSIVE", maxCourses: 2, maxCredits: 6 },
  ];
}

const mainBlock = (blocks: TermBlock[]) => blocks.find((b) => b.blockType === "MAIN") ?? blocks[0];

/** Where a course sits by default: English prep and PE are spread over the prep terms, then one PE per term. */
function withDefaults(raw: CurriculumCourse[], placements: BlockPlacement[], perPrep: number): DraftCourse[] {
  const placed = new Map(
    placements
      .filter((p) => p.semesterNumber !== DRAFT_SEM && p.planMode !== "DRAFT" && p.planMode !== "EXCLUDED")
      .map((p) => [keyOf(p.courseCode), p]),
  );
  const isPe = (c: CurriculumCourse) =>
    (c.groupName ?? "").toLowerCase() === "physical education" || PE_RE.test(c.code.trim());
  const free = raw.filter((c) => !placed.has(keyOf(c.code)));
  const prep = free.filter((c) => !isPe(c) && c.semesterNumber === 0);
  const english = prep.filter((c) => ENGLISH_PREP_RE.test(c.code.trim())).sort((a, b) => a.code.localeCompare(b.code));
  const foundation = prep.filter((c) => !ENGLISH_PREP_RE.test(c.code.trim()));
  const pe = free.filter(isPe).sort((a, b) => a.semesterNumber - b.semesterNumber || a.code.localeCompare(b.code));
  const prepCount = Math.max(
    Math.ceil(english.length / perPrep),
    foundation.length > 0 || pe.some((c) => c.semesterNumber === 0) ? 1 : 0,
    ...[...placed.values()].map((p) => -p.semesterNumber),
  );

  const auto = new Map<string, number>();
  english.forEach((c, i) => auto.set(keyOf(c.code), -(Math.floor(i / perPrep) + 1)));
  foundation.forEach((c) => auto.set(keyOf(c.code), -1));
  pe.forEach((c, i) => auto.set(keyOf(c.code), i < prepCount ? -(i + 1) : Math.max(1, i - prepCount + 1)));

  return raw.map((c) => ({
    ...c,
    defaultSemester: auto.get(keyOf(c.code)) ?? c.semesterNumber,
    placement: placed.get(keyOf(c.code)),
  }));
}

/** Prerequisites inside the curriculum, plus the implied PE order (VOV114 → VOV124 → VOV134). */
function prereqMap(all: DraftCourse[], db: Record<string, string[]>): Map<string, Set<string>> {
  const known = new Set(all.map((c) => keyOf(c.code)));
  const map = new Map<string, Set<string>>();
  const add = (code: string, pre: string) => {
    if (code === pre || !known.has(code) || !known.has(pre)) return;
    map.set(code, (map.get(code) ?? new Set<string>()).add(pre));
  };
  for (const [code, list] of Object.entries(db)) for (const p of list) add(keyOf(code), keyOf(p));
  const pe = new Map<string, { code: string; n: number }[]>();
  for (const c of all) {
    const m = PE_SEQ_RE.exec(c.code.trim());
    if (m) pe.set(keyOf(m[1]), [...(pe.get(keyOf(m[1])) ?? []), { code: keyOf(c.code), n: Number(m[2]) }]);
  }
  for (const list of pe.values()) {
    list.sort((a, b) => a.n - b.n);
    for (let i = 1; i < list.length; i++) add(list[i].code, list[i - 1].code);
  }
  return map;
}

export function buildDraftState(input: DraftInput): DraftState {
  const { transcript, placements, currentSemester } = input;
  const all = withDefaults(input.courses, placements, Math.max(1, input.config?.limits.prepPartsPerSemester ?? 2));
  // A requirement met by a substitute course counts as passed, as it does on the server.
  const statusOf = (c: DraftCourse) => (c.satisfiedViaCode ? "PASSED" : classifyStatus(transcript.get(keyOf(c.code))));
  const passed = new Set(all.filter((c) => statusOf(c) === "PASSED").map((c) => keyOf(c.code)));
  for (const [code, row] of transcript) if (classifyStatus(row) === "PASSED") passed.add(code);
  const prereqs = prereqMap(all, input.prerequisites);
  const inDraft = new Map(placements.filter((p) => p.semesterNumber === DRAFT_SEM).map((p) => [keyOf(p.courseCode), p]));

  const draft: DraftCourse[] = [];
  const pool: DraftCourse[] = [];
  for (const c of all) {
    const code = keyOf(c.code);
    const status = statusOf(c);
    if (status === "PASSED" || status === "IN_PROGRESS") continue;
    const p = inDraft.get(code);
    if (p && p.planMode !== "EXCLUDED") {
      draft.push({ ...c, placement: p });
      continue;
    }
    // The current term's courses are in the Draft on their own once their prerequisites are passed.
    if (
      !p &&
      !c.placement &&
      status === "NOT_TAKEN" &&
      c.defaultSemester === currentSemester &&
      [...(prereqs.get(code) ?? [])].every((x) => passed.has(x))
    ) {
      draft.push(c);
      continue;
    }
    const plannedLater = !p && c.placement && c.placement.semesterNumber >= currentSemester;
    if (p || (!plannedLater && (status === "FAILED" || c.defaultSemester <= currentSemester))) pool.push(c);
  }

  return {
    nextTerm: nextCalendarTerm(transcript.values()),
    blocks: termBlocks(input.config),
    draft,
    pool,
    credits: draft.reduce((s, c) => s + c.credits, 0),
    maxCourses: input.config?.limits.maxCoursesPerSemester ?? 7,
    maxCredits: input.config?.limits.maxCreditsPerSemester ?? 21,
    all,
    passed,
    prereqs,
    currentSemester,
    placements,
  };
}

/** The block a Draft course runs in; without a choice, the main one. */
export function blockOf(state: DraftState, course: DraftCourse): TermBlock {
  const code = course.placement?.semesterNumber === DRAFT_SEM ? keyOf(course.placement.blockCode) : null;
  return state.blocks.find((b) => b.code.toUpperCase() === code) ?? mainBlock(state.blocks);
}

/** Internship, English levels and orientation have a fixed place, so the student cannot pick them. */
function fixedReason(course: DraftCourse): string | null {
  const code = keyOf(course.code);
  if (OJT_RE.test(code)) return `${course.code} is the internship term and is not picked here.`;
  if (ENGLISH_PREP_RE.test(code)) return `${course.code} is an English prep level and belongs to the prep term.`;
  if (ORIENT_RE.test(code)) return `${course.code} is fixed in the orientation weeks.`;
  return null;
}

export const isFixed = (course: DraftCourse) => fixedReason(course) !== null;

/** Block 3W starts after the 10W and 5W blocks; two 5W blocks can follow each other. */
const runsAfter = (later: TermBlock, earlier: TermBlock) =>
  (later.blockType === "INTENSIVE" && earlier.blockType !== "INTENSIVE") ||
  (later.blockType === "FAST" && earlier.blockType === "FAST");

/** Puts a course into a block: why it cannot go there, or the Draft courses that must leave first. */
function checkBlock(state: DraftState, course: DraftCourse, block: TermBlock): { error: string | null; ejected: DraftCourse[] } {
  const no = (error: string) => ({ error, ejected: [] });
  const code = keyOf(course.code);
  if (CAPSTONE_RE.test(code) && block.blockType !== "MAIN") return no(`${course.code} needs a full main block.`);

  const others = state.draft.filter((c) => keyOf(c.code) !== code);
  const byCode = new Map(others.map((c) => [keyOf(c.code), c]));
  for (const pre of state.prereqs.get(code) ?? []) {
    if (state.passed.has(pre)) continue;
    const there = byCode.get(pre);
    if (!there) return no(`${course.code} needs ${pre} first. Pass ${pre} or add it to the Draft.`);
    if (!runsAfter(block, blockOf(state, there))) {
      return no(`${course.code} cannot run at the same time as its prerequisite ${pre}. Use Block 3W.`);
    }
  }

  // Courses already picked that need this one leave the Draft, and so do the ones that need those.
  const out = new Set<string>();
  const queue = [code];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const [dep, pres] of state.prereqs) {
      const there = byCode.get(dep);
      if (!there || out.has(dep) || !pres.has(cur)) continue;
      if (cur === code && runsAfter(blockOf(state, there), block)) continue;
      out.add(dep);
      queue.push(dep);
    }
  }

  const stay = others.filter((c) => !out.has(keyOf(c.code)));
  const sameBlock = stay.filter((c) => !isFixed(c) && blockOf(state, c).code === block.code);
  const sum = (list: DraftCourse[]) => list.reduce((s, c) => s + c.credits, 0);
  if (sameBlock.length >= block.maxCourses) return no(`${block.shortName} is full (max ${block.maxCourses} courses).`);
  if (block.maxCredits > 0 && sum(sameBlock) + course.credits > block.maxCredits) {
    return no(`Over the ${block.shortName} limit of ${block.maxCredits} credits.`);
  }
  const term = stay.filter((c) => !isFixed(c));
  if (state.maxCourses > 0 && term.length + 1 > state.maxCourses) return no(`Max ${state.maxCourses} courses per term.`);
  if (state.maxCredits > 0 && sum(term) + course.credits > state.maxCredits) {
    return no(`Over the term limit of ${state.maxCredits} credits.`);
  }
  return { error: null, ejected: others.filter((c) => out.has(keyOf(c.code))) };
}

const exclude = (code: string) => ({
  courseCode: code,
  semesterNumber: DRAFT_SEM,
  blockCode: "NONE",
  planMode: "EXCLUDED" as const,
});

/** A course of the current term comes back on its own, so leaving it out has to be saved. */
function leaveDraft(state: DraftState, courses: DraftCourse[]): Required<BlockPlacementBatch> {
  return {
    upserts: courses.filter((c) => c.defaultSemester === state.currentSemester).map((c) => exclude(c.code)),
    removeCodes: courses.filter((c) => c.defaultSemester !== state.currentSemester).map((c) => c.code),
  };
}

export type AddResult =
  | { ok: true; block: TermBlock; ejected: string[]; change: BlockPlacementBatch }
  | { ok: false; error: string };

/** Adds (or moves) a course; without a block, the first one with room that respects the prerequisites. */
export function planAdd(state: DraftState, course: DraftCourse, target?: TermBlock): AddResult {
  const fixed = fixedReason(course);
  if (fixed) return { ok: false, error: fixed };
  let error: string | null = null;
  for (const block of target ? [target] : state.blocks) {
    const check = checkBlock(state, course, block);
    if (check.error) {
      // The main block's reason is the one worth reading.
      if (!error || block === mainBlock(state.blocks)) error = check.error;
      continue;
    }
    const left = leaveDraft(state, check.ejected);
    return {
      ok: true,
      block,
      ejected: check.ejected.map((c) => c.code),
      change: {
        upserts: [
          { courseCode: course.code, semesterNumber: DRAFT_SEM, blockCode: block.code, planMode: "DRAFT" },
          ...left.upserts,
        ],
        removeCodes: left.removeCodes,
      },
    };
  }
  return { ok: false, error: error ?? "This course cannot be added." };
}

/** Takes courses out, together with the picked ones that needed them. */
export function planRemove(state: DraftState, course: DraftCourse): { change: BlockPlacementBatch; alsoLeft: string[] } {
  const out = new Set([keyOf(course.code)]);
  for (let grew = true; grew; ) {
    grew = false;
    for (const c of state.draft) {
      const code = keyOf(c.code);
      if (!out.has(code) && [...(state.prereqs.get(code) ?? [])].some((p) => out.has(p))) {
        out.add(code);
        grew = true;
      }
    }
  }
  const leaving = state.draft.filter((c) => out.has(keyOf(c.code)));
  return {
    change: leaveDraft(state, leaving),
    alsoLeft: leaving.filter((c) => keyOf(c.code) !== keyOf(course.code)).map((c) => c.code),
  };
}

/** Empties the Draft, except the courses with a fixed place. */
export function planClear(state: DraftState): BlockPlacementBatch {
  return leaveDraft(state, state.draft.filter((c) => !isFixed(c)));
}

/** Back to the curriculum's own courses for this term. */
export function planDefault(state: DraftState): BlockPlacementBatch {
  return { removeCodes: state.placements.filter((p) => p.semesterNumber === DRAFT_SEM).map((p) => p.courseCode) };
}
