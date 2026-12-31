/**
 * One term of the roadmap: a header (term code, title, credits, target GPA)
 * and its courses. Collapsible, the current term open by default.
 *
 * Adapted from faaps-fe `RoadmapJourneyBoard`'s term header + the mobile
 * `TermNode` timeline: the web board is a wide horizontal strip, a phone
 * stacks the terms, so each term is a card with its own disclosure.
 */
import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { ChevronDown, ChevronUp } from "lucide-react-native";

import { AppBadge } from "@/components/ui/AppBadge";
import { useThemeColors } from "@/theme/colors";
import type { AiRoadmapSemester } from "@/types/ai";
import { plural } from "../format";
import { RoadmapCourseCard } from "./RoadmapCourseCard";

interface RoadmapTermCardProps {
  semester: AiRoadmapSemester;
  open: boolean;
  onToggle: () => void;
  /** Prerequisite warnings keyed by course id (from `validateRoadmap`). */
  warnings?: Map<string, string>;
  onCoursePress: (courseId: string) => void;
}

export function RoadmapTermCard({ semester, open, onToggle, warnings, onCoursePress }: RoadmapTermCardProps) {
  const c = useThemeColors();
  const courses = semester.courses ?? [];
  const credits = courses.reduce((sum, course) => sum + (course.credits ?? 0), 0);
  const isCurrent = semester.status === "IN_PROGRESS";
  const targetGpa = semester.targetGpa;

  return (
    <View
      className="overflow-hidden rounded-3xl border bg-surface dark:bg-surface-dark"
      style={{ borderColor: isCurrent ? c.brand : c.line, borderWidth: isCurrent ? 1.5 : 1 }}
    >
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityLabel={[semester.title, semester.semesterCode].filter(Boolean).join(" · ")}
        accessibilityState={{ expanded: open }}
        className="px-4 py-3 active:opacity-80"
      >
        <View className="flex-row items-start gap-2">
          <View className="flex-1">
            <View className="flex-row flex-wrap items-center gap-1.5">
              <Text className="text-[15px] text-ink dark:text-ink-dark" style={{ fontWeight: "700" }}>
                {semester.semesterCode || semester.title}
              </Text>
              {isCurrent ? <AppBadge label="Now" tone="primary" /> : null}
              {semester.status === "PLANNED" ? <AppBadge label="Planned" tone="neutral" /> : null}
              {semester.status === "COMPLETED" ? <AppBadge label="Completed" tone="success" /> : null}
            </View>
            <Text className="mt-1 text-[11px] tabular-nums text-ink-muted dark:text-ink-muted-dark">
              {plural(courses.length, "course")} · {credits} credits
              {targetGpa != null ? ` · aim ${targetGpa.toFixed(2)}` : ""}
            </Text>
          </View>
          {open ? <ChevronUp size={18} color={c.inkMuted} /> : <ChevronDown size={18} color={c.inkMuted} />}
        </View>

        {semester.studyMethod ? (
          <Text className="mt-1.5 text-[11px] leading-[16px] text-ink-muted dark:text-ink-muted-dark">
            {semester.studyMethod}
          </Text>
        ) : null}
        {semester.note ? (
          <Text className="mt-1 text-[11px] leading-[16px] text-ink-muted dark:text-ink-muted-dark">
            {semester.note}
          </Text>
        ) : null}
      </Pressable>

      {open ? (
        <View className="gap-2 px-3 pb-3">
          {courses.length === 0 ? (
            <View className="rounded-2xl border border-dashed px-4 py-4" style={{ borderColor: c.line }}>
              <Text className="text-center text-[12px] text-ink-muted dark:text-ink-muted-dark">
                No courses in this term yet
              </Text>
            </View>
          ) : (
            courses.map((course) => (
              <RoadmapCourseCard
                key={course.courseId}
                course={course}
                prerequisiteWarning={warnings?.get(course.courseId) ?? null}
                onPress={() => onCoursePress(course.courseId)}
              />
            ))
          )}
        </View>
      ) : null}
    </View>
  );
}
