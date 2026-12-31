import { useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { router } from "expo-router";
import { CalendarClock, ChevronRight, MessageSquare, X } from "lucide-react-native";

import { AppCard } from "@/components/ui/AppCard";
import { AppBadge } from "@/components/ui/AppBadge";
import type { BookedAppointment } from "@/types";
import { canChange } from "../session";
import { CONSULTATION_MODE_LABEL, dateOf, shortDate, timeOf } from "../format";
import { BRAND } from "@/theme/colors";


interface AppointmentCardProps {
  appointment: BookedAppointment;
  advisorName: string;
  isDark: boolean;
  highlight: boolean;
  onCancel: () => void;
  onReschedule: () => void;
}

const ORANGE = BRAND;
const MUTED = "#6B7280";

/** One upcoming session: date band, reason, status, cancel action. */
export function AppointmentCard({
  appointment,
  advisorName,
  highlight,
  onCancel,
  onReschedule,
}: AppointmentCardProps) {
  const v = shortDate(dateOf(appointment.startTime));
  // Read when the card opens; the server checks again when the change is sent.
  const [now] = useState(() => Date.now());
  const changeable = canChange(appointment, now);
  return (
    <AppCard
      padded={false}
      className="overflow-hidden"
      style={highlight ? { borderColor: ORANGE, borderWidth: 1.5 } : undefined}
    >
      <View className="flex-row items-center gap-3 border-b border-line dark:border-line-dark px-4 py-3">
        <View
          className="items-center justify-center rounded-xl px-3 py-1.5"
          style={{ backgroundColor: ORANGE, minWidth: 58 }}
        >
          <Text className="text-[18px] leading-5 tabular-nums" style={{ color: "#FFFFFF", fontWeight: "700" }}>
            {v.day}
          </Text>
          <Text className="text-[10px]" style={{ color: "#FFFFFF", fontWeight: "700" }}>
            {v.mon} · {v.dow}
          </Text>
        </View>
        <View className="flex-1">
          <Text className="text-[15px] tabular-nums text-ink dark:text-ink-dark" style={{ fontWeight: "700" }}>
            {timeOf(appointment.startTime)} – {timeOf(appointment.endTime)}
          </Text>
          <Text className="mt-0.5 text-[11px] text-ink-muted dark:text-ink-muted-dark" numberOfLines={1}>
            {appointment.advisorName || advisorName}
            {appointment.consultationMode ? ` · ${CONSULTATION_MODE_LABEL[appointment.consultationMode]}` : ""}
          </Text>
        </View>
        <AppBadge
          label={appointment.status === "PENDING" ? "Pending" : "Confirmed"}
          tone={appointment.status === "PENDING" ? "primary" : "success"}
        />
      </View>
      <View className="px-4 py-3">
        <View className="flex-row gap-2">
          <MessageSquare size={15} color={MUTED} style={{ marginTop: 2 }} />
          <Text className="flex-1 text-[13px] leading-5 text-ink dark:text-ink-dark">
            {appointment.reason}
          </Text>
        </View>
        <View className="mt-3 flex-row gap-2.5">
          <Pressable
            onPress={() => router.push({ pathname: "/(app)/appointment", params: { id: appointment.id } })}
            accessibilityRole="button"
            accessibilityLabel="Open this appointment"
            className="min-h-[44px] flex-1 flex-row items-center justify-center gap-1.5 rounded-xl bg-raised py-2.5 active:opacity-70 dark:bg-raised-dark"
          >
            <Text className="text-[12px] font-semibold text-ink dark:text-ink-dark">
              {appointment.consultationMode === "CHAT" ? "Open chat" : "View details"}
            </Text>
            <ChevronRight size={15} color={MUTED} />
          </Pressable>
        </View>
        {/* AppointmentChangeWindow: a student can only change a PENDING session, 30 minutes ahead. */}
        {changeable ? (
          <View className="mt-2.5 flex-row gap-2.5">
            <Pressable
              onPress={onReschedule}
              accessibilityRole="button"
              accessibilityLabel="Change the time of this appointment"
              className="min-h-[44px] flex-1 flex-row items-center justify-center gap-1.5 rounded-xl border border-line bg-surface py-2.5 active:opacity-70 dark:border-line-dark dark:bg-surface-dark"
            >
              <CalendarClock size={14} color={MUTED} />
              <Text className="text-[12px] font-semibold text-ink dark:text-ink-dark">Change time</Text>
            </Pressable>
            <Pressable
              onPress={onCancel}
              accessibilityRole="button"
              accessibilityLabel="Cancel this appointment"
              className="min-h-[44px] flex-1 flex-row items-center justify-center gap-1.5 rounded-xl border bg-surface py-2.5 active:opacity-70 dark:bg-surface-dark"
              style={{ borderColor: "#FECACA" }}
            >
              <X size={14} color="#EF4444" />
              <Text className="text-[12px]" style={{ color: "#EF4444", fontWeight: "700" }}>
                Cancel
              </Text>
            </Pressable>
          </View>
        ) : appointment.status === "PENDING" ? (
          <Text className="mt-2 text-[11px] text-ink-muted dark:text-ink-muted-dark">
            It starts in less than 30 minutes, so the time can no longer be changed here.
          </Text>
        ) : null}
      </View>
    </AppCard>
  );
}
