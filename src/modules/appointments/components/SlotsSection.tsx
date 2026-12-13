/**
 * Free-slot picker with the web's shift filter and contiguous multi-select.
 *
 * `GET /appointments/available-slots` returns 30-minute windows for one day.
 * The student can narrow them to morning / afternoon / evening (the same
 * 8-hour shifts as web) and pick up to `MAX_CONTIGUOUS_SLOTS` adjacent slots
 * for one longer session.
 */
import { Pressable, ScrollView, Text, View } from "react-native";
import { CalendarX2, Clock } from "lucide-react-native";

import { AppCard } from "@/components/ui/AppCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { SkeletonBlock } from "@/components/ui/SkeletonBlock";
import { ErrorBlock } from "@/components/feedback";
import type { AvailableSlot } from "@/types";
import { useThemeColors } from "@/theme/colors";
import { wallClockTime } from "../format";
import {
  EMPTY_TIME_WINDOW,
  MAX_CONTIGUOUS_SLOTS,
  SHIFT_ORDER,
  classifySlotPeriod,
  filterSlotsByWindow,
  toggleContiguousShift,
  type SlotPeriod,
  type TimeWindow,
} from "../slotFilter";

const SHIFT_LABEL: Record<SlotPeriod, string> = {
  morning: "Morning",
  afternoon: "Afternoon",
  evening: "Evening",
};

interface SlotsSectionProps {
  slots: AvailableSlot[];
  loading: boolean;
  error: boolean;
  /** Only today hides slots that already passed. */
  isToday: boolean;
  selectedTimes: string[];
  timeWindow: TimeWindow;
  onTimeWindowChange: (next: TimeWindow) => void;
  onToggleSlot: (startTime: string) => void;
  onRetry: () => void;
}

