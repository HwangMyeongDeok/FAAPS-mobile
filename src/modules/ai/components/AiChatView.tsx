/**
 * FE-S-9 — AI Academic Assistant (chat), shown in the AI tab.
 *
 * The thread is always derived from the React Query cache plus the in-flight
 * mutation; nothing is copied into local state. (The old version synced the
 * server list into `useState` during render, which re-rendered forever when
 * the two arrays differed by identity.)
 *
 * · No conversation exists until the first message: the empty state invites
 *   a question, and sending one creates the conversation first.
 * · The answer is streamed into view; if the app is backgrounded mid-answer
 *   the thread is refetched when it returns, so a reply the server saved is
 *   never lost.
 * · Assistant answers can carry cited sources, attached links and a
 *   proposal (roadmap / Draft / tasks / grades) to apply or dismiss.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState, FlatList, KeyboardAvoidingView, Platform, Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { SafeAreaView } from "react-native-safe-area-context";
import { useQueryClient } from "@tanstack/react-query";
import { Map, Menu, SquarePen, ChevronLeft } from "lucide-react-native";
import { router, type Href } from "expo-router";

import { toast } from "@/lib/toast";
import {
  aiKeys,
  useAiConversations,
  useAiMessages,
  useCreateAiConversation,
  useDecideAiProposal,
  useDeleteAiConversation,
  useRateAiMessage,
  useSendAiMessage,
  type SendAiMessageVariables,
} from "@/lib/queries/ai";
import { useMyProfile, useMyProgress } from "@/lib/queries/profile";
import type { AiChatMessage } from "@/types/ai";
import { confirmAction } from "@/lib/confirm";
import { ErrorState } from "@/components/ui/states";
import { useThemeColors } from "@/theme/colors";
import { ChatComposer, type PickedAttachment } from "./ChatComposer";
import {
  MessageBlock,
  PendingUserBubble,
  StreamingBubble,
  TypingIndicator,
  WelcomeState,
  type StudentContextSummary,
} from "./chat";
import { ConversationDrawer } from "./ConversationDrawer";

/** What web sends as `pageLabel(pathname)`; the assistant uses it for context. */
const CURRENT_PAGE = "AI Assistant (/(app)/(tabs)/ai)";

