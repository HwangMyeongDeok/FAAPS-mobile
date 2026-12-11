/**
 * Student-ID helpers — ported from faaps-fe
 * `src/modules/management/utils/accountRules.ts` (`parseStudentId`) so the
 * curriculum picker filters exactly like the web `MajorCurriculumCard`.
 *
 * `SE182965` -> campus `S` (Ho Chi Minh), group `E` (Engineering), cohort `K18`.
 */
import { STUDENT_CODE_PATTERN } from "@/modules/auth/schemas/register.schema";

export const FPT_CAMPUSES: Record<string, string> = {
  Q: "Quy Nhon",
  D: "Da Nang",
  H: "Ha Noi",
  S: "Ho Chi Minh",
  C: "Can Tho",
};

export const FPT_ACADEMIC_GROUPS: Record<string, string> = {
  E: "Engineering",
  S: "Studies & Business",
  A: "Arts & Languages",
};

export interface StudentIdentity {
  code: string;
  campusCode: string;
  campusName: string;
  groupCode: string;
  groupName: string;
  cohort: string;
}

/** Reads campus, academic group and cohort from a Student ID, or null. */
export function parseStudentId(raw: string | null | undefined): StudentIdentity | null {
  const code = (raw ?? "").trim().toUpperCase();
  if (!STUDENT_CODE_PATTERN.test(code)) return null;
  const campusCode = code.slice(0, 1);
  const groupCode = code.slice(1, 2);
  return {
    code,
    campusCode,
    campusName: FPT_CAMPUSES[campusCode] ?? campusCode,
    groupCode,
    groupName: FPT_ACADEMIC_GROUPS[groupCode] ?? groupCode,
    cohort: `K${Number(code.slice(2, 4))}`,
  };
}
