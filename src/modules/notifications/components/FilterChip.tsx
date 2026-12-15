import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";

import { useThemeColors } from "@/theme/colors";

interface FilterChipProps {
  label: string;
  count: number;
  active: boolean;
  onPress: () => void;
}

/**
 * One filter chip. The active chip is a brand fill with on-brand ink; the
 * inactive one is an outline. Selection is announced, not only coloured.
 */
export function FilterChip({ label, count, active, onPress }: FilterChipProps) {
  const c = useThemeColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label} notifications, ${count}`}
      accessibilityState={{ selected: active }}
      className="min-h-[44px] flex-row items-center gap-1.5 rounded-full px-3.5 active:opacity-70"
      style={
        active
          ? { backgroundColor: c.brandFill }
          : {
              backgroundColor: "transparent",
              borderWidth: 1,
              borderColor: c.line,
            }
      }
    >
      <Text
        className="text-xs font-bold"
        style={{ color: active ? c.onBrandFill : c.inkMuted }}
      >
        {label}
      </Text>
      <View
        className="min-w-[20px] items-center rounded-full px-1"
        style={{ backgroundColor: active ? c.onBrandFill + "26" : c.raised }}
      >
        <Text
          className="text-xs font-semibold tabular-nums"
          style={{ color: active ? c.onBrandFill : c.inkMuted }}
        >
          {count}
        </Text>
      </View>
    </Pressable>
  );
}
