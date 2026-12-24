/**
 * TabHero — the brand header at the top of each main tab.
 *
 * A solid FPT-orange band that runs under the status bar, with rounded
 * bottom corners. Text on it uses `onBrandFill` (#231205, 6.16:1 on the
 * orange), never white: white on brand-500 is 2.93:1 (see tokens.json).
 *
 * Screens that use it must NOT add their own top safe-area inset: the hero
 * pads itself by `insets.top` so the orange reaches the top edge.
 *
 *   <TabHero title="Study" subtitle="Your study space" right={<HeroIconButton … />}>
 *     <View className="flex-row gap-2"><HeroStat … /><HeroStat … /></View>
 *   </TabHero>
 */
import type { LucideIcon } from "lucide-react-native";
import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/theme/colors";

/** Translucent white over the orange: lifts tiles without a second colour. */
export const HERO_GLASS = "rgba(255,255,255,0.24)";
const HERO_GLASS_PRESSED = "rgba(255,255,255,0.4)";

interface TabHeroProps {
  title: string;
  subtitle?: string;
  /** Small line above the title (e.g. the date). */
  eyebrow?: string;
  right?: ReactNode;
  children?: ReactNode;
}

export function TabHero({ title, subtitle, eyebrow, right, children }: TabHeroProps) {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  return (
    <View
      className="rounded-b-[28px] px-5 pb-6"
      style={{ backgroundColor: c.brandFill, paddingTop: insets.top + 16 }}
    >
      <View className="flex-row items-start justify-between gap-3">
        <View className="flex-1">
          {eyebrow ? (
            <Text className="text-caption" style={{ color: c.onBrandFill, opacity: 0.78 }} numberOfLines={1}>
              {eyebrow}
            </Text>
          ) : null}
          <Text
            accessibilityRole="header"
            className="text-title font-bold"
            style={{ color: c.onBrandFill }}
            numberOfLines={2}
          >
            {title}
          </Text>
          {subtitle ? (
            <Text
              className="mt-0.5 text-callout"
              style={{ color: c.onBrandFill, opacity: 0.82 }}
              numberOfLines={2}
            >
              {subtitle}
            </Text>
          ) : null}
        </View>
        {right ? <View className="flex-row items-center gap-2">{right}</View> : null}
      </View>
      {children ? <View className="mt-5">{children}</View> : null}
    </View>
  );
}

/** A number with its label, on the hero. */
export function HeroStat({ value, label, hint }: { value: string; label: string; hint?: string }) {
  const c = useThemeColors();
  return (
    <View
      className="flex-1 rounded-2xl px-3 py-2.5"
      style={{ backgroundColor: HERO_GLASS }}
      accessible
      accessibilityLabel={`${label}: ${value}${hint ? `, ${hint}` : ""}`}
    >
      <Text className="text-label" style={{ color: c.onBrandFill, opacity: 0.8 }} numberOfLines={1}>
        {label}
      </Text>
      <Text className="mt-0.5 text-headline font-bold tabular-nums" style={{ color: c.onBrandFill }} numberOfLines={1}>
        {value}
      </Text>
      {hint ? (
        <Text className="text-label" style={{ color: c.onBrandFill, opacity: 0.75 }} numberOfLines={1}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

/** Round 44pt button on the hero (bell, edit, …), with an optional count. */
export function HeroIconButton({
  icon: Icon,
  label,
  onPress,
  badge,
}: {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
  badge?: number;
}) {
  const c = useThemeColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={badge ? `${label}, ${badge} unread` : label}
      hitSlop={6}
      className="h-11 w-11 items-center justify-center rounded-full"
      style={({ pressed }) => ({ backgroundColor: pressed ? HERO_GLASS_PRESSED : HERO_GLASS })}
    >
      <Icon size={20} color={c.onBrandFill} />
      {badge && badge > 0 ? (
        <View
          className="absolute -right-0.5 -top-0.5 min-h-[20px] min-w-[20px] items-center justify-center rounded-full px-1"
          style={{ backgroundColor: c.onBrandFill }}
        >
          <Text className="text-label tabular-nums" style={{ color: c.brandFill }}>
            {badge > 9 ? "9+" : badge}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

/** Progress bar drawn on the hero. */
export function HeroProgress({ percent }: { percent: number }) {
  const c = useThemeColors();
  return (
    <View className="h-2.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: HERO_GLASS }}>
      <View
        className="h-full rounded-full"
        style={{ width: `${Math.max(0, Math.min(100, percent))}%`, backgroundColor: c.onBrandFill }}
      />
    </View>
  );
}
