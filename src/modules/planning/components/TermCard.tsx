/**
 * One term of the study-plan board, as an accordion.
 *
 * The web board is a drag-and-drop column layout; on a phone that is the one
 * interaction the spec forbids, so each term collapses to a header (term,
 * credits, count) and expands to its courses. Tapping a course opens the
 * action sheet (see `CourseActionSheet`) instead of dragging it.
 */
import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { MaterialCommunityIcons } from "@expo/vector-icons";

import type { PlanSemester } from "@/types";
import { ORANGE, statusLabel, statusTone } from "../format";
import type { PlanItem } from "../utils/validateBoard";

interface TermCardProps {
  semesterNumber: number;
  semester: PlanSemester | null;
  courses: PlanItem[];
  /** Codes with a prerequisite-order issue in this term. */
  issueCodes: Set<string>;
  /** The saved plan's status for this term, when there is one. */
  status: string | null;
  expanded: boolean;
  onToggle: () => void;
  onCoursePress: (course: PlanItem) => void;
  isDark: boolean;
}

export function TermCard({
  semesterNumber,
  semester,
  courses,
  issueCodes,
  status,
  expanded,
  onToggle,
  onCoursePress,
  isDark,
}: TermCardProps) {
  const credits = courses.reduce((sum, c) => sum + c.credits, 0);
  const tone = statusTone(status ?? "DRAFT");
  const hasIssues = courses.some((c) => issueCodes.has(c.code));

  return (
    <View className="overflow-hidden rounded-3xl border border-line bg-surface dark:border-line-dark dark:bg-surface-dark">
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={`${expanded ? "Collapse" : "Expand"} term ${semesterNumber}`}
        className="flex-row items-center gap-3 p-4 active:opacity-80"
      >
        <View
          className="h-9 w-9 items-center justify-center rounded-2xl"
          style={{ backgroundColor: isDark ? "#241F1B" : "#FFF1E7" }}
        >
          <Text className="text-[13px] font-extrabold tabular-nums" style={{ color: ORANGE }}>
            {semesterNumber}
          </Text>
        </View>

        <View className="flex-1">
          <Text className="text-[15px] font-bold text-ink dark:text-ink-dark" numberOfLines={1}>
            {semester?.name ?? `Term ${semesterNumber}`}
          </Text>
          <Text className="mt-0.5 text-[11px] tabular-nums text-ink-muted dark:text-ink-muted-dark">
            {courses.length} courses · {credits} credits
            {semester ? ` · ${semester.code}` : " · no semester scheduled"}
          </Text>
        </View>

        {status ? (
          <View className="rounded-full px-2.5 py-1" style={{ backgroundColor: isDark ? "#241F1B" : tone.bg }}>
            <Text
              className="text-[10px] font-bold"
              style={{ color: isDark && tone.bg === "#F3F4F6" ? "#A79C93" : tone.fg }}
            >
              {statusLabel(status).toUpperCase()}
            </Text>
          </View>
        ) : null}

        {hasIssues ? (
          <MaterialCommunityIcons name="alert-circle" size={18} color={isDark ? "#FFA371" : "#D97706"} />
        ) : null}

        <MaterialCommunityIcons
          name={expanded ? "chevron-up" : "chevron-down"}
          size={20}
          color={isDark ? "#A79C93" : "#6B7280"}
        />
      </Pressable>

      {expanded ? (
        <View className="border-t border-line px-4 pb-3 pt-2 dark:border-line-dark">
          {courses.length === 0 ? (
            <Text className="py-3 text-[12px] text-ink-faint dark:text-ink-faint-dark">
              No courses in this term yet. Move one here from the course pool.
            </Text>
          ) : (
            courses.map((course) => {
              const conflict = issueCodes.has(course.code);
              return (
                <Pressable
                  key={course.courseId}
                  onPress={() => onCoursePress(course)}
                  accessibilityRole="button"
                  accessibilityLabel={`${course.code} ${course.name}. Move or remove.`}
                  className="flex-row items-center gap-2 border-b border-line/60 py-2.5 active:opacity-70 dark:border-line-dark/60"
                >
                  {conflict ? (
                    <MaterialCommunityIcons name="alert-circle-outline" size={15} color="#D97706" />
                  ) : (
                    <MaterialCommunityIcons
                      name="book-open-variant"
                      size={15}
                      color={isDark ? "#A79C93" : "#9CA3AF"}
                    />
                  )}
                  <Text className="text-[11px] font-bold tabular-nums" style={{ color: isDark ? "#FFA371" : "#B45309" }}>
                    {course.code}
                  </Text>
                  <Text className="flex-1 text-[13px] text-ink dark:text-ink-dark" numberOfLines={1}>
                    {course.name}
                  </Text>
                  <Text className="text-[11px] tabular-nums text-ink-faint dark:text-ink-faint-dark">
                    {course.credits} cr
                  </Text>
                  <MaterialCommunityIcons
                    name="chevron-right"
                    size={16}
                    color={isDark ? "#6B6259" : "#C4C4C4"}
                  />
                </Pressable>
              );
            })
          )}
        </View>
      ) : null}
    </View>
  );
}
