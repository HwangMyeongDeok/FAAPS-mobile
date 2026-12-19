/**
 * VersionsSheet — every saved version of a course plan (newest first).
 *
 * Old versions are shown read-only: ticking a task there would succeed on
 * the server but change nothing the student sees in the current plan.
 */
import { useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { MaterialCommunityIcons } from "@expo/vector-icons";

import { Sheet } from "@/components/ui";
import { formatDateTime } from "@/lib/date";
import { apiErrorMessage } from "@/lib/apiError";
import { useCoursePlanVersions } from "@/lib/queries/course-learning-plan";
import { useThemeColors } from "@/theme/colors";
import type { CourseLearningPlan } from "@/types/course-learning-plan";
import { ORANGE, progressLabel, progressOf } from "../format";
import { PlanTaskRow } from "./PlanTaskRow";

export function VersionsSheet({
  plan,
  open,
  onClose,
}: {
  plan: CourseLearningPlan;
  open: boolean;
  onClose: () => void;
}) {
  const c = useThemeColors();
  const versions = useCoursePlanVersions(
    open ? { planId: plan.header.id, courseId: plan.header.courseId } : null,
  );
  const [viewing, setViewing] = useState<CourseLearningPlan | null>(null);

  const close = () => {
    setViewing(null);
    onClose();
  };

  return (
    <Sheet open={open} onClose={close} maxHeightRatio={0.9}>
      {viewing ? (
        <>
          <Pressable
            onPress={() => setViewing(null)}
            accessibilityRole="button"
            className="mt-1 flex-row items-center gap-1 self-start active:opacity-60"
          >
            <MaterialCommunityIcons name="chevron-left" size={18} color={ORANGE} />
            <Text className="text-[12px] font-semibold" style={{ color: ORANGE }}>
              All versions
            </Text>
          </Pressable>
          <Text className="mt-2 text-[17px] font-bold text-ink dark:text-ink-dark">
            Version {viewing.header.version}
          </Text>
          <Text className="mt-0.5 text-[12px] text-ink-muted dark:text-ink-muted-dark">
            Saved {formatDateTime(viewing.header.createdAt)} · read-only
          </Text>
          {viewing.header.learningGoal ? (
            <Text className="mt-3 text-[12px] leading-[17px] text-ink dark:text-ink-dark">
              {viewing.header.learningGoal}
            </Text>
          ) : null}
          <View className="mt-3 overflow-hidden rounded-2xl border border-line dark:border-line-dark">
            {viewing.tasks.map((t, i) => (
              <PlanTaskRow key={t.id} task={t} isLast={i === viewing.tasks.length - 1} />
            ))}
          </View>
        </>
      ) : (
        <>
          <Text className="mt-1 text-[18px] font-bold text-ink dark:text-ink-dark">Version history</Text>
          <Text className="mt-0.5 text-[12px] text-ink-muted dark:text-ink-muted-dark">
            Every save keeps a copy. Only the latest version can be changed.
          </Text>
          {versions.isLoading ? (
            <View className="items-center py-8">
              <ActivityIndicator color={ORANGE} />
            </View>
          ) : versions.isError ? (
            <Pressable onPress={() => void versions.refetch()} className="py-6 active:opacity-70">
              <Text className="text-center text-[12px]" style={{ color: c.danger }}>
                {apiErrorMessage(versions.error, "Could not load the versions.")} Tap to try again.
              </Text>
            </Pressable>
          ) : (
            <View className="mt-3 overflow-hidden rounded-2xl border border-line dark:border-line-dark">
              {(versions.data ?? []).map((v, i, all) => {
                const { completed, total } = progressOf(v.tasks);
                const latest = i === 0;
                return (
                  <Pressable
                    key={v.header.id}
                    onPress={() => (latest ? close() : setViewing(v))}
                    accessibilityRole="button"
                    className="flex-row items-center gap-3 bg-surface px-3.5 py-3 active:opacity-70 dark:bg-surface-dark"
                    style={i === all.length - 1 ? undefined : { borderBottomWidth: 1, borderBottomColor: c.line }}
                  >
                    <View className="flex-1">
                      <Text className="text-[13px] font-semibold text-ink dark:text-ink-dark">
                        Version {v.header.version}
                        {latest ? " · current" : ""}
                      </Text>
                      <Text className="mt-0.5 text-[11px] text-ink-muted dark:text-ink-muted-dark">
                        {formatDateTime(v.header.createdAt)} · {progressLabel(completed, total)}
                      </Text>
                    </View>
                    <MaterialCommunityIcons name="chevron-right" size={18} color={c.inkFaint} />
                  </Pressable>
                );
              })}
            </View>
          )}
        </>
      )}
    </Sheet>
  );
}
