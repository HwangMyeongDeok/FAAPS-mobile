/**
 * One course of a roadmap term: code, credits, name, the reason the planner
 * picked it, its target score and (AI version) the study guide.
 *
 * Ported from the course card of faaps-fe `RoadmapJourneyBoard` + the guide
 * block of `CourseGuide`. Tapping the card opens the course detail sheet,
 * as the flow requires.
 */
import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { AlertTriangle, Link2, Target } from "lucide-react-native";

import { AppBadge } from "@/components/ui/AppBadge";
import { useThemeColors } from "@/theme/colors";
import type { AiRoadmapCourse } from "@/types/ai";
import { scoreText } from "../format";

interface RoadmapCourseCardProps {
  course: AiRoadmapCourse;
  /** True when a prerequisite of this course is planned in this term or later. */
  prerequisiteWarning?: string | null;
  onPress: () => void;
}

export function RoadmapCourseCard({ course, prerequisiteWarning, onPress }: RoadmapCourseCardProps) {
  const c = useThemeColors();
  const guide = course.guide;
  const hasGuide = !!guide && (!!guide.approach || (guide.focus?.length ?? 0) > 0 || !!guide.scorePlan);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${course.courseCode} ${course.courseName}`}
      className="rounded-2xl border border-line bg-surface px-3.5 py-3 active:opacity-70 dark:border-line-dark dark:bg-surface-dark"
    >
      <View className="flex-row items-center gap-2">
        <Text className="text-[11px] tabular-nums" style={{ color: c.brandInk, fontWeight: "700" }}>
          {course.courseCode}
        </Text>
        <Text className="text-[11px] tabular-nums text-ink-muted dark:text-ink-muted-dark">{course.credits} cr</Text>
        {course.retake ? <AppBadge label="Retake" tone="warning" /> : null}
        {course.targetScore != null ? (
          <View className="flex-row items-center gap-1 rounded-full bg-brand-tint px-2 py-0.5 dark:bg-brand-tint-dark">
            <Target size={10} color={c.brandInk} />
            <Text className="text-[10px] tabular-nums" style={{ color: c.brandInk, fontWeight: "700" }}>
              {scoreText(course.targetScore)}
            </Text>
          </View>
        ) : null}
        {course.categoryName ? (
          <Text className="flex-1 text-right text-[10px] text-ink-faint dark:text-ink-faint-dark" numberOfLines={1}>
            {course.categoryName}
          </Text>
        ) : null}
      </View>

      <Text className="mt-1 text-[13px] leading-[19px] text-ink dark:text-ink-dark" style={{ fontWeight: "600" }}>
        {course.courseName}
      </Text>

      {course.reason ? (
        <Text className="mt-1 text-[11px] leading-[16px] text-ink-muted dark:text-ink-muted-dark">{course.reason}</Text>
      ) : null}

      {prerequisiteWarning ? (
        <View className="mt-1.5 flex-row items-center gap-1.5 rounded-lg bg-amber-50 px-2 py-1 dark:bg-amber-950/40">
          <AlertTriangle size={11} color="#B45309" />
          <Text className="flex-1 text-[10px] leading-[14px]" style={{ color: "#B45309", fontWeight: "600" }}>
            {prerequisiteWarning}
          </Text>
        </View>
      ) : null}

      {course.studyTip ? (
        <Text className="mt-1.5 text-[11px] leading-[16px] text-ink-muted dark:text-ink-muted-dark">
          {course.studyTip}
        </Text>
      ) : null}

      {(course.prerequisites?.length ?? 0) > 0 ? (
        <View className="mt-1.5 flex-row items-center gap-1.5">
          <Link2 size={11} color={c.inkFaint} />
          <Text className="flex-1 text-[10px] text-ink-faint dark:text-ink-faint-dark" numberOfLines={1}>
            Prerequisites: {course.prerequisites.join(", ")}
          </Text>
        </View>
      ) : null}

      {hasGuide && guide ? (
        <View className="mt-2 rounded-xl bg-raised px-2.5 py-2 dark:bg-raised-dark">
          {guide.approach ? (
            <Text className="text-[11px] leading-[16px] text-ink dark:text-ink-dark">{guide.approach}</Text>
          ) : null}
          {guide.focus?.length ? (
            <Text className="mt-1 text-[10px] leading-[15px] text-ink-muted dark:text-ink-muted-dark">
              Focus: {guide.focus.join(" · ")}
            </Text>
          ) : null}
          {guide.scorePlan ? (
            <Text className="mt-1 text-[10px] leading-[15px] text-ink-muted dark:text-ink-muted-dark">
              Score plan: {guide.scorePlan}
            </Text>
          ) : null}
          {guide.weeklyHours != null ? (
            <Text className="mt-1 text-[10px] text-ink-faint dark:text-ink-faint-dark">
              ~{guide.weeklyHours} h / week
            </Text>
          ) : null}
        </View>
      ) : null}
    </Pressable>
  );
}
