import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { Check, ChevronDown, ChevronUp, Star } from "lucide-react-native";

import { AppBadge } from "@/components/ui/AppBadge";
import { useThemeColors } from "@/theme/colors";
import type { AiRoadmapSemester } from "@/types/ai";
import { RoadmapCourseChip } from "./RoadmapCourseChip";

interface TermNodeProps {
  semester: AiRoadmapSemester;
  isLast: boolean;
  isDark: boolean;
  open: boolean;
  onToggle: () => void;
  onCoursePress: () => void;
}


/** One semester on the vertical timeline: rail node + card + course chips. */
export function TermNode({
  semester,
  isLast,
  open,
  onToggle,
  onCoursePress,
}: TermNodeProps) {
  // The backend may omit `courses` entirely for a semester it has not
  // planned yet — never assume the array exists.
  const c = useThemeColors();
  const ORANGE = c.brand;
  const MUTED = c.inkMuted;
  const courses = semester.courses ?? [];
  const credits = courses.reduce((s, c) => s + (c.credits ?? 0), 0);
  const isCurrent = semester.status === "IN_PROGRESS";
  const isCompleted = semester.status === "COMPLETED";

  return (
    <View className="flex-row gap-3">
      {/* Timeline rail */}
      <View className="items-center" style={{ width: 24 }}>
        <View
          className="items-center justify-center rounded-full"
          style={{
            width: 24,
            height: 24,
            backgroundColor: isCurrent ? ORANGE : isCompleted ? "#10B981" : c.surface,
            borderWidth: isCurrent || isCompleted ? 0 : 2,
            borderColor: c.line,
          }}
        >
          {isCurrent ? (
            <Star size={12} color="#FFFFFF" fill="#FFFFFF" />
          ) : isCompleted ? (
            <Check size={13} color="#FFFFFF" />
          ) : (
            <Text className="text-[10px] tabular-nums text-ink-muted dark:text-ink-muted-dark" style={{ fontWeight: "700" }}>
              {semester.semesterNumber}
            </Text>
          )}
        </View>
        {!isLast ? (
          <View
            className="w-[2px] flex-1"
            style={{ backgroundColor: c.line, minHeight: 20, marginVertical: 4 }}
          />
        ) : null}
      </View>

      <View className="flex-1 pb-3">
        <Pressable
          onPress={onToggle}
          accessibilityRole="button"
          accessibilityLabel={`${semester.title} · ${semester.semesterCode}`}
          accessibilityState={{ expanded: open }}
          className="rounded-2xl border bg-surface dark:bg-surface-dark px-4 py-3.5 active:opacity-80"
          style={{
            borderColor: isCurrent ? ORANGE : c.line,
            borderWidth: isCurrent ? 1.5 : 1,
            shadowColor: "#000",
            shadowOpacity: 0.05,
            shadowRadius: 3,
            shadowOffset: { width: 0, height: 1 },
            elevation: 1,
          }}
        >
          <View className="flex-row items-start gap-2">
            <View className="flex-1">
              <View className="flex-row flex-wrap items-center gap-1.5">
                <Text className="text-[15px] text-ink dark:text-ink-dark" style={{ fontWeight: "700" }}>
                  {semester.title}
                </Text>
                {isCurrent ? <AppBadge label="Current" tone="primary" /> : null}
                {semester.status === "PLANNED" ? <AppBadge label="AI suggested" tone="neutral" /> : null}
                {isCompleted ? <AppBadge label="Completed" tone="success" /> : null}
              </View>
              <Text className="mt-1 text-[11px] tabular-nums text-ink-muted dark:text-ink-muted-dark">
                {semester.semesterCode} · {courses.length} courses · {credits} credits
              </Text>
            </View>
            {open ? <ChevronUp size={18} color={MUTED} /> : <ChevronDown size={18} color={MUTED} />}
          </View>

          {semester.note ? (
            <Text className="mt-2 text-[12px] leading-[17px] text-ink-muted dark:text-ink-muted-dark">
              {semester.note}
            </Text>
          ) : null}
        </Pressable>

        {open ? (
          <View className="mt-2 gap-1.5">
            {courses.length === 0 ? (
              <View
                className="rounded-xl border border-dashed px-4 py-4"
                style={{ borderColor: c.line }}
              >
                <Text className="text-center text-[12px] text-ink-muted dark:text-ink-muted-dark">
                  No courses in this semester yet
                </Text>
              </View>
            ) : (
              courses.map((course) => (
                <RoadmapCourseChip
                  key={`${semester.semesterNumber}-${course.courseId}`}
                  course={course}
                  onPress={onCoursePress}
                />
              ))
            )}
          </View>
        ) : null}
      </View>
    </View>
  );
}
