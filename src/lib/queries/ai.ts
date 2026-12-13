/**
 * React Query hooks for the AI assistant (chat thread, streamed send,
 * proposals, feedback and the roadmap).
 *
 * The send hook is a port of the web `useSendAiMessage`, including its
 * reconciliation: the saved question and answer are written into the
 * thread cache by id (deduplicated) before the refetch, so the pending
 * bubble can disappear without the student's message flickering away.
 */
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  applyAiProposal,
  createAiConversation,
  deleteAiConversation,
  dismissAiProposal,
  getAiConversations,
  getAiMessages,
  getAiRoadmap,
  rateAiMessage,
  regenerateAiRoadmap,
  streamAiMessage,
  uploadAiMessage,
  type AiAttachmentInput,
  type SendAiMessageInput,
} from "@/lib/api/ai";
import { apiErrorMessage } from "@/lib/apiError";
import { toast } from "@/lib/toast";
import { curriculumKeys } from "@/modules/curriculum/hooks/useGroupedCourses";
import type { AiChatMessage, AiConversation } from "@/types/ai";
import { coursePlanKeys } from "./course-learning-plan";
import { profileKeys } from "./profile";
import { transcriptKeys } from "./transcript";

export const aiKeys = {
  all: ["ai"] as const,
  conversations: () => ["ai", "conversations"] as const,
  messages: (conversationId: string) =>
    ["ai", "conversations", conversationId, "messages"] as const,
  roadmap: () => ["ai", "roadmap"] as const,
};

/**
 * Oldest first. A question and its answer are stored within the same second
 * and the backend breaks that tie with a random id, so on equal timestamps
 * the student's message always comes first (same rule as web).
 */
export function sortChatMessages(messages: AiChatMessage[]): AiChatMessage[] {
  return [...messages].sort((a, b) => {
    const byTime = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    if (byTime !== 0) return byTime;
    if (a.sender === b.sender) return 0;
    return a.sender === "USER" ? -1 : 1;
  });
}

export function useAiConversations() {
  return useQuery({
    queryKey: aiKeys.conversations(),
    queryFn: getAiConversations,
    staleTime: 60_000,
  });
}

export function useAiMessages(conversationId: string | null) {
  return useQuery({
    queryKey: aiKeys.messages(conversationId ?? ""),
    queryFn: () => getAiMessages(conversationId as string),
    select: sortChatMessages,
    enabled: !!conversationId,
    staleTime: 30_000,
  });
}

export function useCreateAiConversation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (title?: string) => createAiConversation(title),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: aiKeys.conversations() });
    },
    onError: (error) => {
      toast.error(apiErrorMessage(error, "Unable to create a new conversation."));
    },
  });
}

/** Deletes a chat: it leaves the list at once and its cached messages are dropped. */
export function useDeleteAiConversation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (conversationId: string) => deleteAiConversation(conversationId),
    onSuccess: (_data, conversationId) => {
      qc.setQueryData<AiConversation[]>(aiKeys.conversations(), (old) =>
        old?.filter((c) => c.id !== conversationId),
      );
      qc.removeQueries({ queryKey: aiKeys.messages(conversationId) });
      qc.invalidateQueries({ queryKey: aiKeys.conversations() });
    },
    onError: (error) => {
      toast.error(apiErrorMessage(error, "Unable to delete this chat."));
    },
  });
}

export interface SendAiMessageVariables extends SendAiMessageInput {
  /** Set when the chat had to be created first; otherwise the hook's id. */
  conversationId?: string;
  attachment?: AiAttachmentInput | null;
}

/**
 * Sends a message (optionally with a file) and keeps the answer as it is
 * written. `streamText` is empty until the first piece arrives.
 */
