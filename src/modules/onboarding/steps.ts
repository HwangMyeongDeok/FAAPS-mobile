/**
 * F3 wizard model: the five steps of the first-login setup, and the mapping
 * from a backend 409 to the step that is actually missing.
 *
 * The backend (`StudentAcademicService.completeOnboarding`) re-checks every
 * requirement and answers 409 with one sentence per missing piece. Parsing
 * that sentence is the only way to send the student back to the right step
 * instead of showing a dead-end error.
 */
import type { StudentProfile } from "@/types";

export type StepKey = "profile" | "curriculum" | "flm" | "transcript" | "finish";

export interface WizardStep {
  key: StepKey;
  title: string;
  short: string;
}

export const WIZARD_STEPS: WizardStep[] = [
  { key: "profile", title: "Your student details", short: "Details" },
  { key: "curriculum", title: "Major & curriculum", short: "Major" },
  { key: "flm", title: "Specialization & electives", short: "Electives" },
  { key: "transcript", title: "Import transcript", short: "Transcript" },
  { key: "finish", title: "Finish setup", short: "Finish" },
];

export const stepIndexOf = (key: StepKey): number =>
  Math.max(0, WIZARD_STEPS.findIndex((s) => s.key === key));

/** What the wizard knows about the student's progress at one moment. */
export interface SetupState {
  hasStudentCode: boolean;
  hasCurriculum: boolean;
  hasFlmPreference: boolean;
  hasTranscript: boolean;
  onboardingCompleted: boolean;
}

export const setupStateOf = (
  profile: StudentProfile | undefined,
  extras: { flmSaved?: boolean; transcriptRows?: number } = {},
): SetupState => ({
  hasStudentCode: !!profile?.studentCode,
  hasCurriculum: !!profile?.curriculumVersionId,
  hasFlmPreference: !!extras.flmSaved,
  hasTranscript: (extras.transcriptRows ?? 0) > 0,
  onboardingCompleted: !!profile?.onboardingCompleted,
});

/**
 * The first step the student still has to do, or "finish" when everything
 * required is saved. Used to jump straight to the right step after a reload,
 * after a refetch-on-focus, or after a 409.
 */
export function firstIncompleteStep(state: SetupState): StepKey {
  if (!state.hasStudentCode) return "profile";
  if (!state.hasCurriculum) return "curriculum";
  if (!state.hasFlmPreference) return "flm";
  if (!state.hasTranscript) return "transcript";
  return "finish";
}

/**
 * Reads a backend rejection and names the step that caused it.
 *
 * Messages come from faaps-be:
 *   · "Choose your major and curriculum before finishing the setup."
 *   · "Choose your specialization and electives before finishing the setup."
 *   · "Import your transcript (.xlsx) before finishing the setup."
 *   · "Your academic profile is already set up" / "This Student ID is already registered"
 *   · "Cannot change curriculum once grades have been recorded. ..."
 */
export function stepFromError(status: number, message: string): StepKey | null {
  const text = message.toLowerCase();
  if (text.includes("specialization") || text.includes("elective")) return "flm";
  if (text.includes("transcript")) return "transcript";
  if (text.includes("curriculum") || text.includes("major") || text.includes("grades")) {
    return "curriculum";
  }
  if (text.includes("student id") || text.includes("student code") || text.includes("phone")
    || text.includes("date of birth")) {
    return "profile";
  }
  // 409 without a recognisable sentence: the setup is somewhere in the middle.
  if (status === 409) return "finish";
  return null;
}

/** Session-level failures: nothing the wizard can fix by retrying a step. */
export function isTerminalOnboardingError(status: number, message: string): boolean {
  const text = message.toLowerCase();
  if (status === 401 || status === 403) return true;
  return text.includes("already set up") || text.includes("already completed");
}
