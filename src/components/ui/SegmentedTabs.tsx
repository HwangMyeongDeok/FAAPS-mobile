import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";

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
}: SegmentedTabsProps<T>) {
  return (
    <View
      accessibilityRole="tablist"
      className={`flex-row rounded-xl bg-raised p-1 dark:bg-raised-dark ${className ?? ""}`}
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
            className={`flex-1 flex-row items-center justify-center gap-1.5 rounded-lg py-2.5 active:opacity-80 ${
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
                active ? "text-ink dark:text-ink-dark" : "text-ink-muted dark:text-ink-muted-dark"
              }`}
            >
              {option.label}
            </Text>
            {option.count ? (
              <View className="min-w-5 items-center rounded-full bg-primary px-1.5 py-0.5">
                <Text className="text-label text-white">{option.count}</Text>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}
