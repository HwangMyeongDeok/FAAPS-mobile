/**
 * FE-S-12 · Study Journey & AI Study Roadmap.
 *
 * The route file keeps its old name (`ai-roadmap`) so deep links do not break,
 * but the screen is the full Study Journey: goals, the SYSTEM / AI roadmap
 * versions, the custom editor and sending the plan to the advisor.
 *
 * Container keeps the data hooks; the visuals live in
 * `src/modules/study-journey/components/`.
 */
import { useMemo, useState } from "react";
import { RefreshControl, ScrollView, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Send, SlidersHorizontal, Sparkles } from "lucide-react-native";

import { ErrorState, LoadingBlock } from "@/components/ui/states";
import { AppButton } from "@/components/ui/AppButton";
import { CourseDetailSheet } from "@/modules/curriculum/components/CourseDetailSheet";
import { useSaveCustomRoadmap, useRoadmapVersions, useSelectRoadmapVersion } from "@/lib/queries/study-journey";
import { useTranscript } from "@/lib/queries/transcript";
import { useThemeColors } from "@/theme/colors";
import { CustomRoadmapEditor } from "@/modules/study-journey/components/CustomRoadmapEditor";
import { GoalsSheet } from "@/modules/study-journey/components/GoalsSheet";
import { RoadmapOverview } from "@/modules/study-journey/components/RoadmapOverview";
import { RoadmapTermCard } from "@/modules/study-journey/components/RoadmapTermCard";
import {
  EmptyRoadmap,
  GenerationCard,
  JourneyTabKind,
  RoadmapVersionHeader,
  currentRoadmap,
  roadmapOf,
  shownVersion,
  useElapsed,
} from "@/modules/study-journey/components/RoadmapVersionWorkspace";
import { SendStudyPlanSheet } from "@/modules/study-journey/components/SendStudyPlanSheet";
import { validateRoadmap } from "@/modules/study-journey/helpers/roadmapValidation";
import { useStudyJourney } from "@/modules/study-journey/hooks/useStudyJourney";
import { useStudyJourneyView } from "@/modules/study-journey/store";

