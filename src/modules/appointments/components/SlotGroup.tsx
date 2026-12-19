import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { CloudSun, Sun } from "lucide-react-native";

import type { AvailableSlot } from "@/types";
import { useThemeColors } from "@/theme/colors";
import { timeOf } from "../format";

interface SlotGroupProps {
  title: string;
  icon: "sun" | "cloud";
  slots: AvailableSlot[];
  selectedStart: string | null;
  onPick: (s: AvailableSlot) => void;
  isDark: boolean;
}

/**
 * Morning / afternoon 30-minute slot chips.
 *
 * Each chip is a ≥44pt target. The selected chip is a brand fill with the dark
 * ink label (6.16:1) rather than white on orange, and selection is announced
 * through `accessibilityState` so it is not colour-only.
 */
export function SlotGroup({ title, icon, slots, selectedStart, onPick }: SlotGroupProps) {
  const c = useThemeColors();
  if (slots.length === 0) return null;
  const Icon = icon === "sun" ? Sun : CloudSun;
  return (
    <View className="mt-3">
      <View className="mb-2 flex-row items-center gap-1.5">
        <Icon size={14} color={c.inkMuted} />
        <Text className="text-caption font-semibold text-ink-muted dark:text-ink-muted-dark">
          {title} ({slots.length})
        </Text>
      </View>
      <View className="flex-row flex-wrap gap-2.5">
        {slots.map((s) => {
          const selected = s.startTime === selectedStart;
          const label = timeOf(s.startTime);
          return (
            <Pressable
              key={s.startTime}
              onPress={() => onPick(s)}
              accessibilityRole="button"
              accessibilityLabel={`${label} to ${timeOf(s.endTime)}`}
              accessibilityState={{ selected }}
              className="min-h-[44px] items-center justify-center rounded-sm py-2 active:opacity-70"
              style={{
                width: "31%",
                backgroundColor: selected ? c.brandFill : c.brandTint,
                borderWidth: 1,
                borderColor: selected ? c.brandFill : c.line,
              }}
            >
              <Text
                className="text-body tabular-nums font-semibold"
                style={{ color: selected ? c.onBrandFill : c.ink }}
              >
                {label}
              </Text>
              <Text
                className="mt-0.5 text-label"
                style={{ color: selected ? c.onBrandFill : c.inkMuted }}
              >
                30 min
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
