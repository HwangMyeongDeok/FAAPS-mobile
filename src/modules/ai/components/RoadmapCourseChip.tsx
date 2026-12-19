import { Pressable } from "react-native";
import { Text } from "@/components/ui/Text";
import { Link2 } from "lucide-react-native";

import type { AiRoadmapCourse } from "@/types/ai";

interface CourseChipProps {
  course: AiRoadmapCourse;
  onPress: () => void;
}

/** One course as a compact chip: code · name · credits. */
export function RoadmapCourseChip({ course, onPress }: CourseChipProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${course.courseCode} ${course.courseName}`}
      className="flex-row items-center gap-2 rounded-lg bg-raised px-2.5 py-2 active:opacity-70 dark:bg-raised-dark"
    >
      <Text className="text-[11px] tabular-nums text-brand-ink dark:text-brand-ink-dark" style={{ fontWeight: "700" }}>
        {course.courseCode}
      </Text>
      <Text
        className="flex-1 text-[12px] text-ink dark:text-ink-dark"
        style={{ fontWeight: "600" }}
        numberOfLines={1}
      >
        {course.courseName}
      </Text>
      {course.prerequisites.length > 0 ? (
        <Link2 size={11} color="#9CA3AF" />
      ) : null}
      <Text className="text-[10px] text-ink-muted dark:text-ink-muted-dark" style={{ fontWeight: "600" }}>
        {course.credits} cr
      </Text>
    </Pressable>
  );
}
