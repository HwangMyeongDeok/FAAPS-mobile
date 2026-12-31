import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Pressable, View } from "react-native";
import { Text, TextInput } from "@/components/ui/Text";
import { Sparkle, SendHorizontal, X, RotateCcw, CheckCheck } from "lucide-react-native";
import { useThemeColors } from "@/theme/colors";
import { Avatar } from "@/components/ui/avatar";
import { formatDate, formatTime, parseServerDate } from "@/lib/date";
import { apiErrorMessage, apiErrorStatus } from "@/lib/apiError";
import { sendTypingStatus } from "@/lib/api/appointment-chat";
import { useSendChatMessage, useChatStatus } from "@/lib/queries/appointment-chat";
import { useAppointmentChannel } from "../../useAppointmentChannel";
import type { AppointmentChatMessage } from "@/types/appointment-chat";
import { toast } from "@/lib/toast";
import { MarkdownMessage } from "@/modules/ai/markdown";

const GROUP_WINDOW_MS = 3 * 60_000;

function dateKey(iso: string) {
  const d = parseServerDate(iso);
  return d ? `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}` : iso;
}
function dateLabel(iso: string) {
  const d = parseServerDate(iso);
  if (!d) return "";
  const today = new Date();
  const y = new Date(); y.setDate(y.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === y.toDateString()) return "Yesterday";
  return formatDate(iso);
}
function sameGroup(a: AppointmentChatMessage | null, b: AppointmentChatMessage | null) {
  if (!a || !b) return false;
  if (a.senderRole !== b.senderRole || a.senderUserId !== b.senderUserId) return false;
  if (dateKey(a.createdAt) !== dateKey(b.createdAt)) return false;
  const ta = parseServerDate(a.createdAt)?.getTime();
  const tb = parseServerDate(b.createdAt)?.getTime();
  if (ta == null || tb == null) return true;
  return Math.abs(tb - ta) <= GROUP_WINDOW_MS;
}
function withAiHighlight(text: string, c: ReturnType<typeof useThemeColors>) {
  const parts = text.split(/(@AI\b)/gi);
  return parts.map((p, i) =>
    /^@AI$/i.test(p) ? (
      <Text key={i} style={{ backgroundColor: c.brandTint, color: c.brandInk, fontWeight: "700" }}>{p}</Text>
    ) : (
      <Text key={i}>{p}</Text>
    ),
  );
}

interface LocalMsg { key: string; content: string; error: string | null; }

