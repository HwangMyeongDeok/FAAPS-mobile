/**
 * React Query hooks for the student's course learning plans.
 *
 * The list (`GET /course-learning-plans`) always holds the LATEST version of
 * every course, so screens pick a course's plan from the list by `courseId`.
 * A save creates a new plan id; picking by course keeps the screen on the
 * newest version, and later ticks use the new id.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiErrorMessage } from "@/lib/apiError";
import { toast } from "@/lib/toast";

import {
  createCourseLearningPlan,
  getCourseGrades,
  getCourseLearningPlan,
  getCourseLearningPlanVersions,
  getCourseLearningPlans,
  saveCourseGrades,
  toggleCourseLearningTask,
} from "@/lib/api/course-learning-plan";
import { profileKeys } from "@/lib/queries/profile";
import { transcriptKeys } from "@/lib/queries/transcript";
import { curriculumKeys } from "@/modules/curriculum/hooks/useGroupedCourses";
import type {
  CourseLearningPlan,
  CreateCourseLearningPlanInput,
} from "@/types/course-learning-plan";

export const coursePlanKeys = {
  all: ["course-learning-plans"] as const,
  list: () => ["course-learning-plans", "list"] as const,
  detail: (planId: string) => ["course-learning-plans", "detail", planId] as const,
  grades: (courseId: string) => ["course-learning-plans", "grades", courseId] as const,
  versions: (courseId: string) => ["course-learning-plans", "versions", courseId] as const,
};

/** While a plan is open, pick up ticks made on the web. */
export const PLAN_POLL_INTERVAL = 15_000;

/** Every course learning plan of the student (latest version per course). */
export function useCourseLearningPlans(options: { poll?: boolean } = {}) {
  return useQuery({
    queryKey: coursePlanKeys.list(),
    queryFn: getCourseLearningPlans,
    staleTime: options.poll ? 0 : 5 * 60_000,
    refetchInterval: options.poll ? PLAN_POLL_INTERVAL : false,
    refetchIntervalInBackground: false,
  });
}

/** One plan with its tasks. */
export function useCourseLearningPlan(planId: string | null) {
  return useQuery({
    queryKey: coursePlanKeys.detail(planId ?? ""),
    queryFn: () => getCourseLearningPlan(planId!),
    enabled: !!planId,
    staleTime: 60_000,
  });
}

/** The student's marks in one course. */
export function useCourseGrades(courseId: string) {
  return useQuery({
    queryKey: coursePlanKeys.grades(courseId),
    queryFn: () => getCourseGrades(courseId),
  });
}

/** Saves the marks; a complete sheet also changes the transcript and all it feeds. */
export function useSaveCourseGrades(courseId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ scores, block }: { scores: Record<string, number | null>; block: string | null }) =>
      saveCourseGrades(courseId, scores, block),
    onSuccess: (sheet) => {
      qc.setQueryData(coursePlanKeys.grades(courseId), sheet);
      if (!sheet.syncedToTranscript) return;
      for (const queryKey of [transcriptKeys.all, profileKeys.all, curriculumKeys.all]) {
        void qc.invalidateQueries({ queryKey });
      }
    },
  });
}

/** Every saved version of a course's plan, newest first. */
export function useCoursePlanVersions(plan: { planId: string; courseId: string } | null) {
  return useQuery({
    queryKey: coursePlanKeys.versions(plan?.courseId ?? ""),
    queryFn: () => getCourseLearningPlanVersions(plan!.planId),
    enabled: !!plan,
    staleTime: 0,
  });
}

/** Puts a freshly saved/updated plan in place of its course's entry in the list. */
function replaceInList(old: CourseLearningPlan[] | undefined, plan: CourseLearningPlan) {
  if (!old) return [plan];
  const rest = old.filter((p) => p.header.courseId !== plan.header.courseId);
  const index = old.findIndex((p) => p.header.courseId === plan.header.courseId);
  if (index < 0) return [plan, ...rest];
  const next = [...rest];
  next.splice(index, 0, plan);
  return next;
}

/**
 * Saves a course's whole plan (create, add/edit/delete/reorder tasks).
 * Every call creates a new version.
 */
export function useSaveCourseLearningPlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateCourseLearningPlanInput) => createCourseLearningPlan(input),
    onSuccess: (plan: CourseLearningPlan) => {
      qc.setQueryData<CourseLearningPlan[]>(coursePlanKeys.list(), (old) => replaceInList(old, plan));
      qc.setQueryData(coursePlanKeys.detail(plan.header.id), plan);
      void qc.invalidateQueries({ queryKey: coursePlanKeys.versions(plan.header.courseId) });
      void qc.invalidateQueries({ queryKey: coursePlanKeys.list() });
    },
  });
}

interface ToggleVars {
  planId: string;
  courseId: string;
  taskId: string;
  completed: boolean;
}

function setTaskDone(plan: CourseLearningPlan, taskId: string, completed: boolean): CourseLearningPlan {
  return {
    ...plan,
    tasks: plan.tasks.map((t) => (t.id === taskId ? { ...t, completed } : t)),
  };
}

/**
 * Ticks a task off (or back on), optimistically.
 *
 * The tick shows at once. Taps on the same task run one after another
 * (mutation scope), so fast repeated taps end in the state of the LAST tap.
 * Only the latest version can be ticked: the screen never offers a tick on
 * an old version.
 */
export function useToggleCourseLearningTask(taskId: string) {
  const qc = useQueryClient();
  return useMutation({
    scope: { id: `course-plan-task-${taskId}` },
    mutationFn: (vars: ToggleVars) =>
      toggleCourseLearningTask(vars.planId, vars.taskId, { completed: vars.completed }),
    onMutate: async (vars: ToggleVars) => {
      await qc.cancelQueries({ queryKey: coursePlanKeys.list() });
      qc.setQueryData<CourseLearningPlan[]>(coursePlanKeys.list(), (old) =>
        old?.map((p) => (p.header.id === vars.planId ? setTaskDone(p, vars.taskId, vars.completed) : p)),
      );
    },
    onSuccess: (plan: CourseLearningPlan) => {
      qc.setQueryData(coursePlanKeys.detail(plan.header.id), plan);
    },
    onError: (err) => {
      toast.error(apiErrorMessage(err, "Could not update the task. Please try again."));
    },
    onSettled: () => {
      // Once no tick is in flight, take the server's word for it.
      if (qc.isMutating({ predicate: (m) => m.options.scope?.id?.startsWith("course-plan-task-") ?? false }) <= 1) {
        void qc.invalidateQueries({ queryKey: coursePlanKeys.list() });
      }
    },
  });
}
