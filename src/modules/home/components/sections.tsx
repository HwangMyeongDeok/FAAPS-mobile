import { BellCheck, FileText, Info } from "lucide-react-native";
import { memo } from "react";
import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { router } from "expo-router";

import { EmptyState, ErrorState } from "@/components/ui/states";
import type { AcademicProgress, AppNotification, NotificationPage } from "@/types";
import { KIND_DOT, KIND_LABEL, timeAgo } from "@/modules/notifications/format";
import { useThemeColors } from "@/theme/colors";
import { SectionTitle } from "./common";
import { SummaryRow } from "./kpi";

/**
 * Web InlineAlert for a student without a curriculum.
 *
 * The F3 gate in `app/(app)/_layout.tsx` normally redirects this student to
 * `/setup` before the dashboard renders, so this banner is unreachable today.
 * It is kept for parity with web and as a defensive fallback if that gate is
 * ever relaxed or bypassed.
 */
export const CurriculumBanner = memo(function CurriculumBanner() {
  const c = useThemeColors();
  return (
    <View className="px-5 pt-4">
      <View
        accessibilityRole="alert"
        className="flex-row items-start gap-3 rounded-md border border-line bg-brand-tint px-4 py-3.5 dark:border-line-dark dark:bg-brand-tint-dark"
      >
        <Info size={20} color={c.brandInk} />
        <View className="flex-1">
          <Text className="text-callout font-semibold text-ink dark:text-ink-dark">
            Set up your study plan
          </Text>
          <Text className="mt-0.5 text-caption text-ink-muted dark:text-ink-muted-dark">
            Choose your major &amp; curriculum in My Profile to unlock your progress and study plan.
          </Text>
          <Pressable
            onPress={() => router.push("/(app)/setup?step=curriculum")}
            accessibilityRole="button"
            accessibilityLabel="Go to Profile to choose your curriculum"
            hitSlop={8}
            className="mt-2 min-h-[44px] justify-center self-start active:opacity-70"
          >
            <Text className="text-caption font-semibold text-brand-ink underline dark:text-brand-ink-dark">
              Go to Profile
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
});

/**
 * Summary transcript: the latest terms from `/progress`, with the one-line
 * totals. The full transcript screen stays one tap away.
 */
export const TranscriptSummary = memo(function TranscriptSummary({
  progress,
  isError,
  isRetrying,
  onRetry,
}: {
  progress?: AcademicProgress | null;
  isError: boolean;
  isRetrying?: boolean;
  onRetry: () => void;
}) {
  const c = useThemeColors();
  const semesters = progress?.semesters ?? [];
  // Newest first, and only the terms that actually have something to show.
  const recent = [...semesters].reverse().slice(0, 4);

  return (
    <View className="px-5 pt-6">
      <SectionTitle
        title="Transcript summary"
        action="See all"
        onPress={() => router.push("/(app)/transcript")}
      />
      <View className="mt-3">
        {isError ? (
          <ErrorState title="Couldn't load your transcript" onRetry={onRetry} retrying={isRetrying} />
        ) : recent.length === 0 ? (
          <EmptyState
            icon={<FileText size={24} color={c.brand} />}
            title="No results yet"
            message="Your transcript will appear here once your first semester is graded."
          />
        ) : (
          <View className="overflow-hidden rounded-md border border-line bg-surface px-4 dark:border-line-dark dark:bg-surface-dark">
            {recent.map((semester, index) => (
              <View
                key={semester.code || semester.name || index}
                className={index === recent.length - 1 ? "" : "border-b border-rule dark:border-rule-dark"}
              >
                <SummaryRow
                  label={semester.name || semester.code}
                  value={`${semester.semesterGpa != null && semester.semesterGpa > 0 ? semester.semesterGpa.toFixed(2) : "—"} GPA · ${semester.creditsEarned} cr`}
                  valueColor={c.brandInk}
                />
              </View>
            ))}
            <View className="border-t border-rule dark:border-rule-dark">
              <SummaryRow
                label="Cumulative"
                value={`${progress?.earnedCredits ?? 0}/${progress?.requiredCredits ?? 0} credits`}
                onPress={() => router.push("/(app)/transcript")}
              />
            </View>
          </View>
        )}
      </View>
    </View>
  );
});

/** Latest reminders, with their own empty state. */
export const RemindersSection = memo(function RemindersSection({
  notifications,
  unreadCount,
  isError,
  isRetrying,
  onRetry,
}: {
  notifications?: NotificationPage;
  unreadCount: number;
  isError: boolean;
  isRetrying?: boolean;
  onRetry: () => void;
}) {
  const c = useThemeColors();
  // The backend may answer with a null `items` array.
  const items = notifications?.items ?? [];

  return (
    <View className="px-5 pt-6">
      <SectionTitle
        title="Reminders"
        action={unreadCount > 0 ? `${unreadCount} new` : "All"}
        onPress={() => router.push("/(app)/notifications")}
      />
      <View className="mt-3">
        {isError ? (
          <ErrorState title="Couldn't load your reminders" onRetry={onRetry} retrying={isRetrying} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={<BellCheck size={24} color={c.brand} />}
            title="Nothing new"
            message="Advisor replies and study plan updates will land here."
          />
        ) : (
          <View className="overflow-hidden rounded-md border border-line bg-surface dark:border-line-dark dark:bg-surface-dark">
            {items.slice(0, 3).map((n: AppNotification, i: number) => (
              <View key={n.id}>
                <Pressable
                  onPress={() => router.push("/(app)/notifications")}
                  accessibilityRole="button"
                  accessibilityLabel={n.title}
                  className="min-h-[44px] flex-row items-start gap-3 p-4 active:opacity-70"
                >
                  <View
                    className="mt-1.5 h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: KIND_DOT[n.notificationType] ?? c.inkFaint }}
                  />
                  <View className="flex-1">
                    <View className="flex-row items-center justify-between gap-2">
                      <Text
                        className="flex-1 text-callout font-semibold text-ink dark:text-ink-dark"
                        numberOfLines={1}
                      >
                        {n.title}
                      </Text>
                      {!n.isRead ? (
                        <View className="rounded-full bg-brand-tint px-2 py-0.5 dark:bg-brand-tint-dark">
                          <Text className="text-label text-brand-ink dark:text-brand-ink-dark">
                            New
                          </Text>
                        </View>
                      ) : null}
                    </View>
                    <Text
                      className="mt-1 text-caption text-ink-muted dark:text-ink-muted-dark"
                      numberOfLines={2}
                    >
                      {n.message}
                    </Text>
                    <Text className="mt-1.5 text-label text-ink-faint dark:text-ink-faint-dark">
                      {KIND_LABEL[n.notificationType] ?? n.notificationType} · {timeAgo(n.createdAt)}
                    </Text>
                  </View>
                </Pressable>
                {i < Math.min(2, items.length - 1) ? (
                  <View className="ml-[30px] h-px bg-rule dark:bg-rule-dark" />
                ) : null}
              </View>
            ))}
          </View>
        )}
      </View>
    </View>
  );
});