export default function StudyJourneyScreen() {
  const c = useThemeColors();
  const journey = useStudyJourney();
  const versionsQuery = useRoadmapVersions();
  const selectVersion = useSelectRoadmapVersion();
  const saveCustom = useSaveCustomRoadmap();
  const { data: transcript } = useTranscript();

  const viewKind = useStudyJourneyView((s) => s.viewKind);
  const setViewKind = useStudyJourneyView((s) => s.setViewKind);
  const generatingKind = useStudyJourneyView((s) => s.generatingKind);
  const cancelGeneration = useStudyJourneyView((s) => s.cancelGeneration);
  const startedAt = useStudyJourneyView((s) => s.startedAt);
  const elapsed = useElapsed(generatingKind ? startedAt : null);

  const versions = versionsQuery.data;
  /** The tab shown: the student's choice, else the version they follow, else System. */
  const tab: JourneyTabKind =
    (viewKind === "CUSTOM" ? null : (viewKind as JourneyTabKind | null)) ??
    (versions?.activeKind === "AI" ? "AI" : "SYSTEM");
  const kind = shownVersion(versions, tab);
  const roadmap = currentRoadmap(versions, tab);

  const [goalsOpen, setGoalsOpen] = useState(false);
  const [sendOpen, setSendOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [openTerms, setOpenTerms] = useState<Set<string>>(new Set());
  const [courseId, setCourseId] = useState<string | null>(null);

  /** Courses the student already passed, so the prerequisite check does not flag them. */
  const passedCodes = useMemo(() => {
    const passed = new Set<string>();
    for (const row of transcript ?? []) {
      const status = (row.status ?? "").toUpperCase();
      if (status === "PASSED" || status === "EXEMPTED") passed.add(row.courseCode.trim().toUpperCase());
    }
    return passed;
  }, [transcript]);

  const warnings = useMemo(() => {
    if (!roadmap) return new Map<string, string>();
    const issues = validateRoadmap(
      roadmap.semesters.flatMap((s, index) =>
        (s.courses ?? []).map((course) => ({ course, term: index + 1 })),
      ),
      new Set(passedCodes),
    );
    return new Map(issues.map((issue) => [issue.courseId, issue.message]));
  }, [roadmap, passedCodes]);

  const openGoals = () => setGoalsOpen(true);

  /** Customize always edits a copy of the version currently shown. */
  const startEditing = () => setEditing(true);

  const baseForEdit = useMemo(() => {
    if (!versions) return null;
    const baseKind = versions.customBasedOn ?? tab;
    return roadmapOf(versions, baseKind) ?? roadmapOf(versions, tab);
  }, [versions, tab]);

  const initialOpen = useMemo(() => {
    const first = roadmap?.semesters.find((s) => s.status === "IN_PROGRESS") ?? roadmap?.semesters[0];
    return first ? new Set([first.semesterCode]) : new Set<string>();
  }, [roadmap]);

  const toggleTerm = (code: string) => {
    setOpenTerms((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  };

  const isTermOpen = (code: string, index: number) =>
    openTerms.size === 0 ? initialOpen.has(code) || (initialOpen.size === 0 && index === 0) : openTerms.has(code);

  return (
    <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}>
      {/* Header */}
      <View className="flex-row items-center justify-between px-5 pb-3 pt-2">
        <View className="flex-1">
          <Text className="text-[20px] text-ink dark:text-ink-dark" style={{ fontWeight: "700" }}>
            Study Journey
          </Text>
          <Text className="mt-0.5 text-[12px] text-ink-muted dark:text-ink-muted-dark">
            Your goals, your roadmap, term by term
          </Text>
        </View>
        <View className="flex-row items-center gap-2">
          <AppButton
            label="Goals"
            variant="outline"
            fullWidth={false}
            onPress={openGoals}
            icon={<SlidersHorizontal size={14} color={c.ink} />}
          />
          <AppButton
            label="Send"
            fullWidth={false}
            onPress={() => setSendOpen(true)}
            disabled={!roadmap}
            icon={<Send size={14} color={c.onBrand} />}
          />
        </View>
      </View>

      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={versionsQuery.isRefetching}
            onRefresh={() => void versionsQuery.refetch()}
            tintColor={c.brand}
          />
        }
        contentContainerStyle={{ paddingBottom: 40 }}
      >
        {/* Versions */}
        <View className="px-5 pt-1">
          <RoadmapVersionHeader
            versions={versions}
            tab={tab}
            onTab={(next) => {
              setViewKind(next);
              setEditing(false);
            }}
            shownKind={kind}
            generatingKind={generatingKind}
            isSelecting={selectVersion.isPending}
            onUseVersion={(target) => selectVersion.mutate(target)}
            onCustomize={startEditing}
          />
        </View>

        {/* Generation progress, with a way out. */}
        {generatingKind ? (
          <View className="px-5 pt-3">
            <GenerationCard kind={generatingKind} seconds={elapsed} onCancel={cancelGeneration} />
          </View>
        ) : null}

        {/* The plan. */}
        {versionsQuery.isLoading ? (
          <View className="px-5 pt-4">
            <LoadingBlock message="Loading your roadmap…" />
          </View>
        ) : versionsQuery.isError ? (
          <View className="px-5 pt-4">
            <ErrorState
              title="Couldn't load your roadmap"
              message="Check your connection and try again."
              onRetry={() => versionsQuery.refetch()}
            />
          </View>
        ) : !journey.hasCurriculum ? (
          /* F3 setup gate: a roadmap needs the curriculum. */
          <View className="px-5 pt-4">
            <View className="items-center rounded-2xl border border-line bg-surface px-6 py-8 dark:border-line-dark dark:bg-surface-dark">
              <Sparkles size={24} color={c.brand} />
              <Text className="mt-3 text-sm text-ink dark:text-ink-dark" style={{ fontWeight: "700" }}>
                Import your curriculum first
              </Text>
              <Text className="mt-1 text-center text-[12px] leading-4 text-ink-muted dark:text-ink-muted-dark">
                The roadmap is built from your curriculum and transcript. Import your curriculum, then come back.
              </Text>
              <AppButton
                label="Import curriculum"
                variant="outline"
                fullWidth={false}
                className="mt-4"
                onPress={() => router.push("/(app)/setup?step=curriculum")}
              />
            </View>
          </View>
        ) : roadmap == null ? (
          <View className="px-5 pt-4">
            <EmptyRoadmap tab={tab} onOpenGoals={openGoals} />
          </View>
        ) : (
          <>
            <View className="pt-3">
              <RoadmapOverview
                roadmap={roadmap}
                source={kind === "AI" ? (roadmap.modelName ?? "AI") : kind === "CUSTOM" ? "Custom" : "System"}
              />
            </View>

            {roadmap.summary ? (
              <View className="px-5 pt-3">
                <View className="flex-row items-start gap-2.5 rounded-2xl bg-brand-tint px-4 py-3 dark:bg-brand-tint-dark">
                  <Sparkles size={15} color={c.brandInk} style={{ marginTop: 1 }} />
                  <View className="flex-1">
                    <Text className="text-[12px] text-ink dark:text-ink-dark" style={{ fontWeight: "700" }}>
                      {kind === "AI" ? "AI strategy" : "Plan strategy"}
                    </Text>
                    <Text className="mt-0.5 text-[12px] leading-[17px] text-ink-muted dark:text-ink-muted-dark">
                      {roadmap.summary}
                    </Text>
                  </View>
                </View>
              </View>
            ) : null}

            {/* Warnings the backend wrote for this plan. */}
            {(roadmap.warnings?.length ?? 0) > 0 ? (
              <View className="px-5 pt-3">
                <View className="rounded-md bg-warning-tint px-4 py-3 dark:bg-warning-tint-dark">
                  {roadmap.warnings?.map((warning) => (
                    <Text key={warning} className="text-label leading-4 text-warning dark:text-warning-dark">
                      • {warning}
                    </Text>
                  ))}
                </View>
              </View>
            ) : null}

            {editing && baseForEdit ? (
              <View className="px-5 pt-4">
                <CustomRoadmapEditor
                  base={baseForEdit}
                  targetGpa={roadmap.goalCheck?.targetGpa ?? null}
                  saving={saveCustom.isPending}
                  passedCodes={passedCodes}
                  onCancel={() => setEditing(false)}
                  onSave={({ terms, targetGpa, courseTargetScores }) =>
                    saveCustom.mutate(
                      { basedOn: versions?.customBasedOn ?? tab, terms, targetGpa, courseTargetScores },
                      {
                        onSuccess: () => {
                          setEditing(false);
                          setViewKind("CUSTOM");
                          setOpenTerms(new Set());
                        },
                      },
                    )
                  }
                />
              </View>
            ) : (
              <View className="gap-2 px-5 pt-4">
                {roadmap.semesters.map((semester, index) => (
                  <RoadmapTermCard
                    key={`${semester.semesterCode}-${index}`}
                    semester={semester}
                    open={isTermOpen(semester.semesterCode, index)}
                    onToggle={() => toggleTerm(semester.semesterCode)}
                    warnings={warnings}
                    onCoursePress={setCourseId}
                  />
                ))}
              </View>
            )}
          </>
        )}
      </ScrollView>

      <GoalsSheet
        open={goalsOpen}
        onClose={() => setGoalsOpen(false)}
        termOptions={journey.termOptions}
        activeTermCode={journey.activeTermCode}
        onSelectTerm={journey.setSelectedTermCode}
        orientation={journey.orientation}
        onSelectOrientation={journey.setOrientation}
        targetJobRole={journey.targetJobRole}
        roleOptions={journey.roleOptions}
        onChangeRole={journey.setTargetJobRole}
        targetGpa={journey.targetGpa}
        onChangeGpa={journey.setTargetGpa}
        gpaInRange={journey.gpaInRange}
        feasibility={journey.feasibility}
        currentGpa={journey.currentGpa}
        passedCredits={journey.passedCredits}
        totalCredits={journey.totalCredits}
        remainingCredits={journey.remainingCredits}
        hasUnsavedChanges={journey.hasUnsavedChanges}
        isSaving={journey.isSaving}
        isGeneratingSystem={generatingKind === "SYSTEM"}
        isGeneratingAi={generatingKind === "AI"}
        onSave={journey.save}
        onGenerateSystem={() => {
          setGoalsOpen(false);
          setEditing(false);
          journey.generateSystem();
        }}
        onGenerateAi={() => {
          setGoalsOpen(false);
          setEditing(false);
          journey.generateAi();
        }}
      />

      <SendStudyPlanSheet
        open={sendOpen}
        onClose={() => setSendOpen(false)}
        roadmap={roadmap}
        onOpenAdvising={() => {
          setSendOpen(false);
          router.push("/(app)/(tabs)/appointments?view=tickets");
        }}
      />

      <CourseDetailSheet courseId={courseId} onClose={() => setCourseId(null)} />
    </SafeAreaView>
  );
}
