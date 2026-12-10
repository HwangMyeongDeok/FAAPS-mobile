/**
 * FE-S-9 — AI Academic Assistant (chat), shown in the AI tab.
 *
 * Keeps the data hooks; the visual blocks live next to it in this folder.
 *
 * · No conversation is picked on arrival: the empty state invites a new
 *   chat. The menu button opens `ConversationDrawer` to start, switch or
 *   delete conversations. Sending the first message without a conversation
 *   creates one first.
 * · Assistant answers can carry cited sources, attached links and a
 *   proposal (roadmap / Draft / tasks / grades) the student can apply or
 *   dismiss.
 *
 * DESIGN:
 * - Background #FAFAFA, text #1A1A1A / #6B7280, FPT orange accent #F37021.
 * - Cards 16px radius, shadow 0 1px 3px rgba(0,0,0,0.05). Buttons 12px.
 * - User bubble orange on the right, AI bubble grey #F3F4F6 on the left.
 * - Sticky input: TextInput 24px radius, round orange 48px Send button.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  useColorScheme,
  View,
  type ScrollViewInstance,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Menu } from "lucide-react-native";
import { router } from "expo-router";

import {
  useAiConversations,
  useAiMessages,
  useCreateAiConversation,
  useDecideAiProposal,
  useDeleteAiConversation,
  useRateAiMessage,
  useSendAiMessage,
} from "@/lib/queries/ai";
import { AI_PROMPT_SUGGESTIONS } from "@/lib/api/ai";
import type { AiChatMessage } from "@/types/ai";
import { ORANGE, ORANGE_DEEP } from "../format";
import { EmptyChatState, MessageBlock, TypingIndicator } from "./chat";
import { ConversationDrawer } from "./ConversationDrawer";

const FPT_ORANGE = "#F37021";
const INK = "#1A1A1A";
const MUTED = "#6B7280";
/**
 * Stable fallback while no conversation is open. A fresh `[]` on every
 * render would never equal `syncedThread`, so the sync below would set
 * state on every render ("Too many re-renders").
 */
const NO_MESSAGES: AiChatMessage[] = [];

/** Ask before a destructive action; `Alert` buttons do not work on web. */
function confirmAction(title: string, message: string, confirmLabel: string): Promise<boolean> {
  if (Platform.OS === "web") {
    return Promise.resolve(globalThis.confirm?.(`${title}\n\n${message}`) ?? false);
  }
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: "Cancel", style: "cancel", onPress: () => resolve(false) },
      { text: confirmLabel, style: "destructive", onPress: () => resolve(true) },
    ]);
  });
}

function localMessage(
  sender: AiChatMessage["sender"],
  content: string,
  conversationId: string | null,
  extra: Partial<AiChatMessage> = {},
): AiChatMessage {
  return {
    id: `${sender === "USER" ? "local" : "err"}-${Date.now()}`,
    conversationId: conversationId ?? "",
    sender,
    content,
    questionCategory: null,
    isUnsupported: false,
    isFallback: false,
    confidenceScore: null,
    sources: [],
    wasHelpful: null,
    feedback: null,
    createdAt: new Date().toISOString(),
    ...extra,
  };
}

interface AiChatViewProps {
  /** Shows a back chevron when the chat is pushed above the tabs. */
  onBack?: () => void;
}