export function AiChatView({ onBack }: { onBack?: () => void }) {
  const c = useThemeColors();
  const qc = useQueryClient();

  const { data: allConversations = [] } = useAiConversations();
  const createConversation = useCreateAiConversation();
  const deleteConversation = useDeleteAiConversation();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  /** The student pressed "New chat": do not jump back to the latest one. */
  const [draftingNew, setDraftingNew] = useState(false);
  const [draft, setDraft] = useState("");
  const [expandedSources, setExpandedSources] = useState<Record<string, boolean>>({});
  const [decidingId, setDecidingId] = useState<string | null>(null);

  // A chat without messages (left over from before chats were created lazily)
  // is not history. The open one stays so its title is still shown.
  const conversations = useMemo(
    () => allConversations.filter((conv) => conv.messageCount > 0 || conv.id === selectedId),
    [allConversations, selectedId],
  );

  /**
   * The chat on screen, derived rather than stored: opening the assistant
   * shows the most recent chat, and "New chat" clears it until the first
   * message creates a real conversation.
   */
  const conversationId = selectedId ?? (draftingNew ? null : (conversations[0]?.id ?? null));

  const messagesQuery = useAiMessages(conversationId);
  const messages = useMemo(() => messagesQuery.data ?? [], [messagesQuery.data]);
  const send = useSendAiMessage(conversationId);
  const rate = useRateAiMessage(conversationId);
  const decide = useDecideAiProposal(conversationId ?? "");
  const profileQuery = useMyProfile();
  const progressQuery = useMyProgress();

  const listRef = useRef<FlatList<AiChatMessage>>(null);
  const sending = send.isPending;

  const activeTitle = useMemo(
    () => allConversations.find((conv) => conv.id === conversationId)?.title ?? null,
    [allConversations, conversationId],
  );

  const scrollToEnd = useCallback((animated: boolean) => {
    requestAnimationFrame(() => listRef.current?.scrollToEnd({ animated }));
  }, []);

  useEffect(() => {
    scrollToEnd(true);
  }, [messages.length, conversationId, sending, scrollToEnd]);

  // Keep the answer in view while it is being written (no animation, so the
  // text does not jitter on every token).
  useEffect(() => {
    if (send.streamText) scrollToEnd(false);
  }, [send.streamText, scrollToEnd]);

  // Backgrounded mid-answer: the stream may die while JS is paused, but the
  // reply can already be saved server-side. Refetch when the app returns.
  const interrupted = useRef(false);
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        if (interrupted.current) {
          interrupted.current = false;
          if (conversationId) {
            void qc.invalidateQueries({ queryKey: aiKeys.messages(conversationId) });
            void qc.invalidateQueries({ queryKey: aiKeys.conversations() });
          }
        }
        return;
      }
      if (sending) interrupted.current = true;
    });
    return () => subscription.remove();
  }, [conversationId, qc, sending]);

  const startNewChat = useCallback(() => {
    setDraft("");
    setSelectedId(null);
    setDraftingNew(true);
    setDrawerOpen(false);
  }, []);

  const selectConversation = useCallback((id: string) => {
    setSelectedId(id);
    setDraftingNew(false);
    setDrawerOpen(false);
  }, []);

  const dispatchMessage = useCallback(
    async (text: string, attachment: PickedAttachment | null = null) => {
      const content = text.trim();
      if ((!content && !attachment) || sending || createConversation.isPending) return;
      setDraft("");

      let targetId = conversationId;
      if (!targetId) {
        try {
          const created = await createConversation.mutateAsync(undefined);
          targetId = created.id;
          setSelectedId(targetId);
        } catch {
          // The mutation already reported the failure; keep the draft.
          setDraft(content);
          return;
        }
      }

      const variables: SendAiMessageVariables = {
        conversationId: targetId,
        content,
        currentPage: CURRENT_PAGE,
        attachment,
      };
      send.mutate(variables, {
        // Give the text back when sending fails, so it need not be typed again.
        onError: () => setDraft((current) => current || content),
      });
    },
    [conversationId, createConversation, send, sending],
  );

  const retryQuestion = useCallback(
    (question: string) => {
      if (sending) return;
      void dispatchMessage(question);
    },
    [dispatchMessage, sending],
  );

  const onRate = useCallback(
    (messageId: string, wasHelpful: boolean) => {
      rate.mutate({ messageId, wasHelpful });
    },
    [rate],
  );

  const onDecideProposal = useCallback(
    (_messageId: string, proposalId: string, decision: "apply" | "dismiss") => {
      setDecidingId(proposalId);
      decide.mutate({ id: proposalId, decision }, { onSettled: () => setDecidingId(null) });
    },
    [decide],
  );

  const toggleSources = useCallback((messageId: string) => {
    setExpandedSources((prev) => ({ ...prev, [messageId]: !prev[messageId] }));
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
          // The list dropped it already; clearing the selection falls back to
          // the next most recent chat (or the empty state when none is left).
          if (id === conversationId) {
            setSelectedId(null);
            setDraftingNew(false);
          }
        },
      });
    },
    [conversationId, deleteConversation],
  );

  const creditsEarned = progressQuery.data?.earnedCredits ?? profileQuery.data?.totalCreditsEarned ?? null;
  const gpa = profileQuery.data?.currentGpa ?? null;
  const studentContext: StudentContextSummary = {
    hasCurriculum: !!(profileQuery.data?.majorCode || profileQuery.data?.curriculumVersionId),
    hasTranscript: (creditsEarned ?? 0) > 0 || (gpa != null && gpa > 0),
    isLoading: profileQuery.isLoading,
  };

  const pending = sending ? send.variables : undefined;
  const showWelcome =
    !pending &&
    (!conversationId ||
      (!messagesQuery.isLoading && !messagesQuery.isError && messages.length === 0));
  const showSkeleton = messagesQuery.isLoading && conversationId !== null && !pending;

  const renderMessage = useCallback(
    ({ item: message, index }: { item: AiChatMessage; index: number }) => {
      const question =
        message.isFallback && index > 0 && messages[index - 1].sender === "USER"
          ? messages[index - 1]
          : null;
      const canRetry = !!question && index === messages.length - 1 && !sending;
      return (
        <MessageBlock
          message={message}
          sourcesOpen={expandedSources[message.id] ?? false}
          onToggleSources={() => toggleSources(message.id)}
          onRate={onRate}
          ratingDisabled={rate.isPending && rate.variables?.messageId === message.id}
          decidingProposalId={decidingId}
          onDecideProposal={onDecideProposal}
          onRetry={canRetry ? () => retryQuestion(question.content) : undefined}
          retryDisabled={sending}
        />
      );
    },
    [
      messages,
      sending,
      expandedSources,
      toggleSources,
      onRate,
      rate.isPending,
      rate.variables?.messageId,
      decidingId,
      onDecideProposal,
      retryQuestion,
    ],
  );

  return (
    <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}>
      {/* Header */}
      <View className="border-b border-line bg-surface px-4 pb-3 pt-2 dark:border-line-dark dark:bg-surface-dark">
        <View className="flex-row items-center gap-1">
          {onBack ? (
            <Pressable
              onPress={onBack}
              accessibilityRole="button"
              accessibilityLabel="Go back"
              hitSlop={10}
              className="-ml-1 h-11 w-11 items-center justify-center rounded-full active:opacity-70"
            >
              <ChevronLeft size={24} color={c.ink} />
            </Pressable>
          ) : null}

          <Pressable
            onPress={() => setDrawerOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Open conversations"
            hitSlop={8}
            className="h-11 w-11 items-center justify-center rounded-full active:opacity-70"
          >
            <Menu size={20} color={c.ink} />
          </Pressable>

          <View className="flex-1">
            <Text accessibilityRole="header" className="text-[17px] font-bold text-ink dark:text-ink-dark" numberOfLines={1}>
              AI Academic Assistant
            </Text>
            <Text className="text-label text-ink-muted dark:text-ink-muted-dark" numberOfLines={1}>
              {activeTitle ?? "Grounded in your curriculum · with citations"}
            </Text>
          </View>

          <Pressable
            onPress={startNewChat}
            accessibilityRole="button"
            accessibilityLabel="Start a new conversation"
            hitSlop={8}
            className="h-11 w-11 items-center justify-center rounded-full active:opacity-70"
          >
            <SquarePen size={19} color={c.ink} />
          </Pressable>

          <Pressable
            onPress={() => router.push("/(app)/ai-roadmap" as Href)}
            accessibilityRole="button"
            accessibilityLabel="View the AI study roadmap"
            hitSlop={8}
            className="h-11 w-11 items-center justify-center rounded-full active:opacity-70"
          >
            <Map size={20} color={c.ink} />
          </Pressable>
        </View>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={0}
        className="flex-1"
      >
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(message) => message.id}
          renderItem={renderMessage}
          className="flex-1"
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
          onContentSizeChange={() => scrollToEnd(false)}
          contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 20, flexGrow: 1 }}
          ListHeaderComponent={
            showSkeleton ? (
              <View className="gap-4 pt-2">
                {[0, 1, 2].map((i) => (
                  <View
                    key={i}
                    className="h-16 rounded-lg bg-raised dark:bg-raised-dark"
                    style={{ width: i % 2 === 0 ? "72%" : "48%", alignSelf: i % 2 === 0 ? "flex-start" : "flex-end" }}
                  />
                ))}
              </View>
            ) : undefined
          }
          ListEmptyComponent={
            showSkeleton ? undefined : messagesQuery.isError && conversationId ? (
              <ErrorState
                title="Unable to load messages"
                onRetry={() => void messagesQuery.refetch()}
                retrying={messagesQuery.isFetching}
              />
            ) : showWelcome ? (
              <WelcomeState
                userName={profileQuery.data?.fullName ?? null}
                studentContext={studentContext}
                disabled={sending}
                onSelectPrompt={(prompt) => void dispatchMessage(prompt)}
              />
            ) : undefined
          }
          ListFooterComponent={
            <View>
              {/* The message being sent, then the answer as it is written. */}
              {pending ? (
                <>
                  <PendingUserBubble content={pending.content} fileName={pending.attachment?.name} />
                  {send.streamText ? <StreamingBubble text={send.streamText} /> : <TypingIndicator />}
                </>
              ) : null}

              {messages.length > 0 ? (
                <Text className="mt-6 text-center text-label leading-4 text-ink-faint dark:text-ink-faint-dark">
                  AI can make mistakes. Check the cited sources before you register for courses.
                </Text>
              ) : null}
            </View>
          }
        />

        <ChatComposer
          value={draft}
          onChangeText={setDraft}
          onSend={(content, attachment) => void dispatchMessage(content, attachment)}
          sending={sending || createConversation.isPending}
          onError={(message) => toast.error(message)}
        />
      </KeyboardAvoidingView>

      <ConversationDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        conversations={conversations}
        activeId={conversationId}
        creating={false}
        deletingId={deleteConversation.isPending ? (deleteConversation.variables ?? null) : null}
        onNew={startNewChat}
        onSelect={selectConversation}
        onDelete={(conv) => onDeleteConversation(conv.id, conv.title)}
      />
    </SafeAreaView>
  );
}
