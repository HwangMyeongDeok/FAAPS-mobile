/**
 * Live consultation screen (F8).
 *
 * Entered from appointment detail or the list-card quick action. It hosts the
 * chat (real-time over STOMP, REST for history/sending) or the Google Meet
 * entry, plus the student's rating and the advisor's report once available.
 *
 * The student never ends the session: only the advisor files the report, which
 * closes it (BE `ReportReadiness`). We just react to `session_ended` and go
 * read-only with the rating form unlocked.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Linking, Pressable, ScrollView, Text, View } from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Clock, Video } from "lucide-react-native";

import { ScreenHeader, goBack } from "@/components/ScreenHeader";
import { ErrorState, LoadingBlock } from "@/components/ui/states";
import { AppCard } from "@/components/ui/AppCard";
import { useMyAppointmentDetail } from "@/lib/queries/appointments";
import { useAppointmentChat } from "@/lib/queries/appointment-chat";
import { studentAttendance } from "@/modules/appointments/chatAttendance";
import { getChatWindowState, getRatingWindowState } from "@/modules/appointments/chatWindow";
import { consultationAccess } from "@/modules/appointments/sessionAccess";
import { consultationFormat } from "@/modules/appointments/status";
import { useThemeColors } from "@/theme/colors";
import { toast } from "@/lib/toast";
import { ChatPanel } from "@/modules/appointments/components/consultation/ChatPanel";
import { RatingCard } from "@/modules/appointments/components/consultation/RatingCard";
import { ReportCard } from "@/modules/appointments/components/consultation/ReportCard";

export default function ConsultationScreen() {
  const c = useThemeColors();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const appointmentId = typeof id === "string" ? id : null;
  const detail = useMyAppointmentDetail(appointmentId);
  const appointment = detail.data ?? null;

  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (appointmentId) void detail.refetch();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [appointmentId]),
  );

  const access = appointment ? consultationAccess(appointment, nowMs) : null;
  const chatState = appointment ? getChatWindowState(appointment, nowMs) : null;
  const ratingState = appointment ? getRatingWindowState(appointment, nowMs) : null;
  const chatQuery = useAppointmentChat(
    appointmentId,
    !!appointment && !!access?.isChat,
  );

  const chatMessages = chatQuery.data;
  const messages = useMemo(() => chatMessages ?? [], [chatMessages]);
  const attendance = useMemo(
    () => (appointment ? studentAttendance(messages, appointment.startTime) : { joined: false, lateMinutes: 0 }),
    [messages, appointment],
  );

  const closed = appointment
    ? ["COMPLETED", "RESOLVED", "EXPIRED", "CANCELLED"].includes(appointment.status)
    : false;

  const joinMeeting = () => {
    const link = appointment?.meetingLink;
    if (!link) {
      toast.error("No meeting link yet. Ask your advisor to add one.");
      return;
    }
    void Linking.openURL(link).catch(() => toast.error("Could not open the meeting link."));
  };

  return (
    <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}>
      <ScreenHeader
        title="Consultation"
        subtitle={appointment ? `${appointment.advisorName} · ${consultationFormat(appointment.consultationMode)}` : "Session room"}
        onBack={goBack}
      />

      {detail.isLoading ? (
        <View className="p-5"><LoadingBlock message="Loading the session…" /></View>
      ) : detail.isError || !appointment ? (
        <View className="p-5">
          <ErrorState
            title="Could not load this appointment"
            message="It may have been removed, or the connection dropped."
            onRetry={() => void detail.refetch()}
          />
        </View>
      ) : !access?.available ? (
        <ScrollView contentContainerStyle={{ padding: 20 }}>
          <AppCard>
            <Text className="text-[15px] font-bold text-ink dark:text-ink-dark">Not open yet</Text>
            <Text className="mt-1 text-[13px] leading-5 text-ink-muted dark:text-ink-muted-dark">
              {access?.reason ?? "This consultation is not available."}
            </Text>
            <Pressable
              onPress={() => router.replace("/(app)/(tabs)/appointments")}
              className="mt-3 items-center rounded-xl border py-3 active:opacity-70"
              style={{ borderColor: c.line }}
            >
              <Text className="text-[13px] font-semibold text-ink-muted dark:text-ink-muted-dark">
                Back to my appointments
              </Text>
            </Pressable>
          </AppCard>
        </ScrollView>
      ) : access.isChat ? (
        <View className="flex-1">
          {access.reason ? (
            <View className="px-4 py-2" style={{ backgroundColor: c.warningTint }}>
              <Text className="text-center text-[12px]" style={{ color: c.warning }}>{access.reason}</Text>
            </View>
          ) : null}
          {attendance.joined ? (
            <View className="flex-row items-center justify-center gap-1.5 px-4 py-1.5" style={{ backgroundColor: c.successTint }}>
              <Clock size={12} color={c.success} />
              <Text className="text-[11px] font-semibold" style={{ color: c.success }}>
                You are marked as attended{attendance.lateMinutes > 0 ? ` · joined ${attendance.lateMinutes} min late` : ""}
              </Text>
            </View>
          ) : null}
          <ChatPanel
            appointmentId={appointment.id}
            messages={messages}
            loading={chatQuery.isLoading}
            error={chatQuery.isError}
            onRetry={() => void chatQuery.refetch()}
            readOnly={!!chatState?.readOnly || access.isClosed}
            disabled={!chatState?.enabled || access.isClosed}
            disabledReason={
              access.isClosed
                ? "The advisor ended this session."
                : chatState?.reason
            }
            onSessionEnded={() => {
              void detail.refetch();
              void chatQuery.refetch();
            }}
          />
        </View>
      ) : closed ? null : (
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 48 }} className="flex-1">
          <AppCard>
            <View className="flex-row items-center gap-2">
              <Video size={16} color={c.brand} />
              <Text className="text-[10px] font-bold uppercase tracking-widest text-ink-faint dark:text-ink-faint-dark">
                Online meeting
              </Text>
            </View>
            <Text className="mt-1.5 text-[13px] text-ink dark:text-ink-dark" selectable numberOfLines={3}>
              {appointment.meetingLink ?? "Your advisor has not added a meeting link yet."}
            </Text>
            <Pressable
              onPress={joinMeeting}
              disabled={!appointment.meetingLink}
              accessibilityRole="link"
              accessibilityLabel="Join the meeting"
              className="mt-3 items-center rounded-xl py-3"
              style={{ backgroundColor: appointment.meetingLink ? c.brand : c.line }}
            >
              <Text className="text-[13px] font-bold" style={{ color: appointment.meetingLink ? c.onBrand : c.inkMuted }}>
                {appointment.meetingLink ? "Join meeting" : "No meeting link yet"}
              </Text>
            </Pressable>
          </AppCard>
        </ScrollView>
      )}

      {/* A closed meeting has no active room; rating/report stay reachable below. */}
      {closed ? <View className="flex-1" /> : null}

      {/* Feedback stays reachable below the room, whatever the session state. */}
      {appointment && ratingState ? (
        <View className="border-t border-line px-4 py-3 dark:border-line-dark" style={{ maxHeight: 320 }}>
          <ScrollView>
            <View className="gap-3">
              {access?.isClosed ? <ReportCard appointmentId={appointment.id} enabled /> : null}
              <RatingCard
                appointmentId={appointment.id}
                disabled={!ratingState.unlocked || ratingState.expired}
                disabledReason={
                  ratingState.expired
                    ? "The rating window (7 days after the session) has closed."
                    : appointment.status === "PENDING"
                      ? "Available after your advisor confirms and the session starts."
                      : "Available once the session starts."
                }
              />
            </View>
          </ScrollView>
        </View>
      ) : null}
    </SafeAreaView>
  );
}
