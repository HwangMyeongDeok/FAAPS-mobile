import { ChevronRight } from "lucide-react-native";
import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";

import { useThemeColors } from "@/theme/colors";

/**
 * One row inside a section card: icon, title, meta, optional badge.
 *
 * The icon is a passed lucide element, not a MaterialCommunityIcons name, so
 * the row never decides for the screen which icon set it uses.
 */
export function UpcomingRow({
  icon,
  title,
  meta,
  badge,
  onPress,
}: {
  icon: ReactNode;
  title: string;
  meta: string;
  badge?: ReactNode;
  onPress?: () => void;
}) {
  const c = useThemeColors();
  const body = (
    <>
      <View className="h-10 w-10 items-center justify-center rounded-md bg-brand-tint dark:bg-brand-tint-dark">
        {icon}
      </View>
      <View className="flex-1">
        <Text className="text-callout font-semibold text-ink dark:text-ink-dark" numberOfLines={1}>
          {title}
        </Text>
        <Text className="mt-0.5 text-caption text-ink-muted dark:text-ink-muted-dark" numberOfLines={1}>
          {meta}
        </Text>
      </View>
      {badge}
      {onPress ? <ChevronRight size={18} color={c.inkFaint} /> : null}
    </>
  );

  if (!onPress) {
    return <View className="flex-row items-center gap-3 px-4 py-3">{body}</View>;
  }
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      className="min-h-[44px] flex-row items-center gap-3 px-4 py-3 active:opacity-70"
    >
      {body}
    </Pressable>
  );
}

/** A compact label/value line used by the transcript summary. */
export function SummaryRow({
  label,
  value,
  valueColor,
  onPress,
}: {
  label: string;
  value: string;
  valueColor?: string;
  onPress?: () => void;
}) {
  const c = useThemeColors();
  const content = (
    <View className="min-h-[44px] flex-row items-center justify-between py-2.5">
      <Text className="flex-1 text-caption text-ink dark:text-ink-dark" numberOfLines={1}>
        {label}
      </Text>
      <Text
        className="text-caption font-semibold tabular-nums"
        style={{ color: valueColor ?? c.inkMuted }}
      >
        {value}
      </Text>
      {onPress ? <ChevronRight size={16} color={c.inkFaint} /> : null}
    </View>
  );
  if (!onPress) return content;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} className="active:opacity-70">
      {content}
    </Pressable>
  );
}
