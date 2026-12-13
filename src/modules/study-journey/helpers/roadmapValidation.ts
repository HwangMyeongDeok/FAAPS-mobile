/**
 * Prerequisite-order validation of a roadmap.
 *
 * Ported from faaps-fe `studentStudyPlanService.validateBoard`: the backend's
 * own rule is "every prerequisite group needs one satisfied course", and this
 * adds ordering on top: a prerequisite counts when it is already passed OR
 * planned in an EARLIER term. Same-term or later placement is a blocking
 * error.
 *
 * Two differences from web, both because of the data the roadmap DTO carries:
 *   · `RoadmapCourseDto.prerequisites` is a flat list of course codes, without
 *     the group numbers the course detail has. The codes of one course are
 *     therefore treated as one OR group (any of them satisfies it), which is
 *     how the planner treats alternatives.
 *   · the "term" is the index of the term in the plan, not a curriculum
 *     semester number, because a roadmap term is a calendar term.
 *
 * This is a client-side warning only: the backend never blocks a custom save
 * for it (`StudentRoadmapArranger.keep` only adds notes).
 */
import type { AiRoadmap, AiRoadmapCourse } from "@/types/ai";

export interface RoadmapIssue {
  courseId: string;
  code: string;
  message: string;
}

/** One course with the term it is placed in (term index, 1-based; 0 = not placed). */
export interface PlacedCourse {
  course: AiRoadmapCourse;
  term: number;
}

/** Flattens a roadmap into placed courses, keeping the term order. */
export function placedCourses(roadmap: AiRoadmap): PlacedCourse[] {
  const out: PlacedCourse[] = [];
  roadmap.semesters.forEach((semester, index) => {
    for (const course of semester.courses ?? []) out.push({ course, term: index + 1 });
  });
  return out;
}

/**
 * Every course placed before one of its prerequisites is finished.
 *
 * `passedCodes` holds the courses the student already passed (from the
 * transcript); a prerequisite that is neither passed nor planned earlier is
 * reported once per course.
 */
export function validateRoadmap(items: PlacedCourse[], passedCodes: Set<string>): RoadmapIssue[] {
  const placed = new Map<string, number>();
  for (const { course, term } of items) {
    if (term > 0) placed.set(course.courseCode.toUpperCase(), term);
  }

  const issues: RoadmapIssue[] = [];
  for (const { course, term } of items) {
    const prerequisites = course.prerequisites ?? [];
    if (term <= 0 || prerequisites.length === 0) continue;
    const satisfied = prerequisites.some((code) => {
      const key = code.toUpperCase();
      if (passedCodes.has(key)) return true;
      const at = placed.get(key);
      return at != null && at < term;
    });
    if (satisfied) continue;
    const missing = prerequisites.filter((code) => !passedCodes.has(code.toUpperCase()));
    issues.push({
      courseId: course.courseId,
      code: course.courseCode,
      message: `${course.courseCode} requires ${(missing.length > 0 ? missing : prerequisites).join(" or ")} in an earlier term.`,
    });
  }
  return issues;
}

/** Term codes overloaded past this many credits get a warning (the usual registration limit is 21). */
export const SOFT_CREDIT_LIMIT = 21;

/** Terms of the plan whose credit total is over the soft limit. */
export function overloadedTerms(roadmap: AiRoadmap): { semesterCode: string; credits: number }[] {
  return (roadmap.semesters ?? [])
    .map((s) => ({
      semesterCode: s.semesterCode ?? "",
      credits: (s.courses ?? []).reduce((sum, c) => sum + (c.credits ?? 0), 0),
    }))
    .filter((t) => t.credits > SOFT_CREDIT_LIMIT);
}
