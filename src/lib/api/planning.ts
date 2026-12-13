/**
 * Study plan service — the student's own semester plans.
 *
 * A plan belongs to one semester: the student picks the courses, saves the
 * plan as a draft, and submits it for the advisor to review.
 */
import { http } from "@/lib/http";
import type { CurriculumPlan, PlanSemester } from "@/types";

export type { CurriculumPlan, PlanHeader, PlanCourse, PlanSemester } from "@/types";

/** `GET /api/student/semesters` */
export async function getSemesters(): Promise<PlanSemester[]> {
  return http.get<PlanSemester[]>("/api/student/semesters");
}

/** `GET /api/student/study-plans` — the current plan of every semester. */
export async function getStudyPlans(): Promise<CurriculumPlan[]> {
  return http.get<CurriculumPlan[]>("/api/student/study-plans");
}

/** `GET /api/student/study-plans/{id}` */
export async function getStudyPlan(planId: string): Promise<CurriculumPlan> {
  return http.get<CurriculumPlan>(`/api/student/study-plans/${planId}`);
}

/** `GET /api/student/study-plans/{id}/validate` — the list of plan issues. */
export async function validateStudyPlan(planId: string): Promise<string[]> {
  return http.get<string[]>(`/api/student/study-plans/${planId}/validate`);
}

/**
 * `GET /api/student/study-plans/{id}/versions` — every version of that plan's
 * semester, newest first. `GET /study-plans` only returns the current one of
 * each term, so this is the only way to see an older DRAFT or a reviewed plan.
 */
export async function getStudyPlanVersions(planId: string): Promise<CurriculumPlan[]> {
  return http.get<CurriculumPlan[]>(`/api/student/study-plans/${planId}/versions`);
}

/**
 * `POST /api/student/study-plans`
 *
 * Creates (or supersedes) the plan of one semester. `courseIds` are the
 * course ids — the backend rejects courses outside the curriculum.
 */
export async function saveStudyPlan(input: {
  semesterId: string;
  planType?: string;
  courseIds: string[];
}): Promise<CurriculumPlan> {
  return http.post<CurriculumPlan>("/api/student/study-plans", {
    semesterId: input.semesterId,
    planType: input.planType ?? "REGULAR",
    courseIds: input.courseIds,
  });
}

/** `POST /api/student/study-plans/{id}/submit` — sends the plan for review. */
export async function submitStudyPlan(planId: string): Promise<CurriculumPlan> {
  return http.post<CurriculumPlan>(`/api/student/study-plans/${planId}/submit`);
}

/** One term of a roadmap submission: the courses planned for that term code. */
export interface SubmitRoadmapTerm {
  semesterCode: string;
  courseIds: string[];
}

export interface SubmitRoadmapPlanInput {
  planType?: string;
  terms: SubmitRoadmapTerm[];
  comment?: string;
}

/**
 * `POST /api/student/study-plans/submit-roadmap`
 *
 * The roadmap counterpart of a per-semester plan: the backend groups the terms
 * into one plan, tags each course with its term, marks it SUBMITTED and
 * notifies the advisor. `planType` must be REGULAR, MAKEUP, ACCELERATED or
 * REDUCED; an empty term list is rejected.
 */
export async function submitRoadmapPlan(input: SubmitRoadmapPlanInput): Promise<CurriculumPlan> {
  return http.post<CurriculumPlan>("/api/student/study-plans/submit-roadmap", {
    planType: input.planType ?? "REGULAR",
    terms: input.terms,
    comment: input.comment?.trim() || undefined,
  });
}
