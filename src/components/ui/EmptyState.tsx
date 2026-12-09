/**
 * EmptyState — "nothing here yet" content for use *inside* an existing card.
 *
 * Same type scale and CTA as the framed `EmptyBlock` in
 * `src/components/feedback.tsx`; use that one when the state stands alone.
 */
import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";

import { useThemeColors } from "@/theme/colors";

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
  /** Neutral icon circle, for states that need no emphasis. */
  muted?: boolean;
}

export function EmptyState({
  icon,
  title,
  message,
  actionLabel,
  onAction,
  muted = false,
}: EmptyStateProps) {
  const c = useThemeColors();
  return (
    <View className="items-center px-6 py-8">
      <View
        className="h-12 w-12 items-center justify-center rounded-full"
        style={{ backgroundColor: muted ? c.neutralTint : c.brandTint }}
      >
        {icon}
      </View>
      <Text className="mt-3 text-center text-sm font-bold text-ink dark:text-ink-dark">
        {title}
      </Text>
      {message ? (
        <Text className="mt-1 text-center text-xs leading-4 text-ink-muted dark:text-ink-muted-dark">
          {message}
        </Text>
      ) : null}
      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
          className="mt-4 rounded-full px-5 py-2.5 active:opacity-85"
          style={{ backgroundColor: c.brand }}
        >
          <Text className="text-xs font-bold text-white">{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
