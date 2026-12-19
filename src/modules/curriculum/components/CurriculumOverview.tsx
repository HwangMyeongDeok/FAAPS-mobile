import { View } from "react-native";
import { Text } from "@/components/ui/Text";

import { useThemeColors } from "@/theme/colors";

interface StatProps {
  label: string;
  value: string;
}

/** One quiet stat line inside the overview card. */
export function CurriculumStat({ label, value }: StatProps) {
  return (
    <View className="flex-1">
      <Text className="text-headline tabular-nums text-ink dark:text-ink-dark">{value}</Text>
      <Text className="mt-0.5 text-caption text-ink-muted dark:text-ink-muted-dark" numberOfLines={2}>
        {label}
      </Text>
    </View>
  );
}

/** Small coloured dot + label for the legend card. */
export function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <View className="flex-row items-center gap-1.5">
      <View className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} />
      <Text className="text-caption text-ink dark:text-ink-dark">{label}</Text>
    </View>
  );
}

interface OverviewProps {
  completedCourses: number;
  totalCourses: number;
  earnedCredits: number;
  totalCredits: number;
  overallPercent: number;
}

/**
 * Curriculum overview card.
 *
 * One emphasized number — the percentage, with its bar. Courses and credits
 * sit below as quiet stats, so the card has a single loud thing instead of
 * three identical tinted icon squares.
 */
export function CurriculumOverview({
  completedCourses,
  totalCourses,
  earnedCredits,
  totalCredits,
  overallPercent,
}: OverviewProps) {
  const c = useThemeColors();
  return (
    <View
      accessibilityRole="summary"
      accessibilityLabel={`Curriculum progress: ${overallPercent} percent, ${completedCourses} of ${totalCourses} courses, ${earnedCredits} of ${totalCredits} credits earned`}
      className="mb-4 rounded-md border border-line bg-surface p-5 dark:border-line-dark dark:bg-surface-dark"
    >
      <Text accessibilityRole="header" className="text-headline text-ink dark:text-ink-dark">
        Curriculum overview
      </Text>

      <View className="mt-3 flex-row items-baseline gap-1">
        <Text className="text-display tabular-nums text-ink dark:text-ink-dark">
          {overallPercent}%
        </Text>
        <Text className="text-callout text-ink-muted dark:text-ink-muted-dark">complete</Text>
      </View>

      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        className="mt-2 h-2 w-full overflow-hidden rounded-full bg-line dark:bg-line-dark"
      >
        <View
          className="h-full rounded-full"
          style={{
            width: `${overallPercent}%`,
            backgroundColor:
              overallPercent >= 80 ? c.success : overallPercent >= 40 ? c.brandFill : c.warning,
          }}
        />
      </View>

      <View className="mt-4 flex-row gap-3">
        <CurriculumStat label="Courses completed" value={`${completedCourses}/${totalCourses}`} />
        <CurriculumStat label="Credits earned" value={`${earnedCredits}/${totalCredits}`} />
      </View>
    </View>
  );
}

/** Legend card explaining the status dots. */
export function CurriculumLegend() {
  const c = useThemeColors();
  return (
    <View className="mb-4 flex-row flex-wrap items-center gap-3 rounded-md border border-line bg-surface p-4 dark:border-line-dark dark:bg-surface-dark">
      <Text className="text-caption text-ink-muted dark:text-ink-muted-dark">Legend:</Text>
      <LegendDot color={c.success} label="Completed" />
      <LegendDot color={c.warning} label="In progress" />
      <LegendDot color={c.inkMuted} label="Available" />
    </View>
  );
}
