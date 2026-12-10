import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";

import { useThemeColors } from "@/theme/colors";

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  /** Renders a back chevron that pops the current screen. */
  onBack?: () => void;
}

/**
 * The one screen header of the app: surface bar, 24px bold title, optional
 * subtitle, back chevron and right-hand slot.
 */
export function ScreenHeader({ title, subtitle, right, onBack }: ScreenHeaderProps) {
  const c = useThemeColors();

  return (
    <View className="border-b border-line bg-surface px-5 pb-4 pt-4 dark:border-line-dark dark:bg-surface-dark">
      <View className="flex-row items-center justify-between">
        {onBack ? (
          <Pressable
            onPress={onBack}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            hitSlop={10}
            className="-ml-2 mr-1 h-10 w-10 items-center justify-center rounded-full active:bg-raised dark:active:bg-raised-dark"
          >
            <MaterialCommunityIcons name="chevron-left" size={26} color={c.ink} />
          </Pressable>
        ) : null}

        <View className="flex-1 pr-3">
          <Text className="text-2xl font-bold text-ink dark:text-ink-dark" numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text
              className="mt-1 text-sm text-ink-muted dark:text-ink-muted-dark"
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
