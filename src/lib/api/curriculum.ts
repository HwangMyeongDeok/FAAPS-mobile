/**
 * Curriculum service — the student's curriculum, its courses and semesters.
 */
import { http } from "@/lib/http";
import type { Curriculum, CurriculumCourse } from "@/types";

/** `GET /api/student/curriculum` */
export async function getCurriculum(): Promise<Curriculum> {
  return http.get<Curriculum>("/api/student/curriculum");
}

/** `StudentBlockPlanService.BlockPlacement` — where the student moved a course; semester 99 is the Draft. */
export interface BlockPlacement {
  courseCode: string;
  semesterNumber: number;
  blockCode: string;
  planMode: "CUSTOM" | "RETAKE" | "DEFERRED" | "EARLY" | "DRAFT" | "EXCLUDED";
  note: string | null;
}

export interface BlockPlacementBatch {
  upserts?: (Omit<BlockPlacement, "note"> & { note?: string | null })[];
  removeCodes?: string[];
}

/** `GET /api/student/curriculum/block-plan` */
export async function getBlockPlan(): Promise<BlockPlacement[]> {
  return http.get<BlockPlacement[]>("/api/student/curriculum/block-plan");
}

/** `GET /api/student/curriculum/block-plan/prerequisites` — course code → prerequisite codes. */
export async function getBlockPlanPrerequisites(): Promise<Record<string, string[]>> {
  return http.get<Record<string, string[]>>("/api/student/curriculum/block-plan/prerequisites");
}

/** `GET /api/student/curriculum/block-plan/equivalents` — course code → codes that count as the same course. */
export async function getBlockPlanEquivalents(): Promise<Record<string, string[]>> {
  return http.get<Record<string, string[]>>("/api/student/curriculum/block-plan/equivalents");
}

/** `PUT /api/student/curriculum/block-plan/batch` — answers the whole new block plan. */
export async function saveBlockPlan(change: BlockPlacementBatch): Promise<BlockPlacement[]> {
  return http.put<BlockPlacement[]>("/api/student/curriculum/block-plan/batch", change);
}

/** `GET /api/student/curriculum/courses` */
export async function getCurriculumCourses(): Promise<CurriculumCourse[]> {
  return http.get<CurriculumCourse[]>("/api/student/curriculum/courses");
}
