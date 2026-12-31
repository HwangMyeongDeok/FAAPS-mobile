/**
 * Appointment detail screen.
 *
 * Reads `GET /student/appointments/{id}` (the backend returns 404 when the
 * appointment is not the student's) and shows the advisor, time, format,
 * location or meeting link, agenda and the advisor's notes.
 *
 * Ported from web `AppointmentDetailsSidebar` + `AppointmentDetailBlocks`,
 * with the mobile date helpers so times stay in Asia/Ho_Chi_Minh.
 */
import { useCallback, useEffect, useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  View,
} from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import {
  CalendarDays,
  ChevronRight,
  Clock,
  MapPin,
  MessageSquare,
  User,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Text } from "@/components/ui/Text";
import { ScreenHeader, goBack } from "@/components/ScreenHeader";
import { AppCard } from "@/components/ui/AppCard";
import { ErrorState } from "@/components/ui/states";
import { SkeletonBlock } from "@/components/ui/SkeletonBlock";
import { useMyAppointmentDetail } from "@/lib/queries/appointments";
import { formatLongDay } from "@/lib/date";
import { useThemeColors } from "@/theme/colors";
import { dateOf } from "@/modules/appointments/format";
import { BookingStatusBadge } from "@/modules/appointments/components/StatusBadge";
import { consultationFormat, formatAppointmentTime } from "@/modules/appointments/status";
import { consultationAccess } from "@/modules/appointments/sessionAccess";
import { studentMayReschedule } from "@/modules/appointments/changeWindow";
import { MeetingCard } from "@/modules/appointments/components/consultation/MeetingCard";
import { SessionFeedback } from "@/modules/appointments/components/consultation/SessionFeedback";

