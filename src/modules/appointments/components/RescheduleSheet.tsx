/**
 * Reschedule sheet: pick a new day and one or more contiguous free slots.
 *
 * Ported from web `RescheduleAppointmentModal`. It reuses the booking pieces
 * (month calendar, slot list, `toggleContiguousSlot`) so the same 4-slot /
 * contiguity rules apply. The backend answers 409 when the target slot was
 * taken in the meantime; the sheet then shows the server message and reloads
 * the slots.
 */
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { ArrowRight, Clock } from "lucide-react-native";

import { ErrorState } from "@/components/ui/states";
import { apiErrorMessage, apiErrorStatus } from "@/lib/apiError";
import { fromDateKey, todayKey } from "@/lib/date";
import { useAvailability, useRescheduleAppointment } from "@/lib/queries/appointments";
import { useThemeColors } from "@/theme/colors";
import type { BookedAppointment } from "@/types";
import { dateOf, longDate, wallClockTime } from "../format";
import { MAX_CONTIGUOUS_SLOTS, EMPTY_TIME_WINDOW, filterPastSlots, toggleContiguousSlot } from "../slotFilter";
import { formatAppointmentTime } from "../status";
import { BookingStatusBadge } from "./StatusBadge";
import { MonthCalendar } from "./MonthCalendar";
import { SlotsSection } from "./SlotsSection";

interface RescheduleSheetContentProps {
  item: BookedAppointment;
  onClose: () => void;
  onDone: (message: string) => void;
}

