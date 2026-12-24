/**
 * FE-S — Course learning plans.
 *
 * "Kế hoạch học tập từng môn": the list of the student's per-course
 * learning plans (goal + tasks + progress). Tapping a plan opens the
 * course plan screen; "+" picks a curriculum course first. A web link with
 * `?course=CODE` opens that course's plan directly.
 *
 * Container keeps all data logic (React Query + selection state);
 * every visual block lives in `src/modules/learning-plans/components/`.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { FlatList, Pressable, RefreshControl, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ClipboardList, Plus } from "lucide-react-native";
import { router, useLocalSearchParams } from "expo-router";

import { ScreenHeader, goBack } from "@/components/ScreenHeader";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { SkeletonBlock } from "@/components/ui/SkeletonBlock";
import { useCourseLearningPlans } from "@/lib/queries/course-learning-plan";
import { CreatePlanSheet, PlanCard } from "@/modules/learning-plans";
import { useThemeColors } from "@/theme/colors";

export default function LearningPlansScreen() {
  const c = useThemeColors();
  const { data: plans = [], isLoading, isError, refetch, isRefetching } =
    useCourseLearningPlans();

  const [creating, setCreating] = useState(false);
  const { course } = useLocalSearchParams<{ course?: string }>();

  const openPlan = useCallback((courseId: string) => {
    router.push({ pathname: "/(app)/course-plan", params: { courseId } });
  }, []);

  // `/student/learning-plan?course=CODE` from the web or a notification.
  useEffect(() => {
    if (course) {
      router.setParams({ course: undefined });
      router.push({ pathname: "/(app)/course-plan", params: { course } });
    }
  }, [course]);

  const totals = useMemo(() => {
    let courses = 0;
    let tasks = 0;
    let done = 0;
    for (const plan of plans) {
      courses += 1;
      tasks += plan.tasks.length;
      done += plan.tasks.filter((t) => t.completed).length;
    }
    const percent = tasks === 0 ? 0 : Math.round((done / tasks) * 100);
    return { courses, tasks, done, percent };
  }, [plans]);

  const subtitle =
    plans.length === 0
      ? "Your personal plan for each course"
      : `${totals.courses} course${totals.courses === 1 ? "" : "s"} · ${totals.done}/${totals.tasks} tasks done`;

  return (
    <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}>
      <ScreenHeader
        title="Learning plans"
        subtitle={subtitle}
        onBack={goBack}
        right={
          <Pressable
            onPress={() => setCreating(true)}
            accessibilityRole="button"
            accessibilityLabel="Create a learning plan"
            hitSlop={10}
            className="h-11 w-11 items-center justify-center rounded-full active:opacity-80"
            style={{ backgroundColor: c.brandFill }}
          >
            <Plus size={22} color={c.onBrandFill} />
          </Pressable>
        }
      />

      {isError ? (
        <View className="flex-1 px-5 pt-6">
          <ErrorState
            title="Could not load your learning plans"
            message="Check your connection and try again."
            onRetry={() => refetch()}
          />
        </View>
      ) : (
        <FlatList
          data={plans}
          keyExtractor={(item) => item.header.id}
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 40 }}
          ItemSeparatorComponent={() => <View className="h-3" />}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => {
                refetch();
              }}
              tintColor={c.brand}
            />
          }
          ListEmptyComponent={
            isLoading ? (
              <View className="gap-3">
                {[0, 1, 2].map((i) => (
                  <SkeletonBlock key={i} height={104} />
                ))}
              </View>
            ) : (
              <EmptyState
                icon={<ClipboardList size={22} color={c.brandInk} />}
                title="No learning plan yet"
                message="Create a plan for a course to break it into small learning tasks."
                actionLabel="Create a plan"
                onAction={() => setCreating(true)}
              />
            )
          }
          renderItem={({ item }) => (
            <PlanCard plan={item} onPress={() => openPlan(item.header.courseId)} />
          )}
        />
      )}

      <CreatePlanSheet open={creating} onClose={() => setCreating(false)} onPick={openPlan} />
    </SafeAreaView>
  );
}
