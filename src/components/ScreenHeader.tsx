import { ChevronLeft } from "lucide-react-native";
import { router } from "expo-router";
import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";

import { useThemeColors } from "@/theme/colors";

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  /** Renders a back chevron that pops the current screen. */
  onBack?: () => void;
}

/**
 * The header of pushed (detail) screens: no bar, the title on the ground,
 * a round back button and a right-hand slot. The main tabs use TabHero.
 */
export function ScreenHeader({ title, subtitle, right, onBack }: ScreenHeaderProps) {
  const c = useThemeColors();

  return (
    <View className="bg-ground px-5 pb-3 pt-3 dark:bg-ground-dark">
      <View className="flex-row items-center justify-between gap-3">
        {onBack ? (
          <Pressable
            onPress={onBack}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            hitSlop={10}
            className="h-11 w-11 items-center justify-center rounded-full border border-line bg-surface active:opacity-70 dark:border-line-dark dark:bg-surface-dark"
          >
            <ChevronLeft size={22} color={c.ink} />
          </Pressable>
        ) : null}

        <View className="flex-1">
          <Text
            accessibilityRole="header"
            className="text-title text-ink dark:text-ink-dark"
            numberOfLines={1}
          >
            {title}
          </Text>
          {subtitle ? (
            <Text
              className="mt-0.5 text-caption text-ink-muted dark:text-ink-muted-dark"
              numberOfLines={2}
            >
              {subtitle}
            </Text>
          ) : null}
        </View>
        {right}
      </View>
    </View>
  );
}

/**
 * Shared helper so every pushed screen pops the same way.
 * `/(app)/(tabs)` is the home tab — the fallback when there is no history
 * (for example when the screen was opened from a deep link).
 */
export function goBack() {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace("/(app)/(tabs)");
  }
}
