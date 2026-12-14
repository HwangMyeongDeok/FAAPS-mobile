import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ActivityIndicator, Pressable, ScrollView, Text, useColorScheme, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ScreenHeader } from "@/components/ScreenHeader";
import {
  advisorKeys,
  useAdvisingRequestDetail,
  useCancelAdvisingRequest,
} from "@/lib/queries/advisor";
import type { AdvisingMessage, AdvisingRequest } from "@/types";
import { apiErrorMessage } from "@/lib/apiError";
import { confirmAction } from "@/lib/confirm";
import { ORANGE, STATUS_LABEL, initials, isClosedTicket, timeAgo } from "../format";

interface ThreadProps {
  request: AdvisingRequest;
  onBack: () => void;
  /** Open the booking calendar with this ticket attached (`advisingRequestId`). */
  onBook?: (ticket: AdvisingRequest) => void;
  /** Show the appointment already booked from this ticket. */
  onOpenAppointments?: () => void;
}

/**
 * One ticket, laid out like the web detail: the student's question, the
 * advisor's written replies, then the booking link and the cancel action.
 *
 * Tickets are not a chat: the backend refuses student messages
 * (`POST .../messages` → 400 "Tickets do not open a chat conversation"),
 * so there is no composer. A live discussion is an appointment.
 */
export function Thread({ request, onBack, onBook, onOpenAppointments }: ThreadProps) {
  const { data: detail, isLoading, isError, refetch } = useAdvisingRequestDetail(request.id);
  const cancel = useCancelAdvisingRequest(request.id);
  const [error, setError] = useState<string | null>(null);
  const isDark = useColorScheme() === "dark";

  // The polled detail is the source of truth: the advisor can reply or close
  // the ticket while it is open on screen.
  const ticket = detail?.request ?? request;
  const replies = (detail?.messages ?? []).filter((m) => m.senderId !== ticket.studentId);
  const closed = isClosedTicket(ticket.status);
  const statusLabel = STATUS_LABEL[ticket.status] ?? ticket.status;

  // Keep the list (and the open-tickets count) in step with the thread.
  const qc = useQueryClient();
  useEffect(() => {
    if (detail && detail.request.status !== request.status) {
      void qc.invalidateQueries({ queryKey: advisorKeys.requests() });
    }
  }, [detail, request.status, qc]);

  const onCancel = async () => {
    const ok = await confirmAction(
      "Cancel this ticket?",
      "The ticket will be closed and your advisor can no longer respond to it. You can submit a new ticket at any time.",
      "Cancel ticket",
    );
    if (!ok) return;
    setError(null);
    cancel.mutate(undefined, {
      onError: (err) => setError(apiErrorMessage(err, "Could not cancel the ticket. Please try again.")),
    });
  };

  const label = "mb-1.5 text-[11px] font-bold uppercase text-ink-muted dark:text-ink-muted-dark";

  return (
    <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}>
      <ScreenHeader
        title={ticket.title}
        subtitle={`${statusLabel} · ${ticket.advisorName || "Waiting for an advisor"}`}
        onBack={onBack}
        right={
          <View
            className="h-10 w-10 items-center justify-center rounded-full"
            style={{ backgroundColor: isDark ? "#2E1C0E" : "#FFE5D4" }}
          >
            <Text className="text-sm font-bold" style={{ color: isDark ? "#FFA371" : "#B45309" }}>
              {initials(ticket.advisorName || "AD")}
            </Text>
          </View>
        }
      />

      {isLoading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={ORANGE} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 32 }}>
          {isError && !detail ? (
            <Pressable onPress={() => void refetch()} className="mb-4 active:opacity-70">
              <Text className="text-sm text-red-700 dark:text-red-300">
                Could not load this ticket. Tap to try again.
              </Text>
            </Pressable>
          ) : null}

          <Text className={label}>Your question</Text>
          <View className="mb-5 rounded-2xl border border-line bg-surface px-4 py-3 dark:border-line-dark dark:bg-surface-dark">
            <Text className="text-[14px] leading-5 text-ink dark:text-ink-dark">
              {ticket.description || "—"}
            </Text>
          </View>

          {closed && ticket.resolutionSummary ? (
            <>
              <Text className={label}>{ticket.status === "REJECTED" ? "Advisor note" : "Advisor comment"}</Text>
              <View className="mb-5 rounded-2xl border border-line bg-surface px-4 py-3 dark:border-line-dark dark:bg-surface-dark">
                <Text className="text-[14px] leading-5 text-ink dark:text-ink-dark">
                  {ticket.resolutionSummary}
                </Text>
              </View>
            </>
          ) : null}

          {replies.length > 0 ? (
            <>
              <Text className={label}>Advisor replies</Text>
              {replies.map((m) => (
                <Bubble key={m.id} message={m} studentId={ticket.studentId} />
              ))}
            </>
          ) : !closed ? (
            <View className="rounded-2xl bg-brand-tint px-4 py-3 dark:bg-brand-tint-dark">
              <Text className="text-[13px] font-semibold text-brand-ink dark:text-brand-ink-dark">
                Waiting for your advisor
              </Text>
              <Text className="mt-1 text-xs leading-4 text-brand-ink dark:text-brand-ink-dark">
                Your advisor will reply here in writing. If you need a live 1-on-1 discussion, book an
                appointment below.
              </Text>
            </View>
          ) : null}
        </ScrollView>
      )}

      {error ? (
        <View className="border-t border-line bg-red-50 px-4 py-2 dark:border-line-dark dark:bg-red-950/40">
          <Text className="text-xs text-red-700 dark:text-red-300">{error}</Text>
        </View>
      ) : null}

      {closed ? (
        <View className="border-t border-line bg-surface px-4 py-4 dark:border-line-dark dark:bg-surface-dark">
          <Text className="text-center text-xs text-ink-muted dark:text-ink-muted-dark">
            This ticket is {statusLabel.toLowerCase()}.
          </Text>
        </View>
      ) : (
        <View className="gap-1 border-t border-line bg-surface px-4 py-3 dark:border-line-dark dark:bg-surface-dark">
          {onBook || onOpenAppointments ? (
            <View className="flex-row items-center justify-between gap-3">
              <Text className="flex-1 text-xs text-ink-muted dark:text-ink-muted-dark">
                {ticket.linkedAppointmentId
                  ? "An appointment is booked for this ticket."
                  : "Need to talk it through? Book a session about this ticket."}
              </Text>
              <Pressable
                onPress={() => (ticket.linkedAppointmentId ? onOpenAppointments?.() : onBook?.(ticket))}
                accessibilityRole="button"
                hitSlop={8}
                className="active:opacity-70"
              >
                <Text className="text-xs font-bold" style={{ color: ORANGE }}>
                  {ticket.linkedAppointmentId ? "View appointment" : "Book appointment"}
                </Text>
              </Pressable>
            </View>
          ) : null}
          <Pressable
            onPress={() => void onCancel()}
            disabled={cancel.isPending}
            accessibilityRole="button"
            accessibilityLabel="Cancel this ticket"
            hitSlop={8}
            className="self-start py-1 active:opacity-70"
          >
            <Text className="text-[11px] font-semibold text-ink-faint underline dark:text-ink-faint-dark">
              {cancel.isPending ? "Cancelling…" : "Cancel ticket"}
            </Text>
          </Pressable>
        </View>
      )}
    </SafeAreaView>
  );
}

