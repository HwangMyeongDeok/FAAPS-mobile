import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { HERO_GLASS } from "@/components/TabHero";
import { useThemeColors } from "@/theme/colors";

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  /** Small count shown next to the label (hidden when 0 or undefined). */
  count?: number;
}

interface SegmentedTabsProps<T extends string> {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  /** Drawn on the orange TabHero: glass track, white active pill. */
  onHero?: boolean;
}

/**
 * Two-or-more-way switch used by tabs that group several screens
 * (Advising: Appointments · Tickets, Profile: Profile · Import).
 */
export function SegmentedTabs<T extends string>({
  options,
  value,
  onChange,
  className,
  onHero = false,
}: SegmentedTabsProps<T>) {
  const c = useThemeColors();
  return (
    <View
      accessibilityRole="tablist"
      className={`flex-row rounded-full p-1 ${onHero ? "" : "bg-raised dark:bg-raised-dark"} ${className ?? ""}`}
      style={onHero ? { backgroundColor: HERO_GLASS } : undefined}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={option.label}
            className={`min-h-[40px] flex-1 flex-row items-center justify-center gap-1.5 rounded-full py-2 active:opacity-80 ${
              active ? "bg-surface dark:bg-surface-dark" : ""
            }`}
            style={
              active
                ? {
                    shadowColor: "#000",
                    shadowOffset: { width: 0, height: 1 },
                    shadowOpacity: 0.06,
                    shadowRadius: 3,
                    elevation: 1,
                  }
                : undefined
            }
          >
            <Text
              className={`text-[13px] font-bold ${
                active ? "text-ink dark:text-ink-dark" : onHero ? "" : "text-ink-muted dark:text-ink-muted-dark"
              }`}
              style={!active && onHero ? { color: c.onBrandFill } : undefined}
            >
              {option.label}
            </Text>
            {option.count ? (
              <View className="min-w-5 items-center rounded-full px-1.5 py-0.5" style={{ backgroundColor: c.brandFill }}>
                <Text className="text-label" style={{ color: c.onBrandFill }}>
                  {option.count}
                </Text>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}
