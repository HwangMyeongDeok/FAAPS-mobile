import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { ChevronLeft, ChevronRight } from "lucide-react-native";

import { AppCard } from "@/components/ui/AppCard";
import { useThemeColors } from "@/theme/colors";
import { MONTHS, longDate, monthCells, toISODate } from "../format";

interface MonthCalendarProps {
  monthCursor: Date;
  selectedDate: string;
  todayISO: string;
  upcomingDates: Set<string>;
  isDark: boolean;
  onShiftMonth: (delta: number) => void;
  onPickDate: (iso: string) => void;
}

/**
 * Month calendar — 42 cells starting Monday.
 *
 * States are distinguishable by more than colour: the selected day is a filled
 * circle, today is a ring, a day with an appointment carries a dot, and a
 * disabled day is dimmed and announced as disabled. Each day cell is a 44pt
 * target even though the visible circle is smaller.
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

  const dayColor = (isSelected: boolean, inMonth: boolean, disabled: boolean) => {
    if (isSelected) return c.onBrandFill;
    if (disabled || !inMonth) return c.inkFaint;
    return c.ink;
  };

  return (
    <View className="px-5 pt-5">
      <AppCard flat padded={false} className="p-4">
        <View className="flex-row items-center justify-between">
          <Pressable
            onPress={() => onShiftMonth(-1)}
            accessibilityRole="button"
            accessibilityLabel="Previous month"
            className="h-11 w-11 items-center justify-center rounded-full bg-raised active:opacity-60 dark:bg-raised-dark"
          >
            <ChevronLeft size={18} color={c.ink} />
          </Pressable>
          <View className="items-center">
            <Text className="text-body font-semibold text-ink dark:text-ink-dark">
              {MONTHS[monthCursor.getMonth()]} {monthCursor.getFullYear()}
            </Text>
            <Text className="mt-0.5 text-label text-ink-muted dark:text-ink-muted-dark">
              {longDate(selectedDate)}
            </Text>
          </View>
          <Pressable
            onPress={() => onShiftMonth(1)}
            accessibilityRole="button"
            accessibilityLabel="Next month"
            className="h-11 w-11 items-center justify-center rounded-full bg-raised active:opacity-60 dark:bg-raised-dark"
          >
            <ChevronRight size={18} color={c.ink} />
          </Pressable>
        </View>

        <View className="mt-3 flex-row">
          {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((w) => (
            <View key={w} className="flex-1 items-center py-1">
              <Text className="text-label text-ink-muted dark:text-ink-muted-dark">{w}</Text>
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
            // rule: a day without availability simply returns no slots.
            const disabled = iso < todayISO;
            const hasAppt = upcomingDates.has(iso);
            return (
              <View key={iso} style={{ width: "14.28%" }} className="items-center">
                <Pressable
                  onPress={() => !disabled && onPickDate(iso)}
                  disabled={disabled}
                  accessibilityRole="button"
                  accessibilityLabel={`${d.getDate()}/${d.getMonth() + 1}${isToday ? ", today" : ""}${hasAppt ? ", has an appointment" : ""}`}
                  accessibilityState={{ selected: isSelected, disabled }}
                  className="h-11 w-full items-center justify-center active:opacity-70"
                >
                  <View
                    className="items-center justify-center rounded-full"
                    style={{
                      width: 34,
                      height: 34,
                      backgroundColor: isSelected ? c.brandFill : "transparent",
                      borderWidth: isToday && !isSelected ? 1.5 : 0,
                      borderColor: c.brand,
                      opacity: !inMonth ? 0.3 : disabled ? 0.35 : 1,
                    }}
                  >
                    <Text
                      className="text-caption tabular-nums"
                      style={{
                        color: dayColor(isSelected, inMonth, disabled),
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
                          bottom: 4,
                          backgroundColor: isSelected ? c.onBrandFill : c.brand,
                        }}
                      />
                    ) : null}
                  </View>
                </Pressable>
              </View>
            );
          })}
        </View>

        <View className="mt-2 flex-row flex-wrap items-center gap-4 px-1">
          <View className="flex-row items-center gap-1.5">
            <View className="h-2 w-2 rounded-full" style={{ backgroundColor: c.brandFill }} />
            <Text className="text-label text-ink-muted dark:text-ink-muted-dark">Selected</Text>
          </View>
          <View className="flex-row items-center gap-1.5">
            <View className="h-2 w-2 rounded-full border" style={{ borderColor: c.brand }} />
            <Text className="text-label text-ink-muted dark:text-ink-muted-dark">Today</Text>
          </View>
          <View className="flex-row items-center gap-1.5">
            <View className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: c.brand }} />
            <Text className="text-label text-ink-muted dark:text-ink-muted-dark">Has appointment</Text>
          </View>
        </View>
      </AppCard>
    </View>
  );
}
