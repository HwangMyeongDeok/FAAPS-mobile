import { Bell, Bot, CalendarClock, Map, MessageSquare, UserRoundSearch, type LucideIcon } from "lucide-react-native";
import { memo } from "react";
import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";

import { hapticLight } from "@/lib/haptics";
import { SkeletonBlock } from "@/components/ui/SkeletonBlock";
import { useThemeColors } from "@/theme/colors";
import type { AcademicProgress, StudentAdvisor, StudentProfile } from "@/types";
import { HeroIconButton, HeroProgress, HeroStat, TabHero } from "@/components/TabHero";
import { IconTile } from "@/components/ui/IconTile";
import { gpaText, standingLabel, today } from "../format";


export interface QuickAction {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
  primary?: boolean;
  accessibilityLabel?: string;
}

/**
 * The Home hero: greeting, the bell, and where the student stands
 * (credits toward the degree, GPA, courses passed, standing) on the orange band.
 */
export const HomeHero = memo(function HomeHero({
  name,
  profile,
  progress,
  isLoading,
  unreadCount,
  onNotif,
}: {
  name: string;
  profile?: StudentProfile;
  progress?: AcademicProgress | null;
  isLoading: boolean;
  unreadCount: number;
  onNotif: () => void;
}) {
  const c = useThemeColors();
  const percent =
    progress && progress.requiredCredits > 0
      ? Math.min(100, Math.round((progress.earnedCredits / progress.requiredCredits) * 100))
      : 0;

  // A term still in progress has no grades yet, so standing comes from the
  // latest graded term (web does the same).
  const semesters = progress?.semesters ?? [];
  const latest =
    [...semesters].reverse().find((s) => s.semesterGpa != null && s.semesterGpa > 0) ??
    semesters[semesters.length - 1];

  return (
    <TabHero
      eyebrow={today()}
      title={`Hi, ${name}`}
      subtitle={profile?.majorName ?? undefined}
      right={<HeroIconButton icon={Bell} label="Notifications" onPress={onNotif} badge={unreadCount} />}
    >
      {isLoading ? (
        <SkeletonBlock height={112} radius={16} />
      ) : !progress ? (
        <Text className="text-callout" style={{ color: c.onBrandFill }}>
          Your credits, GPA and standing appear here once your transcript is imported.
        </Text>
      ) : (
        <View
          accessible
          accessibilityRole="summary"
          accessibilityLabel={`${percent} percent complete. ${progress.earnedCredits} of ${progress.requiredCredits} credits earned.`}
        >
          <View className="flex-row items-end justify-between">
            <View className="flex-row items-baseline gap-1.5">
              <Text className="text-display font-bold tabular-nums" style={{ color: c.onBrandFill }}>
                {progress.earnedCredits}
              </Text>
              <Text className="text-callout" style={{ color: c.onBrandFill, opacity: 0.8 }}>
                / {progress.requiredCredits} credits
              </Text>
            </View>
            <Text className="text-headline font-bold tabular-nums" style={{ color: c.onBrandFill }}>
              {percent}%
            </Text>
          </View>
          <View className="mt-2">
            <HeroProgress percent={percent} />
          </View>
          <View className="mt-4 flex-row gap-2">
            <HeroStat label="GPA" value={gpaText(progress.currentGpa)} hint="out of 10" />
            <HeroStat
              label="Passed"
              value={`${progress.completedCourses}/${progress.curriculumCourses}`}
              hint="courses"
            />
            <HeroStat
              label="Standing"
              value={latest ? standingLabel(latest.standing).replace(/ standing$/i, "") : "—"}
              hint={latest ? "standing" : "Not graded yet"}
            />
          </View>
        </View>
      )}
    </TabHero>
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
      <View className="mx-5 mt-4 flex-row items-center justify-between gap-2 rounded-md border border-line bg-surface px-4 py-2 dark:border-line-dark dark:bg-surface-dark">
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
      <View className="mx-5 mt-4 flex-row items-center gap-3 rounded-md border border-dashed border-line bg-surface px-4 py-3 dark:border-line-dark dark:bg-surface-dark">
        <IconTile icon={UserRoundSearch} tone="neutral" size={36} />
        <View className="flex-1">
          <Text className="text-callout font-semibold text-ink dark:text-ink-dark">No advisor yet</Text>
          <Text className="text-caption text-ink-muted dark:text-ink-muted-dark">
            You can still book: requests go to the advising office.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View
      accessibilityLabel={`Advisor ${advisor.fullName}`}
      className="mx-5 mt-4 flex-row items-center gap-3 rounded-md border border-line bg-surface px-4 py-3 dark:border-line-dark dark:bg-surface-dark"
    >
      <View
        className="h-9 w-9 items-center justify-center rounded-full"
        style={{ backgroundColor: c.brandTint }}
      >
        <Text className="text-callout font-bold" style={{ color: c.brandInk }}>
          {advisor.fullName?.charAt(0).toUpperCase() ?? "A"}
        </Text>
        <View
          className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-surface dark:border-surface-dark"
          style={{ backgroundColor: statusDot }}
        />
      </View>
      <View className="flex-1">
        <Text className="text-caption text-ink-muted dark:text-ink-muted-dark">Your advisor</Text>
        <Text className="text-callout font-semibold text-ink dark:text-ink-dark" numberOfLines={1}>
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
  return (
    <View className="mt-4 flex-row gap-2 px-5">
      {actions.map((action) => (
        <Pressable
          key={action.label}
          onPress={() => {
            hapticLight();
            action.onPress();
          }}
          accessibilityRole="button"
          accessibilityLabel={action.accessibilityLabel ?? action.label}
          className="min-h-[84px] flex-1 items-center justify-center gap-2 rounded-md border border-line bg-surface px-1 py-3 active:opacity-80 dark:border-line-dark dark:bg-surface-dark"
        >
          <IconTile icon={action.icon} tone="brand" size={40} />
          <Text className="text-center text-label text-ink dark:text-ink-dark" numberOfLines={2}>
            {action.label}
          </Text>
        </Pressable>
      ))}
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
