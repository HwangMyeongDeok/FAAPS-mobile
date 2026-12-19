import { CalendarClock, Map, MessageSquare, Bot, type LucideIcon } from "lucide-react-native";
import { memo } from "react";
import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";

import { hapticLight } from "@/lib/haptics";
import { SkeletonBlock } from "@/components/ui/SkeletonBlock";
import { useThemeColors } from "@/theme/colors";
import type { StudentAdvisor, StudentProfile } from "@/types";
import { gpaText, standingLabel, today } from "../format";

/** Top bar: wordmark + bell. The greeting lives in the header below. */

export interface QuickAction {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
  primary?: boolean;
  accessibilityLabel?: string;
}

/**
 * Greeting: who you are, and where you are. No eyebrow, no uppercase track.
 * Short, direct, and in the app's own voice.
 */
export const GreetingHeader = memo(function GreetingHeader({
  name,
  profile,
}: {
  name: string;
  profile?: StudentProfile;
}) {
  return (
    <View className="px-5 pt-5">
      <Text accessibilityRole="header" className="text-title text-ink dark:text-ink-dark">
        Hi, {name}
      </Text>
      <Text className="mt-0.5 text-caption text-ink-muted dark:text-ink-muted-dark" numberOfLines={1}>
        {today()}
        {profile?.majorName ? ` · ${profile.majorName}` : ""}
      </Text>
    </View>
  );
});

/**
 * The hero: where the student stands right now.
 *
 * One emphasized number (progress toward the degree), a bar that shows it,
 * and the remaining facts as quiet rows instead of four identical cards.
 */
