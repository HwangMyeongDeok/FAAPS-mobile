/**
 * Prerequisite-order validation of the study-plan board.
 *
 * Ported 1:1 from faaps-fe `studentStudyPlanService.validateBoard`:
 *   · prerequisites are grouped by `groupNo`; the codes of one group are
 *     alternatives (OR) and every group must be satisfied (AND);
 *   · a group counts as satisfied when one of its courses is already passed,
 *     or is planned in an EARLIER term. Same term or later is a blocking error.
 *
 * The backend has its own validator (`StudentPlanPrerequisiteValidator`), but
 * it checks something else: it looks at the student's records (PASSED,
 * EXEMPTED, IN_PROGRESS) and never at the order of the terms. This function is
 * the ordering check the backend does not do, so both are shown separately.
 */
export interface PlanItem {
  courseId: string;
  code: string;
  name: string;
  credits: number;
  /** 0 = Course Pool (not placed yet). */
  semesterNumber: number;
  prerequisites: { code: string; groupNo: number }[];
}

export interface BoardIssue {
  courseId: string;
  code: string;
  message: string;
}

/** The pool column: courses not placed in any term. */
export const BOARD_POOL = 0;
/** How many term columns the board shows (the curriculum's own maximum). */
export const BOARD_SEMESTERS = 9;

export function validateBoard(items: PlanItem[], passedCodes: Set<string>): BoardIssue[] {
  const placed = new Map<string, number>();
  for (const item of items) {
    if (item.semesterNumber > 0) placed.set(item.code.toUpperCase(), item.semesterNumber);
  }

  const issues: BoardIssue[] = [];
  for (const item of items) {
    if (item.semesterNumber <= 0 || item.prerequisites.length === 0) continue;
    const groups = new Map<number, string[]>();
    for (const p of item.prerequisites) {
      const list = groups.get(p.groupNo) ?? [];
      list.push(p.code);
      groups.set(p.groupNo, list);
    }
    for (const codes of groups.values()) {
      const satisfied = codes.some((code) => {
        const key = code.toUpperCase();
        if (passedCodes.has(key)) return true;
        const sem = placed.get(key);
        return sem != null && sem < item.semesterNumber;
      });
      if (!satisfied) {
        const missing = codes.filter((c) => !passedCodes.has(c.toUpperCase()));
        issues.push({
          courseId: item.courseId,
          code: item.code,
          message: `${item.code} requires ${missing.length > 0 ? missing.join(' or ') : codes.join(' or ')} in an earlier semester — Semester ${item.semesterNumber} is too early.`,
        });
        // One message per course is enough: the next group would repeat it.
        break;
      }
    }
  }
  return issues;
}
