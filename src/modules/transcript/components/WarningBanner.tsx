import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { TriangleAlert, MessageSquare } from "lucide-react-native";
import { router } from "expo-router";

import { useThemeColors } from "@/theme/colors";

/**
 * Academic-warning banner.
 *
 * The CTA used to be white on amber, which fails contrast; it is now the
 * standard brand fill with the dark ink label. Everything is on tokens.
 */
export function WarningBanner({ failedCourses }: { failedCourses: string[] }) {
  const c = useThemeColors();
  return (
    <View className="px-5 pt-4">
      <View className="overflow-hidden rounded-md border border-warning bg-warning-tint p-4 dark:border-warning-dark dark:bg-warning-tint-dark">
        <View className="flex-row items-center gap-3">
          <View className="h-11 w-11 items-center justify-center rounded-full bg-surface dark:bg-surface-dark">
            <TriangleAlert size={22} color={c.warning} />
          </View>
          <View className="flex-1">
            <Text
              accessibilityRole="header"
              className="text-callout font-semibold text-warning dark:text-warning-dark"
            >
              Academic warning · Probation
            </Text>
            <Text className="mt-0.5 text-caption text-ink dark:text-ink-dark">
              {failedCourses.length > 0
                ? `You did not pass ${failedCourses.join(", ")}. Meet your advisor to build a recovery plan before the next registration.`
                : "Your academic standing needs attention. Meet your advisor to build a recovery plan."}
            </Text>
          </View>
        </View>
        <Pressable
          onPress={() => router.push("/(app)/(tabs)/appointments?view=tickets")}
          accessibilityRole="button"
          accessibilityLabel="Talk to your advisor about the academic warning"
          className="mt-3 min-h-[44px] flex-row items-center justify-center gap-2 rounded-sm active:opacity-85"
          style={{ backgroundColor: c.brandFill }}
        >
          <MessageSquare size={16} color={c.onBrandFill} />
          <Text className="text-callout font-semibold" style={{ color: c.onBrandFill }}>
            Talk to your advisor
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
