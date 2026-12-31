/**
 * One appointment: when and how it happens, its chat, report and rating.
 *
 * `?id=<appointment id>`. Opened from the Advising tab and from appointment
 * notifications. The mobile version of web `ActiveSessionPane`.
 */
import { useLocalSearchParams } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ScreenHeader, goBack } from "@/components/ScreenHeader";
import { AppButton } from "@/components/ui/AppButton";
import { AppCard } from "@/components/ui/AppCard";
import { SegmentedTabs } from "@/components/ui/SegmentedTabs";
import { Text } from "@/components/ui/Text";
import { ErrorState, LoadingBlock } from "@/components/ui/states";
import { StatusBadge } from "@/components/ui/status";
import { formatLongDay } from "@/lib/date";
import { useMyAppointments } from "@/lib/queries/appointments";
import { toast } from "@/lib/toast";
import { SessionChat } from "@/modules/appointments/components/SessionChat";
import { SessionRating, SessionReport } from "@/modules/appointments/components/SessionFeedback";
import { CONSULTATION_MODE_LABEL, wallClockTime } from "@/modules/appointments/format";
import { canRate, chatWindow, feedbackOpen, meetJoinState, meetingUrl } from "@/modules/appointments/session";

export default function AppointmentScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  // Polled: the advisor confirms, adds the link or closes the session elsewhere.
  const query = useMyAppointments(15_000);
  const item = query.data?.find((a) => a.id === id);
  const [view, setView] = useState<"chat" | "details">("chat");
  const [now, setNow] = useState(() => Date.now());

  // The chat opens and closes by the clock, not by a server event.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 10_000);
    return () => clearInterval(timer);
  }, []);

  if (!item) {
    return (
      <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}>
        <ScreenHeader title="Appointment" onBack={goBack} />
        <View className="px-5 pt-4">
          {query.isLoading ? (
            <LoadingBlock rows={3} message="Loading this appointment…" />
          ) : (
            <ErrorState
              title={query.isError ? "Could not load this appointment" : "Appointment not found"}
              message={query.isError ? undefined : "It may have been removed from your history."}
              onRetry={() => void query.refetch()}
              retrying={query.isRefetching}
            />
          )}
        </View>
      </SafeAreaView>
    );
  }

  const isChat = item.consultationMode === "CHAT";
  const chat = chatWindow(item, now);
  const link = meetingUrl(item.meetingLink);
  const join = meetJoinState(item, now);

  const openLink = async () => {
    try {
      await WebBrowser.openBrowserAsync(link!);
    } catch {
      toast.error("Could not open the meeting link.");
    }
  };

  const details = (
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 48, gap: 12 }} keyboardShouldPersistTaps="handled">
      <AppCard className="gap-3">
        <View className="flex-row items-center justify-between gap-3">
          <Text className="flex-1 text-body font-semibold text-ink dark:text-ink-dark">
            {formatLongDay(item.startTime)}
          </Text>
          <StatusBadge status={item.status} />
        </View>
        <Fact label="Time" value={`${wallClockTime(item.startTime)} – ${wallClockTime(item.endTime)}`} />
        <Fact label="Format" value={CONSULTATION_MODE_LABEL[item.consultationMode ?? ""] ?? "To be confirmed"} />
        {item.consultationMode === "OFFLINE" ? (
          <Fact label="Place" value={item.location || "Your advisor will confirm the place."} />
        ) : null}
        <Fact label="Topic" value={item.reason} />
        {item.decisionNote ? <Fact label="Note" value={item.decisionNote} /> : null}
        {item.consultationMode === "MEET" ? (
          link && join.open ? (
            <AppButton label="Join Google Meet" onPress={() => void openLink()} />
          ) : (
            <Text className="text-caption text-ink-muted dark:text-ink-muted-dark">
              {join.note ?? "Your advisor has not shared the meeting link yet."}
            </Text>
          )
        ) : null}
      </AppCard>
      {feedbackOpen(item, now) ? <SessionReport appointmentId={item.id} /> : null}
      {feedbackOpen(item, now) ? <SessionRating appointmentId={item.id} canRate={canRate(item, now)} /> : null}
    </ScrollView>
  );

  return (
    <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}>
      <ScreenHeader
        title={item.advisorName || "Your advisor"}
        subtitle={`${formatLongDay(item.startTime)} · ${wallClockTime(item.startTime)} – ${wallClockTime(item.endTime)}`}
        onBack={goBack}
      />
      {isChat ? (
        <>
          <SegmentedTabs
            className="mx-5"
            value={view}
            onChange={setView}
            options={[
              { value: "chat", label: "Chat" },
              { value: "details", label: "Details" },
            ]}
          />
          {view === "chat" ? (
            <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} className="flex-1">
              <SessionChat appointmentId={item.id} open={chat.open} reason={chat.reason} />
            </KeyboardAvoidingView>
          ) : (
            details
          )}
        </>
      ) : (
        details
      )}
    </SafeAreaView>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View>
      <Text className="text-label text-ink-muted dark:text-ink-muted-dark">{label}</Text>
      <Text selectable className="mt-0.5 text-callout text-ink dark:text-ink-dark">
        {value}
      </Text>
    </View>
  );
}
