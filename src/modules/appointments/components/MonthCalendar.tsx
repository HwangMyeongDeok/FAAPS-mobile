import { Pressable, Text, View } from "react-native";
import { ChevronLeft, ChevronRight } from "lucide-react-native";

import { AppCard } from "@/components/ui/AppCard";
import { MONTHS, longDate, monthCells, toISODate } from "../format";

import { useThemeColors } from "@/theme/colors";
interface MonthCalendarProps {
  monthCursor: Date;
  selectedDate: string;
  todayISO: string;
  upcomingDates: Set<string>;
  isDark: boolean;
  onShiftMonth: (delta: number) => void;
  onPickDate: (iso: string) => void;
}

const ORANGE = "#F37021";

/**
 * Month calendar — 42 cells starting Monday, today ring, selected day in
 * flat orange, appointment dots. 40px touch targets.
 */
export function MonthCalendar({
  monthCursor,
  selectedDate,
  todayISO,
  upcomingDates,
  onShiftMonth,
  onPickDate,
}: MonthCalendarProps) {
  const c = useThemeColors();
  return (
    <View className="px-5 pt-5">
      <AppCard padded={false} className="p-4">
        <View className="flex-row items-center justify-between">
          <Pressable
            onPress={() => onShiftMonth(-1)}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Previous month"
            className="h-9 w-9 items-center justify-center rounded-full active:opacity-60 bg-raised dark:bg-raised-dark"
          >
            <ChevronLeft size={18} color={c.ink} />
          </Pressable>
          <View className="items-center">
            <Text className="text-[15px] text-ink dark:text-ink-dark" style={{ fontWeight: "700" }}>
              {MONTHS[monthCursor.getMonth()]} {monthCursor.getFullYear()}
            </Text>
            <Text className="mt-0.5 text-[11px] text-ink-muted dark:text-ink-muted-dark">
              {longDate(selectedDate)}
            </Text>
          </View>
          <Pressable
            onPress={() => onShiftMonth(1)}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Next month"
            className="h-9 w-9 items-center justify-center rounded-full active:opacity-60 bg-raised dark:bg-raised-dark"
          >
            <ChevronRight size={18} color={c.ink} />
          </Pressable>
        </View>

        <View className="mt-3 flex-row">
          {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((w) => (
            <View key={w} className="flex-1 items-center py-1">
              <Text className="text-[11px] text-ink-muted dark:text-ink-muted-dark" style={{ fontWeight: "700" }}>
                {w}
              </Text>
            </View>
          ))}
        </View>

        <View className="flex-row flex-wrap">
          {monthCells(monthCursor).map((d) => {
            const iso = toISODate(d);
            const inMonth = d.getMonth() === monthCursor.getMonth();
            const isSelected = iso === selectedDate;
            const isToday = iso === todayISO;
            // Only past days are disabled. The backend has no "closed day"
            // rule: a day without availability simply returns no slots, and
            // the slot section says so.
            const isPast = iso < todayISO;
            const disabled = isPast;
            const hasAppt = upcomingDates.has(iso);
            return (
              <View key={iso} style={{ width: "14.28%" }} className="items-center py-0.5">
                <Pressable
                  onPress={() => !disabled && onPickDate(iso)}
                  disabled={disabled}
                  accessibilityRole="button"
                  accessibilityLabel={`${d.getDate()}/${d.getMonth() + 1}`}
                  className="items-center justify-center rounded-full active:opacity-70"
                  style={{
                    width: 38,
                    height: 38,
                    backgroundColor: isSelected ? ORANGE : "transparent",
                    borderWidth: isToday && !isSelected ? 1.5 : 0,
                    borderColor: ORANGE,
                    opacity: !inMonth ? 0.3 : disabled ? 0.35 : 1,
                  }}
                >
                  <Text
                    className="text-[13px] tabular-nums"
                    style={{
                      color: isSelected ? "#FFFFFF" : disabled || !inMonth ? "#9CA3AF" : c.ink,
                      fontWeight: isSelected || isToday ? "700" : "500",
                    }}
                  >
                    {d.getDate()}
                  </Text>
                  {hasAppt ? (
                    <View
                      className="absolute rounded-full"
                      style={{
                        width: 4,
                        height: 4,
                        bottom: 5,
                        backgroundColor: isSelected ? "#FFFFFF" : ORANGE,
                      }}
                    />
                  ) : null}
                </Pressable>
              </View>
            );
          })}
        </View>

        <View className="mt-2 flex-row items-center gap-4 px-1">
          <View className="flex-row items-center gap-1.5">
            <View className="h-2 w-2 rounded-full" style={{ backgroundColor: ORANGE }} />
            <Text className="text-[11px] text-ink-muted dark:text-ink-muted-dark">
              Selected
            </Text>
          </View>
          <View className="flex-row items-center gap-1.5">
            <View className="h-2 w-2 rounded-full border" style={{ borderColor: ORANGE }} />
            <Text className="text-[11px] text-ink-muted dark:text-ink-muted-dark">
              Today
            </Text>
          </View>
          <View className="flex-row items-center gap-1.5">
            <View className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: ORANGE }} />
            <Text className="text-[11px] text-ink-muted dark:text-ink-muted-dark">
              Has appointment
            </Text>
          </View>
        </View>
      </AppCard>
    </View>
  );
}
