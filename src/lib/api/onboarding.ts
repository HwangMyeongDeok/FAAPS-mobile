/**
 * Onboarding service — ported from faaps-fe
 * `src/modules/auth/services/onboardingService.ts` (+ profile curriculum).
 *
 *   PUT /api/student/onboarding          → complete registration (studentCode,
 *                                          dateOfBirth, phone; curriculumVersionId
 *                                          optional — backend derives it from
 *                                          the Student ID when omitted)
 *   GET /api/student/onboarding/curriculums
 *   PUT /api/student/profile/curriculum  → choose/change curriculum
 */
import { http } from "@/lib/http";
import type { StudentProfile } from "@/types";

/** `StudentOnboardingService.CurriculumChoice` */
export interface CurriculumChoice {
  id: string;
  version: string;
  name: string;
  majorCode: string;
  majorName: string;
}

export interface CompleteOnboardingBody {
  studentCode: string;
  dateOfBirth: string;
  phone: string;
}

/** Second step of registration: the first Google sign-in has no academic profile yet. */
export async function completeOnboarding(body: CompleteOnboardingBody): Promise<StudentProfile> {
  return http.put<StudentProfile>("/api/student/onboarding", body);
}

/** Active curriculums the student can pick (major + cohort). */
export async function getCurriculumChoices(): Promise<CurriculumChoice[]> {
  return http.get<CurriculumChoice[]>("/api/student/onboarding/curriculums");
}

/** `PUT /api/student/profile/curriculum` — `{ curriculumVersionId }`. */
export async function changeCurriculum(curriculumVersionId: string): Promise<StudentProfile> {
  return http.put<StudentProfile>("/api/student/profile/curriculum", { curriculumVersionId });
}
