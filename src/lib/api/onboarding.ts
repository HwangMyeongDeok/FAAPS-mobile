/**
 * Onboarding service — ported from faaps-fe
 * `src/modules/auth/services/onboardingService.ts` (+ profile curriculum and
 * `studentAcademicService` FLM preferences / onboarding completion).
 *
 *   PUT  /api/student/onboarding                   → complete registration
 *                                                   (studentCode, dateOfBirth,
 *                                                   phone; curriculumVersionId
 *                                                   optional)
 *   GET  /api/student/onboarding/curriculums        → active curriculums
 *   PUT  /api/student/profile/curriculum            → choose/change curriculum
 *   GET  /api/student/profile/flm-preferences       → specialization/electives
 *   PUT  /api/student/profile/flm-preferences       → save them
 *   POST /api/student/profile/onboarding/complete   → finish the first-login setup
 *
 * The last call is what the web `StudentOnboardingModal` does: the backend
 * only accepts it once a curriculum, at least one FLM preference and a
 * non-empty transcript are saved (it answers 409 otherwise).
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

/** `StudentFlmPreferencesService.PreferencesView` */
export interface FlmPreferencesView {
  comboCode: string | null;
  englishPrep: string | null;
  musicalInstrument: string | null;
  physicalEducation: string | null;
  combos: FlmComboOption[];
  englishOptions: FlmNamedOption[];
  instrumentOptions: FlmNamedOption[];
  physicalEducationOptions: FlmNamedOption[];
}

export interface FlmSlotCourse {
  courseId?: string | null;
  code: string;
  name: string;
  credits: number;
}

export interface FlmComboOption {
  code: string;
  label: string;
  courses: FlmSlotCourse[];
}

export interface FlmNamedOption {
  code: string;
  label: string;
}

/** `StudentFlmPreferencesController.UpdateFlmPreferencesRequest` */
export interface SaveFlmPreferencesBody {
  comboCode?: string | null;
  englishPrep?: string | null;
  musicalInstrument?: string | null;
  physicalEducation?: string | null;
}

/** `GET /api/student/profile/flm-preferences` */
export async function getFlmPreferences(): Promise<FlmPreferencesView> {
  return http.get<FlmPreferencesView>("/api/student/profile/flm-preferences");
}

/** `PUT /api/student/profile/flm-preferences` */
export async function saveFlmPreferences(
  body: SaveFlmPreferencesBody,
): Promise<FlmPreferencesView> {
  return http.put<FlmPreferencesView>("/api/student/profile/flm-preferences", body);
}

/**
 * `POST /api/student/profile/onboarding/complete`
 *
 * No body: the backend reads the student from the session. Answers 409 with
 * the reason (missing curriculum / specialization / transcript) when the
 * setup is not ready yet.
 */
export async function completeProfileOnboarding(): Promise<StudentProfile> {
  return http.post<StudentProfile>("/api/student/profile/onboarding/complete");
}
