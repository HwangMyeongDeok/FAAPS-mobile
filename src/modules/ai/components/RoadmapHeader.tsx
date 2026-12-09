import { Pressable, Text, View } from "react-native";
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
          className="-ml-1 h-10 w-10 items-center justify-center rounded-full active:opacity-70"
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
          className="flex-row items-center gap-1.5 rounded-xl px-3.5 py-2.5 active:opacity-80"
          style={{ backgroundColor: "#F37021", opacity: isRegenerating ? 0.6 : 1 }}
        >
          <RefreshCw size={14} color="#FFFFFF" />
          <Text className="text-[12px]" style={{ color: "#FFFFFF", fontWeight: "700" }}>
            Regenerate
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
