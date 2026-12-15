import { View } from "react-native";
import { Text } from "@/components/ui/Text";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { CARD_SHADOW, useThemeColors } from "@/theme/colors";

import { gpaLabel } from "../format";

interface TranscriptHeroProps {
  cumulativeGpa: number | null;
  courseCount: number;
  earned: number;
  total: number;
}

/**
 * The transcript hero.
 *
 * One emphasized number — the cumulative GPA. Everything else is quiet: no
 * pill row of equally loud chips, no white text on orange. The faint
 * orange → surface wash is the app's only gradient, kept because it sits
 * behind ink text and never carries a label itself.
 */
export function TranscriptHero({ cumulativeGpa, courseCount, earned, total }: TranscriptHeroProps) {
  const pct = total === 0 ? 0 : Math.min(100, Math.round((earned / total) * 100));
  const left = Math.max(0, total - earned);
  const c = useThemeColors();

  return (
    <View className="px-5 pt-4">
      <View
        accessibilityRole="summary"
        accessibilityLabel={`Cumulative GPA ${gpaLabel(cumulativeGpa)} out of 10, ${courseCount} courses, ${earned} of ${total} credits earned, ${pct} percent complete`}
        className="overflow-hidden rounded-md border border-line dark:border-line-dark"
        style={CARD_SHADOW}
      >
        {/* Ultra-light orange → surface wash (the app's only gradient). */}
        <Svg width="100%" height="100%" style={{ position: "absolute", top: 0, left: 0 }} pointerEvents="none">
          <Defs>
            <LinearGradient id="transcriptHero" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={c.brandTint} stopOpacity="0.95" />
              <Stop offset="1" stopColor={c.surface} stopOpacity="1" />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#transcriptHero)" />
        </Svg>

        <View className="p-5">
          <Text className="text-caption text-ink-muted dark:text-ink-muted-dark">
            Cumulative · {courseCount} courses
          </Text>

          <View className="mt-2 flex-row flex-wrap items-end justify-between gap-3">
            <View>
              <View className="flex-row items-baseline gap-1">
                <Text className="text-display tabular-nums text-ink dark:text-ink-dark">
                  {cumulativeGpa != null ? cumulativeGpa.toFixed(2) : "—"}
                </Text>
                <Text className="text-body text-ink-muted dark:text-ink-muted-dark">/ 10</Text>
              </View>
              <Text className="text-caption text-ink-muted dark:text-ink-muted-dark">
                Cumulative GPA · {gpaLabel(cumulativeGpa)}
              </Text>
            </View>
            <View className="items-end">
              <Text className="text-headline tabular-nums text-ink dark:text-ink-dark">
                {earned}
                <Text className="text-callout text-ink-muted dark:text-ink-muted-dark">
                  /{total}
                </Text>
              </Text>
              <Text className="text-caption text-ink-muted dark:text-ink-muted-dark">
                credits earned
              </Text>
            </View>
          </View>

          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            className="mt-3 h-2 w-full overflow-hidden rounded-full bg-line dark:bg-line-dark"
          >
            <View className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: c.brandFill }} />
          </View>
          <Text className="mt-2 text-caption text-ink-muted dark:text-ink-muted-dark">
            {pct}% completed · {left} credits left to graduate
          </Text>
        </View>
      </View>
    </View>
  );
}
