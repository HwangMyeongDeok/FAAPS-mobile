/**
 * CreatePlanSheet — the "+" flow: pick a course of YOUR curriculum.
 *
 * The backend only accepts curriculum courses, and saving a plan for a
 * course that already has one replaces its tasks. So this sheet only picks
 * the course; the course plan screen then adds the first task (or opens the
 * existing plan).
 */
import { useMemo, useState } from "react";
import { ActivityIndicator, Pressable, Text, TextInput, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";

import { Sheet } from "@/components/ui";
import { useCourseLearningPlans } from "@/lib/queries/course-learning-plan";
import { useCurriculumCourses } from "@/modules/curriculum/hooks/useGroupedCourses";
import { useThemeColors } from "@/theme/colors";
import { ORANGE } from "../format";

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

      <View className="mt-4 flex-row items-center gap-2 rounded-2xl border border-line bg-surface px-3 py-2.5 dark:border-line-dark dark:bg-surface-dark">
        <MaterialCommunityIcons name="magnify" size={18} color={c.inkFaint} />
        <TextInput
          className="flex-1 text-[13px] text-ink dark:text-ink-dark"
          placeholder="Search courses..."
          placeholderTextColor={c.inkFaint}
          value={search}
          onChangeText={setSearch}
          autoCapitalize="none"
          autoCorrect={false}
        />
      </View>

      <View className="mt-2">
        {courses.isLoading ? (
          <View className="items-center py-6">
            <ActivityIndicator color={ORANGE} />
          </View>
        ) : (courses.data ?? []).length === 0 ? (
          <Text className="py-4 text-center text-[12px] text-ink-faint dark:text-ink-faint-dark">
            No courses to plan for yet
          </Text>
        ) : visible.length === 0 ? (
          <Text className="py-4 text-center text-[12px] text-ink-faint dark:text-ink-faint-dark">
            No course matches your search.
          </Text>
        ) : (
          visible.map((course) => {
            const has = planned.has(course.courseId);
            return (
              <Pressable
                key={course.courseId}
                onPress={() => {
                  close();
                  onPick(course.courseId);
                }}
                accessibilityRole="button"
                className="flex-row items-center gap-3 border-b border-line py-3 active:opacity-70 dark:border-line-dark"
              >
                <View className="flex-1">
                  <Text className="text-[13px] font-semibold text-ink dark:text-ink-dark" numberOfLines={1}>
                    {course.name}
                  </Text>
                  <Text className="text-[11px] tabular-nums text-ink-faint dark:text-ink-faint-dark">
                    {course.code} · {termLabel(course.semesterNumber)} · {course.credits} cr
                  </Text>
                </View>
                <Text className="text-[11px] font-semibold" style={{ color: has ? ORANGE : c.inkFaint }}>
                  {has ? "Open plan" : "No plan"}
                </Text>
              </Pressable>
            );
          })
        )}
      </View>
    </Sheet>
  );
}
