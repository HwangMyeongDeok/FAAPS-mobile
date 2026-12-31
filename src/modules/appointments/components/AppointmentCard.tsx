/**
 * One appointment in the student's list.
 *
 * Ported from web `StudentAppointmentCard` + `StudentAppointmentCardParts`:
 * a date tile, the time range with its duration, the consultation mode chip,
 * the status badge, the advisor, the reason, and the cancel / reschedule
 * actions (or the reason they are locked close to the start).
 */
import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { CalendarClock, ChevronRight, Lock, MessageSquare, Trash2, User, X } from "lucide-react-native";

import { AppCard } from "@/components/ui/AppCard";
import { useThemeColors } from "@/theme/colors";
import type { BookedAppointment } from "@/types";
import { parseServerDate } from "@/lib/date";
import { dateOf, shortDate } from "../format";
import {
  CHANGE_LOCK_LABEL,
  CHANGE_LOCK_REASON,
  studentChangeLock,
  studentMayCancel,
  type StudentChangeLock,
} from "../changeWindow";
import { consultationFormat, formatAppointmentTime } from "../status";
import { consultationActionLabel } from "../sessionAccess";
import { BookingStatusBadge } from "./StatusBadge";

interface AppointmentCardProps {
  appointment: BookedAppointment;
  /** The appointment list the card lives in: history cards are dimmed. */
  isUpcomingTab: boolean;
  highlight?: boolean;
  nowMs: number;
  onViewDetails: () => void;
  onCancel: () => void;
  onReschedule: () => void;
  /** Opens the live consultation room (chat / meeting) when the session allows it. */
  onOpenConsultation: () => void;
  /** Present on past sessions the student may remove from their own list. */
  onDelete?: () => void;
}

