import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { Link2 } from "lucide-react-native";

import type { AiRoadmapCourse } from "@/types/ai";

interface RoadmapCourseRowProps {
  course: AiRoadmapCourse;
  isDark: boolean;
  onPress: () => void;
}

/** One course inside a term: code, credits, reason, prerequisites. */
export function RoadmapCourseRow({ course, onPress }: RoadmapCourseRowProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${course.courseCode} ${course.courseName}`}
      className="rounded-xl border border-line dark:border-line-dark bg-surface dark:bg-surface-dark px-3.5 py-3 active:opacity-70"
    >
      <View className="flex-row items-start gap-3">
        <View className="flex-1">
          <View className="flex-row items-center gap-2">
            <Text className="text-[11px] tabular-nums text-brand-ink dark:text-brand-ink-dark" style={{ fontWeight: "700" }}>
              {course.courseCode}
            </Text>
            {course.categoryName ? (
              <View className="rounded-full bg-raised px-2 py-0.5 dark:bg-raised-dark">
                <Text className="text-[10px] text-ink-muted dark:text-ink-muted-dark" style={{ fontWeight: "600" }}>
                  {course.categoryName}
                </Text>
              </View>
            ) : null}
            <Text className="text-[11px] tabular-nums text-ink-muted dark:text-ink-muted-dark">
              {course.credits} cr
            </Text>
          </View>

          <Text className="mt-1 text-[13px] leading-[19px] text-ink dark:text-ink-dark" style={{ fontWeight: "600" }}>
            {course.courseName}
          </Text>

          {course.reason ? (
            <Text className="mt-1 text-[11px] leading-[16px] text-ink-muted dark:text-ink-muted-dark">
              {course.reason}
            </Text>
          ) : null}

          {course.prerequisites.length > 0 ? (
            <View className="mt-1.5 flex-row items-center gap-1.5">
              <Link2 size={12} color="#9CA3AF" />
              <Text className="text-[11px] text-ink-muted dark:text-ink-muted-dark">
                Prerequisites: {course.prerequisites.join(", ")}
              </Text>
            </View>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}