export const ProgressHero = memo(function ProgressHero({
  progress,
  isLoading,
}: {
  progress?: {
    earnedCredits: number;
    requiredCredits: number;
    currentGpa: number | null;
    completedCourses: number;
    curriculumCourses: number;
    semesters: { name: string; semesterGpa: number | null; standing: string | null }[];
  } | null;
  isLoading: boolean;
}) {
  const c = useThemeColors();

  if (isLoading) {
    return (
      <View className="px-5 pt-5">
        <SkeletonBlock height={132} radius={12} />
      </View>
    );
  }

  if (!progress) {
    return (
      <View className="px-5 pt-5">
        <View className="rounded-md border border-line bg-surface px-4 py-4 dark:border-line-dark dark:bg-surface-dark">
          <Text className="text-body font-semibold text-ink dark:text-ink-dark">No progress yet</Text>
          <Text className="mt-1 text-caption text-ink-muted dark:text-ink-muted-dark">
            Your credits, GPA and standing appear here once your transcript is imported.
          </Text>
        </View>
      </View>
    );
  }

  const percent =
    progress.requiredCredits > 0
      ? Math.min(100, Math.round((progress.earnedCredits / progress.requiredCredits) * 100))
      : 0;

  // A term still in progress has no grades yet, so standing comes from the
  // latest graded term (web does the same).
  const semesters = progress.semesters ?? [];
  const latest =
    [...semesters].reverse().find((s) => s.semesterGpa != null && s.semesterGpa > 0) ??
    semesters[semesters.length - 1];

  const rows = [
    { label: "Cumulative GPA", value: `${gpaText(progress.currentGpa)} / 10` },
    {
      label: "Courses passed",
      value: `${progress.completedCourses} / ${progress.curriculumCourses}`,
    },
    {
      label: "Standing",
      value: latest ? standingLabel(latest.standing) : "Not graded yet",
    },
  ];

  return (
    <View className="px-5 pt-5">
      <View
        className="rounded-md border border-line bg-surface px-4 py-4 dark:border-line-dark dark:bg-surface-dark"
        accessibilityRole="summary"
        accessibilityLabel={`${percent} percent complete. ${progress.earnedCredits} of ${progress.requiredCredits} credits earned.`}
      >
        <Text className="text-caption text-ink-muted dark:text-ink-muted-dark">
          Credits earned
        </Text>
        <View className="mt-1 flex-row items-baseline gap-1.5">
          <Text className="text-display font-bold tabular-nums text-ink dark:text-ink-dark">
            {progress.earnedCredits}
          </Text>
          <Text className="text-callout text-ink-muted dark:text-ink-muted-dark">
            / {progress.requiredCredits} · {percent}%
          </Text>
        </View>

        <View className="mt-3 h-2 w-full overflow-hidden rounded-full bg-raised dark:bg-raised-dark">
          <View
            className="h-full rounded-full"
            style={{ width: `${percent}%`, backgroundColor: c.brand }}
          />
        </View>

        <View className="mt-3 border-t border-rule pt-1 dark:border-rule-dark">
          {rows.map((row, i) => (
            <View
              key={row.label}
              className={`flex-row items-center justify-between py-1.5 ${
                i === rows.length - 1 ? "" : "border-b border-rule dark:border-rule-dark"
              }`}
            >
              <Text className="text-caption text-ink-muted dark:text-ink-muted-dark">
                {row.label}
              </Text>
              <Text className="text-caption font-semibold text-ink dark:text-ink-dark">
                {row.value}
              </Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
});

/** The assigned advisor, its "none yet" line, or a retry. */
export const AdvisorChip = memo(function AdvisorChip({
  advisor,
  isError = false,
  onRetry,
}: {
  advisor?: StudentAdvisor | null;
  isError?: boolean;
  onRetry?: () => void;
}) {
  const c = useThemeColors();
  const statusDot =
    advisor?.status === "ACTIVE" ? c.success : advisor?.status === "ON_LEAVE" ? c.warning : c.inkMuted;

  // A failed request must not read as "no advisor assigned".
  if (isError) {
    return (
      <View className="mt-3 flex-row items-center gap-2 self-start rounded-md border border-line px-3 py-1.5 dark:border-line-dark">
        <Text className="text-caption text-ink-muted dark:text-ink-muted-dark">
          Couldn{"\u2019"}t load advisor
        </Text>
        <Pressable
          onPress={onRetry}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Retry loading your advisor"
          className="min-h-[32px] justify-center rounded-full bg-raised px-3 active:opacity-70 dark:bg-raised-dark"
        >
          <Text className="text-label text-brand-ink dark:text-brand-ink-dark">Retry</Text>
        </Pressable>
      </View>
    );
  }

  if (!advisor) {
    return (
      <View className="mt-3 flex-row items-center gap-2 self-start rounded-md border border-dashed border-line px-3 py-2 dark:border-line-dark">
        <Text className="text-caption text-ink-muted dark:text-ink-muted-dark">
          No advisor assigned yet
        </Text>
      </View>
    );
  }

  return (
    <View
      accessibilityLabel={`Advisor ${advisor.fullName}`}
      className="mt-3 flex-row items-center gap-2.5 self-start rounded-md border border-line bg-surface px-2.5 py-1.5 dark:border-line-dark dark:bg-surface-dark"
    >
      <View
        className="h-7 w-7 items-center justify-center rounded-full"
        style={{ backgroundColor: c.brandTint }}
      >
        <Text className="text-label" style={{ color: c.brandInk }}>
          {advisor.fullName?.charAt(0).toUpperCase() ?? "A"}
        </Text>
        <View
          className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-surface dark:border-surface-dark"
          style={{ backgroundColor: statusDot }}
        />
      </View>
      <View>
        <Text className="text-label text-ink-muted dark:text-ink-muted-dark">Advisor</Text>
        <Text
          className="max-w-[180px] text-caption font-semibold text-ink dark:text-ink-dark"
          numberOfLines={1}
        >
          {advisor.fullName}
        </Text>
      </View>
    </View>
  );
});

/**
 * Quick actions: the same four destinations as web (AI Chat · Roadmap ·
 * Book Slot · Ask Advisor). One primary, the rest quiet, each ≥44pt.
 */
export const QuickActions = memo(function QuickActions({ actions }: { actions: QuickAction[] }) {
  const c = useThemeColors();
  return (
    <View className="mt-4 flex-row flex-wrap gap-2 px-5">
      {actions.map((action) => {
        const Icon = action.icon;
        const isPrimary = action.primary;
        return (
          <Pressable
            key={action.label}
            onPress={() => {
              hapticLight();
              action.onPress();
            }}
            accessibilityRole="button"
            accessibilityLabel={action.accessibilityLabel ?? action.label}
            className={`min-h-[44px] flex-row items-center gap-1.5 rounded-full px-3.5 active:opacity-80 ${
              isPrimary
                ? ""
                : "border border-line bg-surface dark:border-line-dark dark:bg-surface-dark"
            }`}
            style={isPrimary ? { backgroundColor: c.brandFill } : undefined}
          >
            <Icon size={16} color={isPrimary ? c.onBrandFill : c.brandInk} />
            <Text
              className={`text-label ${isPrimary ? "" : "text-ink dark:text-ink-dark"}`}
              style={isPrimary ? { color: c.onBrandFill } : undefined}
            >
              {action.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
});

/** Exported for the four web quick actions, so the icon choice lives once. */
export const QUICK_ACTION_ICONS = {
  aiChat: Bot,
  roadmap: Map,
  bookSlot: CalendarClock,
  askAdvisor: MessageSquare,
} as const;
