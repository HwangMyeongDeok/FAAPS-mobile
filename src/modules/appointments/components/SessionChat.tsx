/**
 * The live chat of a CHAT appointment, shared with the advisor and @AI.
 *
 * Mobile polls instead of holding the web's STOMP socket: the backend serves
 * the same state over REST, and polling stops with the app in the background
 * (`useAppFocusManager`). The first message is what marks the student present.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SendHorizontal, Sparkles } from "lucide-react-native";
import { useRef, useState, type ComponentRef } from "react";
import { Platform, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text, TextInput } from "@/components/ui/Text";
import { ErrorState, LoadingBlock } from "@/components/ui/states";
import {
  getAppointmentChatStatus,
  getAppointmentMessages,
  sendAppointmentMessage,
  type AppointmentChatMessage,
} from "@/lib/api/appointments";
import { apiErrorMessage } from "@/lib/apiError";
import { formatTime } from "@/lib/date";
import { appointmentKeys } from "@/lib/queries/appointments";
import { MarkdownMessage } from "@/modules/ai/markdown";
import { useThemeColors } from "@/theme/colors";

const POLL_MS = 2500;
const MAX_LENGTH = 4000;

export function SessionChat({
  appointmentId,
  open,
  reason,
}: {
  appointmentId: string;
  open: boolean;
  /** Why the chat takes no messages right now. */
  reason: string | null;
}) {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);

  const messagesKey = appointmentKeys.messages(appointmentId);
  const messages = useQuery({
    queryKey: messagesKey,
    queryFn: () => getAppointmentMessages(appointmentId),
    staleTime: 0,
    refetchInterval: open ? POLL_MS : false,
  });
  const live = useQuery({
    queryKey: [...messagesKey, "status"],
    queryFn: () => getAppointmentChatStatus(appointmentId),
    enabled: open,
    staleTime: 0,
    refetchInterval: POLL_MS,
  }).data;

  const send = useMutation({
    mutationFn: (content: string) => sendAppointmentMessage(appointmentId, content),
    onSuccess: (sent) => {
      qc.setQueryData<AppointmentChatMessage[]>(messagesKey, (old = []) =>
        old.some((m) => m.id === sent.id) ? old : [...old, sent],
      );
      setText("");
      setError(null);
    },
    onError: (e) => setError(apiErrorMessage(e, "Could not send your message. Please try again.")),
  });

  const content = text.trim();
  const canSend = open && !!content && !send.isPending;
  const submit = () => {
    if (canSend) send.mutate(content);
  };

  const rows = messages.data ?? [];
  const streaming = open ? live?.streamingAiMessage : null;
  const activity =
    open && live?.typingUser
      ? `${live.typingUser.senderName ?? "Your advisor"} is typing…`
      : open && live?.aiTyping && !streaming
        ? "AI is answering…"
        : null;

  return (
    <View className="flex-1">
      <ScrollView
        ref={list}
        className="flex-1"
        contentContainerStyle={{ padding: 20, gap: 8 }}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })}
      >
        {messages.isLoading ? (
          <LoadingBlock message="Loading messages…" />
        ) : messages.isError && rows.length === 0 ? (
          <ErrorState title="Could not load the chat" onRetry={() => void messages.refetch()} />
        ) : rows.length === 0 ? (
          <Text className="py-6 text-center text-caption text-ink-muted dark:text-ink-muted-dark">
            {open
              ? "No messages yet. Say hello so your advisor knows you are here, or write @AI to ask the shared assistant."
              : "No messages in this session."}
          </Text>
        ) : (
          rows.map((m) => <MessageBubble key={m.id} role={m.senderRole} name={m.senderName} content={m.content} time={m.createdAt} />)
        )}
        {streaming ? <MessageBubble role="AI" name={null} content={streaming.content} /> : null}
        {activity ? (
          <Text accessibilityLiveRegion="polite" className="text-caption text-ink-muted dark:text-ink-muted-dark">
            {activity}
          </Text>
        ) : null}
      </ScrollView>

      <View
        className="border-t border-line bg-surface px-4 pt-3 dark:border-line-dark dark:bg-surface-dark"
        style={{ paddingBottom: Math.max(insets.bottom, 12) }}
      >
        {error ? (
          <Text accessibilityRole="alert" className="mb-2 text-caption" style={{ color: c.danger }}>
            {error}
          </Text>
        ) : null}
        {open ? (
          <View className="flex-row items-end gap-2">
            <Pressable
              onPress={() => setText((t) => (/@AI\b/i.test(t) ? t : `@AI ${t}`))}
              accessibilityRole="button"
              accessibilityLabel="Ask the AI assistant"
              className="h-11 w-11 items-center justify-center rounded-full border border-line active:opacity-70 dark:border-line-dark"
            >
              <Sparkles size={18} color={c.brandInk} />
            </Pressable>
            <TextInput
              value={text}
              onChangeText={setText}
              onKeyPress={(e) => {
                // A browser has a real Enter key; Shift+Enter keeps the newline.
                const key = e.nativeEvent as { key: string; shiftKey?: boolean; isComposing?: boolean };
                if (Platform.OS === "web" && key.key === "Enter" && !key.shiftKey && !key.isComposing) {
                  e.preventDefault();
                  submit();
                }
              }}
              placeholder="Write a message…"
              placeholderTextColor={c.inkMuted}
              accessibilityLabel="Message"
              maxLength={MAX_LENGTH}
              multiline
              // One line to start with: a browser textarea opens with two.
              rows={1}
              className="max-h-28 min-h-[44px] flex-1 rounded-md border border-line bg-ground px-3 py-2.5 text-callout text-ink dark:border-line-dark dark:bg-ground-dark dark:text-ink-dark"
            />
            <Pressable
              onPress={submit}
              disabled={!canSend}
              accessibilityRole="button"
              accessibilityLabel="Send message"
              accessibilityState={{ disabled: !canSend, busy: send.isPending }}
              className="h-11 w-11 items-center justify-center rounded-full active:opacity-80"
              style={{ backgroundColor: c.brandFill, opacity: canSend ? 1 : 0.5 }}
            >
              <SendHorizontal size={18} color={c.onBrandFill} />
            </Pressable>
          </View>
        ) : (
          <Text className="text-center text-caption text-ink-muted dark:text-ink-muted-dark">{reason}</Text>
        )}
      </View>
    </View>
  );
}

