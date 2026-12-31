/**
 * The Study Journey screen state: where the student stands, the goal form,
 * and the two generation actions built on it.
 *
 * Ported from faaps-fe `useStudyJourneyGoals.ts` + `useJourneyProgress`.
 * Differences, all deliberate:
 *   · the form only stores what the student changed and derives the rest from
 *     the saved goal, so a refetch never overwrites their edits (web copies the
 *     saved goal into state from an effect);
 *   · generation goes through the store's abort controller, so Cancel works
 *     and the result is not lost when the screen unmounts;
 *   · the target GPA is validated here (0..10): the backend silently clamps it.
 */
import { useMemo, useState } from "react";

import { useMyProfile, useMyProgress } from "@/lib/queries/profile";
import { usePlanSemesters } from "@/lib/queries/planning";
import { useTranscript } from "@/lib/queries/transcript";
import {
  useAcademicBlockConfig,
  useGraduationOutlook,
  useGenerateAiRoadmap,
  useGenerateSystemRoadmap,
  useSaveStudyJourneyGoal,
  useStudyJourneyGoal,
} from "@/lib/queries/study-journey";
import { useCurriculumCourses } from "@/modules/curriculum/hooks/useGroupedCourses";
import { toast } from "@/lib/toast";
import type { AiRoadmapOrientation, StudyJourneyGoal } from "@/types/ai";
import {
  buildGraduationTermOptions,
  buildTranscriptMap,
  computeEffectiveCurrentSem,
  evaluateGpaFeasibility,
  MAX_TARGET_GPA,
  MIN_TARGET_GPA,
  roleSuggestionsForMajor,
} from "../helpers/graduationTerms";
import { useStudyJourneyView } from "../store";

/** Credits per term when the school limit is unknown (the backend's own default). */
const DEFAULT_MAX_CREDITS = 21;

