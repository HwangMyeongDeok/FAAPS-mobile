import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { CalendarDays, ChevronDown } from "lucide-react-native";

import { CARD_SHADOW, useThemeColors } from "@/theme/colors";
import { useThemeScheme } from "@/stores/theme";
import type { TranscriptRow } from "@/types";
import { gradeTone, type TranscriptSemester } from "../format";
import { TermScores } from "./TermScores";

interface SemesterCardProps {
  semester: TranscriptSemester;
  open: boolean;
  onToggle: () => void;
}

export function SemesterCard({ semester, open, onToggle }: SemesterCardProps) {
  const c = useThemeColors();
  const isDark = useThemeScheme() === "dark";
  const tone = gradeTone(semester.gpa, isDark);

  return (
    <View
      className="overflow-hidden rounded-md border border-line bg-surface dark:border-line-dark dark:bg-surface-dark"
      style={CARD_SHADOW}
    >
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityLabel={`${semester.label} results, ${semester.rows.length} courses, GPA ${semester.gpa != null ? semester.gpa.toFixed(2) : "not graded"}, ${tone.label}`}
        accessibilityState={{ expanded: open }}
        className="min-h-[44px] flex-row items-center gap-3 p-4 active:opacity-80"
      >
        <View className="h-11 w-11 items-center justify-center rounded-full bg-brand-tint dark:bg-brand-tint-dark">
          <CalendarDays size={22} color={c.brandInk} />
        </View>
        <View className="flex-1">
          <Text className="text-callout font-semibold text-ink dark:text-ink-dark">
            {semester.label}
          </Text>
          <Text className="mt-0.5 text-caption text-ink-muted dark:text-ink-muted-dark">
            {semester.rows.length} courses · {semester.credits} credits
          </Text>
        </View>
        <View className="items-end">
          <View className="rounded-full px-3 py-1" style={{ backgroundColor: tone.bg }}>
            <Text className="text-caption font-semibold tabular-nums" style={{ color: tone.fg }}>
              {semester.gpa != null ? semester.gpa.toFixed(2) : "—"}
            </Text>
          </View>
          <Text className="mt-0.5 text-label" style={{ color: tone.fg }}>
            {tone.label}
          </Text>
        </View>
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{ transform: [{ rotate: open ? "180deg" : "0deg" }] }}
        >
          <ChevronDown size={20} color={c.inkMuted} />
        </View>
      </Pressable>

      {open ? (
        <View className="px-4 pb-2">
          <View className="h-px bg-rule dark:bg-rule-dark" />
          <TermScores rows={semester.rows} />
          <View className="h-px bg-rule dark:bg-rule-dark" />
          {semester.rows.map((course, i) => (
            <CourseRow key={course.id} course={course} last={i === semester.rows.length - 1} />
          ))}
          <View className="flex-row items-center justify-between py-3">
            <Text className="text-caption text-ink-muted dark:text-ink-muted-dark">
              Semester GPA · {semester.label}
            </Text>
            <Text className="text-callout font-semibold tabular-nums" style={{ color: tone.fg }}>
              {semester.gpa != null ? semester.gpa.toFixed(2) : "—"}
            </Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}

/**
 * One course line.
 *
 * Status is written out ("Failed", "Attempt 2"), not just coloured: the score
 * badge is the only colour-coded element and it always sits next to a word.
 */
export function CourseRow({ course, last }: { course: TranscriptRow; last: boolean }) {
  const isDark = useThemeScheme() === "dark";
  const tone = gradeTone(course.finalScore, isDark);
  const failed = course.status === "FAILED";
  return (
    <View
      accessibilityLabel={`${course.courseCode} ${course.courseName}, ${course.credits} credits, score ${course.finalScore != null ? course.finalScore.toFixed(1) : "none"}, ${failed ? "not passed" : tone.label}`}
      className={`flex-row items-center gap-3 py-3 ${last ? "" : "border-b border-rule dark:border-rule-dark"}`}
    >
      <View className="flex-1">
        <View className="flex-row flex-wrap items-center gap-2">
          <Text className="text-callout font-semibold tabular-nums text-ink dark:text-ink-dark">
            {course.courseCode}
          </Text>
          {failed ? (
            <View className="rounded-full px-2 py-0.5" style={{ backgroundColor: tone.bg }}>
              <Text className="text-label font-semibold" style={{ color: tone.fg }}>
                Not passed
              </Text>
            </View>
          ) : null}
          {course.attemptNumber > 1 ? (
            <View className="rounded-full bg-raised px-2 py-0.5 dark:bg-raised-dark">
              <Text className="text-label text-ink-muted dark:text-ink-muted-dark">
                Attempt {course.attemptNumber}
              </Text>
            </View>
          ) : null}
        </View>
        <Text className="mt-0.5 text-caption text-ink-muted dark:text-ink-muted-dark" numberOfLines={2}>
          {course.courseName}
        </Text>
        <Text className="mt-0.5 text-label tabular-nums text-ink-faint dark:text-ink-faint-dark">
          {course.credits} credits
        </Text>
      </View>
      <View
        className="min-w-[56px] items-center rounded-md px-2.5 py-2"
        style={{ backgroundColor: tone.bg }}
      >
        <Text className="text-body font-semibold tabular-nums" style={{ color: tone.fg }}>
          {course.finalScore != null ? course.finalScore.toFixed(1) : "—"}
        </Text>
      </View>
    </View>
  );
}
