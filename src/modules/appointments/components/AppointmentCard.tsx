import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { Clock, MessageSquare, X } from "lucide-react-native";

import { AppCard } from "@/components/ui/AppCard";
import { AppBadge } from "@/components/ui/AppBadge";
import type { BookedAppointment } from "@/types";
import { dateOf, shortDate, timeOf } from "../format";
import { BRAND } from "@/theme/colors";


interface AppointmentCardProps {
  appointment: BookedAppointment;
  advisorName: string;
  isDark: boolean;
  highlight: boolean;
  onCancel: () => void;
}

const ORANGE = BRAND;
const MUTED = "#6B7280";

/** One upcoming session: date band, reason, status, cancel action. */
export function AppointmentCard({
  appointment,
  advisorName,
  highlight,
  onCancel,
}: AppointmentCardProps) {
  const v = shortDate(dateOf(appointment.startTime));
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
            {advisorName}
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
          <View
            className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl py-2.5 bg-raised dark:bg-raised-dark"
          >
            <Clock size={15} color={MUTED} />
            <Text className="text-[12px] text-ink-muted dark:text-ink-muted-dark" style={{ fontWeight: "600" }}>
              {appointment.status === "PENDING" ? "Pending" : "Confirmed"}
            </Text>
          </View>
          {/* AppointmentChangeWindow: a student can only cancel while PENDING. */}
          {appointment.status === "PENDING" ? (
            <Pressable
              onPress={onCancel}
              accessibilityRole="button"
              accessibilityLabel="Cancel this appointment"
              className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl border bg-surface py-2.5 active:opacity-70 dark:bg-surface-dark"
              style={{ borderColor: "#FECACA" }}
            >
              <X size={14} color="#EF4444" />
              <Text className="text-[12px]" style={{ color: "#EF4444", fontWeight: "700" }}>
                Cancel
              </Text>
            </Pressable>
          ) : (
            <View className="flex-1 items-center justify-center rounded-xl border border-line py-2.5 dark:border-line-dark">
              <Text className="text-[11px] font-semibold text-ink-muted dark:text-ink-muted-dark">
                Contact advisor
              </Text>
            </View>
          )}
        </View>
      </View>
    </AppCard>
  );
}
