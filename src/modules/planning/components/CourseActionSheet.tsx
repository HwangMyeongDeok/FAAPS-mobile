/**
 * The bottom sheet that replaces drag-and-drop.
 *
 * The web board moves a course by dragging it between columns. The spec
 * forbids drag-and-drop on mobile, so tapping a course opens this sheet:
 * choose a target term, or remove the course to the pool. It is a plain
 * absolutely-positioned overlay (no third-party sheet) so it works on web,
 * iOS and Android with the same code.
 */
import { useMemo } from "react";
import { Modal, Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { MaterialCommunityIcons } from "@expo/vector-icons";

import type { PlanSemester } from "@/types";
import { ORANGE } from "../format";
import { hasEnded } from "../utils/termSemesters";
import { BOARD_POOL, type PlanItem } from "../utils/validateBoard";

interface CourseActionSheetProps {
  course: PlanItem | null;
  semesters: PlanSemester[];
  /** Vietnam calendar day: finished semesters are not offered. */
  today: string;
  /** The term the course sits in right now (0 = pool). */
  currentTerm: number;
  onClose: () => void;
  onMove: (courseId: string, semesterNumber: number) => void;
  isDark: boolean;
}

export function CourseActionSheet({
  course,
  semesters,
  today,
  currentTerm,
  onClose,
  onMove,
  isDark,
}: CourseActionSheetProps) {
  const { height } = useWindowDimensions();

  /** A course can only move to a term that has not finished yet. */
  const targets = useMemo(
    () =>
      semesters.map((semester, index) => ({
        semesterNumber: index + 1,
        label: `Term ${index + 1} · ${semester.name}`,
        code: semester.code,
        ended: hasEnded(semester, today),
      })).filter((t) => !t.ended),
    [semesters, today],
  );

  return (
    <Modal
      visible={!!course}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View className="flex-1 justify-end">
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close the course menu"
          className="absolute inset-0 bg-black/40"
        />
        <View
          className="rounded-t-[28px] bg-surface pb-6 dark:bg-surface-dark"
          style={{ maxHeight: height * 0.72 }}
        >
          <View className="items-center pt-3">
            <View className="h-1 w-10 rounded-full bg-line dark:bg-line-dark" />
          </View>

          <View className="px-5 pt-4">
            <Text className="text-[11px] font-bold tabular-nums" style={{ color: ORANGE }}>
              {course?.code ?? ""}
            </Text>
            <Text className="mt-0.5 text-[17px] font-bold text-ink dark:text-ink-dark" numberOfLines={2}>
              {course?.name ?? ""}
            </Text>
            <Text className="mt-1 text-[12px] text-ink-muted dark:text-ink-muted-dark">
              {course?.credits ?? 0} credits · currently{" "}
              {currentTerm === BOARD_POOL
                ? "in the course pool"
                : `in term ${currentTerm}`}
            </Text>
          </View>

          <ScrollView className="mt-4 px-5" contentContainerStyle={{ paddingBottom: 8 }}>
            <Text className="mb-2 text-[11px] font-bold uppercase tracking-wide text-ink-faint dark:text-ink-faint-dark">
              Move to
            </Text>
            {targets.map((t) => {
              const active = t.semesterNumber === currentTerm;
              return (
                <Pressable
                  key={t.semesterNumber}
                  onPress={() => {
                    onMove(course!.courseId, t.semesterNumber);
                    onClose();
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={`Move ${course?.code ?? "course"} to term ${t.semesterNumber}`}
                  className="mb-1 flex-row items-center gap-3 rounded-2xl px-3 py-3 active:opacity-70"
                  style={{ backgroundColor: active ? (isDark ? "#241F1B" : "#FFF1E7") : "transparent" }}
                >
                  <Text
                    className="w-6 text-[13px] font-extrabold tabular-nums"
                    style={{ color: active ? ORANGE : isDark ? "#A79C93" : "#9CA3AF" }}
                  >
                    {t.semesterNumber}
                  </Text>
                  <Text
                    className="flex-1 text-[13px] font-semibold text-ink dark:text-ink-dark"
                    numberOfLines={1}
                  >
                    {t.label}
                  </Text>
                  {active ? (
                    <MaterialCommunityIcons name="check" size={18} color={ORANGE} />
                  ) : (
                    <MaterialCommunityIcons
                      name="chevron-right"
                      size={18}
                      color={isDark ? "#6B6259" : "#C4C4C4"}
                    />
                  )}
                </Pressable>
              );
            })}

            <Pressable
              onPress={() => {
                onMove(course!.courseId, BOARD_POOL);
                onClose();
              }}
              accessibilityRole="button"
              accessibilityLabel={`Remove ${course?.code ?? "course"} to the course pool`}
              className="mt-2 flex-row items-center gap-3 rounded-2xl border border-line px-3 py-3 active:opacity-70 dark:border-line-dark"
            >
              <MaterialCommunityIcons
                name="tray-arrow-down"
                size={18}
                color={isDark ? "#A79C93" : "#6B7280"}
              />
              <Text className="flex-1 text-[13px] font-semibold text-ink dark:text-ink-dark">
                Remove to course pool
              </Text>
            </Pressable>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
