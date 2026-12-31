/**
 * The study-plan board's data and its local draft.
 *
 * Ported from faaps-fe `fetchBoardData` + the draft handling of
 * `StudentStudyPlan.tsx`. The board is the curriculum's courses placed in
 * terms, plus the semesters they map to and the courses already passed.
 *
 * Web fetches the prerequisites of every course one by one (N+1 requests).
 * Mobile does the same here but through React Query's cache, one query per
 * course, so a course is fetched once and reopening the board is instant.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";

import { getCourseDetail } from "@/lib/api/course";
import { getCurriculum } from "@/lib/api/curriculum";
import { courseKeys } from "@/lib/queries/course";
import { usePlanSemesters, useStudyPlans } from "@/lib/queries/planning";
import { useCurriculumCourses } from "@/modules/curriculum/hooks/useGroupedCourses";
import { useTranscript } from "@/lib/queries/transcript";
import type { CurriculumCourse, CurriculumPlan, PlanSemester } from "@/types";
import {
  loadDraft,
  prunePlacements,
  saveDraft,
  type DraftPlacements,
  type StoredDraft,
} from "../draftStore";
import { toDateKey } from "@/lib/date";
import { useMyProfile } from "@/lib/queries/profile";
import { termSemesters } from "../utils/termSemesters";
import { BOARD_POOL, BOARD_SEMESTERS, type PlanItem } from "../utils/validateBoard";

/** A status that counts as "already passed" (same set as web). */
const PASSED = new Set(["PASSED", "EXEMPTED", "COMPLETED"]);

export interface BoardData {
  curriculumId: string;
  curriculumName: string;
  majorCode: string;
  /** Every curriculum course, in curriculum order. */
  courses: PlanItem[];
  semesters: PlanSemester[];
  /** Codes the student already passed. */
  passedCodes: Set<string>;
}