export function AppointmentCard({
  appointment,
  isUpcomingTab,
  highlight = false,
  nowMs,
  onViewDetails,
  onCancel,
  onReschedule,
  onOpenConsultation,
  onDelete,
}: AppointmentCardProps) {
  const c = useThemeColors();
  const v = shortDate(dateOf(appointment.startTime));
  const { timeRange, minutes } = formatAppointmentTime(
    appointment.startTime,
    appointment.endTime,
  );
  const lock = studentChangeLock(appointment.startTime, nowMs);
  const canCancel = studentMayCancel(appointment.status);
  // Once confirmed, only the advisor can move or cancel the session.
  const showActions = canCancel && isUpcomingTab;
  const consultLabel = consultationActionLabel(appointment, nowMs);

  const startDay = parseServerDate(appointment.startTime);
  const year = startDay ? startDay.getUTCFullYear() : "";

  return (
    <AppCard
      padded={false}
      className="overflow-hidden"
      style={highlight ? { borderColor: c.brand, borderWidth: 1.5 } : undefined}
    >
      <Pressable
        onPress={onViewDetails}
        accessibilityRole="button"
        accessibilityLabel={`Appointment with ${appointment.advisorName}, ${timeRange}`}
        className="active:opacity-90"
      >
        <View className="flex-row items-center gap-3 border-b border-line px-4 py-3 dark:border-line-dark">
          <View
            className="items-center justify-center rounded-xl px-2.5 py-1.5"
            style={{ backgroundColor: highlight ? c.brand : c.brandTint, minWidth: 54 }}
          >
            <Text
              className="text-[17px] leading-5 tabular-nums"
              style={{ color: highlight ? c.onBrand : c.brandInk, fontWeight: "700" }}
            >
              {v.day}
            </Text>
            <Text
              className="text-[10px] uppercase"
              style={{ color: highlight ? c.onBrand : c.brandInk, fontWeight: "700" }}
            >
              {v.mon}
            </Text>
            <Text
              className="text-[9px]"
              style={{ color: highlight ? c.onBrand : c.brandInk, fontWeight: "600" }}
            >
              {v.dow}
              {year ? ` ${year}` : ""}
            </Text>
          </View>

          <View className="flex-1">
            <Text
              className="text-[15px] tabular-nums text-ink dark:text-ink-dark"
              style={{ fontWeight: "700" }}
            >
              {timeRange}
            </Text>
            <View className="mt-1 flex-row items-center gap-1">
              <User size={12} color={c.inkMuted} />
              <Text
                className="flex-1 text-[11px] text-ink-muted dark:text-ink-muted-dark"
                numberOfLines={1}
              >
                {appointment.advisorName}
                {minutes ? ` · ${minutes}m` : ""}
              </Text>
            </View>
          </View>

          <View className="items-end gap-1">
            <BookingStatusBadge
              status={appointment.status}
              startTime={appointment.startTime}
              endTime={appointment.endTime}
            />
            <Text className="text-[10px] font-semibold text-ink-faint dark:text-ink-faint-dark">
              {consultationFormat(appointment.consultationMode)}
            </Text>
          </View>
        </View>

        <View className="px-4 py-3">
          <View className="flex-row items-start gap-2">
            <MessageSquare size={14} color={c.inkMuted} style={{ marginTop: 2 }} />
            <Text
              className="flex-1 text-[13px] leading-5 text-ink dark:text-ink-dark"
              numberOfLines={2}
            >
              {appointment.reason || "No reason given."}
            </Text>
            <ChevronRight size={16} color={c.inkFaint} />
          </View>
        </View>
      </Pressable>

      {consultLabel ? (
        <View className="px-4 pb-3">
          <Pressable
            onPress={onOpenConsultation}
            accessibilityRole="button"
            accessibilityLabel={consultLabel}
            className="flex-row items-center justify-center gap-1.5 rounded-xl py-2.5 active:opacity-80"
            style={{ backgroundColor: c.brandTint }}
          >
            <MessageSquare size={14} color={c.brandInk} />
            <Text className="text-[12px]" style={{ color: c.brandInk, fontWeight: "700" }}>
              {consultLabel}
            </Text>
          </Pressable>
        </View>
      ) : null}

      {onDelete ? (
        <Pressable
          onPress={onDelete}
          accessibilityRole="button"
          accessibilityLabel={`Delete the appointment of ${v.day} ${v.mon} from your history`}
          className="min-h-[44px] flex-row items-center justify-center gap-1.5 border-t border-line active:opacity-60 dark:border-line-dark"
        >
          <Trash2 size={14} color={c.inkMuted} />
          <Text className="text-[12px] font-semibold text-ink-muted dark:text-ink-muted-dark">Delete</Text>
        </Pressable>
      ) : null}

      {showActions ? (
        <View className="flex-row gap-2.5 px-4 pb-3">
          {lock !== "none" ? (
            <LockedActions lock={lock} />
          ) : (
            <>
              <Pressable
                onPress={onReschedule}
                accessibilityRole="button"
                accessibilityLabel="Reschedule this appointment"
                className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl py-2.5 active:opacity-70"
                style={{ backgroundColor: c.raised }}
              >
                <CalendarClock size={15} color={c.inkMuted} />
                <Text
                  className="text-[12px] text-ink-muted dark:text-ink-muted-dark"
                  style={{ fontWeight: "700" }}
                >
                  Reschedule
                </Text>
              </Pressable>
              <Pressable
                onPress={onCancel}
                accessibilityRole="button"
                accessibilityLabel="Cancel this appointment"
                className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl border py-2.5 active:opacity-70"
                style={{ borderColor: c.dangerTint, backgroundColor: c.surface }}
              >
                <X size={14} color={c.danger} />
                <Text className="text-[12px]" style={{ color: c.danger, fontWeight: "700" }}>
                  Cancel
                </Text>
              </Pressable>
            </>
          )}
        </View>
      ) : null}
    </AppCard>
  );
}

/** The lock state replaces the actions, with the reason spelled out. */
function LockedActions({ lock }: { lock: Exclude<StudentChangeLock, "none"> }) {
  const c = useThemeColors();
  return (
    <View
      className="flex-1 flex-row items-center gap-2 rounded-xl px-3 py-2.5"
      style={{ backgroundColor: c.raised }}
      accessibilityRole="text"
      accessibilityLabel={CHANGE_LOCK_REASON}
    >
      <Lock size={14} color={c.inkMuted} />
      <View className="flex-1">
        <Text className="text-[11px] font-bold text-ink-muted dark:text-ink-muted-dark">
          {CHANGE_LOCK_LABEL[lock]}
        </Text>
        <Text className="text-[10px] leading-3 text-ink-faint dark:text-ink-faint-dark">
          Changes close 30 minutes before the start.
        </Text>
      </View>
    </View>
  );
}
