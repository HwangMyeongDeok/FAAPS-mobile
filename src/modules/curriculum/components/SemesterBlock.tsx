import { useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";

import { AppBadge } from "@/components/ui/AppBadge";
import { useThemeColors } from "@/theme/colors";
import { CourseItem, ExpandChevron, type CourseItemData } from "./CourseItem";

interface SemesterBlockProps {
  semesterNumber: number;
  totalCredits: number;
  earnedCredits: number;
  /** Status of this semester for the student */
  status: "completed" | "incomplete" | "in_progress" | "upcoming";
  courses: CourseItemData[];
  onCoursePress?: (course: CourseItemData) => void;
}

const statusBadge: Record<
  SemesterBlockProps["status"],
  { label: string; tone: "success" | "warning" | "neutral" }
> = {
  completed: { label: "Completed", tone: "success" },
  incomplete: { label: "Courses left", tone: "warning" },
  in_progress: { label: "In progress", tone: "warning" },
  upcoming: { label: "Upcoming", tone: "neutral" },
};

/**
 * One semester of the curriculum: a header that expands into its courses.
 *
 * Static rows, so no per-row animation: the chevron is the only thing that
 * changes, and it changes through style, not an Animated driver.
 */
export function SemesterBlock({
  semesterNumber,
  totalCredits,
  earnedCredits,
  status,
  courses,
  onCoursePress,
}: SemesterBlockProps) {
  const c = useThemeColors();
  const [open, setOpen] = useState(status === "in_progress");

  const completionPercent =
    totalCredits === 0 ? 0 : Math.round((earnedCredits / totalCredits) * 100);
  const meta = statusBadge[status];

  return (
    <View className="mb-3 overflow-hidden rounded-md border border-line bg-surface dark:border-line-dark dark:bg-surface-dark">
      <Pressable
        onPress={() => setOpen((v) => !v)}
        accessibilityRole="button"
        accessibilityLabel={`Semester ${semesterNumber}, ${meta.label}, ${earnedCredits} of ${totalCredits} credits`}
        accessibilityState={{ expanded: open }}
        className="flex-row items-center p-4 active:opacity-80"
      >
        <View className="mr-3 h-10 w-10 items-center justify-center rounded-full bg-brand-tint dark:bg-brand-tint-dark">
          <Text className="text-callout font-semibold text-brand-ink dark:text-brand-ink-dark">
            {semesterNumber}
          </Text>
        </View>

        <View className="flex-1">
          <View className="flex-row flex-wrap items-center gap-2">
            <Text className="text-body font-semibold text-ink dark:text-ink-dark">
              Semester {semesterNumber}
            </Text>
            <AppBadge label={meta.label} tone={meta.tone} />
          </View>
          <Text className="mt-1 text-caption text-ink-muted dark:text-ink-muted-dark">
            {earnedCredits}/{totalCredits} credits · {courses.length} courses
          </Text>
          {totalCredits > 0 ? (
            <View className="mt-2 flex-row items-center gap-2">
              <View
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                className="h-1.5 flex-1 overflow-hidden rounded-full bg-line dark:bg-line-dark"
              >
                <View
                  className="h-full rounded-full"
                  style={{
                    width: `${completionPercent}%`,
                    backgroundColor:
                      status === "completed"
                        ? c.success
                        : status === "in_progress"
                          ? c.brandFill
                          : c.warning,
                  }}
                />
              </View>
              <Text className="text-label tabular-nums text-ink-muted dark:text-ink-muted-dark">
                {completionPercent}%
              </Text>
            </View>
          ) : null}
        </View>

        <ExpandChevron open={open} color={c.inkMuted} />
      </Pressable>

      {open ? (
        <View className="px-4 pb-4">
          <View className="mb-1 h-px bg-rule dark:bg-rule-dark" />
          {courses.length === 0 ? (
            <Text className="py-4 text-center text-callout text-ink-muted dark:text-ink-muted-dark">
              No courses in this semester.
            </Text>
          ) : (
            courses.map((course, idx) => (
              <View key={course.id}>
                <CourseItem course={course} onPress={onCoursePress} />
                {idx < courses.length - 1 ? <View className="h-px bg-rule dark:bg-rule-dark" /> : null}
              </View>
            ))
          )}
        </View>
      ) : null}
    </View>
  );
}