export function RescheduleSheetContent({ item, onClose, onDone }: RescheduleSheetContentProps) {
  const c = useThemeColors();
  const todayISO = useMemo(() => todayKey(), []);
  const [date, setDate] = useState(() => (dateOf(item.startTime) >= todayISO ? dateOf(item.startTime) : todayISO));
  const [monthCursor, setMonthCursor] = useState(() => {
    const d = fromDateKey(date);
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selectedTimes, setSelectedTimes] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const slotsQuery = useAvailability(date, item.advisorId);
  const slots = useMemo(
    () =>
      filterPastSlots(
        [...(slotsQuery.data ?? [])].sort((a, b) => a.startTime.localeCompare(b.startTime)),
        date,
        todayISO,
      ),
    [slotsQuery.data, date, todayISO],
  );

  const chosen = useMemo(() => {
    const set = new Set(selectedTimes);
    return slots.filter((s) => set.has(s.startTime));
  }, [slots, selectedTimes]);
  const startSlot = chosen[0] ?? null;
  const endSlot = chosen[chosen.length - 1] ?? null;

  const reschedule = useRescheduleAppointment();
  const current = formatAppointmentTime(item.startTime, item.endTime);

  // A successful reschedule closes the sheet and tells the parent to refresh.
  useEffect(() => {
    if (reschedule.isSuccess) onDone("Appointment rescheduled. Your advisor has been notified.");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reschedule.isSuccess]);

  const submit = () => {
    if (!startSlot || !endSlot || reschedule.isPending) return;
    setError(null);
    reschedule.mutate(
      { id: item.id, startTime: startSlot.startTime, endTime: endSlot.endTime },
      {
        onError: (err) => {
          setError(apiErrorMessage(err, "Could not reschedule the appointment."));
          // Someone took the slot between listing and saving: reload the day.
          if (apiErrorStatus(err) === 409) void slotsQuery.refetch();
        },
      },
    );
  };

  const toggleSlot = (startTime: string) => {
    const next = toggleContiguousSlot(selectedTimes, startTime, slots, MAX_CONTIGUOUS_SLOTS);
    if (next.length === selectedTimes.length && !selectedTimes.includes(startTime)) return;
    setSelectedTimes(next);
    setError(null);
  };

  return (
    <View>
      <View className="flex-row items-center justify-between gap-2">
        <Text className="text-[17px] font-bold text-ink dark:text-ink-dark">
          Reschedule appointment
        </Text>
        <BookingStatusBadge status={item.status} startTime={item.startTime} endTime={item.endTime} />
      </View>
      <Text className="mt-1 text-[13px] leading-5 text-ink-muted dark:text-ink-muted-dark">
        Pick one or more contiguous free slots. Your advisor will be notified of the change.
      </Text>

      {/* Current booking */}
      <View
        className="mt-3 rounded-2xl px-4 py-3"
        style={{ backgroundColor: c.raised }}
      >
        <Text className="text-[10px] font-bold uppercase tracking-widest text-ink-faint dark:text-ink-faint-dark">
          Current
        </Text>
        <Text className="mt-0.5 text-[13px] font-semibold tabular-nums text-ink dark:text-ink-dark">
          {longDate(dateOf(item.startTime))} · {current.timeRange}
        </Text>
        <Text className="mt-0.5 text-[11px] text-ink-muted dark:text-ink-muted-dark">
          {item.advisorName}
        </Text>
      </View>

      {startSlot && endSlot ? (
        <View
          className="mt-2 flex-row items-center gap-1.5 self-start rounded-full px-2.5 py-1"
          style={{ backgroundColor: c.successTint }}
        >
          <ArrowRight size={12} color={c.success} />
          <Text className="text-[11px] font-bold tabular-nums" style={{ color: c.success }}>
            New: {wallClockTime(startSlot.startTime)} – {wallClockTime(endSlot.endTime)}
            {chosen.length ? ` (${chosen.length * 30}m)` : ""}
          </Text>
        </View>
      ) : null}

      <View className="mt-2">
        <MonthCalendar
          monthCursor={monthCursor}
          selectedDate={date}
          todayISO={todayISO}
          upcomingDates={new Set()}
          isDark={false}
          onShiftMonth={(delta) =>
            setMonthCursor((cur) => new Date(cur.getFullYear(), cur.getMonth() + delta, 1))
          }
          onPickDate={(iso) => {
            setDate(iso);
            setSelectedTimes([]);
            setError(null);
          }}
        />
      </View>

      <View className="mt-1">
        <SlotsSection
          slots={slots}
          loading={slotsQuery.isLoading}
          error={slotsQuery.isError}
          isToday={date === todayISO}
          selectedTimes={selectedTimes}
          timeWindow={EMPTY_TIME_WINDOW}
          onTimeWindowChange={() => {
            /* the reschedule sheet keeps every slot visible */
          }}
          onToggleSlot={toggleSlot}
          onRetry={() => void slotsQuery.refetch()}
        />
      </View>

      {error ? (
        <View className="mt-3">
          <ErrorState title="Could not reschedule" message={error} />
        </View>
      ) : null}

      <View className="mt-4 flex-row gap-2.5">
        <Pressable
          onPress={onClose}
          disabled={reschedule.isPending}
          accessibilityRole="button"
          accessibilityLabel="Close"
          className="flex-1 items-center justify-center rounded-2xl border py-4 active:opacity-70"
          style={{ borderColor: c.line, opacity: reschedule.isPending ? 0.5 : 1 }}
        >
          <Text className="text-[15px] font-bold text-ink-muted dark:text-ink-muted-dark">
            Close
          </Text>
        </Pressable>
        <Pressable
          onPress={submit}
          disabled={!startSlot || reschedule.isPending}
          accessibilityRole="button"
          accessibilityLabel="Confirm the new time"
          accessibilityState={{ disabled: !startSlot || reschedule.isPending, busy: reschedule.isPending }}
          className="flex-[1.4] flex-row items-center justify-center gap-2 rounded-2xl py-4 active:opacity-85"
          style={{ backgroundColor: c.brand, opacity: !startSlot || reschedule.isPending ? 0.5 : 1 }}
        >
          {reschedule.isPending ? (
            <ActivityIndicator color={c.onBrand} />
          ) : (
            <>
              <Clock size={16} color={c.onBrand} />
              <Text className="text-[15px] font-bold" style={{ color: c.onBrand }}>
                {startSlot ? "Confirm new time" : "Choose a slot"}
              </Text>
            </>
          )}
        </Pressable>
      </View>
    </View>
  );
}
