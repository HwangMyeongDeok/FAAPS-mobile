import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";

import {
  getBlockPlan,
  getBlockPlanEquivalents,
  getBlockPlanPrerequisites,
  saveBlockPlan,
} from "@/lib/api/curriculum";
import { apiErrorMessage } from "@/lib/apiError";
import { useMyProfile } from "@/lib/queries/profile";
import { useAcademicBlockConfig } from "@/lib/queries/study-journey";
import { useTranscript } from "@/lib/queries/transcript";
import { toast } from "@/lib/toast";
import { buildTranscriptMap, computeEffectiveCurrentSem } from "@/modules/study-journey/helpers/graduationTerms";
import { curriculumKeys, useCurriculumCourses } from "../hooks/useGroupedCourses";
import { buildDraftState } from "./rules";

/** Under `curriculum`, so an applied AI Draft change refreshes it too. */
const planKey = [...curriculumKeys.all, "block-plan"] as const;

/** The Draft of the next term, and the call that saves a change to it. */
export function useDraftTerm() {
  const qc = useQueryClient();
  const courses = useCurriculumCourses();
  const transcript = useTranscript();
  const profile = useMyProfile();
  const config = useAcademicBlockConfig();
  const plan = useQuery({ queryKey: planKey, queryFn: getBlockPlan });
  const prerequisites = useQuery({
    queryKey: [...planKey, "prerequisites"],
    queryFn: getBlockPlanPrerequisites,
    staleTime: 5 * 60_000,
  });
  const equivalents = useQuery({
    queryKey: [...planKey, "equivalents"],
    queryFn: getBlockPlanEquivalents,
    staleTime: 5 * 60_000,
  });

  const queries = [courses, transcript, profile, config, plan, prerequisites, equivalents];
  const state = useMemo(() => {
    // Every rule needs all of these: a missing piece would allow a wrong pick.
    if (!courses.data || !transcript.data || !profile.data || !config.data || !plan.data || !prerequisites.data || !equivalents.data) {
      return null;
    }
    const rows = buildTranscriptMap(transcript.data, equivalents.data);
    return buildDraftState({
      courses: courses.data,
      placements: plan.data,
      transcript: rows,
      prerequisites: prerequisites.data,
      config: config.data,
      currentSemester: computeEffectiveCurrentSem(courses.data, rows, profile.data.currentSemester),
    });
  }, [courses.data, transcript.data, profile.data, config.data, plan.data, prerequisites.data, equivalents.data]);

  const save = useMutation({
    mutationFn: saveBlockPlan,
    onSuccess: (next) => qc.setQueryData(planKey, next),
    onError: (error) => {
      toast.error(apiErrorMessage(error, "Could not save the Draft. Please try again."));
      void plan.refetch();
    },
  });

  return {
    state,
    save,
    error: queries.find((q) => q.isError && !q.data)?.error ?? null,
    refreshing: plan.isRefetching || courses.isRefetching,
    reload: () => queries.forEach((q) => void q.refetch()),
  };
}
