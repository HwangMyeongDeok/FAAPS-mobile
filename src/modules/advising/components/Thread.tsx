import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { SendHorizontal } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ScreenHeader } from "@/components/ScreenHeader";
import { ErrorState, LoadingBlock } from "@/components/ui/states";
import {
  advisorKeys,
  useAdvisingRequestDetail,
  useCancelAdvisingRequest,
  useSendAdvisingRequestMessage,
} from "@/lib/queries/advisor";
import type { AdvisingMessage, AdvisingRequest } from "@/types";
import { apiErrorMessage } from "@/lib/apiError";
import { confirmAction } from "@/lib/confirm";
import { hapticWarning } from "@/lib/haptics";
import { useThemeColors } from "@/theme/colors";
import { STATUS_LABEL, initials, isClosedTicket, timeAgo } from "../format";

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
 * advisor's written replies, a composer for open tickets, then the booking
 * link and the cancel action.
 */
export function Thread({ request, onBack, onBook, onOpenAppointments }: ThreadProps) {
  const c = useThemeColors();
  const { data: detail, isLoading, isError, refetch } = useAdvisingRequestDetail(request.id);
  const cancel = useCancelAdvisingRequest(request.id);
  const send = useSendAdvisingRequestMessage(request.id);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);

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
    hapticWarning();
    setError(null);
    cancel.mutate(undefined, {
      onError: (err) => setError(apiErrorMessage(err, "Could not cancel the ticket. Please try again.")),
    });
  };

  const onSend = () => {
    const trimmed = draft.trim();
    if (closed || !trimmed || send.isPending) return;
    setError(null);
    send.mutate(trimmed, {
      onSuccess: () => {
        setDraft("");
        void refetch();
      },
      onError: (err) => setError(apiErrorMessage(err, "Could not send your message. Please try again.")),
    });
  };

  const label = "mb-1.5 text-label text-ink-muted dark:text-ink-muted-dark";

  return (
    <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}>
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScreenHeader
          title={ticket.title}
          subtitle={`${statusLabel} · ${ticket.advisorName || "Waiting for an advisor"}`}
          onBack={onBack}
          right={
            <View className="h-10 w-10 items-center justify-center rounded-full bg-brand-tint dark:bg-brand-tint-dark">
              <Text className="text-callout font-semibold text-brand-ink dark:text-brand-ink-dark">
                {initials(ticket.advisorName || "AD")}
              </Text>
            </View>
          }
        />
        {isLoading ? (
          <View className="flex-1 px-5 pt-6">
            <LoadingBlock rows={3} message="Loading this ticket…" />
          </View>
        ) : (
          <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 32 }}>
            {isError && !detail ? (
              <View className="mb-4">
                <ErrorState
                  title="Could not load this ticket"
                  onRetry={() => void refetch()}
                  retryLabel="Try again"
                />
              </View>
            ) : null}
            <Text className={label}>Your question</Text>
            <View className="mb-5 rounded-md border border-line bg-surface px-4 py-3 dark:border-line-dark dark:bg-surface-dark">
              <Text className="text-callout text-ink dark:text-ink-dark">
                {ticket.description || "—"}
              </Text>
            </View>
            {closed && ticket.resolutionSummary ? (
              <>
                <Text className={label}>{ticket.status === "REJECTED" ? "Advisor note" : "Advisor comment"}</Text>
                <View className="mb-5 rounded-md border border-line bg-surface px-4 py-3 dark:border-line-dark dark:bg-surface-dark">
                  <Text className="text-callout text-ink dark:text-ink-dark">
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
              <View className="rounded-md bg-brand-tint px-4 py-3 dark:bg-brand-tint-dark">
                <Text className="text-callout font-semibold text-brand-ink dark:text-brand-ink-dark">
                  Waiting for your advisor
                </Text>
                <Text className="mt-1 text-caption text-brand-ink dark:text-brand-ink-dark">
                  Your advisor will reply here in writing. If you need a live 1-on-1 discussion, book an
                  appointment below.
                </Text>
              </View>
            ) : null}
          </ScrollView>
        )}
        {error ? (
          <View
            accessibilityRole="alert"
            className="border-t border-line bg-danger-tint px-4 py-2 dark:border-line-dark dark:bg-danger-tint-dark"
          >
            <Text className="text-caption text-danger dark:text-danger-dark">{error}</Text>
          </View>
        ) : null}
        {closed ? (
          <View className="border-t border-line bg-surface px-4 py-4 dark:border-line-dark dark:bg-surface-dark">
            <Text className="text-center text-caption text-ink-muted dark:text-ink-muted-dark">
              This ticket is {statusLabel.toLowerCase()}.
            </Text>
          </View>
        ) : (
          <View className="gap-1 border-t border-line bg-surface px-4 py-3 dark:border-line-dark dark:bg-surface-dark">
            <View className="flex-row items-end gap-2">
              <TextInput
                value={draft}
                onChangeText={setDraft}
                editable={!closed && !send.isPending}
                multiline
                maxLength={10000}
                placeholder={closed ? "This ticket is closed" : "Write a reply…"}
                placeholderTextColor={c.inkFaint}
                className="flex-1 rounded-xl border border-line px-3 py-2 text-callout text-ink dark:border-line-dark dark:text-ink-dark"
                style={{ backgroundColor: c.ground, maxHeight: 112 }}
                onSubmitEditing={onSend}
              />
              <Pressable
                onPress={onSend}
                disabled={closed || !draft.trim() || send.isPending}
                accessibilityRole="button"
                accessibilityLabel="Send message"
                className="h-10 w-10 items-center justify-center rounded-full active:opacity-80"
                style={{ backgroundColor: closed || !draft.trim() ? c.line : c.brand, opacity: send.isPending ? 0.6 : 1 }}
              >
                <SendHorizontal size={18} color={c.onBrand} />
              </Pressable>
            </View>
            {onBook || onOpenAppointments ? (
              <View className="flex-row items-center justify-between gap-3">
                <Text className="flex-1 text-caption text-ink-muted dark:text-ink-muted-dark">
                  {ticket.linkedAppointmentId
                    ? "An appointment is booked for this ticket."
                    : "Need to talk it through? Book a session about this ticket."}
                </Text>
                <Pressable
                  onPress={() => (ticket.linkedAppointmentId ? onOpenAppointments?.() : onBook?.(ticket))}
                  accessibilityRole="button"
                  accessibilityLabel={
                    ticket.linkedAppointmentId ? "View the appointment" : "Book an appointment"
                  }
                  hitSlop={8}
                  className="min-h-[44px] justify-center active:opacity-70"
                >
                  <Text className="text-caption font-semibold text-brand-ink dark:text-brand-ink-dark">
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
              accessibilityState={{ disabled: cancel.isPending, busy: cancel.isPending }}
              hitSlop={8}
              className="min-h-[44px] justify-center self-start active:opacity-70"
            >
              <Text className="text-label font-semibold text-ink-faint underline dark:text-ink-faint-dark">
                {cancel.isPending ? "Cancelling…" : "Cancel ticket"}
              </Text>
            </Pressable>
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/**
 * One chat bubble.
 *
 * The student's own message used to be white on #F37021 (2.93:1). It is now
 * brand orange with the dark ink label (6.16:1), matching the primary button;
 * the advisor's reply is a neutral surface with a hairline.
 */
export function Bubble({
  message,
  studentId,
}: {
  message: AdvisingMessage;
  studentId: string;
}) {
  const c = useThemeColors();
  const mine = message.senderId === studentId;
  return (
    <View className={`mb-2 flex-row ${mine ? "justify-end" : "justify-start"}`}>
      <View
        className="max-w-[82%] rounded-md px-4 py-3"
        style={
          mine
            ? { backgroundColor: c.brandFill, borderBottomRightRadius: 4 }
            : {
                backgroundColor: c.surface,
                borderBottomLeftRadius: 4,
                borderWidth: 1,
                borderColor: c.line,
              }
        }
      >
        <Text
          className="text-callout"
          style={{ color: mine ? c.onBrandFill : c.ink }}
        >
          {message.content}
        </Text>
        <Text
          className="mt-1 text-label"
          style={{
            color: mine ? c.onBrandFill : c.inkFaint,
            textAlign: mine ? "right" : "left",
          }}
        >
          {timeAgo(message.createdAt)}
        </Text>
      </View>
    </View>
  );
}
