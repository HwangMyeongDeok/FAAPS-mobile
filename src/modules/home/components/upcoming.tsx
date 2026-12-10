import { Text, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";

import { StatusBadge } from "@/components/ui/status";
import type { BookedAppointment, StudentAdvisor } from "@/types";
import { dateOf, shortDate, timeOf } from "@/modules/appointments/format";
import { UpcomingRow } from "./kpi";

const CARD_SHADOW = {
  shadowColor: "#000",
  shadowOpacity: 0.05,
  shadowRadius: 3,
  shadowOffset: { width: 0, height: 1 },
  elevation: 1,
} as const;


function SectionHeading({ title, action }: { title: string; action?: string }) {
  return (
    <View className="flex-row items-center justify-between px-4 pb-1 pt-4">
      <Text className="text-[13px] text-ink-muted dark:text-ink-muted-dark" style={{ fontWeight: "600" }}>
        {title}
      </Text>
      {action ? (
        <Text
          className="text-[12px]"
          style={{ color: "#F37021", fontWeight: "700" }}
          onPress={() => router.push("/(app)/(tabs)/appointments")}
        >
          {action}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * "Sắp tới" — the next advisor session plus a shortcut to the advisor.
 */
export function UpcomingSection({
  appointments,
  advisor,
}: {
  appointments: BookedAppointment[];
  advisor?: StudentAdvisor | null;
}) {
  const next = appointments
    .filter(
      (a) => a.status === "PENDING" || a.status === "ACCEPTED" || a.status === "SCHEDULED",
    )
    .sort((a, b) => a.startTime.localeCompare(b.startTime))[0];

  return (
    <View className="px-5 pt-5">
      <Text className="text-[15px] text-ink dark:text-ink-dark" style={{ fontWeight: "700" }}>
        Upcoming
      </Text>
      <View
        className="mt-3 overflow-hidden rounded-2xl border border-line dark:border-line-dark bg-surface dark:bg-surface-dark"
        style={CARD_SHADOW}
      >
        {next ? (
          <>
            <SectionHeading title="Upcoming appointment" action="Schedule" />
            <UpcomingRow
              icon="calendar-clock"
              title={`${shortDate(dateOf(next.startTime)).dow} · ${timeOf(next.startTime)}`}
              meta={next.reason || "Session with your advisor"}
              badge={<StatusBadge status={next.status} />}
              onPress={() => router.push("/(app)/(tabs)/appointments")}
            />
            <View className="mx-4 h-px bg-line dark:bg-line-dark" />
          </>
        ) : null}

        {advisor ? (
          <UpcomingRow
            icon="account-tie-outline"
            title={advisor.fullName}
            meta={advisor.email ?? advisor.specialization ?? "Your advisor"}
            onPress={() => router.push("/(app)/(tabs)/appointments?view=tickets")}
          />
        ) : (
          <View className="flex-row items-center gap-3 px-4 py-4">
            <View className="h-10 w-10 items-center justify-center rounded-xl bg-raised dark:bg-raised-dark">
              <MaterialCommunityIcons name="account-tie-outline" size={19} color="#6B7280" />
            </View>
            <View className="flex-1">
              <Text className="text-[14px] text-ink dark:text-ink-dark" style={{ fontWeight: "700" }}>
                No advisor yet
              </Text>
              <Text className="mt-0.5 text-[11px] text-ink-muted dark:text-ink-muted-dark">
                Contact the academic office to get assigned.
              </Text>
            </View>
          </View>
        )}
      </View>
    </View>
  );
}