export function useStudyJourney() {
  const profile = useMyProfile();
  const progress = useMyProgress();
  const coursesQuery = useCurriculumCourses();
  const transcriptQuery = useTranscript();
  const blockConfig = useAcademicBlockConfig();
  const outlookQuery = useGraduationOutlook();
  const savedGoalQuery = useStudyJourneyGoal();
  const semestersQuery = usePlanSemesters();

  const generateSystem = useGenerateSystemRoadmap();
  const generateAi = useGenerateAiRoadmap();
  const saveGoal = useSaveStudyJourneyGoal();

  const beginGeneration = useStudyJourneyView((s) => s.beginGeneration);
  const endGeneration = useStudyJourneyView((s) => s.endGeneration);
  const setViewKind = useStudyJourneyView((s) => s.setViewKind);
  const generatingKind = useStudyJourneyView((s) => s.generatingKind);

  const rawCourses = useMemo(() => coursesQuery.data ?? [], [coursesQuery.data]);
  // The best attempt per course (retakes included), computed once for all the memos below.
  const transcriptMap = useMemo(() => buildTranscriptMap(transcriptQuery.data), [transcriptQuery.data]);
  const effectiveCurrentSem = useMemo(
    () => computeEffectiveCurrentSem(rawCourses, transcriptMap, profile.data?.currentSemester),
    [rawCourses, transcriptMap, profile.data?.currentSemester],
  );
  const totalCredits = useMemo(() => rawCourses.reduce((s, c) => s + c.credits, 0), [rawCourses]);

  const { passedCredits, studyingCredits } = useMemo(() => {
    let passed = 0;
    let studying = 0;
    for (const c of rawCourses) {
      const row = transcriptMap.get(c.code.trim().toUpperCase());
      const status = (row?.status ?? "").toUpperCase();
      if (c.satisfiedViaCode || status === "PASSED" || status === "EXEMPTED") passed += c.credits;
      else if (status === "IN_PROGRESS" || status === "STUDYING") studying += c.credits;
    }
    return { passedCredits: passed, studyingCredits: studying };
  }, [rawCourses, transcriptMap]);

  const remainingCredits = Math.max(0, totalCredits - passedCredits);
  const maxCreditsPerTerm = blockConfig.data?.limits.maxCreditsPerSemester ?? DEFAULT_MAX_CREDITS;

  const termOptions = useMemo(
    () =>
      buildGraduationTermOptions({
        transcriptByCode: transcriptMap,
        effectiveCurrentSem,
        plannableCredits: remainingCredits - studyingCredits,
        maxCreditsPerTerm,
        outlook: outlookQuery.data,
      }),
    [transcriptMap, effectiveCurrentSem, remainingCredits, studyingCredits, maxCreditsPerTerm, outlookQuery.data],
  );
  const recommendedTerm = useMemo(
    () => termOptions.find((t) => t.recommended) ?? termOptions[0] ?? null,
    [termOptions],
  );

  const currentGpa = progress.data?.currentGpa ?? profile.data?.currentGpa ?? null;

  /* ── the goal form ─────────────────────────────────────────────────── */

  /**
   * The form holds only what the student actually changed (`null` = untouched),
   * and the shown value falls back to the saved goal, then to a default. That
   * way a refetch of the saved goal never needs to be copied into state from
   * an effect, and never overwrites the student's edits either.
   */
  const [termDraft, setTermDraft] = useState<string | null>(null);
  const [orientationDraft, setOrientationDraft] = useState<AiRoadmapOrientation | null>(null);
  const [roleDraft, setRoleDraft] = useState<string | null>(null);
  const [gpaDraft, setGpaDraft] = useState<number | null>(null);

  const saved = savedGoalQuery.data ?? null;
  const orientation: AiRoadmapOrientation = orientationDraft ?? saved?.careerOrientation ?? "JOB";
  const targetJobRole = roleDraft ?? saved?.targetJobRole ?? "";
  const targetGpa = gpaDraft ?? saved?.targetGpa ?? 8.0;

  // A term saved earlier that can no longer be reached gives way to the recommended one.
  const wantedTermCode = termDraft ?? saved?.expectedGraduationTerm ?? "";
  const activeTermCode = termOptions.some((t) => t.code === wantedTermCode)
    ? wantedTermCode
    : (recommendedTerm?.code ?? wantedTermCode);

  const gpaInRange = targetGpa >= MIN_TARGET_GPA && targetGpa <= MAX_TARGET_GPA;
  const feasibility = useMemo(
    () => evaluateGpaFeasibility(currentGpa, passedCredits, remainingCredits, targetGpa),
    [currentGpa, passedCredits, remainingCredits, targetGpa],
  );
  const roleOptions = useMemo(() => roleSuggestionsForMajor(profile.data?.majorCode), [profile.data?.majorCode]);

  const buildPayload = (): StudyJourneyGoal => {
    const matchedSem = (semestersQuery.data ?? []).find(
      (s) => s.code.trim().toUpperCase() === activeTermCode.trim().toUpperCase(),
    );
    return {
      expectedGraduationTerm: activeTermCode || null,
      expectedGraduationSemesterId: matchedSem?.id ?? null,
      careerOrientation: orientation,
      targetJobRole: targetJobRole.trim() || null,
      targetGpa: Math.round(targetGpa * 10) / 10,
    };
  };

  const hasUnsavedChanges = useMemo(() => {
    if (!saved) return true;
    return (
      (saved.expectedGraduationTerm ?? "") !== activeTermCode ||
      saved.careerOrientation !== orientation ||
      (saved.targetJobRole ?? "") !== targetJobRole.trim() ||
      (saved.targetGpa ?? 8.0) !== Math.round(targetGpa * 10) / 10
    );
  }, [saved, activeTermCode, orientation, targetJobRole, targetGpa]);

  /**
   * The roadmap request body web builds from the same form. No credit cap: the
   * planner spreads the credits itself and may fill a term up to the school limit.
   */
  const roadmapBody = (payload: StudyJourneyGoal) => ({
    goal: payload.targetJobRole ?? undefined,
    orientation: payload.careerOrientation,
    expectedGraduationSemesterId: payload.expectedGraduationSemesterId ?? undefined,
    targetGpa: payload.targetGpa ?? undefined,
  });

  const save = () => {
    if (!gpaInRange) {
      toast.error(`Target GPA must be between ${MIN_TARGET_GPA.toFixed(1)} and ${MAX_TARGET_GPA.toFixed(1)}.`);
      return;
    }
    saveGoal.mutate(buildPayload(), { onSuccess: () => toast.success("Study Journey goals saved.") });
  };

  /**
   * Runs one generation. A promise, not `mutate()` callbacks: those are
   * dropped when the screen unmounts, and the AI call can take minutes.
   */
  const run = async (kind: "SYSTEM" | "AI") => {
    if (!gpaInRange) {
      toast.error(`Target GPA must be between ${MIN_TARGET_GPA.toFixed(1)} and ${MAX_TARGET_GPA.toFixed(1)}.`);
      return;
    }
    const payload = buildPayload();
    if (hasUnsavedChanges) await saveGoal.mutateAsync(payload).catch(() => undefined);
    const controller = beginGeneration(kind);
    const request = roadmapBody(payload);
    try {
      if (kind === "SYSTEM") {
        await generateSystem.mutateAsync({ request, signal: controller.signal });
        setViewKind("SYSTEM");
      } else {
        await generateAi.mutateAsync({ request, signal: controller.signal });
        setViewKind("AI");
      }
    } catch {
      // The hooks already reported the error; a cancel is silent.
    } finally {
      endGeneration();
    }
  };

  return {
    // progress
    currentGpa,
    totalCredits,
    passedCredits,
    studyingCredits,
    remainingCredits,
    termOptions,
    recommendedTerm,
    hasTranscript: (transcriptQuery.data?.length ?? 0) > 0,
    hasCurriculum: rawCourses.length > 0,
    maxCreditsPerTerm,

    // form
    activeTermCode,
    orientation,
    targetJobRole,
    roleOptions,
    targetGpa,
    gpaInRange,
    feasibility,
    hasUnsavedChanges,
    setSelectedTermCode: setTermDraft,
    setOrientation: setOrientationDraft,
    setTargetJobRole: setRoleDraft,
    setTargetGpa: setGpaDraft,

    // actions
    generatingKind,
    isGenerating: generatingKind != null,
    isSaving: saveGoal.isPending,
    save,
    generateSystem: () => void run("SYSTEM"),
    generateAi: () => void run("AI"),
  };
}
