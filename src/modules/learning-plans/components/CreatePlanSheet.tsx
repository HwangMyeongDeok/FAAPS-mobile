/**
 * CreatePlanSheet — the "+" flow: pick a course of YOUR curriculum.
 *
 * The backend only accepts curriculum courses, and saving a plan for a
 * course that already has one replaces its tasks. So this sheet only picks
 * the course; the course plan screen then adds the first task (or opens the
 * existing plan).
 */
import { useMemo, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { Search, X } from "lucide-react-native";

import { Input, Sheet } from "@/components/ui";
import { useCourseLearningPlans } from "@/lib/queries/course-learning-plan";
import { useCurriculumCourses } from "@/modules/curriculum/hooks/useGroupedCourses";
import { useThemeColors } from "@/theme/colors";

interface CreatePlanSheetProps {
  open: boolean;
  onClose: () => void;
  /** The course the student picked. */
  onPick: (courseId: string) => void;
}

function termLabel(n: number): string {
  if (n < 0) return `Prep ${Math.abs(n)}`;
  if (n === 0) return "Other courses";
  return `Sem ${n}`;
}

export function CreatePlanSheet({ open, onClose, onPick }: CreatePlanSheetProps) {
  const c = useThemeColors();
  const [search, setSearch] = useState("");
  const courses = useCurriculumCourses();
  const plans = useCourseLearningPlans();

  const planned = useMemo(
    () => new Set((plans.data ?? []).map((p) => p.header.courseId)),
    [plans.data],
  );

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (courses.data ?? [])
      .filter((x) => !q || x.code.toLowerCase().includes(q) || x.name.toLowerCase().includes(q))
      .sort((a, b) => a.semesterNumber - b.semesterNumber || a.code.localeCompare(b.code));
  }, [courses.data, search]);

  const close = () => {
    setSearch("");
    onClose();
  };

  return (
    <Sheet open={open} onClose={close} maxHeightRatio={0.92}>
      <Text className="mt-1 text-[18px] font-bold text-ink dark:text-ink-dark">New learning plan</Text>
      <Text className="mt-1 text-[12px] leading-[17px] text-ink-muted dark:text-ink-muted-dark">
        Pick a course from your curriculum.
      </Text>

      <View className="mt-4">
        <Input
          accessibilityLabel="Search courses"
          placeholder="Search courses…"
          value={search}
          onChangeText={setSearch}
          autoCapitalize="none"
          autoCorrect={false}
          leftElement={<Search size={18} color={c.inkFaint} />}
          rightElement={
            search ? (
              <Pressable
                onPress={() => setSearch("")}
                accessibilityRole="button"
                accessibilityLabel="Clear the search"
                hitSlop={8}
                className="h-6 w-6 items-center justify-center active:opacity-70"
              >
                <X size={16} color={c.inkMuted} />
              </Pressable>
            ) : undefined
          }
        />
      </View>

      {courses.isLoading ? (
        <View className="items-center py-6">
          <ActivityIndicator color={c.brand} accessibilityLabel="Loading your courses" />
        </View>
      ) : (courses.data ?? []).length === 0 ? (
        <Text className="py-4 text-center text-label text-ink-faint dark:text-ink-faint-dark">
          No courses to plan for yet
        </Text>
      ) : (
        <FlatList
          className="mt-2 flex-1"
          data={visible}
          keyExtractor={(course) => course.courseId}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <Text className="py-4 text-center text-label text-ink-faint dark:text-ink-faint-dark">
              No course matches your search.
            </Text>
          }
          renderItem={({ item: course }) => {
            const has = planned.has(course.courseId);
            return (
              <Pressable
                onPress={() => {
                  close();
                  onPick(course.courseId);
                }}
                accessibilityRole="button"
                accessibilityLabel={`${course.name}, ${course.code}, ${has ? "already has a plan" : "no plan yet"}`}
                className="min-h-[44px] flex-row items-center gap-3 border-b border-line py-3 active:opacity-70 dark:border-line-dark"
              >
                <View className="flex-1">
                  <Text className="text-[13px] font-semibold text-ink dark:text-ink-dark" numberOfLines={1}>
                    {course.name}
                  </Text>
                  <Text className="text-label tabular-nums text-ink-faint dark:text-ink-faint-dark">
                    {course.code} · {termLabel(course.semesterNumber)} · {course.credits} cr
                  </Text>
                </View>
                <Text className="text-label font-semibold text-brand-ink dark:text-brand-ink-dark">
                  {has ? "Open plan" : "No plan"}
                </Text>
              </Pressable>
            );
          }}
        />
      )}
    </Sheet>
  );
}
