import { useMemo, useState } from "react";
import { View } from "react-native";

import { AppButton } from "@/components/ui/AppButton";
import { Sheet } from "@/components/ui/sheet";
import { Text } from "@/components/ui/Text";
import { apiErrorMessage } from "@/lib/apiError";
import { formatLongDay, todayKey } from "@/lib/date";
import { hapticLight, hapticSuccess, hapticWarning } from "@/lib/haptics";
import { useAvailability, useRescheduleAppointment } from "@/lib/queries/appointments";
import { toast } from "@/lib/toast";
import type { BookedAppointment } from "@/types";
import { dateOf, wallClockTime } from "../format";
import {
  EMPTY_TIME_WINDOW,
  MAX_CONTIGUOUS_SLOTS,
  filterPastSlots,
  toggleContiguousSlot,
  type TimeWindow,
} from "../slotFilter";
import { MonthCalendar } from "./MonthCalendar";
import { SlotsSection } from "./SlotsSection";

const NO_DATES = new Set<string>();

/**
 * Moves a request to another free time of the same advisor.
 * Mobile version of web `RescheduleAppointmentModal`; mounted per appointment.
 */
export function RescheduleSheet({ item, onClose }: { item: BookedAppointment; onClose: () => void }) {
  const today = todayKey();
  const [date, setDate] = useState(() => (dateOf(item.startTime) < today ? today : dateOf(item.startTime)));
  const [month, setMonth] = useState(() => {
    const [year, m] = date.split("-").map(Number);
    return new Date(year, m - 1, 1);
  });
  const [picked, setPicked] = useState<string[]>([]);
  const [window, setWindow] = useState<TimeWindow>(EMPTY_TIME_WINDOW);
  const [error, setError] = useState<string | null>(null);

  const query = useAvailability(date, item.advisorId);
  const move = useRescheduleAppointment();
  const slots = useMemo(
    () =>
      filterPastSlots(
        [...(query.data ?? [])].sort((a, b) => a.startTime.localeCompare(b.startTime)),
        date,
        today,
      ),
    [query.data, date, today],
  );
  const chosen = slots.filter((s) => picked.includes(s.startTime));
  const start = chosen[0];
  const end = chosen[chosen.length - 1];

  const toggle = (startTime: string) => {
    const next = toggleContiguousSlot(picked, startTime, slots, MAX_CONTIGUOUS_SLOTS);
    if (next.length === picked.length && !picked.includes(startTime)) {
      setError(`You can select at most ${MAX_CONTIGUOUS_SLOTS} adjacent slots per appointment.`);
      return;
    }
    setPicked(next);
    setError(null);
    hapticLight();
  };

  const submit = () => {
    if (!start || !end || move.isPending) return;
    move.mutate(
      { id: item.id, startTime: start.startTime, endTime: end.endTime },
      {
        onSuccess: () => {
          hapticSuccess();
          toast.success("Appointment moved. Your advisor has been notified.");
          onClose();
        },
        onError: (e) => {
          hapticWarning();
          setPicked([]);
          setError(apiErrorMessage(e, "Could not change the time. Please try again."));
        },
      },
    );
  };

  return (
    <Sheet open onClose={onClose} maxHeightRatio={0.92}>
      <Text accessibilityRole="header" className="text-headline text-ink dark:text-ink-dark">
        Change the time
      </Text>
      <Text className="mt-1 text-caption text-ink-muted dark:text-ink-muted-dark">
        Now: {formatLongDay(item.startTime)}, {wallClockTime(item.startTime)} – {wallClockTime(item.endTime)} with{" "}
        {item.advisorName || "your advisor"}
      </Text>

      {/* These two carry the screen's own side padding, which the sheet already has. */}
      <View className="-mx-5">
        <MonthCalendar
          monthCursor={month}
          selectedDate={date}
          todayISO={today}
          upcomingDates={NO_DATES}
          isDark={false}
          onShiftMonth={(delta) => setMonth((cur) => new Date(cur.getFullYear(), cur.getMonth() + delta, 1))}
          onPickDate={(iso) => {
            setDate(iso);
            setPicked([]);
            setError(null);
          }}
        />
        <SlotsSection
          slots={slots}
          loading={query.isLoading}
          error={query.isError}
          isToday={date === today}
          selectedTimes={picked}
          timeWindow={window}
          onTimeWindowChange={(next) => {
            setWindow(next);
            setPicked([]);
          }}
          onToggleSlot={toggle}
          onRetry={() => void query.refetch()}
        />
      </View>

      {error ? (
        <Text accessibilityRole="alert" className="mt-3 text-caption text-danger dark:text-danger-dark">
          {error}
        </Text>
      ) : null}
      <View className="mt-4 gap-2">
        <AppButton
          label={start && end ? `Move to ${wallClockTime(start.startTime)} – ${wallClockTime(end.endTime)}` : "Choose a new time"}
          disabled={!start}
          loading={move.isPending}
          onPress={submit}
        />
        <AppButton label="Keep the current time" variant="ghost" onPress={onClose} />
      </View>
    </Sheet>
  );
}