export function useSendAiMessage(conversationId: string | null) {
  const qc = useQueryClient();
  // The answer as it is being written; empty until the first piece arrives.
  const [streamText, setStreamText] = useState("");

  const mutation = useMutation({
    mutationFn: (input: SendAiMessageVariables) => {
      const targetId = input.conversationId ?? conversationId;
      setStreamText("");
      if (input.attachment) {
        return uploadAiMessage(
          targetId as string,
          input.content,
          input.attachment,
          input.currentPage,
        );
      }
      return streamAiMessage(
        targetId as string,
        { content: input.content, currentPage: input.currentPage },
        setStreamText,
      );
    },
    onSettled: () => setStreamText(""),
    onSuccess: (data, variables) => {
      const targetId = variables.conversationId ?? conversationId ?? "";
      // Put the saved question and answer in the thread right away: the
      // pending bubble disappears when the request ends, and waiting for the
      // refetch would leave the student's message missing for a moment.
      qc.setQueryData<AiChatMessage[]>(aiKeys.messages(targetId), (old = []) => {
        const added = [data.userMessage, data.assistantMessage].filter(Boolean);
        const ids = new Set(added.map((m) => m.id));
        return sortChatMessages([...old.filter((m) => !ids.has(m.id)), ...added]);
      });
      qc.invalidateQueries({ queryKey: aiKeys.messages(targetId) });
      qc.invalidateQueries({ queryKey: aiKeys.conversations() });
      // An uploaded file may have imported the transcript into the profile.
      if (variables.attachment) {
        qc.invalidateQueries({ queryKey: profileKeys.all });
        qc.invalidateQueries({ queryKey: transcriptKeys.all });
      }
    },
    onError: (error, variables) => {
      // A stream that stopped mid-answer has already saved the reply server-side;
      // the refetch below is what shows it instead of a hanging bubble.
      const targetId = variables.conversationId ?? conversationId;
      if (targetId) qc.invalidateQueries({ queryKey: aiKeys.messages(targetId) });
      toast.error(apiErrorMessage(error, "Unable to send the message."));
    },
  });

  return { ...mutation, streamText };
}

const APPLIED_MESSAGE: Record<string, string> = {
  ROADMAP: "Your roadmap was updated. You can switch back on the Study Journey page.",
  DRAFT: "Your Draft was updated. Open Curriculum Courses to see it.",
  GRADES: "Your marks were saved. Open Course Learning Plan to see them.",
  TASKS: "The tasks were added to your Course Learning Plan.",
};

/**
 * Applies (roadmap, Draft, marks or tasks, depending on its kind) or
 * dismisses an AI proposal, then refreshes exactly what it changed.
 */
export function useDecideAiProposal(conversationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: "apply" | "dismiss" }) =>
      decision === "apply" ? applyAiProposal(id) : dismissAiProposal(id),
    onSuccess: (proposal) => {
      qc.setQueryData<AiChatMessage[]>(aiKeys.messages(conversationId), (old) =>
        old?.map((m) => (m.proposal?.id === proposal.id ? { ...m, proposal } : m)),
      );
      qc.invalidateQueries({ queryKey: aiKeys.roadmap() });
      if (proposal.status === "APPLIED") {
        // Same data web refreshes: Draft, marks, plans, transcript, progress, curriculum.
        qc.invalidateQueries({ queryKey: curriculumKeys.all });
        qc.invalidateQueries({ queryKey: coursePlanKeys.all });
        qc.invalidateQueries({ queryKey: transcriptKeys.all });
        qc.invalidateQueries({ queryKey: profileKeys.progress() });
        qc.invalidateQueries({ queryKey: profileKeys.me() });
        toast.success(APPLIED_MESSAGE[proposal.kind ?? "ROADMAP"] ?? APPLIED_MESSAGE.ROADMAP);
      }
    },
    onError: (error) => {
      toast.error(apiErrorMessage(error, "Unable to update this proposal."));
    },
  });
}

/** Thumbs up/down on an answer. `wasHelpful` is the only field web sends. */
export function useRateAiMessage(conversationId: string | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ messageId, wasHelpful }: { messageId: string; wasHelpful: boolean }) =>
      rateAiMessage(messageId, wasHelpful),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: aiKeys.messages(conversationId ?? "") });
    },
    onError: (error) => {
      toast.error(apiErrorMessage(error, "Unable to submit feedback."));
    },
  });
}

export function useAiRoadmap() {
  return useQuery({
    queryKey: aiKeys.roadmap(),
    queryFn: getAiRoadmap,
    staleTime: 5 * 60_000,
  });
}

export function useRegenerateAiRoadmap() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: regenerateAiRoadmap,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: aiKeys.roadmap() });
      qc.invalidateQueries({ queryKey: curriculumKeys.all });
    },
  });
}