export function AiChatView({ onBack }: AiChatViewProps) {
  const isDark = useColorScheme() === "dark";

  const { data: conversations = [] } = useAiConversations();
  const createConversation = useCreateAiConversation();
  const deleteConversation = useDeleteAiConversation();

  const [conversationId, setConversationId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const { data: serverMessages = NO_MESSAGES, isLoading } = useAiMessages(conversationId);
  const send = useSendAiMessage();
  const rate = useRateAiMessage();
  const decide = useDecideAiProposal();
  const [decidingId, setDecidingId] = useState<string | null>(null);

  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [expandedSources, setExpandedSources] = useState<Record<string, boolean>>({});

  const scrollRef = useRef<ScrollViewInstance>(null);
  const isThinking = send.isPending;

  const [syncedThread, setSyncedThread] = useState(serverMessages);
  if (syncedThread !== serverMessages) {
    setSyncedThread(serverMessages);
    setMessages(serverMessages);
  }

  const scrollToEnd = useCallback(() => {
    requestAnimationFrame(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    });
  }, []);

  useEffect(() => {
    scrollToEnd();
  }, [messages.length, isThinking, scrollToEnd]);

  const activeTitle = useMemo(
    () => conversations.find((c) => c.id === conversationId)?.title ?? null,
    [conversations, conversationId],
  );

  const ensureConversation = useCallback(async () => {
    if (conversationId) return conversationId;
    const created = await createConversation.mutateAsync(undefined);
    setConversationId(created.id);
    return created.id;
  }, [conversationId, createConversation]);

  /** New chat from the drawer. */
  const onNewConversation = useCallback(async () => {
    try {
      const created = await createConversation.mutateAsync(undefined);
      setConversationId(created.id);
      setMessages([]);
      setDrawerOpen(false);
    } catch {
      // The mutation keeps the error; leave the drawer open so the student
      // can try again.
    }
  }, [createConversation]);

  /** Switch conversation from the drawer; the thread syncs from the query. */
  const onSelectConversation = useCallback((id: string) => {
    setConversationId(id);
    setMessages([]);
    setDrawerOpen(false);
  }, []);

  const onDeleteConversation = useCallback(
    async (id: string, title: string) => {
      const ok = await confirmAction(
        "Delete this conversation?",
        `"${title || "New conversation"}" and all its messages will be removed. This cannot be undone.`,
        "Delete",
      );
      if (!ok) return;
      deleteConversation.mutate(id, {
        onSuccess: () => {
          if (id === conversationId) {
            setConversationId(null);
            setMessages([]);
          }
        },
        onError: () => {
          if (Platform.OS !== "web") {
            Alert.alert("Could not delete", "Check your connection and try again.");
          }
        },
      });
    },
    [conversationId, deleteConversation],
  );

  const onSend = useCallback(
    async (question: string) => {
      const content = question.trim();
      if (!content || isThinking) return;

      setMessages((prev) => [...prev, localMessage("USER", content, conversationId)]);
      setDraft("");
      scrollToEnd();

      try {
        // No conversation yet → create one before sending.
        const id = await ensureConversation();
        const answer = await send.mutateAsync({ conversationId: id, content });
        setMessages((prev) => [...prev, answer.assistantMessage]);
      } catch {
        setMessages((prev) => [
          ...prev,
          localMessage(
            "ASSISTANT",
            "Your question could not be sent right now. Check your connection and try again.",
            conversationId,
            { isFallback: true },
          ),
        ]);
      }
      scrollToEnd();
    },
    [conversationId, ensureConversation, isThinking, scrollToEnd, send],
  );

  const onRate = useCallback(
    (messageId: string, wasHelpful: boolean) => {
      setMessages((prev) => prev.map((m) => (m.id === messageId ? { ...m, wasHelpful } : m)));
      rate.mutate({ messageId, wasHelpful });
    },
    [rate],
  );

  const onDecideProposal = useCallback(
    (messageId: string, proposalId: string, decision: "apply" | "dismiss") => {
      setDecidingId(proposalId);
      decide.mutate(
        { proposalId, decision },
        {
          onSuccess: (proposal) => {
            setMessages((prev) =>
              prev.map((m) => (m.id === messageId ? { ...m, proposal } : m)),
            );
          },
          onError: (error) => {
            const message =
              error instanceof Error && error.message
                ? error.message
                : "The change could not be saved. Please try again.";
            if (Platform.OS === "web") globalThis.alert?.(message);
            else Alert.alert("Could not save", message);
          },
          onSettled: () => setDecidingId(null),
        },
      );
    },
    [decide],
  );

  const toggleSources = useCallback((messageId: string) => {
    setExpandedSources((prev) => ({ ...prev, [messageId]: !prev[messageId] }));
  }, []);

  const showSuggestions = conversationId === null || messages.length === 0;

  return (
    <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}>
      {/* Header */}
      <View className="border-b border-line bg-surface px-4 pb-3 pt-2 dark:border-line-dark dark:bg-surface-dark">
        <View className="flex-row items-center gap-2">
          {onBack ? (
            <Pressable
              onPress={onBack}
              accessibilityRole="button"
              accessibilityLabel="Go back"
              hitSlop={10}
              className="-ml-1 h-10 w-10 items-center justify-center rounded-full active:opacity-70 active:scale-95"
            >
              <MaterialCommunityIcons
                name="chevron-left"
                size={26}
                color={isDark ? "#F7F2EC" : INK}
              />
            </Pressable>
          ) : null}

          {/* Menu → conversation drawer */}
          <Pressable
            onPress={() => setDrawerOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Open conversations"
            hitSlop={8}
            className="h-10 w-10 items-center justify-center rounded-full active:opacity-70 active:scale-95"
            style={{ backgroundColor: isDark ? "#2E1C0E" : "#FFF1E7" }}
          >
            <Menu size={20} color={isDark ? "#FFA371" : ORANGE_DEEP} />
          </Pressable>

          <View
            className="h-9 w-9 items-center justify-center rounded-full"
            style={{ backgroundColor: FPT_ORANGE }}
          >
            <MaterialCommunityIcons name="school-outline" size={19} color="#FFFFFF" />
          </View>

          <View className="flex-1">
            <Text
              accessibilityRole="header"
              className="text-[17px] font-bold text-ink dark:text-ink-dark"
              numberOfLines={1}
            >
              AI Academic Assistant
            </Text>
            <Text className="text-[11px] text-ink-muted dark:text-ink-muted-dark" numberOfLines={1}>
              {activeTitle ?? "Grounded in your curriculum · with citations"}
            </Text>
          </View>

          {conversationId ? (
            <Pressable
              onPress={() => void onNewConversation()}
              disabled={createConversation.isPending}
              accessibilityRole="button"
              accessibilityLabel="Start a new conversation"
              hitSlop={8}
              className="h-10 w-10 items-center justify-center rounded-full active:opacity-70 active:scale-95"
              style={{ backgroundColor: isDark ? "#2E1C0E" : "#FFF1E7" }}
            >
              <MaterialCommunityIcons
                name="square-edit-outline"
                size={19}
                color={isDark ? "#FFA371" : ORANGE_DEEP}
              />
            </Pressable>
          ) : null}

          <Pressable
            onPress={() => router.push("/(app)/ai-roadmap")}
            accessibilityRole="button"
            accessibilityLabel="View the AI study roadmap"
            hitSlop={8}
            className="h-10 w-10 items-center justify-center rounded-full active:opacity-70 active:scale-95"
            style={{ backgroundColor: isDark ? "#2E1C0E" : "#FFF1E7" }}
          >
            <MaterialCommunityIcons
              name="map-marker-path"
              size={20}
              color={isDark ? "#FFA371" : ORANGE_DEEP}
            />
          </Pressable>
        </View>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1">
        <ScrollView
          ref={scrollRef}
          className="flex-1"
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 20 }}
        >
          {isLoading && messages.length === 0 && conversationId !== null ? (
            <View className="gap-4 pt-2">
              {[0, 1, 2].map((i) => (
                <View
                  key={i}
                  className="flex-row gap-2.5"
                  style={{ alignSelf: i % 2 === 0 ? "flex-start" : "flex-end" }}
                >
                  <View
                    className="h-16 rounded-2xl bg-raised dark:bg-raised-dark"
                    style={{ width: i % 2 === 0 ? "72%" : "48%" }}
                  />
                </View>
              ))}
            </View>
          ) : messages.length === 0 ? (
            <EmptyChatState />
          ) : (
            messages.map((message) => (
              <MessageBlock
                key={message.id}
                message={message}
                isDark={isDark}
                sourcesOpen={expandedSources[message.id] ?? false}
                onToggleSources={() => toggleSources(message.id)}
                onRate={onRate}
                decidingProposalId={decidingId}
                onDecideProposal={onDecideProposal}
              />
            ))
          )}

          {isThinking ? <TypingIndicator isDark={isDark} /> : null}

          {showSuggestions && !isThinking ? (
            <View className="mt-5">
              <Text className="text-[13px] font-bold text-ink dark:text-ink-dark">You can ask</Text>
              <View className="mt-2.5 gap-2">
                {AI_PROMPT_SUGGESTIONS.map((s) => (
                  <Pressable
                    key={s.id}
                    onPress={() => onSend(s.prompt)}
                    accessibilityRole="button"
                    accessibilityLabel={s.label}
                    className="flex-row items-center gap-2.5 border border-line bg-surface px-4 py-3.5 active:opacity-70 active:scale-[0.99] dark:border-line-dark dark:bg-surface-dark"
                    style={{
                      borderRadius: 16,
                      shadowColor: "#000",
                      shadowOffset: { width: 0, height: 1 },
                      shadowOpacity: 0.05,
                      shadowRadius: 3,
                      elevation: 1,
                    }}
                  >
                    <MaterialCommunityIcons
                      name="arrow-top-left"
                      size={16}
                      color={isDark ? "#FFA371" : ORANGE}
                    />
                    <Text className="flex-1 text-[14px] font-semibold text-ink dark:text-ink-dark">
                      {s.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}

          {messages.length > 0 ? (
            <Text className="mt-6 text-center text-[11px] leading-4 text-ink-faint dark:text-ink-faint-dark">
              AI can make mistakes. Check the cited sources before you register for courses.
            </Text>
          ) : null}
        </ScrollView>

        {/* Input — sticky at the bottom */}
        <View
          className="border-t border-line bg-surface px-4 pb-3 pt-3 dark:border-line-dark dark:bg-surface-dark"
          style={{
            shadowColor: "#000",
            shadowOffset: { width: 0, height: -1 },
            shadowOpacity: 0.05,
            shadowRadius: 3,
            elevation: 2,
          }}
        >
          <View className="flex-row items-end gap-2">
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder="Ask about your study programme…"
              placeholderTextColor={isDark ? "#7D746C" : MUTED}
              multiline
              editable={!isThinking}
              returnKeyType="send"
              onSubmitEditing={() => onSend(draft)}
              accessibilityLabel="Type a question for the AI assistant"
              className="max-h-[120px] flex-1 px-4 py-3 text-[14px] leading-5 text-ink dark:text-ink-dark"
              style={{
                borderRadius: 24,
                borderWidth: 1,
                borderColor: isDark ? "#302A24" : "#E5E0D8",
                backgroundColor: isDark ? "#121212" : "#FAFAFA",
                minHeight: 48,
              }}
            />
            <Pressable
              onPress={() => onSend(draft)}
              disabled={!draft.trim() || isThinking}
              accessibilityRole="button"
              accessibilityLabel="Send question"
              className="items-center justify-center active:opacity-80 active:scale-95"
              style={{
                width: 48,
                height: 48,
                borderRadius: 24,
                backgroundColor: draft.trim() ? FPT_ORANGE : isDark ? "#302A24" : "#E4DCD3",
                shadowColor: "#000",
                shadowOffset: { width: 0, height: 1 },
                shadowOpacity: 0.05,
                shadowRadius: 3,
                elevation: 1,
              }}
            >
              {isThinking ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <MaterialCommunityIcons name="send" size={20} color="#FFFFFF" />
              )}
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>

      {/* Conversation drawer */}
      <ConversationDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        conversations={conversations}
        activeId={conversationId}
        creating={createConversation.isPending}
        deletingId={deleteConversation.isPending ? deleteConversation.variables ?? null : null}
        onNew={onNewConversation}
        onSelect={onSelectConversation}
        onDelete={(c) => void onDeleteConversation(c.id, c.title)}
      />
    </SafeAreaView>
  );
}