export function useStudyPlanBoard() {
  const coursesQuery = useCurriculumCourses();
  const curriculumQuery = useQuery({
    queryKey: ["curriculum", "detail"],
    queryFn: getCurriculum,
    staleTime: 5 * 60_000,
  });
  const semestersQuery = usePlanSemesters();
  const transcriptQuery = useTranscript();
  const plansQuery = useStudyPlans();
  const profileQuery = useMyProfile();

  const rawCourses = useMemo(() => coursesQuery.data ?? [], [coursesQuery.data]);

  /** Prerequisites of every course, from the same cached course detail the sheet shows. */
  const detailQueries = useQueries({
    queries: rawCourses.map((c) => ({
      queryKey: courseKeys.detail(c.courseId),
      queryFn: () => getCourseDetail(c.courseId),
      staleTime: 5 * 60_000,
    })),
  });

  /**
   * The board's rows. `useQueries` returns a new array every render, so the
   * detail data is pulled out first and the dependency stays a simple value.
   */
  const details = detailQueries.map((q) => q.data);
  const items: PlanItem[] = useMemo(
    () =>
      rawCourses.map((c: CurriculumCourse, index) => {
        const detail = details[index];
        const prerequisites =
          detail?.prerequisites
            ?.filter((p) => p.type === "PREREQUISITE")
            .map((p) => ({ code: p.courseCode, groupNo: p.groupNo })) ?? [];
        return {
          courseId: c.courseId,
          code: c.code,
          name: c.name,
          credits: c.credits,
          semesterNumber: c.semesterNumber > 0 ? c.semesterNumber : BOARD_POOL,
          prerequisites,
        };
      }),
    [rawCourses, details],
  );

  const passedCodes = useMemo(() => {
    const set = new Set<string>();
    for (const c of rawCourses) if (c.satisfiedViaCode) set.add(c.code.toUpperCase());
    for (const row of transcriptQuery.data ?? []) {
      const status = (row.status ?? "").toUpperCase();
      if (PASSED.has(status) || (row.creditsEarned ?? 0) > 0) set.add(row.courseCode.toUpperCase());
    }
    return set;
  }, [transcriptQuery.data, rawCourses]);

  const semesters = useMemo(() => semestersQuery.data ?? [], [semestersQuery.data]);

  const data: BoardData | undefined = useMemo(() => {
    if (!coursesQuery.data || !semestersQuery.data || !curriculumQuery.data) return undefined;
    return {
      // The key is the curriculum's own id, exactly like web's localStorage
      // key: after a curriculum change the old draft is simply never read.
      curriculumId: curriculumQuery.data.id,
      curriculumName: curriculumQuery.data.name,
      majorCode: curriculumQuery.data.majorCode,
      courses: items,
      semesters,
      passedCodes,
    };
  }, [coursesQuery.data, curriculumQuery.data, semestersQuery.data, items, semesters, passedCodes]);

  /* ── the local draft ──────────────────────────────────────────────── */

  const [placements, setPlacements] = useState<DraftPlacements | null>(null);
  const [draft, setDraft] = useState<StoredDraft | null>(null);

  // Keyed by the curriculum id: the draft is read once per curriculum, not on
  // every render, and a curriculum change starts over from its own draft.
  const curriculumId = data?.curriculumId;
  useEffect(() => {
    if (!curriculumId) return;
    let alive = true;
    void loadDraft(curriculumId).then((stored) => {
      if (!alive) return;
      setDraft(stored);
      setPlacements(stored?.placements ?? {});
    });
    return () => {
      alive = false;
    };
  }, [curriculumId]);

  /** Places a course, or removes it from the board when `semesterNumber` is 0. */
  const place = useCallback(
    (courseId: string, semesterNumber: number) => {
      if (!data) return;
      const curriculumSem = data.courses.find((c) => c.courseId === courseId)?.semesterNumber ?? BOARD_POOL;
      setPlacements((prev) => {
        const next = prunePlacements(prev ?? {}, courseId, semesterNumber, curriculumSem);
        void saveDraft(data.curriculumId, next).then(setDraft);
        return next;
      });
    },
    [data],
  );

  /** Clears the draft: every course goes back to its curriculum term. */
  const reset = useCallback(() => {
    if (!data) return;
    setPlacements({});
    void saveDraft(data.curriculumId, {}).then(setDraft);
  }, [data]);

  /** The placed items: a course keeps its curriculum term unless the draft moved it. */
  const placedItems: PlanItem[] = useMemo(
    () =>
      items.map((c) => ({
        ...c,
        semesterNumber: placements?.[c.courseId] ?? c.semesterNumber,
      })),
    [items, placements],
  );

  /** The current plan of each semester id (the newest version wins). */
  const planBySemester = useMemo(() => {
    const map = new Map<string, CurriculumPlan>();
    for (const p of plansQuery.data ?? []) {
      const existing = map.get(p.header.semesterId);
      if (!existing || p.header.version > existing.header.version) map.set(p.header.semesterId, p);
    }
    return map;
  }, [plansQuery.data]);

  /** The calendar semester of each term: term N is `orderedSemesters[N-1]`. */
  const currentTerm = profileQuery.data?.currentSemester;
  const today = toDateKey(new Date());
  const orderedSemesters = useMemo(
    () =>
      termSemesters({
        semesters,
        transcript: transcriptQuery.data ?? [],
        curriculumTerm: new Map(rawCourses.map((c) => [c.code.toUpperCase(), c.semesterNumber])),
        currentTerm,
        today,
        count: Math.max(BOARD_SEMESTERS, ...placedItems.map((c) => c.semesterNumber)),
      }),
    [semesters, transcriptQuery.data, rawCourses, currentTerm, today, placedItems],
  );

  return {
    data,
    today,
    items: placedItems,
    placements,
    draft,
    semesters,
    orderedSemesters,
    planBySemester,
    plans: plansQuery.data ?? [],
    isLoading:
      coursesQuery.isLoading || semestersQuery.isLoading || curriculumQuery.isLoading ||
      profileQuery.isLoading || transcriptQuery.isLoading || placements === null,
    isError: coursesQuery.isError || semestersQuery.isError || curriculumQuery.isError,
    isRefetching: coursesQuery.isRefetching || semestersQuery.isRefetching || plansQuery.isRefetching,
    refetch: () => {
      void coursesQuery.refetch();
      void semestersQuery.refetch();
      void transcriptQuery.refetch();
      void plansQuery.refetch();
    },
    place,
    reset,
  };
}

export { BOARD_POOL, BOARD_SEMESTERS };
