/**
 * React Query hooks of the Study Journey: goals, roadmap versions, the
 * generation calls (SYSTEM / AI), the custom editor save, the version the
 * student follows, and the roadmap submission to the advisor.
 *
 * Ported from faaps-fe `useStudyJourneyGoals.ts` and the roadmap mutations of
 * `useAiStudentMutations.ts`, keeping the same invalidations:
 *   · the roadmap and its versions after every generation / save / selection;
 *   · the followed roadmap also shapes the study plan and curriculum draft,
 *     so planning and curriculum queries are refreshed too.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  generateAiRoadmap,
  generateSystemRoadmap,
  getAiRoadmapVersions,
  getStudyJourneyGoal,
  saveAiCustomRoadmap,
  saveStudyJourneyGoal,
  selectAiRoadmapVersion,
} from "@/lib/api/ai";
import { getAcademicBlockConfig } from "@/lib/api/academic-blocks";
import { submitRoadmapPlan, type SubmitRoadmapPlanInput } from "@/lib/api/planning";
import { apiErrorMessage } from "@/lib/apiError";
import { toast } from "@/lib/toast";
import { curriculumKeys } from "@/modules/curriculum/hooks/useGroupedCourses";
import { planningKeys } from "@/lib/queries/planning";
import type {
  AiRoadmap,
  AiRoadmapRequest,
  AiRoadmapVersionKind,
  AiRoadmapVersions,
  SaveAiCustomRoadmapRequest,
  StudyJourneyGoal,
} from "@/types/ai";

export const studyJourneyKeys = {
  all: ["study-journey"] as const,
  goal: () => ["study-journey", "goal"] as const,
  versions: () => ["study-journey", "roadmap-versions"] as const,
  blockConfig: () => ["study-journey", "academic-blocks"] as const,
};

/** The saved goals (`GET /student/study-journey`). */
export function useStudyJourneyGoal() {
  return useQuery({
    queryKey: studyJourneyKeys.goal(),
    queryFn: getStudyJourneyGoal,
    staleTime: 60_000,
    retry: false,
  });
}

/** The semester limits the school sets, used for the graduation window and the credit caps. */
export function useAcademicBlockConfig() {
  return useQuery({
    queryKey: studyJourneyKeys.blockConfig(),
    queryFn: getAcademicBlockConfig,
    staleTime: 5 * 60_000,
  });
}

/** The SYSTEM, AI and CUSTOM roadmap versions plus the active one. */
export function useRoadmapVersions() {
  return useQuery({
    queryKey: studyJourneyKeys.versions(),
    queryFn: getAiRoadmapVersions,
  });
}

/** Saves the goals; the answer is written into the cache like web does. */
export function useSaveStudyJourneyGoal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (goal: StudyJourneyGoal) => saveStudyJourneyGoal(goal),
    onSuccess: (next) => {
      qc.setQueryData(studyJourneyKeys.goal(), next);
    },
    onError: (error) => toast.error(apiErrorMessage(error, "Could not save your Study Journey goals.")),
  });
}

/** Everything a new or selected roadmap changes. */
function invalidateRoadmap(qc: ReturnType<typeof useQueryClient>) {
  qc.invalidateQueries({ queryKey: studyJourneyKeys.versions() });
  qc.invalidateQueries({ queryKey: ["ai", "roadmap"] });
  // The roadmap the student follows shapes their Draft and plan terms.
  qc.invalidateQueries({ queryKey: planningKeys.all });
  qc.invalidateQueries({ queryKey: curriculumKeys.all });
}

/** `POST /student/ai/roadmap` — the SYSTEM version. */
export function useGenerateSystemRoadmap() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { request: AiRoadmapRequest; signal?: AbortSignal }) =>
      generateSystemRoadmap(input.request, input.signal),
    onSuccess: () => {
      toast.success("Your system roadmap is ready.");
      invalidateRoadmap(qc);
    },
    onError: (error) => {
      if (isCancelled(error)) return;
      toast.error(apiErrorMessage(error, "Unable to generate a study roadmap."));
    },
  });
}

/**
 * `POST /student/ai/roadmap/ai` — the AI version (up to 300 s).
 *
 * Callers use `mutateAsync` rather than `mutate` callbacks: the callbacks of
 * `mutate` are dropped when the component unmounts, which would silently lose
 * the result if the student leaves the screen while the AI is working.
 */
export function useGenerateAiRoadmap() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { request: AiRoadmapRequest; signal?: AbortSignal }) =>
      generateAiRoadmap(input.request, input.signal),
    onSuccess: () => {
      toast.success("The AI version of your roadmap is ready.");
      invalidateRoadmap(qc);
    },
    onError: (error) => {
      if (isCancelled(error)) return;
      toast.error(apiErrorMessage(error, "The AI could not improve your roadmap. Try again."));
    },
  });
}

/** `PUT /student/ai/roadmap/active` — makes a version the one the student follows. */
export function useSelectRoadmapVersion() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (kind: AiRoadmapVersionKind) => selectAiRoadmapVersion(kind),
    onSuccess: (versions: AiRoadmapVersions) => {
      qc.setQueryData(studyJourneyKeys.versions(), versions);
      qc.invalidateQueries({ queryKey: ["ai", "roadmap"] });
      qc.invalidateQueries({ queryKey: planningKeys.all });
      qc.invalidateQueries({ queryKey: curriculumKeys.all });
    },
    onError: (error) => toast.error(apiErrorMessage(error, "Unable to switch the roadmap version.")),
  });
}

/**
 * `PUT /student/ai/roadmap/custom` — saves the student's arrangement.
 *
 * The backend makes the saved plan the active one, so the same queries are
 * refreshed as after a version switch.
 */
export function useSaveCustomRoadmap() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: SaveAiCustomRoadmapRequest) => saveAiCustomRoadmap(input),
    onSuccess: () => {
      toast.success("Your custom roadmap is saved and in use.");
      invalidateRoadmap(qc);
    },
    onError: (error) => toast.error(apiErrorMessage(error, "Unable to save your custom roadmap.")),
  });
}

/**
 * `POST /student/study-plans/submit-roadmap` — sends the roadmap to the advisor.
 *
 * The plan is marked SUBMITTED and the advisor is notified; when the student
 * has no advisor the backend still accepts it but notifies nobody, so the
 * screen checks the assignment first and blocks.
 */
export function useSubmitRoadmapPlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: SubmitRoadmapPlanInput) => submitRoadmapPlan(input),
    onSuccess: (plan) => {
      toast.success(`Sent ${plan.courses.length} courses to your advisor for review.`);
      qc.invalidateQueries({ queryKey: planningKeys.all });
      qc.invalidateQueries({ queryKey: studyJourneyKeys.versions() });
    },
    onError: (error) => toast.error(apiErrorMessage(error, "Could not send your plan to your advisor.")),
  });
}

/** A cancelled request is not a failure: axios reports it as CANCELED. */
export function isCancelled(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  return code === "CANCELED" || code === "ERR_CANCELED";
}

/** The version the student follows, or the first one that exists. */
export function activeRoadmap(versions: AiRoadmapVersions | undefined): AiRoadmap | null {
  if (!versions) return null;
  const byKind: Record<AiRoadmapVersionKind, AiRoadmap | null> = {
    SYSTEM: versions.system,
    AI: versions.ai,
    CUSTOM: versions.custom,
  };
  return (versions.activeKind ? byKind[versions.activeKind] : null) ?? versions.system ?? versions.ai ?? versions.custom;
}
