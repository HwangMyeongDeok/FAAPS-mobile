/**
 * React Query hooks for the student's study plans.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiErrorMessage } from "@/lib/apiError";
import type { PlanSemester } from "@/types";
import {
  getSemesters,
  getStudyPlanVersions,
  getStudyPlans,
  saveStudyPlan,
  submitRoadmapPlan,
  submitStudyPlan,
  validateStudyPlan,
} from "@/lib/api/planning";

export const planningKeys = {
  all: ["planning"] as const,
  plans: () => ["planning", "plans"] as const,
  semesters: () => ["planning", "semesters"] as const,
  issues: (planId: string) => ["planning", "issues", planId] as const,
  versions: (planId: string) => ["planning", "versions", planId] as const,
};

export function useStudyPlans() {
  return useQuery({
    queryKey: planningKeys.plans(),
    queryFn: getStudyPlans,
    staleTime: 5 * 60_000,
  });
}

export function usePlanSemesters() {
  return useQuery({
    queryKey: planningKeys.semesters(),
    queryFn: getSemesters,
    staleTime: 30 * 60_000,
  });
}

export function usePlanIssues(planId: string | null) {
  return useQuery({
    queryKey: planId ? planningKeys.issues(planId) : ["planning", "issues", "none"],
    queryFn: () => validateStudyPlan(planId!),
    enabled: !!planId,
    staleTime: 60_000,
  });
}

export function useSaveStudyPlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      semesterId: string;
      planType?: string;
      courseIds: string[];
    }) => saveStudyPlan(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: planningKeys.all });
    },
  });
}

export function useSubmitStudyPlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (planId: string) => submitStudyPlan(planId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: planningKeys.all });
    },
  });
}

/** Every version of one semester's plan, newest first (history and review notes). */
export function useStudyPlanVersions(planId: string | null) {
  return useQuery({
    queryKey: planId ? planningKeys.versions(planId) : ["planning", "versions", "none"],
    queryFn: () => getStudyPlanVersions(planId!),
    enabled: !!planId,
    staleTime: 30_000,
  });
}

/** The outcome of saving one term. */
export interface PersistedTerm {
  semesterNumber: number;
  semesterId: string;
  planId: string | null;
  /** The backend's own issues for the saved plan. */
  issues: string[];
  submitted: boolean;
  error: string | null;
}

/**
 * Saves every term of the board as a plan, and submits each saved plan when
 * `submit` is true.
 *
 * Ported from web's `persistSemesterColumns`: one request per term, in order,
 * and a failure never stops the following terms. The difference is the
 * result: web only counts successes, mobile returns one entry per term so the
 * UI can name exactly which term failed and why (the spec's partial-save case).
 */
export function usePersistBoard() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      terms: { semesterNumber: number; semester: PlanSemester; courseIds: string[] }[];
      submit: boolean;
    }): Promise<PersistedTerm[]> => {
      const results: PersistedTerm[] = [];
      for (const term of input.terms) {
        try {
          if (!term.semester.id) {
            // The school has not created this semester: only sending by term
            // code can, and it saves and submits in one request.
            const sent = await submitRoadmapPlan({
              terms: [{ semesterCode: term.semester.code, courseIds: term.courseIds }],
            });
            results.push({
              semesterNumber: term.semesterNumber,
              semesterId: sent.header.semesterId,
              planId: sent.header.id,
              issues: sent.issues ?? [],
              submitted: true,
              error: null,
            });
            continue;
          }
          const saved = await saveStudyPlan({
            semesterId: term.semester.id,
            planType: "REGULAR",
            courseIds: term.courseIds,
          });
          let submitted = false;
          if (input.submit) {
            await submitStudyPlan(saved.header.id);
            submitted = true;
          }
          results.push({
            semesterNumber: term.semesterNumber,
            semesterId: term.semester.id,
            planId: saved.header.id,
            issues: saved.issues ?? [],
            submitted,
            error: null,
          });
        } catch (error) {
          results.push({
            semesterNumber: term.semesterNumber,
            semesterId: term.semester.id,
            planId: null,
            issues: [],
            submitted: false,
            error: apiErrorMessage(error),
          });
        }
      }
      return results;
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: planningKeys.all });
    },
  });
}
