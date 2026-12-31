/**
 * Version history of one semester's plan.
 *
 * Web lists the versions of a plan inline; on mobile they open in a sheet,
 * loaded on demand from `GET /api/student/study-plans/{id}/versions`
 * (`GET /study-plans` only returns the current version of each term).
 */
import { ActivityIndicator, Modal, Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { MaterialCommunityIcons } from "@expo/vector-icons";

import { formatDate } from "@/lib/date";
import { useStudyPlanVersions } from "@/lib/queries/planning";
import type { CurriculumPlan } from "@/types";
import { ORANGE, statusLabel, statusTone } from "../format";

interface PlanVersionsSheetProps {
  plan: CurriculumPlan | null;
  onClose: () => void;
  isDark: boolean;
}

export function PlanVersionsSheet({ plan, onClose, isDark }: PlanVersionsSheetProps) {
  const { height } = useWindowDimensions();
  const { data: versions = [], isLoading, isError, refetch } = useStudyPlanVersions(plan?.header.id ?? null);

  return (
    <Modal visible={!!plan} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View className="flex-1 justify-end">
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close version history"
          className="absolute inset-0 bg-black/40"
        />
        <View
          className="rounded-t-[28px] bg-surface pb-6 dark:bg-surface-dark"
          style={{ maxHeight: height * 0.75 }}
        >
          <View className="items-center pt-3">
            <View className="h-1 w-10 rounded-full bg-line dark:bg-line-dark" />
          </View>
          <View className="flex-row items-center gap-2 px-5 pt-4">
            <View className="flex-1">
              <Text className="text-[17px] font-bold text-ink dark:text-ink-dark">Version history</Text>
              <Text className="mt-0.5 text-[12px] text-ink-muted dark:text-ink-muted-dark">
                {plan?.header.semesterCode ?? ""} · newest first
              </Text>
            </View>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close">
              <MaterialCommunityIcons name="close" size={20} color={isDark ? "#A79C93" : "#6B7280"} />
            </Pressable>
          </View>

          <ScrollView className="mt-3 px-5" contentContainerStyle={{ paddingBottom: 12 }}>
            {isLoading ? (
              <View className="items-center py-8">
                <ActivityIndicator color={ORANGE} />
              </View>
            ) : isError ? (
              <Pressable
                onPress={() => refetch()}
                accessibilityRole="button"
                accessibilityLabel="Retry loading the version history"
                className="items-center py-8"
              >
                <Text className="text-[12px] text-ink-muted dark:text-ink-muted-dark">
                  Could not load the history. Tap to retry.
                </Text>
              </Pressable>
            ) : versions.length === 0 ? (
              <Text className="py-6 text-center text-[12px] text-ink-faint dark:text-ink-faint-dark">
                No earlier versions.
              </Text>
            ) : (
              versions.map((v) => {
                const tone = statusTone(v.header.status);
                return (
                  <View
                    key={v.header.id}
                    className="mb-2 rounded-2xl border border-line p-3 dark:border-line-dark"
                  >
                    <View className="flex-row items-center gap-2">
                      <Text className="flex-1 text-[12px] font-bold tabular-nums text-ink dark:text-ink-dark">
                        Version {v.header.version}
                      </Text>
                      <View
                        className="rounded-full px-2 py-0.5"
                        style={{ backgroundColor: isDark ? "#241F1B" : tone.bg }}
                      >
                        <Text
                          className="text-[9px] font-bold"
                          style={{ color: isDark && tone.bg === "#F3F4F6" ? "#A79C93" : tone.fg }}
                        >
                          {statusLabel(v.header.status).toUpperCase()}
                        </Text>
                      </View>
                    </View>
                    <Text className="mt-1 text-[11px] tabular-nums text-ink-muted dark:text-ink-muted-dark">
                      {v.courses.length} {v.courses.length === 1 ? "course" : "courses"} · {v.header.totalCredits} credits ·{" "}
                      {formatDate(v.header.createdAt)}
                    </Text>
                    {v.header.reviewNotes ? (
                      <Text className="mt-1 text-[11px] leading-[16px] text-ink dark:text-ink-dark">
                        Advisor: {v.header.reviewNotes}
                      </Text>
                    ) : null}
                  </View>
                );
              })
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
