/**
 * The board draft, kept on the device.
 *
 * Ported from the draft part of faaps-fe `studentStudyPlanService`:
 * `localStorage` becomes AsyncStorage, with the same key and value shape
 * (`{ placements, savedAt }`) so an export from web could be read here.
 *
 * The key holds the curriculum id: after a curriculum change the old draft is
 * simply never read again (the spec's "old draft key unused" edge case). It is
 * intentionally not deleted, so switching back finds it again.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";

import { BOARD_POOL } from "./utils/validateBoard";

/** `courseId → semester number` (1-based; a missing entry means the curriculum's own term). */
export type DraftPlacements = Record<string, number>;

export interface StoredDraft {
  placements: DraftPlacements;
  savedAt: number;
}

export const draftKey = (curriculumId: string) => `faaps:study-plan-draft:${curriculumId}`;

/** The saved placements, or null when there is none (or it is unreadable). */
export async function loadDraft(curriculumId: string): Promise<StoredDraft | null> {
  try {
    const raw = await AsyncStorage.getItem(draftKey(curriculumId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredDraft>;
    if (!parsed || typeof parsed.placements !== "object" || parsed.placements === null) return null;
    return {
      placements: parsed.placements as DraftPlacements,
      savedAt: typeof parsed.savedAt === "number" ? parsed.savedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

/** Writes the draft; a full or blocked storage only loses the draft, never the board. */
export async function saveDraft(curriculumId: string, placements: DraftPlacements): Promise<StoredDraft> {
  const draft: StoredDraft = { placements, savedAt: Date.now() };
  try {
    await AsyncStorage.setItem(draftKey(curriculumId), JSON.stringify(draft));
  } catch {
    /* storage full or blocked — the board still works in memory */
  }
  return draft;
}

/** Clears the draft of this curriculum. */
export async function clearDraft(curriculumId: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(draftKey(curriculumId));
  } catch {
    /* best-effort */
  }
}

/**
 * Drops the entries that no longer change anything: a course placed in its
 * curriculum term is stored as "not placed", exactly like web's `move`.
 */
export function prunePlacements(
  placements: DraftPlacements,
  courseId: string,
  semesterNumber: number,
  curriculumSemester: number,
): DraftPlacements {
  const next = { ...placements };
  if (semesterNumber === BOARD_POOL || semesterNumber === curriculumSemester) delete next[courseId];
  else next[courseId] = semesterNumber;
  return next;
}
