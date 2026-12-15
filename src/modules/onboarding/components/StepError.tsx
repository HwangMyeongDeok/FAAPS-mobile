/**
 * StepError — one inline failure block for the wizard.
 *
 * Shows the exact backend sentence (never a generic "something went wrong")
 * and, when the failure points at another step, a button that jumps there.
 */
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";

import { useThemeColors } from "@/theme/colors";

interface StepErrorProps {
  message: string;
  title?: string;
  actionLabel?: string;
  onAction?: () => void;
  onRetry?: () => void;
  retryLabel?: string;
}

export function StepError({
  message,
  title = "Could not continue",
  actionLabel,
  onAction,
  onRetry,
  retryLabel = "Try again",
}: StepErrorProps) {
  const c = useThemeColors();
  return (
    <View
      className="rounded-2xl px-4 py-3.5"
      style={{
        backgroundColor: c.dangerTint,
        borderWidth: 1,
        borderColor: c.danger,
      }}
      accessibilityLiveRegion="polite"
    >
      <View className="flex-row items-start gap-2.5">
        <MaterialCommunityIcons name="alert-circle-outline" size={18} color={c.danger} />
        <View className="flex-1">
          <Text className="text-[13px]" style={{ color: c.danger, fontWeight: "700" }}>
            {title}
          </Text>
          <Text className="mt-1 text-[12px] leading-4" style={{ color: c.danger }}>
            {message}
          </Text>
        </View>
      </View>
      {onAction || onRetry ? (
        <View className="mt-3 flex-row flex-wrap gap-2">
          {onAction && actionLabel ? (
            <Pressable
              onPress={onAction}
              accessibilityRole="button"
              accessibilityLabel={actionLabel}
              className="rounded-xl px-3.5 py-2 active:opacity-80"
              style={{ backgroundColor: c.brand }}
            >
              <Text className="text-[12px] text-white" style={{ fontWeight: "700" }}>
                {actionLabel}
              </Text>
            </Pressable>
          ) : null}
          {onRetry ? (
            <Pressable
              onPress={onRetry}
              accessibilityRole="button"
              accessibilityLabel={retryLabel}
              className="rounded-xl px-3.5 py-2 active:opacity-80"
              style={{ borderWidth: 1, borderColor: c.danger }}
            >
              <Text className="text-[12px]" style={{ color: c.danger, fontWeight: "700" }}>
                {retryLabel}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
