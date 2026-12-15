/**
 * FE-S-3 — Transcript & academic progress.
 * Container keeps data logic; visuals live in `src/modules/transcript/`.
 */

import { useCallback, useMemo, useState } from "react";
import { FlatList, Pressable, RefreshControl, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { SafeAreaView } from "react-native-safe-area-context";
import { ChevronRight, FileUp, Info } from "lucide-react-native";
import { router } from "expo-router";

import { ScreenHeader, goBack } from "@/components/ScreenHeader";
import { SkeletonBlock } from "@/components/ui/SkeletonBlock";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { useMyProfile, useMyProgress } from "@/lib/queries/profile";
import { useTranscript } from "@/lib/queries/transcript";
import { groupBySemester, type TranscriptSemester } from "@/modules/transcript/format";
import { WarningBanner } from "@/modules/transcript/components/WarningBanner";
import { TranscriptHero } from "@/modules/transcript/components/TranscriptHero";
import { SemesterCard } from "@/modules/transcript/components/SemesterCard";
import { GpaTrendCard } from "@/modules/transcript/components/GpaTrendCard";
import { useThemeColors } from "@/theme/colors";

export default function TranscriptScreen() {
  const c = useThemeColors();
  const { data: profile } = useMyProfile();
  const { data: progress } = useMyProgress();
  const { data: transcript = [], isLoading, isError, refetch, isRefetching } = useTranscript();

  const semesters = useMemo(() => groupBySemester(transcript), [transcript]);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const stats = useMemo(() => {
    let attempted = 0;
    let earned = 0;
    let courses = 0;
    let failed = 0;
    for (const sem of semesters) {
      for (const course of sem.rows) {
        attempted += course.credits;
        courses += 1;
        if (course.status === "PASSED" || course.status === "EXEMPTED") {
          earned += course.creditsEarned ?? course.credits;
        } else if (course.status === "FAILED") {
          failed += 1;
        }
      }
    }
    return { attempted, earned, courses, failed };
  }, [semesters]);

  const grad = useMemo(() => {
    const earned = progress?.earnedCredits ?? profile?.totalCreditsEarned ?? 0;
    const total = progress?.requiredCredits ?? 0;
    const pct = total === 0 ? 0 : Math.min(100, Math.round((earned / total) * 100));
    return { earned, total, pct, left: Math.max(0, total - earned) };
  }, [progress, profile]);

  const toggle = useCallback((key: string, fallbackOpen: boolean) => {
    setExpanded((prev) => ({ ...prev, [key]: !(prev[key] ?? fallbackOpen) }));
  }, []);

  if (isLoading) {
    return (
      <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}>
        <ScreenHeader
          title="Transcript"
          subtitle="Your academic results & graduation progress"
          onBack={goBack}
        />
        <View
          accessibilityRole="progressbar"
          accessibilityLabel="Loading your transcript"
          className="px-5 pt-4"
        >
          <SkeletonBlock height={210} radius={12} />
          <SkeletonBlock height={120} radius={12} className="mt-4" />
          <SkeletonBlock height={76} radius={12} className="mt-4" />
          <SkeletonBlock height={76} radius={12} className="mt-3" />
        </View>
      </SafeAreaView>
    );
  }

  if (isError) {
    return (
      <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}>
        <ScreenHeader
          title="Transcript"
          subtitle="Your academic results & graduation progress"
          onBack={goBack}
        />
        <View className="flex-1 px-5 pt-6">
          <ErrorState
            title="Could not load your transcript"
            message="Check your connection and pull down to try again."
            onRetry={() => void refetch()}
            retrying={isRefetching}
          />
        </View>
      </SafeAreaView>
    );
  }

  const onProbation = profile?.academicStatus === "PROBATION";
  const failedCourses = semesters
    .flatMap((s) => s.rows.filter((course) => course.status === "FAILED"))
    .map((course) => course.courseCode);
  const cumulativeGpa = progress?.currentGpa ?? profile?.currentGpa ?? null;

  return (
    <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}>
      <ScreenHeader
        title="Transcript"
        subtitle={`${profile?.studentCode ?? ""} · ${profile?.cohort ?? ""}`}
        onBack={goBack}
        right={
          <View className="rounded-full bg-brand-tint px-3 py-1.5 dark:bg-brand-tint-dark">
            <Text className="text-label text-brand-ink dark:text-brand-ink-dark">
              {semesters.length} terms · {stats.courses} courses
            </Text>
          </View>
        }
      />

      <FlatList<TranscriptSemester>
        data={semesters}
        keyExtractor={(sem) => sem.key}
        contentContainerStyle={{ paddingBottom: 48 }}
        initialNumToRender={4}
        windowSize={7}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => void refetch()}
            tintColor={c.brand}
          />
        }
        ListHeaderComponent={
          <>
      {onProbation ? <WarningBanner failedCourses={failedCourses} /> : null}

            <TranscriptHero
              cumulativeGpa={cumulativeGpa}
              courseCount={stats.courses}
              earned={grad.earned}
              total={grad.total}
            />

            {progress ? <GpaTrendCard semesters={progress.semesters} /> : null}

            <View className="flex-row items-end justify-between px-5 pt-6">
              <Text accessibilityRole="header" className="text-headline text-ink dark:text-ink-dark">
                Results by semester
              </Text>
              {stats.failed > 0 ? (
                <Text className="text-label text-danger dark:text-danger-dark">
                  {stats.failed} not passed
                </Text>
              ) : null}
            </View>
          </>
        }
        renderItem={({ item, index }) => (
          <View className="px-5 pt-3">
            <SemesterCard
              semester={item}
              open={expanded[item.key] ?? index === 0}
              onToggle={() => toggle(item.key, index === 0)}
            />
          </View>
        )}
        ListEmptyComponent={
          <View className="px-5 pt-3">
            <EmptyState
              muted
              icon={<FileUp size={24} color={c.inkMuted} />}
              title="No results yet"
              message="Your transcript will appear here once your first semester is graded."
            />
          </View>
        }
        ListFooterComponent={
          <View className="px-5 pt-6">
            <View className="flex-row items-start gap-1.5">
              <Info size={14} color={c.inkFaint} />
              <Text className="flex-1 text-label text-ink-faint dark:text-ink-faint-dark">
                Scores are on a 10-point scale · a course below 5.00 is not passed and must be
                retaken
              </Text>
            </View>

            {/* Importing lives in the Profile tab (Profile · Import). */}
            <Pressable
              onPress={() =>
                router.push({ pathname: "/(app)/(tabs)/profile", params: { view: "import" } })
              }
              accessibilityRole="button"
              accessibilityLabel="Import a transcript file"
              accessibilityHint="Opens the Import view of your profile"
              className="mt-4 min-h-[44px] flex-row items-center gap-3 rounded-md border border-line bg-surface p-4 active:opacity-70 dark:border-line-dark dark:bg-surface-dark"
            >
              <FileUp size={22} color={c.brandInk} />
              <View className="flex-1">
                <Text className="text-callout font-semibold text-ink dark:text-ink-dark">
                  Import a transcript file
                </Text>
                <Text className="mt-0.5 text-caption text-ink-muted dark:text-ink-muted-dark">
                  Upload an .xlsx file and see your import history in Profile
                </Text>
              </View>
              <ChevronRight size={22} color={c.inkFaint} />
            </Pressable>
          </View>
        }
      />
    </SafeAreaView>
  );
}
