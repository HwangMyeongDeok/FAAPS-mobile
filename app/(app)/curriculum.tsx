import { memo, useCallback, useMemo, useState } from "react";
import { FlatList, Pressable, RefreshControl, View } from "react-native";
import { router } from "expo-router";
import { ChevronRight, ListPlus } from "lucide-react-native";
import { Text } from "@/components/ui/Text";
import { SafeAreaView } from "react-native-safe-area-context";

import { ScreenHeader, goBack } from "@/components/ScreenHeader";
import { ErrorState, LoadingBlock } from "@/components/ui/states";
import {
  CourseDetailSheet,
  CurriculumLegend,
  CurriculumOverview,
  SemesterBlock,
  useCompletedCourseIds,
  useStudyingCourseCodes,
  useGroupedCourses,
  type CourseCurriculumMeta,
  type CourseItemData,
} from "@/modules/curriculum";
import { useMyProfile } from "@/lib/queries/profile";
import { useThemeColors } from "@/theme/colors";

type Group = ReturnType<typeof useGroupedCourses>["groups"][number];
/** A group whose courses have been mapped to the view's row shape. */
type ViewGroup = Omit<Group, "courses"> & { courses: CourseItemData[] };

/** One semester block, memoized: the list is long and rows never change. */
const SemesterRow = memo(function SemesterRow({
  group,
  onCoursePress,
}: {
  group: ViewGroup;
  onCoursePress: (course: CourseItemData) => void;
}) {
  return (
    <SemesterBlock
      semesterNumber={group.semester}
      totalCredits={group.totalCredits}
      earnedCredits={group.earnedCredits}
      status={group.status}
      courses={group.courses}
      onCoursePress={onCoursePress}
    />
  );
});

export default function CurriculumScreen() {
  const c = useThemeColors();
  const {
    data: profile,
    isLoading: profileLoading,
    isRefetching: profileRefetching,
    refetch: refetchProfile,
  } = useMyProfile();
  const {
    groups,
    isLoading: groupsLoading,
    isError,
    refetch: refetchGroups,
  } = useGroupedCourses(profile?.currentSemester);
  const completedCodes = useCompletedCourseIds();
  const studyingCodes = useStudyingCourseCodes();

  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const [selectedCourseMeta, setSelectedCourseMeta] = useState<CourseCurriculumMeta | null>(null);

  const totals = useMemo(() => {
    const totalCourses = groups.reduce((s, g) => s + g.courses.length, 0);
    const completedCourses = groups.reduce(
      (s, g) => s + g.courses.filter((course) => completedCodes.has(course.code)).length,
      0,
    );
    const totalCredits = groups.reduce((s, g) => s + g.totalCredits, 0);
    const earnedCredits = groups.reduce((s, g) => s + g.earnedCredits, 0);
    const overallPercent =
      totalCredits === 0 ? 0 : Math.round((earnedCredits / totalCredits) * 100);
    return { totalCourses, completedCourses, totalCredits, earnedCredits, overallPercent };
  }, [groups, completedCodes]);

  const groupsForView = useMemo(
    () =>
      groups.map((g) => ({
        ...g,
        courses: g.courses.map<CourseItemData>((course) => ({
          id: course.courseId,
          code: course.code,
          name: course.name,
          credits: course.credits,
          semester: course.semesterNumber,
          mandatory: course.mandatory,
          groupName: course.groupName,
          completed: completedCodes.has(course.code),
          studying: studyingCodes.has(course.code),
        })),
      })),
    [groups, completedCodes, studyingCodes],
  );

  const onCoursePress = useCallback((course: CourseItemData) => {
    setSelectedCourseId(course.id);
    setSelectedCourseMeta({
      semester: course.semester,
      mandatory: course.mandatory,
      groupName: course.groupName,
      completed: course.completed,
      studying: course.studying,
    });
  }, []);

  const reload = useCallback(() => {
    void refetchProfile();
    void refetchGroups();
  }, [refetchProfile, refetchGroups]);

  if (profileLoading || groupsLoading) {
    return (
      <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}>
        <ScreenHeader title="Curriculum" onBack={goBack} />
        <View className="flex-1 px-5 pt-4">
          <LoadingBlock message="Loading curriculum…" rows={4} />
        </View>
      </SafeAreaView>
    );
  }

  if (isError || !profile) {
    return (
      <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}>
        <ScreenHeader title="Curriculum" onBack={goBack} />
        <View className="flex-1 px-5 pt-4">
          <ErrorState
            title="Could not load the curriculum"
            message="Check your connection and try again."
            onRetry={reload}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}>
      <ScreenHeader
        title="Curriculum"
        subtitle={`${profile.majorName ?? ""} · ${profile.cohort ?? ""}`}
        onBack={goBack}
      />

      <FlatList
        data={groupsForView}
        keyExtractor={(g) => String(g.semester)}
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 40 }}
        initialNumToRender={6}
        windowSize={7}
        refreshControl={
          <RefreshControl
            refreshing={profileRefetching}
            onRefresh={reload}
            tintColor={c.brand}
          />
        }
        ListHeaderComponent={
          <>
            <CurriculumOverview
              completedCourses={totals.completedCourses}
              totalCourses={totals.totalCourses}
              earnedCredits={totals.earnedCredits}
              totalCredits={totals.totalCredits}
              overallPercent={totals.overallPercent}
            />
            <Pressable
              onPress={() => router.push("/(app)/draft-term")}
              accessibilityRole="button"
              className="mb-4 min-h-[56px] flex-row items-center gap-3 rounded-md border border-line bg-surface px-4 py-3 active:opacity-80 dark:border-line-dark dark:bg-surface-dark"
            >
              <ListPlus size={20} color={c.brandInk} />
              <View className="flex-1">
                <Text className="text-callout font-semibold text-ink dark:text-ink-dark">Next term draft</Text>
                <Text className="text-caption text-ink-muted dark:text-ink-muted-dark">
                  Pick the courses you want to take next
                </Text>
              </View>
              <ChevronRight size={18} color={c.inkFaint} />
            </Pressable>
            <CurriculumLegend />
            <Text
              accessibilityRole="header"
              className="mb-3 text-headline text-ink dark:text-ink-dark"
            >
              Courses by semester
            </Text>
          </>
        }
        renderItem={({ item }) => <SemesterRow group={item} onCoursePress={onCoursePress} />}
        ListFooterComponent={
          <Text className="mt-4 text-center text-caption text-ink-muted dark:text-ink-muted-dark">
            Tap a course to see its details.
          </Text>
        }
      />

      <CourseDetailSheet
        courseId={selectedCourseId}
        curriculumMeta={selectedCourseMeta ?? undefined}
        onClose={() => {
          setSelectedCourseId(null);
          setSelectedCourseMeta(null);
        }}
      />
    </SafeAreaView>
  );
}
