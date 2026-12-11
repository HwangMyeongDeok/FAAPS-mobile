import { Pressable, Text, View } from "react-native";
import { AlertCircle, CalendarPlus, Check, X } from "lucide-react-native";

import { AppCard } from "@/components/ui/AppCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { SkeletonBlock } from "@/components/ui/SkeletonBlock";
import { ErrorBlock } from "@/components/feedback";
import { StatusBadge } from "@/components/ui/status";
import type { BookedAppointment } from "@/types";
import { useThemeColors } from "@/theme/colors";
import { shortDate, dateOf, timeOf } from "../format";
import { AppointmentCard } from "./AppointmentCard";

interface SessionsSectionProps {
  upcoming: BookedAppointment[];
  history: BookedAppointment[];
  apptsLoading: boolean;
  apptsError?: boolean;
  advisorName: string;
  justBookedId: string | null;
  isDark: boolean;
  onCancel: (a: BookedAppointment) => void;
  onRetry?: () => void;
}

const MUTED = "#6B7280";

/** Upcoming sessions + past/cancelled history. */
export function SessionsPanel({
  upcoming,
  history,
  apptsLoading,
  apptsError = false,
  advisorName,
  justBookedId,
  isDark,
  onCancel,
  onRetry,
}: SessionsSectionProps) {
  return (
    <View className="px-5 pt-6">
      <View className="flex-row items-end justify-between">
        <Text className="text-[15px] text-ink dark:text-ink-dark" style={{ fontWeight: "700" }}>
          Upcoming appointments
        </Text>
        {upcoming.length > 0 ? (
          <Text className="text-[12px] text-ink-muted dark:text-ink-muted-dark">
            {upcoming.length} booked
          </Text>
        ) : null}
      </View>

      {apptsLoading ? (
        <View className="mt-3">
          <SkeletonBlock height={140} radius={16} />
        </View>
      ) : apptsError ? (
        <View className="mt-3">
          <ErrorBlock
            title="Could not load your appointments"
            message="Check your connection and try again."
            onRetry={onRetry}
          />
        </View>
      ) : upcoming.length === 0 ? (
        <AppCard className="mt-3" padded={false}>
          <EmptyState
            muted
            icon={<CalendarPlus size={24} color={MUTED} />}
            title="No appointments yet"
            message="Pick a date and time slot above to book your first appointment with your advisor."
          />
        </AppCard>
      ) : (
        <View className="mt-3 gap-3">
          {upcoming.map((a) => (
            <AppointmentCard
              key={a.id}
              appointment={a}
              advisorName={advisorName}
              isDark={isDark}
              highlight={a.id === justBookedId}
              onCancel={() => onCancel(a)}
            />
          ))}
        </View>
      )}

      {history.length > 0 ? (
        <View className="mt-5">
          <Text className="text-[13px] text-ink-muted dark:text-ink-muted-dark" style={{ fontWeight: "700" }}>
            Past / cancelled ({history.length})
          </Text>
          <View className="mt-2 gap-2">
            {history.map((a) => {
              const v = shortDate(dateOf(a.startTime));
              return (
                <AppCard key={a.id} padded={false} className="flex-row items-center gap-3 px-4 py-3">
                  <View
                    className="items-center justify-center rounded-lg px-2 py-1 bg-raised dark:bg-raised-dark"
                    style={{ minWidth: 44 }}
                  >
                    <Text className="text-[13px] tabular-nums text-ink dark:text-ink-dark" style={{ fontWeight: "700" }}>
                      {v.day}
                    </Text>
                    <Text className="text-[9px] text-ink-muted dark:text-ink-muted-dark" style={{ fontWeight: "600" }}>
                      {v.mon}
                    </Text>
                  </View>
                  <View className="flex-1">
                    <Text className="text-[12px] tabular-nums text-ink dark:text-ink-dark" style={{ fontWeight: "600" }}>
                      {timeOf(a.startTime)} – {timeOf(a.endTime)}
                    </Text>
                    <Text className="text-[11px] text-ink-muted dark:text-ink-muted-dark" numberOfLines={1}>
                      {a.reason}
                    </Text>
                  </View>
                  <StatusBadge status={a.status} />
                </AppCard>
              );
            })}
          </View>
        </View>
      ) : null}
    </View>
  );
}

/** Green success banner shown right after a booking. */
export function BookingSuccessBanner({ onDismiss }: { onDismiss: () => void }) {
  const c = useThemeColors();
  return (
    <View className="px-5 pt-4">
      <View
        className="flex-row items-center gap-3 rounded-2xl px-4 py-3.5"
        style={{ backgroundColor: c.successTint, borderWidth: 1, borderColor: c.success }}
      >
        <View
          className="h-9 w-9 items-center justify-center rounded-full"
          style={{ backgroundColor: c.success }}
        >
          <Check size={18} color={c.onBrand} />
        </View>
        <View className="flex-1">
          <Text className="text-[13px]" style={{ color: c.success, fontWeight: "700" }}>
            Appointment booked
          </Text>
          <Text className="mt-0.5 text-[11px] leading-4" style={{ color: c.success }}>
            Your advisor will confirm via notification. Details are in the list below.
          </Text>
        </View>
        <Pressable onPress={onDismiss} hitSlop={10} accessibilityLabel="Dismiss notification">
          <X size={16} color={c.success} />
        </Pressable>
      </View>
    </View>
  );
}

/** Bottom toast for non-blocking errors. */
export function AppointmentToast({ message }: { message: string }) {
  const c = useThemeColors();
  return (
    <View pointerEvents="none" className="absolute inset-x-0 bottom-6 items-center px-6">
      <View
        className="w-full max-w-md flex-row items-center gap-2.5 rounded-xl px-4 py-3"
        style={{
          backgroundColor: c.ink,
          shadowColor: "#000",
          shadowOpacity: 0.25,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 4 },
          elevation: 6,
        }}
      >
        <AlertCircle size={18} color={c.danger} />
        <Text className="flex-1 text-[12px] leading-4" style={{ color: c.ground }}>
          {message}
        </Text>
      </View>
    </View>
  );
}

/** Dashed empty card for the no-sessions state (kept for reuse in tests). */
export function NoSessionsEmpty() {
  return (
    <AppCard className="mt-3" padded={false}>
      <EmptyState
        muted
        icon={<CalendarPlus size={24} color={MUTED} />}
        title="No appointments yet"
        message="Pick a date and time slot above to book your first appointment with your advisor."
      />
    </AppCard>
  );
}