/** One chat bubble — student right/orange, advisor left/white. */
export function Bubble({
  message,
  studentId,
}: {
  message: AdvisingMessage;
  studentId: string;
}) {
  const isDark = useColorScheme() === "dark";
  const mine = message.senderId === studentId;
  return (
    <View className={`mb-2 flex-row ${mine ? "justify-end" : "justify-start"}`}>
      <View
        className="max-w-[82%] rounded-2xl px-4 py-3"
        style={
          mine
            ? { backgroundColor: ORANGE, borderBottomRightRadius: 6 }
            : {
                backgroundColor: isDark ? "#1B1815" : "#FFFFFF",
                borderBottomLeftRadius: 6,
                borderWidth: 1,
                borderColor: isDark ? "#302A24" : "#E5E7EB",
              }
        }
      >
        <Text
          className="text-[14px] leading-5"
          style={{ color: mine ? "#FFFFFF" : isDark ? "#F7F2EC" : "#1A1A1A" }}
        >
          {message.content}
        </Text>
        <Text
          className="mt-1 text-[10px]"
          style={{
            color: mine ? "rgba(255,255,255,0.78)" : isDark ? "#7D746C" : "#6B7280",
            textAlign: mine ? "right" : "left",
          }}
        >
          {timeAgo(message.createdAt)}
        </Text>
      </View>
    </View>
  );
}