function MessageBubble({
  role,
  name,
  content,
  time,
}: {
  role: AppointmentChatMessage["senderRole"];
  name: string | null;
  content: string;
  time?: string;
}) {
  const c = useThemeColors();
  const mine = role === "STUDENT";
  return (
    <View
      className={`max-w-[85%] rounded-md px-4 py-3 ${mine ? "self-end" : "self-start"}`}
      style={
        mine
          ? { backgroundColor: c.brandFill, borderBottomRightRadius: 4 }
          : { backgroundColor: c.surface, borderBottomLeftRadius: 4, borderWidth: 1, borderColor: role === "AI" ? c.brand : c.line }
      }
    >
      {mine ? null : (
        <Text className="mb-1 text-label text-brand-ink dark:text-brand-ink-dark">
          {role === "AI" ? "AI · shared reply" : name ?? "Advisor"}
        </Text>
      )}
      {role === "AI" ? (
        <MarkdownMessage content={content} />
      ) : (
        <Text selectable className="text-callout" style={{ color: mine ? c.onBrandFill : c.ink }}>
          {content}
        </Text>
      )}
      {time ? (
        <Text className="mt-1 text-label" style={{ color: mine ? c.onBrandFill : c.inkMuted, textAlign: mine ? "right" : "left" }}>
          {formatTime(time)}
        </Text>
      ) : null}
    </View>
  );
}
