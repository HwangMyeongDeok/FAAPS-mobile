import { CalendarClock, CalendarX } from "lucide-react-native";
import { memo } from "react";
import { View } from "react-native";
import { router } from "expo-router";

import { StatusBadge } from "@/components/ui/status";
import { EmptyState, ErrorState } from "@/components/ui/states";
import type { BookedAppointment } from "@/types";
import { dateOf, shortDate, timeOf } from "@/modules/appointments/format";
import { useThemeColors } from "@/theme/colors";
import { SectionTitle } from "./common";
import { UpcomingRow } from "./kpi";

/** The next session that is still ahead of the student. */
export function nextAppointment(appointments: BookedAppointment[]): BookedAppointment | undefined {
  return appointments
    .filter((a) => a.status === "PENDING" || a.status === "ACCEPTED" || a.status === "SCHEDULED")
    .sort((a, b) => a.startTime.localeCompare(b.startTime))[0];
}

/**
 * Upcoming appointment block. It owns its empty and error states: a new
 * student with no bookings still sees a card, not a hole in the page.
 */
export const UpcomingSection = memo(function UpcomingSection({
  appointments,
  isError,
  isRetrying,
  onRetry,
}: {
  appointments: BookedAppointment[];
  isError: boolean;
  isRetrying?: boolean;
  onRetry: () => void;
}) {
  const c = useThemeColors();
  const next = nextAppointment(appointments);

  return (
    <View className="px-5 pt-6">
      <SectionTitle
        title="Upcoming"
        action="Schedule"
        onPress={() => router.push("/(app)/(tabs)/appointments")}
      />
      <View className="mt-3">
        {isError ? (
          <ErrorState
            title="Couldn't load your appointments"
            onRetry={onRetry}
            retrying={isRetrying}
          />
        ) : next ? (
          <View className="overflow-hidden rounded-md border border-line bg-surface dark:border-line-dark dark:bg-surface-dark">
            <UpcomingRow
              icon={<CalendarClock size={19} color={c.brand} />}
              title={`${shortDate(dateOf(next.startTime)).dow} · ${timeOf(next.startTime)}`}
              meta={next.reason || "Session with your advisor"}
              badge={<StatusBadge status={next.status} />}
              onPress={() => router.push({ pathname: "/(app)/appointment-detail", params: { id: next.id } })}
            />
          </View>
        ) : (
          <EmptyState
            icon={<CalendarX size={24} color={c.brand} />}
            title="No upcoming sessions"
            message="Book a slot with your advisor and it will show up here."
          />
        )}
      </View>
    </View>
  );
});
