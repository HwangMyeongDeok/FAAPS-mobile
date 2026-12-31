/**
 * The student's appointment lists: Upcoming and History.
 *
 * Ported from web `StudentAppointments.tsx`. "Upcoming" is an open request
 * (PENDING/ACCEPTED) whose end time has not passed; everything else is
 * history, newest first. Each card carries its status badge and, while the
 * appointment is still changeable, the cancel / reschedule actions.
 */
import { useEffect, useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { AlertCircle, CalendarPlus, Check, X } from "lucide-react-native";

import { AppCard } from "@/components/ui/AppCard";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { SkeletonBlock } from "@/components/ui/SkeletonBlock";
import { useThemeColors } from "@/theme/colors";
import type { BookedAppointment } from "@/types";
import { normalizeStatus, splitAppointments } from "../status";
import { AppointmentCard } from "./AppointmentCard";

interface SessionsPanelProps {
  appointments: BookedAppointment[];
  loading: boolean;
  error: boolean;
  justBookedId: string | null;
  advisorName: string;
  onRetry: () => void;
  onViewDetails: (a: BookedAppointment) => void;
  onCancel: (a: BookedAppointment) => void;
  onReschedule: (a: BookedAppointment) => void;
  onOpenConsultation: (a: BookedAppointment) => void;
  /** Removes past sessions from the student's list (the advisor keeps them). */
  onDeleteHistory: (items: BookedAppointment[]) => void;
  deleting: boolean;
}

type Tab = "upcoming" | "history";

export function SessionsPanel({
  appointments,
  loading,
  error,
  justBookedId,
  onRetry,
  onViewDetails,
  onCancel,
  onReschedule,
  onOpenConsultation,
  onDeleteHistory,
  deleting,
}: SessionsPanelProps) {
  const c = useThemeColors();
  const [tab, setTab] = useState<Tab>("upcoming");
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Re-classify every 30s so an appointment that just ended moves to History
  // without waiting for a refetch.
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const { upcoming, history } = useMemo(
    () => splitAppointments(appointments, nowMs),
    [appointments, nowMs],
  );
  const visible = tab === "upcoming" ? upcoming : history;
  // A confirmed session whose end has passed is listed here but still waits for the advisor.
  const isDeletable = (a: BookedAppointment) => !["PENDING", "ACCEPTED"].includes(normalizeStatus(a.status));
  const deletable = history.filter(isDeletable);

  return (
    <View className="px-5 pt-6">
      <View className="flex-row items-center justify-between">
        <Text className="text-[15px] font-bold text-ink dark:text-ink-dark">
          My appointments
        </Text>
        {upcoming.length > 0 ? (
          <Text className="text-[12px] text-ink-muted dark:text-ink-muted-dark">
            {upcoming.length} upcoming
          </Text>
        ) : null}
      </View>

      {/* Segmented tabs */}
      <View
        className="mt-3 flex-row rounded-xl p-1"
        style={{ backgroundColor: c.raised }}
        accessibilityRole="tablist"
      >
        {(
          [
            ["upcoming", "Upcoming", upcoming.length],
            ["history", "History", history.length],
          ] as const
        ).map(([key, label, count]) => {
          const active = tab === key;
          return (
            <Pressable
              key={key}
              onPress={() => setTab(key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`${label}, ${count} appointments`}
              className="flex-1 items-center rounded-lg py-2 active:opacity-80"
              style={{ backgroundColor: active ? c.surface : "transparent" }}
            >
              <Text
                className="text-[12px]"
                style={{
                  fontWeight: active ? "700" : "600",
                  color: active ? c.ink : c.inkMuted,
                }}
              >
                {label} ({count})
              </Text>
            </Pressable>
          );
        })}
      </View>

      {loading ? (
        <View className="mt-3 gap-2">
          <SkeletonBlock height={120} radius={16} />
          <SkeletonBlock height={120} radius={16} />
        </View>
      ) : error ? (
        <View className="mt-3">
          <ErrorState
            title="Could not load your appointments"
            message="Check your connection and try again."
            onRetry={onRetry}
          />
        </View>
      ) : visible.length === 0 ? (
        <AppCard className="mt-3" padded={false}>
          <EmptyState
            muted
            icon={<CalendarPlus size={24} color={c.inkMuted} />}
            title={tab === "upcoming" ? "No upcoming appointments" : "No past appointments yet"}
            message={
              tab === "upcoming"
                ? "Pick a date and time slot above to book one."
                : "Cancelled, completed and expired appointments appear here."
            }
          />
        </AppCard>
      ) : (
        <View className="mt-3 gap-3">
          {tab === "history" && deletable.length > 0 ? (
            <Pressable
              onPress={() => onDeleteHistory(deletable)}
              disabled={deleting}
              accessibilityRole="button"
              accessibilityLabel="Delete all past appointments"
              hitSlop={12}
              className="self-end active:opacity-70"
              style={{ opacity: deleting ? 0.5 : 1 }}
            >
              <Text className="text-[12px] font-semibold" style={{ color: c.danger }}>
                Delete all
              </Text>
            </Pressable>
          ) : null}
          {visible.map((a) => (
            <AppointmentCard
              key={a.id}
              onDelete={tab === "history" && isDeletable(a) && !deleting ? () => onDeleteHistory([a]) : undefined}
              appointment={a}
              isUpcomingTab={tab === "upcoming"}
              highlight={a.id === justBookedId}
              nowMs={nowMs}
              onViewDetails={() => onViewDetails(a)}
              onCancel={() => onCancel(a)}
              onReschedule={() => onReschedule(a)}
              onOpenConsultation={() => onOpenConsultation(a)}
            />
          ))}
        </View>
      )}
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