export function ChatPanel({
  appointmentId,
  messages,
  loading,
  error,
  onRetry,
  readOnly,
  disabled,
  disabledReason,
  onSessionEnded,
}: {
  appointmentId: string;
  messages: AppointmentChatMessage[];
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  readOnly: boolean;
  disabled: boolean;
  disabledReason?: string | null;
  onSessionEnded?: (status?: string) => void;
}) {
  const c = useThemeColors();
  const send = useSendChatMessage(appointmentId);
  const [content, setContent] = useState("");
  const [aiTagged, setAiTagged] = useState(false);
  const [failedMsg, setFailedMsg] = useState<LocalMsg | null>(null);
  const listRef = useRef<FlatList<AppointmentChatMessage>>(null);
  const typingOn = useRef(false);
  const lastPing = useRef(0);
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sendLock = useRef(false);

  const channel = useAppointmentChannel(readOnly ? null : appointmentId, onSessionEnded);
  const connected = channel.connected;
  const statusQuery = useChatStatus(appointmentId, !readOnly && !connected);
  const typingUser = channel.typingUser ?? (!connected ? statusQuery.data?.typingUser ?? null : null);
  const streamingAi = channel.streamingAiMessage ?? (!connected ? statusQuery.data?.streamingAiMessage ?? null : null);

  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 15_000);
    return () => clearInterval(t);
  }, []);

  const lastMsg = messages[messages.length - 1];
  const awaitingAi = useMemo(() => {
    if (!lastMsg || lastMsg.senderRole === "AI") return false;
    if (!/(?:^|\s)@AI\b/i.test(lastMsg.content)) return false;
    const t = parseServerDate(lastMsg.createdAt)?.getTime();
    return t != null && nowMs - t <= 60_000;
  }, [lastMsg, nowMs]);
  const aiTyping = !streamingAi && (channel.aiTyping || (!connected && !!statusQuery.data?.aiTyping) || awaitingAi);
  const streamingAiId = streamingAi?.id ?? null;

  const typingShown = !!typingUser;
  useEffect(() => {
    if (messages.length) {
      const t = setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 50);
      return () => clearTimeout(t);
    }
  }, [messages.length, aiTyping, streamingAiId, typingShown]);

  const stopTyping = () => {
    if (idleTimer.current) { clearTimeout(idleTimer.current); idleTimer.current = null; }
    if (typingOn.current) { typingOn.current = false; void sendTypingStatus(appointmentId, false); }
  };
  useEffect(() => () => stopTyping(), [appointmentId]); // eslint-disable-line

  const pingTyping = (text: string) => {
    if (disabled || readOnly) return;
    if (!text.trim()) { stopTyping(); return; }
    const now = Date.now();
    if (!typingOn.current || now - lastPing.current >= 2000) {
      typingOn.current = true; lastPing.current = now;
      void sendTypingStatus(appointmentId, true);
    }
    if (idleTimer.current) clearTimeout(idleTimer.current);
    idleTimer.current = setTimeout(stopTyping, 2500);
  };

  const doSend = (raw: string, tagged: boolean) => {
    if (sendLock.current || disabled || readOnly) return;
    const trimmed = raw.trim();
    if (!trimmed) return;
    sendLock.current = true;
    stopTyping();
    const outgoing = tagged ? (/(?:^|\s)@AI\b/i.test(trimmed) ? trimmed : `@AI ${trimmed}`) : trimmed;
    send.mutate(outgoing, {
      onSuccess: () => { setContent(""); setAiTagged(false); setFailedMsg(null); },
      onError: (err) => {
        const status = apiErrorStatus(err);
        if (status === 429) toast.error("AI limit reached for this appointment. Try again in one hour.");
        else if (status === 409) {
          toast.error(apiErrorMessage(err, "This chat is no longer open."));
          onSessionEnded?.();
        } else {
          setFailedMsg({ key: String(Date.now()), content: outgoing, error: apiErrorMessage(err, "Couldn't send. Tap retry.") });
        }
      },
      onSettled: () => { sendLock.current = false; },
    });
  };

  const maybeTagAi = (v: string) => {
    // simple @AI suggestion: if ends with @ or @a/@ai insert tag on tap via button instead
    setContent(v);
  };

  const counterpartName = typingUser?.senderName ?? [...messages].reverse().find((m) => m.senderRole === "ADVISOR")?.senderName ?? null;
  const headerStatus = readOnly ? "Read-only archive" : typingUser ? `${typingUser.senderName ?? "Advisor"} is typing…` : aiTyping || streamingAi ? "AI is answering…" : connected ? "Online" : "Reconnecting…";

  const renderItem = ({ item, index }: { item: AppointmentChatMessage; index: number }) => {
    const prev = index > 0 ? messages[index - 1] : null;
    const next = index < messages.length - 1 ? messages[index + 1] : null;
    const showDivider = !prev || dateKey(prev.createdAt) !== dateKey(item.createdAt);
    const isSelf = item.senderRole === "STUDENT";
    const isAi = item.senderRole === "AI";
    const first = !sameGroup(prev, item);
    const last = !sameGroup(item, next);
    const label = isAi ? "AI · shared reply" : item.senderName ?? item.senderRole.toLowerCase();
    return (
      <View key={item.id}>
        {showDivider ? (
          <View className="my-2 items-center"><View className="rounded-full px-2.5 py-0.5 border border-line bg-surface dark:border-line-dark dark:bg-surface-dark"><Text className="text-[11px] text-ink-muted dark:text-ink-muted-dark">{dateLabel(item.createdAt)}</Text></View></View>
        ) : null}
        <View className={`flex-row items-end gap-2 ${isSelf ? "justify-end" : "justify-start"} ${first ? "mt-2.5" : "mt-0.5"}`}>
          {!isSelf && (last ? (isAi ? (
            <View className="h-8 w-8 items-center justify-center rounded-full" style={{ backgroundColor: c.brand }}><Sparkle size={16} color={c.onBrand} /></View>
          ) : <Avatar name={item.senderName ?? "Advisor"} src={item.senderAvatarUrl} size="sm" />) : <View className="w-8" />)}
          <View style={{
            maxWidth: "78%",
            backgroundColor: isSelf ? c.brandTint : isAi ? c.surface : c.surface,
            borderColor: isAi ? c.brand : isSelf ? c.brand : c.line,
            borderLeftWidth: isAi ? 3 : 1, borderWidth: 1,
            borderTopLeftRadius: 16, borderTopRightRadius: 16,
            borderBottomLeftRadius: isSelf ? 16 : last ? 4 : 16,
            borderBottomRightRadius: isSelf ? (last ? 4 : 16) : 16,
          }} className="px-3 py-2">
            {!isSelf && first ? (
              <Text className="text-xs font-bold mb-0.5" style={{ color: isAi ? c.brand : c.brandInk }}>{label}</Text>
            ) : null}
            {isAi ? (
              <MarkdownMessage content={item.content} />
            ) : (
              <Text className="text-[13.5px] leading-5 text-ink dark:text-ink-dark">{withAiHighlight(item.content, c)}</Text>
            )}
            <View className="flex-row items-center gap-1 justify-end mt-0.5">
              <Text className="text-[10px] tabular-nums text-ink-faint dark:text-ink-faint-dark">{formatTime(item.createdAt)}</Text>
              {isSelf ? <CheckCheck size={12} color={c.brand} /> : null}
            </View>
          </View>
        </View>
      </View>
    );
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1">
      <View className="flex-row items-center gap-2.5 border-b border-line px-4 py-2.5 bg-surface dark:border-line-dark dark:bg-surface-dark">
        <Avatar name={counterpartName ?? "Advisor"} size="md" />
        <View className="flex-1">
          <Text className="text-sm font-bold text-ink dark:text-ink-dark" numberOfLines={1}>{counterpartName ?? "Appointment chat"}</Text>
          <Text className="text-xs" style={{ color: readOnly ? c.inkMuted : c.success }}>{headerStatus}</Text>
        </View>
        {!readOnly && <View className="h-2 w-2 rounded-full" style={{ backgroundColor: connected ? c.success : c.warning }} />}
      </View>

      {loading ? (
        <View className="flex-1 items-center justify-center gap-2 py-10"><ActivityIndicator color={c.brand} /><Text className="text-xs text-ink-muted dark:text-ink-muted-dark">Loading messages…</Text></View>
      ) : error ? (
        <View className="flex-1 items-center justify-center gap-3 px-6 py-10">
          <Text className="text-center text-sm text-ink dark:text-ink-dark">Could not load the chat.</Text>
          <Pressable onPress={onRetry} className="rounded-full px-4 py-2" style={{ backgroundColor: c.brand }}><Text className="font-bold text-sm" style={{ color: c.onBrand }}>Retry</Text></Pressable>
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(m) => m.id}
          renderItem={renderItem}
          contentContainerStyle={{ padding: 14, paddingBottom: 8 }}
          ListEmptyComponent={
            <View className="items-center py-10 px-6">
              <Text className="text-sm font-semibold text-ink dark:text-ink-dark">No messages yet</Text>
              <Text className="text-center text-xs mt-1 text-ink-muted dark:text-ink-muted-dark">Mention @AI anytime to ask the shared assistant.</Text>
            </View>
          }
          ListFooterComponent={
            <>
              {typingUser ? (
                <View className="mt-2.5 flex-row items-end gap-2">
                  <Avatar name={typingUser.senderName ?? "Advisor"} src={typingUser.senderAvatarUrl} size="sm" />
                  <View className="rounded-2xl rounded-bl px-3 py-2 border border-line bg-surface dark:border-line-dark dark:bg-surface-dark"><Text className="text-xs font-semibold" style={{ color: c.brandInk }}>{typingUser.senderName ?? "Advisor"} is typing…</Text></View>
                </View>
              ) : null}
              {streamingAi ? (
                <View className="mt-2.5 flex-row items-end gap-2">
                  <View className="h-8 w-8 items-center justify-center rounded-full" style={{ backgroundColor: c.brand }}><Sparkle size={16} color={c.onBrand} /></View>
                  <View className="rounded-2xl rounded-bl px-3 py-2 border bg-surface" style={{ borderColor: c.brand, borderLeftWidth: 3, maxWidth: "78%" }}>
                    <Text className="text-xs font-bold mb-0.5" style={{ color: c.brand }}>AI · shared reply</Text>
                    <MarkdownMessage content={streamingAi.content} />
                  </View>
                </View>
              ) : aiTyping ? (
                <View className="mt-2.5 flex-row items-end gap-2">
                  <View className="h-8 w-8 items-center justify-center rounded-full" style={{ backgroundColor: c.brand }}><Sparkle size={16} color={c.onBrand} /></View>
                  <View className="rounded-2xl rounded-bl px-3 py-2 border border-line bg-surface dark:border-line-dark dark:bg-surface-dark"><Text className="text-xs font-semibold" style={{ color: c.brand }}>AI is answering…</Text></View>
                </View>
              ) : null}
              {failedMsg ? (
                <View className="mt-2.5 flex-row items-center gap-2 rounded-xl border px-3 py-2" style={{ borderColor: c.danger, backgroundColor: c.dangerTint }}>
                  <Text className="flex-1 text-xs" style={{ color: c.danger }}>{failedMsg.error} · “{failedMsg.content}”</Text>
                  <Pressable onPress={() => doSend(failedMsg.content.replace(/^@AI\s+/, ""), failedMsg.content.startsWith("@AI") || /(?:^|\s)@AI\b/i.test(failedMsg.content))} accessibilityLabel="Retry sending" className="flex-row items-center gap-1 rounded-full px-2.5 py-1.5" style={{ backgroundColor: c.danger }}>
                    <RotateCcw size={12} color="#fff" /><Text className="text-xs font-bold text-white">Retry</Text>
                  </Pressable>
                </View>
              ) : null}
            </>
          }
        />
      )}

      {readOnly ? (
        <View className="border-t border-line bg-surface px-4 py-3 dark:border-line-dark dark:bg-surface-dark"><Text className="text-center text-xs text-ink-muted dark:text-ink-muted-dark">This appointment chat is read-only.</Text></View>
      ) : (
        <View className="border-t border-line bg-surface px-3 py-2.5 dark:border-line-dark dark:bg-surface-dark">
          {disabled && disabledReason ? <Text className="text-center text-xs pb-2 text-ink-muted dark:text-ink-muted-dark">{disabledReason}</Text> : null}
          <View className="flex-row items-end gap-2">
            <View className="flex-1 flex-row flex-wrap items-center gap-1.5 rounded-2xl border border-line px-2.5 py-1.5 bg-ground dark:border-line-dark dark:bg-raised-dark" style={{ opacity: disabled ? 0.7 : 1 }}>
              {aiTagged ? (
                <Pressable onPress={() => !disabled && setAiTagged(false)} accessibilityLabel="Remove @AI tag" className="flex-row items-center gap-1 rounded-md px-1.5 py-0.5" style={{ backgroundColor: c.brandTint }}>
                  <Sparkle size={12} color={c.brandInk} /><Text className="text-xs font-bold" style={{ color: c.brandInk }}>@AI</Text><X size={12} color={c.brandInk} />
                </Pressable>
              ) : !disabled ? (
                <Pressable onPress={() => setAiTagged(true)} accessibilityLabel="Tag AI assistant" className="rounded-md px-1.5 py-0.5" style={{ backgroundColor: c.brandTint }}><Text className="text-xs font-bold" style={{ color: c.brandInk }}>@AI</Text></Pressable>
              ) : null}
              <TextInput
                value={content}
                onChangeText={(v) => { maybeTagAi(v); pingTyping(v); }}
                onBlur={stopTyping}
                editable={!disabled}
                multiline
                maxLength={4000}
                placeholder={disabled ? "Chat is currently disabled" : aiTagged ? "Ask AI Assistant…" : "Write a message…"}
                placeholderTextColor={c.inkFaint}
                className="flex-1 min-w-[120px] text-sm leading-5 text-ink dark:text-ink-dark"
                style={{ maxHeight: 112 }}
                returnKeyType="send"
                onSubmitEditing={() => doSend(content, aiTagged)}
              />
            </View>
            <Pressable
              onPress={() => doSend(content, aiTagged)}
              disabled={disabled || !content.trim() || send.isPending}
              accessibilityRole="button" accessibilityLabel="Send message"
              className="h-10 w-10 items-center justify-center rounded-full"
              style={{ backgroundColor: disabled || !content.trim() ? c.line : c.brand, opacity: send.isPending ? 0.6 : 1 }}
            >
              {send.isPending ? <ActivityIndicator size="small" color={c.onBrand} /> : <SendHorizontal size={18} color={c.onBrand} />}
            </Pressable>
          </View>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}
