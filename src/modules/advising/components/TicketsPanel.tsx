/**
 * FE-S-5 — Advising tickets (1-on-1 threads with the advisor).
 *
 * Rendered as the "Tickets" view of the Advising tab
 * (`app/(app)/(tabs)/appointments.tsx`). Keeps the data hooks; the visual
 * blocks live next to it in this folder. An open thread takes the whole
 * screen, so the tab's header is passed in and shown only on the list.
 */

import { type ReactNode, useMemo, useState } from "react";
import { FlatList, Pressable, Text, useColorScheme, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { MessageCircle, Plus } from "lucide-react-native";

import { Sheet } from "@/components/ui";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorBlock, LoadingBlock } from "@/components/feedback";
import {
  useAdvisingRequests,
  useAdvisorAssignment,
  useCreateAdvisingRequest,
  useRequestAdvisorAssignment,
} from "@/lib/queries/advisor";
import { useMyAdvisor } from "@/lib/queries/profile";
import { ORANGE } from "../format";
import { AdvisorAssignmentCard } from "./AdvisorAssignmentCard";
import { ConversationRow } from "./ConversationRow";
import { Thread } from "./Thread";
import { NewRequestSheet } from "./NewRequestSheet";

interface TicketsPanelProps {
  /** The tab header + view switch, shown above the ticket list. */
  header: ReactNode;
  /** Ticket id from a deep link (`?conversation=<id>`), opened on arrival. */
  conversation?: string;
  /** Called when the student leaves a deep-linked thread. */
  onClearConversation?: () => void;
}

export function TicketsPanel({ header, conversation, onClearConversation }: TicketsPanelProps) {
  const { data: advisor, refetch: refetchAdvisor } = useMyAdvisor();

  const [activeId, setActiveId] = useState<string | null>(conversation ?? null);
  const [lastLink, setLastLink] = useState(conversation);
  if (conversation !== lastLink) {
    setLastLink(conversation);
    setActiveId(conversation ?? null);
  }

  const [composing, setComposing] = useState(false);
  const [subject, setSubject] = useState("");
  const [content, setContent] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const { data: conversations = [], isLoading, isError, refetch, isRefetching } = useAdvisingRequests();
  const isDark = useColorScheme() === "dark";
  const createRequest = useCreateAdvisingRequest();

  // Advisor assignment — the student may not have an advisor yet, in which
  // case the screen offers a way to ask the academic office for one.
  const {
    data: assignment,
    isError: assignmentError,
    refetch: refetchAssignment,
  } = useAdvisorAssignment();
  const requestAdvisor = useRequestAdvisorAssignment();
  const [assignmentErrorText, setAssignmentErrorText] = useState<string | null>(null);

  const hasAdvisor = !!advisor;
  const pendingRequest = !!assignment?.pendingRequestId;

  const active = useMemo(
    () => conversations.find((c) => c.id === activeId) ?? null,
    [conversations, activeId],
  );

  const onCreate = () => {
    const title = subject.trim();
    const body = content.trim();
    if (title.length < 5) {
      setFormError("The subject must be at least 5 characters.");
      return;
    }
    if (body.length < 10) {
      setFormError("Describe your question in at least 10 characters so the advisor can help faster.");
      return;
    }
    setFormError(null);
    createRequest.mutate(
      { title, description: body },
      {
        onSuccess: (created) => {
          setActiveId(created.id);
          setComposing(false);
          setSubject("");
          setContent("");
          setFormError(null);
        },
      },
    );
  };

  const onRequestAdvisor = () => {
    setAssignmentErrorText(null);
    requestAdvisor.mutate(undefined, {
      onSuccess: () => {
        // The backend answers 409 when the student already has an advisor —
        // refetch so the card settles on the real state either way.
        refetchAssignment();
        refetchAdvisor();
      },
      onError: (error) => {
        setAssignmentErrorText(
          error instanceof Error
            ? error.message
            : "Couldn't send the request. Please try again.",
        );
        refetchAssignment();
      },
    });
  };

  if (active) {
    return (
      <Thread
        request={active}
        onBack={() => {
          setActiveId(null);
          if (conversation) onClearConversation?.();
        }}
      />
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}>
      {header}

      <View className="flex-row items-center justify-between px-5 pt-4">
        <Text className="text-[15px] font-bold text-ink dark:text-ink-dark">Your tickets</Text>
        <Pressable
          onPress={() => {
            setFormError(null);
            setComposing(true);
          }}
          accessibilityRole="button"
          accessibilityLabel="Create a new advising ticket"
          className="flex-row items-center gap-1.5 rounded-xl px-3.5 py-2.5 active:opacity-80"
          style={{ backgroundColor: ORANGE }}
        >
          <Plus size={15} color="#FFFFFF" />
          <Text className="text-xs" style={{ color: "#FFFFFF", fontWeight: "700" }}>
            New ticket
          </Text>
        </Pressable>
      </View>

      {isLoading ? (
        <View className="flex-1 px-5 pt-6">
          <LoadingBlock message="Loading conversations…" />
        </View>
      ) : isError ? (
        <View className="flex-1 px-5 pt-6">
          <ErrorBlock
            title="Couldn't load conversations"
            message="Check your connection, then pull down to try again."
            onRetry={() => refetch()}
          />
        </View>
      ) : (
        <FlatList
          data={conversations}
          keyExtractor={(c) => c.id}
          contentContainerStyle={{ padding: 20, paddingTop: 12, paddingBottom: 48 }}
          ItemSeparatorComponent={() => <View className="h-3" />}
          refreshing={isRefetching}
          onRefresh={() => refetch()}
          ListHeaderComponent={
            // Chưa có cố vấn → mời sinh viên gửi yêu cầu phân công.
            hasAdvisor || assignmentError ? undefined : (
              <View className="mb-4">
                <AdvisorAssignmentCard
                  hasAdvisor={hasAdvisor}
                  pending={pendingRequest}
                  submitting={requestAdvisor.isPending}
                  error={assignmentErrorText}
                  isDark={isDark}
                  onRequest={onRequestAdvisor}
                />
              </View>
            )
          }
          ListEmptyComponent={
            hasAdvisor ? (
              <View className="pt-10">
                <EmptyState
                  muted
                  icon={<MessageCircle size={26} color="#9CA3AF" />}
                  title="No conversations yet"
                  message="When your advisor replies to your questions, the conversation will appear here."
                  actionLabel="New request"
                  onAction={() => {
                    setFormError(null);
                    setComposing(true);
                  }}
                />
              </View>
            ) : undefined
          }
          renderItem={({ item }) => (
            <ConversationRow conversation={item} onPress={() => setActiveId(item.id)} />
          )}
        />
      )}

      <Sheet
        open={composing}
        onClose={() => {
          setComposing(false);
          setFormError(null);
        }}
        maxHeightRatio={0.9}
        className="rounded-t-3xl"
      >
        <NewRequestSheet
          subject={subject}
          content={content}
          error={formError}
          isDark={isDark}
          advisorName={advisor?.fullName ?? "Your advisor"}
          pending={createRequest.isPending}
          onSubject={setSubject}
          onContent={setContent}
          onSubmit={onCreate}
        />
      </Sheet>
    </SafeAreaView>
  );
}