export default function AppointmentDetailScreen() {
  const c = useThemeColors();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const appointmentId = typeof id === "string" ? id : null;
  const { data, isLoading, isError, refetch, isRefetching } =
    useMyAppointmentDetail(appointmentId);

  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  // Refetch on focus: an advisor may have accepted or cancelled meanwhile.
  useFocusEffect(
    useCallback(() => {
      if (appointmentId) void refetch();
    }, [appointmentId, refetch]),
  );

  const access = data ? consultationAccess(data, nowMs) : null;
  const closed = !!access?.isClosed;
  const { timeRange, minutes } = data
    ? formatAppointmentTime(data.startTime, data.endTime)
    : { timeRange: "", minutes: null };

  return (
    <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}>
      <ScreenHeader
        title="Appointment"
        subtitle={data ? data.advisorName : "Details"}
        onBack={goBack}
        right={
          data ? (
            <BookingStatusBadge
              status={data.status}
              startTime={data.startTime}
              endTime={data.endTime}
            />
          ) : null
        }
      />

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 20, paddingBottom: 48 }}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => void refetch()}
            tintColor={c.brand}
          />
        }
      >
        {isLoading ? (
          <View className="gap-2">
            <SkeletonBlock height={72} radius={16} />
            <SkeletonBlock height={72} radius={16} />
            <SkeletonBlock height={120} radius={16} />
          </View>
        ) : isError || !data ? (
          <ErrorState
            title="Could not load this appointment"
            message="It may have been removed, or the connection dropped."
            onRetry={() => void refetch()}
          />
        ) : (
          <View className="gap-3">
            <AppCard padded={false} className="overflow-hidden">
              <DetailRow
                icon={<User size={16} color={c.brand} />}
                label="Advisor"
                value={data.advisorName}
                emphasized
              />
              <DetailRow
                icon={<CalendarDays size={16} color={c.inkMuted} />}
                label="Date"
                value={formatLongDay(dateOf(data.startTime))}
              />
              <DetailRow
                icon={<Clock size={16} color={c.inkMuted} />}
                label={minutes ? `Time · ${minutes}m` : "Time"}
                value={timeRange}
              />
              <DetailRow
                icon={<MessageSquare size={16} color={c.inkMuted} />}
                label="Format"
                value={consultationFormat(data.consultationMode)}
              />
            </AppCard>

            {access?.isMeet && !closed ? <MeetingCard appointment={data} nowMs={nowMs} /> : null}
            {data.consultationMode === "OFFLINE" && !closed ? (
              <AppCard>
                <View className="flex-row items-center gap-2">
                  <MapPin size={16} color={c.brand} />
                  <Text className="text-[13px] font-bold text-ink dark:text-ink-dark">Meeting place</Text>
                </View>
                <Text className="mt-1.5 text-[13px] text-ink dark:text-ink-dark" selectable>
                  {data.location || "Your advisor will confirm the place."}
                </Text>
              </AppCard>
            ) : null}

            {access?.isChat && access.available ? (
              <Pressable
                onPress={() =>
                  router.push({ pathname: "/(app)/consultation", params: { id: data.id } })
                }
                accessibilityRole="button"
                className="flex-row items-center justify-between rounded-2xl px-4 py-4 active:opacity-85"
                style={{ backgroundColor: c.brand }}
              >
                <View className="flex-row items-center gap-2.5">
                  <MessageSquare size={16} color={c.onBrand} />
                  <Text className="text-[13px] font-bold" style={{ color: c.onBrand }}>
                    {closed ? "View chat transcript" : "Enter consultation chat"}
                  </Text>
                </View>
                <ChevronRight size={16} color={c.onBrand} />
              </Pressable>
            ) : null}

            <NoteBlock label="Reason" content={data.reason} description="What you asked to discuss." />
            {data.decisionNote ? (
              <NoteBlock
                label="Advisor note"
                content={data.decisionNote}
                description="Left by the advisor on this booking."
              />
            ) : null}
            {data.consultationSummary ? (
              <NoteBlock
                label="Consultation summary"
                content={data.consultationSummary}
                description="The advisor's summary of the session."
                tone="brand"
              />
            ) : null}

            <SessionFeedback appointment={data} nowMs={nowMs} />

            {studentMayReschedule(data.status, data.startTime, nowMs) ? (
              <Pressable
                onPress={() => router.replace("/(app)/(tabs)/appointments")}
                accessibilityRole="button"
                accessibilityLabel="Go to the Advising tab to manage this appointment"
                className="items-center rounded-xl border py-3 active:opacity-70"
                style={{ borderColor: c.line }}
              >
                <Text className="text-[13px] font-semibold text-ink-muted dark:text-ink-muted-dark">
                  Cancel or reschedule from the Advising tab
                </Text>
              </Pressable>
            ) : null}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function DetailRow({
  icon,
  label,
  value,
  emphasized = false,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  emphasized?: boolean;
}) {
  return (
    <View className="flex-row items-center gap-3 border-b border-line px-4 py-3 last:border-b-0 dark:border-line-dark">
      <View className="h-8 w-8 items-center justify-center rounded-lg bg-raised dark:bg-raised-dark">
        {icon}
      </View>
      <View className="flex-1">
        <Text className="text-[10px] font-bold uppercase tracking-widest text-ink-faint dark:text-ink-faint-dark">
          {label}
        </Text>
        <Text
          className="mt-0.5 text-[13px] tabular-nums text-ink dark:text-ink-dark"
          style={{ fontWeight: emphasized ? "700" : "600" }}
          numberOfLines={2}
        >
          {value}
        </Text>
      </View>
    </View>
  );
}

function NoteBlock({
  label,
  content,
  description,
  tone = "neutral",
}: {
  label: string;
  content: string;
  description: string;
  tone?: "neutral" | "brand";
}) {
  const c = useThemeColors();
  return (
    <View
      className="rounded-2xl border p-4"
      style={{
        borderColor: tone === "brand" ? c.brand : c.line,
        backgroundColor: tone === "brand" ? c.brandTint : c.surface,
      }}
    >
      <Text className="text-[10px] font-bold uppercase tracking-widest text-ink-faint dark:text-ink-faint-dark">
        {label}
      </Text>
      <Text className="mt-1 text-[13px] leading-5 text-ink dark:text-ink-dark">{content}</Text>
      <Text className="mt-1.5 text-[11px] text-ink-muted dark:text-ink-muted-dark">
        {description}
      </Text>
    </View>
  );
}
