/**
 * FE-S-5 — Advising tickets (1-on-1 threads with the advisor).
 *
 * Rendered as the "Tickets" view of the Advising tab
 * (`app/(app)/(tabs)/appointments.tsx`). Keeps the data hooks; the visual
 * blocks live next to it in this folder. An open thread takes the whole
 * screen, so the tab's header is passed in and shown only on the list.
 */

import { type ReactNode, useCallback, useMemo, useState } from "react";
import { FlatList, Pressable, ScrollView, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { useThemeScheme } from "@/stores/theme";
import { useFocusEffect } from "expo-router";
import { MessageCircle, Plus } from "lucide-react-native";

import { Sheet } from "@/components/ui";
import { EmptyState, ErrorState, LoadingBlock } from "@/components/ui/states";
import {
  useAdvisingRequests,
  useAdvisorAssignment,
  useCreateAdvisingRequest,
  useRequestAdvisorAssignment,
} from "@/lib/queries/advisor";
import { useMyAdvisor } from "@/lib/queries/profile";
import { FilterChip } from "@/modules/notifications/components/FilterChip";
import type { AdvisingRequest } from "@/types";
import { matchesTicketFilter, type TicketFilter } from "../format";
import { useThemeColors } from "@/theme/colors";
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
  /** Book an appointment attached to this ticket. */
  onBook?: (ticket: AdvisingRequest) => void;
  /** Show the Appointments view. */
  onOpenAppointments?: () => void;
}

const FILTERS: { value: TicketFilter; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "PENDING", label: "Pending" },
  { value: "IN_PROGRESS", label: "In progress" },
  { value: "CLOSED", label: "Closed" },
];

export function TicketsPanel({
  header,
  conversation,
  onClearConversation,
  onBook,
  onOpenAppointments,
}: TicketsPanelProps) {
  const { data: advisor, refetch: refetchAdvisor } = useMyAdvisor();
  const c = useThemeColors();

  const [activeId, setActiveId] = useState<string | null>(conversation ?? null);
  const [lastLink, setLastLink] = useState(conversation);
  if (conversation !== lastLink) {
    setLastLink(conversation);
    setActiveId(conversation ?? null);
  }

  const [composing, setComposing] = useState(false);
  const [justCreated, setJustCreated] = useState<AdvisingRequest | null>(null);
  const [subject, setSubject] = useState("");
  const [content, setContent] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const { data: conversations = [], isLoading, isError, refetch, isRefetching } = useAdvisingRequests();
  const [filter, setFilter] = useState<TicketFilter>("ALL");
  const visible = useMemo(
    () => conversations.filter((c) => matchesTicketFilter(c.status, filter)),
    [conversations, filter],
  );

  // A reply or a status change made on web shows up when the tab comes back.
  useFocusEffect(
    useCallback(() => {
      void refetch();
    }, [refetch]),
  );
  const isDark = useThemeScheme() === "dark";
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

  const listed = useMemo(
    () => conversations.find((c) => c.id === activeId) ?? null,
    [conversations, activeId],
  );
  // A ticket created a moment ago may not be in the list yet: open it anyway
  // with a placeholder, the thread loads the real ticket by id.
  const active =
    listed ??
    (activeId && !isLoading && justCreated?.id === activeId ? justCreated : null);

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
          setJustCreated({
            id: created.id,
            studentId: "",
            studentName: "",
            advisorId: created.advisorId ?? "",
            advisorName: advisor?.fullName ?? "",
            title,
            description: body,
            requestType: "ACADEMIC_GUIDANCE",
            status: created.status ?? "PENDING",
            resolutionSummary: null,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          });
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
        onBook={onBook}
        onOpenAppointments={onOpenAppointments}
        onBack={() => {
          setActiveId(null);
          // The thread may have seen a reply or a status change.
          void refetch();
          if (conversation) onClearConversation?.();
        }}
      />
    );
  }

  return (
    <View className="flex-1 bg-ground dark:bg-ground-dark">
      {header}

      <View className="flex-row items-center justify-between px-5 pt-4">
        <Text accessibilityRole="header" className="text-headline text-ink dark:text-ink-dark">
          Your tickets
        </Text>
        <Pressable
          onPress={() => {
            setFormError(null);
            setComposing(true);
          }}
          accessibilityRole="button"
          accessibilityLabel="Create a new advising ticket"
          className="min-h-[44px] flex-row items-center gap-1.5 rounded-md px-3.5 active:opacity-80"
          style={{ backgroundColor: c.brandFill }}
        >
          <Plus size={15} color={c.onBrandFill} />
          <Text className="text-caption font-semibold" style={{ color: c.onBrandFill }}>
            New ticket
          </Text>
        </Pressable>
      </View>

      {isLoading ? (
        <View className="flex-1 px-5 pt-6">
          <LoadingBlock rows={3} message="Loading conversations…" />
        </View>
      ) : isError ? (
        <View className="flex-1 px-5 pt-6">
          <ErrorState
            title="Couldn't load conversations"
            message="Check your connection, then pull down to try again."
            onRetry={() => void refetch()}
            retrying={isRefetching}
          />
        </View>
      ) : (
        <FlatList
          data={visible}
          keyExtractor={(c) => c.id}
          contentContainerStyle={{ padding: 20, paddingTop: 12, paddingBottom: 48 }}
          ItemSeparatorComponent={() => <View className="h-3" />}
          refreshing={isRefetching}
          onRefresh={() => refetch()}
          ListHeaderComponent={
            <>
              {/* Chưa có cố vấn → mời sinh viên gửi yêu cầu phân công. */}
              {hasAdvisor || assignmentError ? null : (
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
              )}
              {conversations.length > 0 ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 8, paddingBottom: 12 }}
                >
                  {FILTERS.map((f) => (
                    <FilterChip
                      key={f.value}
                      label={f.label}
                      count={conversations.filter((c) => matchesTicketFilter(c.status, f.value)).length}
                      active={filter === f.value}
                      onPress={() => setFilter(f.value)}
                    />
                  ))}
                </ScrollView>
              ) : null}
            </>
          }
          ListEmptyComponent={
            conversations.length > 0 ? (
              <Text className="pt-6 text-center text-callout text-ink-muted dark:text-ink-muted-dark">
                No tickets match this filter.
              </Text>
            ) : hasAdvisor ? (
              <View className="pt-10">
                <EmptyState
                  muted
                  icon={<MessageCircle size={26} color={c.inkMuted} />}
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
    </View>
  );
}
