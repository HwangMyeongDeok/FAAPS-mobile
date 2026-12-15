import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { ChevronLeft, RefreshCw } from "lucide-react-native";

import { goBack } from "@/components/ScreenHeader";
import { useThemeColors } from "@/theme/colors";

interface RoadmapHeaderProps {
  isDark: boolean;
  isRegenerating: boolean;
  onRegenerate: () => void;
  subtitle?: string;
}

/** Screen header: back, title, single "Regenerate" primary action. */
export function RoadmapHeader({ isRegenerating, onRegenerate, subtitle }: RoadmapHeaderProps) {
  const c = useThemeColors();
  return (
    <View className="border-b border-line dark:border-line-dark bg-surface dark:bg-surface-dark px-4 pb-3 pt-2">
      <View className="flex-row items-center gap-2">
        <Pressable
          onPress={goBack}
          accessibilityRole="button"
          accessibilityLabel="Back"
          hitSlop={10}
          className="-ml-1 h-11 w-11 items-center justify-center rounded-full active:opacity-70"
        >
          <ChevronLeft size={24} color={c.ink} />
        </Pressable>

        <View className="flex-1">
          <Text accessibilityRole="header" className="text-[17px] text-ink dark:text-ink-dark" style={{ fontWeight: "700" }}>
            AI roadmap
          </Text>
          <Text className="text-[11px] text-ink-muted dark:text-ink-muted-dark">
            {subtitle ?? "AI suggestions for your remaining semesters"}
          </Text>
        </View>

        <Pressable
          onPress={onRegenerate}
          disabled={isRegenerating}
          accessibilityRole="button"
          accessibilityLabel="Regenerate roadmap"
          accessibilityState={{ disabled: isRegenerating, busy: isRegenerating }}
          className="min-h-[44px] flex-row items-center gap-1.5 rounded-md px-3.5 active:opacity-80"
          style={{ backgroundColor: c.brandFill, opacity: isRegenerating ? 0.6 : 1 }}
        >
          <RefreshCw size={14} color={c.onBrandFill} />
          <Text className="text-label" style={{ color: c.onBrandFill }}>
            Regenerate
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
