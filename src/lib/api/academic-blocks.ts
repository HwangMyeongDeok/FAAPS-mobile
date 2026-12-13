/**
 * Academic block configuration — the per-semester limits the school sets.
 *
 * Only the student-readable part is needed: `maxCreditsPerSemester` caps the
 * workload of a term, which the Study Journey uses to suggest the graduation
 * term and the credits per term of a roadmap.
 */
import { http } from "@/lib/http";

/** `AcademicBlockConfigService.SemesterLimits` */
export interface AcademicSemesterLimits {
  maxCreditsPerSemester: number;
  maxCoursesPerSemester: number;
  prepPartsPerSemester: number;
}

/** One block (PREP / MAIN / FAST / INTENSIVE) of the academic calendar. */
export interface AcademicBlock {
  id: string;
  code: string;
  name: string;
  blockType: string;
  durationWeeks: number;
  maxCourses: number;
  maxCredits: number;
  sortOrder: number;
  active: boolean;
  description: string | null;
}

/** `AcademicBlockConfigService.ConfigView` */
export interface AcademicBlockConfig {
  limits: AcademicSemesterLimits;
  blocks: AcademicBlock[];
}

/** `GET /api/student/academic-blocks` */
export async function getAcademicBlockConfig(): Promise<AcademicBlockConfig> {
  return http.get<AcademicBlockConfig>("/api/student/academic-blocks");
}