export function SlotsSection({
  slots,
  loading,
  error,
  isToday,
  selectedTimes,
  timeWindow,
  onTimeWindowChange,
  onToggleSlot,
  onRetry,
}: SlotsSectionProps) {
  const c = useThemeColors();
  const filtered = filterSlotsByWindow(slots, timeWindow);
  const activeShifts = SHIFTS.filter((shift) => windowHasShift(timeWindow, shift));

  const toggleShift = (shift: SlotPeriod) => {
    const next = toggleContiguousShift(activeShifts, shift);
    onTimeWindowChange(windowOfShifts(next));
  };

  return (
    <View className="px-5 pt-5">
      <View className="flex-row items-end justify-between">
        <Text className="text-[15px] font-bold text-ink dark:text-ink-dark">
          Available slots
        </Text>
        <Text className="text-[12px] font-bold" style={{ color: c.brand }}>
          {loading ? "Loading…" : error ? "Unavailable" : `${filtered.length} open`}
        </Text>
      </View>
      <Text className="mt-1 text-[12px] text-ink-muted dark:text-ink-muted-dark">
        Tap to select · up to {MAX_CONTIGUOUS_SLOTS} adjacent slots ({MAX_CONTIGUOUS_SLOTS * 30} min)
      </Text>

      {/* Shift filter (web `TimeSlotPicker` time window). */}
      <View className="mt-3 flex-row gap-2">
        {SHIFTS.map((shift) => {
          const active = activeShifts.includes(shift);
          const hasSlots = slots.some((slot) => classifySlotPeriod(slot.startTime) === shift);
          return (
            <Pressable
              key={shift}
              onPress={() => toggleShift(shift)}
              disabled={!hasSlots}
              accessibilityRole="button"
              accessibilityState={{ selected: active, disabled: !hasSlots }}
              accessibilityLabel={`Show ${SHIFT_LABEL[shift]} slots`}
              className="flex-1 items-center rounded-xl py-2.5 active:opacity-80"
              style={{
                backgroundColor: active ? c.brand : c.raised,
                opacity: hasSlots ? 1 : 0.4,
              }}
            >
              <Text
                className="text-[12px] font-bold"
                style={{ color: active ? c.onBrand : c.inkMuted }}
              >
                {SHIFT_LABEL[shift]}
              </Text>
            </Pressable>
          );
        })}
        {activeShifts.length > 0 ? (
          <Pressable
            onPress={() => onTimeWindowChange(EMPTY_TIME_WINDOW)}
            accessibilityRole="button"
            accessibilityLabel="Clear shift filter"
            className="items-center justify-center rounded-xl px-3 active:opacity-80"
            style={{ backgroundColor: c.raised }}
          >
            <Text className="text-[12px] font-bold" style={{ color: c.inkMuted }}>
              All
            </Text>
          </Pressable>
        ) : null}
      </View>

      {loading ? (
        <View className="mt-3">
          <SkeletonBlock height={64} radius={12} />
          <View className="mt-2 flex-row gap-2.5">
            <SkeletonBlock height={60} radius={12} className="flex-1" />
            <SkeletonBlock height={60} radius={12} className="flex-1" />
            <SkeletonBlock height={60} radius={12} className="flex-1" />
          </View>
        </View>
      ) : error ? (
        <View className="mt-3">
          <ErrorBlock
            title="Couldn't load availability"
            message="Unable to view availability for this day."
            onRetry={onRetry}
          />
        </View>
      ) : filtered.length === 0 ? (
        <AppCard className="mt-3" padded={false}>
          <EmptyState
            muted
            icon={<CalendarX2 size={24} color={c.inkMuted} />}
            title={timeWindow.from || timeWindow.to ? "No slots in this shift" : "No open slots"}
            message={
              timeWindow.from || timeWindow.to
                ? `${slots.length} slots are free at other times. Clear the filter to see them.`
                : "This day has no free slots. Pick another day."
            }
          />
        </AppCard>
      ) : (
        <AppCard className="mt-3">
          <View className="flex-row items-center gap-1.5">
            <Clock size={13} color={c.inkMuted} />
            <Text className="text-[11px] font-semibold text-ink-muted dark:text-ink-muted-dark">
              {selectedTimes.length > 0
                ? `${selectedTimes.length} selected · ${selectedTimes.length * 30} min`
                : "Pick one or more adjacent slots"}
            </Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8, paddingTop: 12, paddingBottom: 2 }}
          >
            {filtered.map((slot) => {
              const selected = selectedTimes.includes(slot.startTime);
              return (
                <Pressable
                  key={slot.startTime}
                  onPress={() => onToggleSlot(slot.startTime)}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`${wallClockTime(slot.startTime)} to ${wallClockTime(slot.endTime)}`}
                  className="items-center justify-center rounded-xl px-3.5 py-2.5 active:opacity-70"
                  style={{
                    backgroundColor: selected ? c.brand : c.brandTint,
                    borderWidth: 1,
                    borderColor: selected ? c.brand : c.line,
                  }}
                >
                  <Text
                    className="text-[14px] font-bold tabular-nums"
                    style={{ color: selected ? c.onBrand : c.ink }}
                  >
                    {wallClockTime(slot.startTime)}
                  </Text>
                  <Text
                    className="mt-0.5 text-[10px] font-semibold tabular-nums"
                    style={{ color: selected ? c.onBrand : c.inkMuted }}
                  >
                    – {wallClockTime(slot.endTime)}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
          {isToday ? (
            <Text className="mt-2 text-[11px] leading-4 text-ink-faint dark:text-ink-faint-dark">
              Slots that already started are hidden. Bookings need 30 minutes notice.
            </Text>
          ) : null}
        </AppCard>
      )}
    </View>
  );
}

const SHIFTS: SlotPeriod[] = SHIFT_ORDER;

/** True when the window covers the whole 8-hour shift. */
function windowHasShift(window: TimeWindow, shift: SlotPeriod): boolean {
  if (!window.from && !window.to) return false;
  const from = window.from || "00:00";
  const to = window.to || "24:00";
  return from <= shiftFrom(shift) && to >= shiftTo(shift);
}

/** One window spanning the selected shifts (they are always contiguous). */
function windowOfShifts(shifts: SlotPeriod[]): TimeWindow {
  if (shifts.length === 0) return EMPTY_TIME_WINDOW;
  const ordered = SHIFTS.filter((s) => shifts.includes(s));
  return { from: shiftFrom(ordered[0]), to: shiftTo(ordered[ordered.length - 1]) };
}

/** Start of the 8-hour shift, as "HH:mm". */
function shiftFrom(shift: SlotPeriod): string {
  return shift === "morning" ? "00:00" : shift === "afternoon" ? "08:00" : "16:00";
}

/** End of the 8-hour shift, as "HH:mm". */
function shiftTo(shift: SlotPeriod): string {
  return shift === "morning" ? "08:00" : shift === "afternoon" ? "16:00" : "24:00";
}
