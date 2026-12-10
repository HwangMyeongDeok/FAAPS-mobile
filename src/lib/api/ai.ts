/**
 * AI Assistant service — the conversational thread and the generated roadmap.
 */
import { config } from "@/config/api";
import { http, isNotFoundError } from "@/lib/http";
import type {
  AiChatMessage,
  AiConversation,
  AiPlanProposal,
  AiPromptSuggestion,
  AiRoadmap,
  AiRoadmapRequest,
  AiSendMessageResult,
} from "@/types/ai";

export type { AiPromptSuggestion } from "@/types/ai";

/** `GET /api/student/ai/conversations` */
export async function getAiConversations(): Promise<AiConversation[]> {
  return http.get<AiConversation[]>("/api/student/ai/conversations");
}

/** `DELETE /api/student/ai/conversations/{id}` */
export async function deleteAiConversation(conversationId: string): Promise<void> {
  await http.delete<void>(`/api/student/ai/conversations/${conversationId}`);
}

/** `POST /api/student/ai/proposals/{id}/apply` — applies a change the assistant proposed. */
export async function applyAiProposal(proposalId: string): Promise<AiPlanProposal> {
  return http.post<AiPlanProposal>(`/api/student/ai/proposals/${proposalId}/apply`);
}

/** `POST /api/student/ai/proposals/{id}/dismiss` */
export async function dismissAiProposal(proposalId: string): Promise<AiPlanProposal> {
  return http.post<AiPlanProposal>(`/api/student/ai/proposals/${proposalId}/dismiss`);
}

/** `POST /api/student/ai/conversations` */
export async function createAiConversation(
  title?: string,
): Promise<AiConversation> {
  return http.post<AiConversation>(
    "/api/student/ai/conversations",
    title ? { title } : {},
  );
}

/** `GET /api/student/ai/conversations/{id}/messages` */
export async function getAiMessages(
  conversationId: string,
): Promise<AiChatMessage[]> {
  return http.get<AiChatMessage[]>(
    `/api/student/ai/conversations/${conversationId}/messages`,
  );
}

/**
 * `POST /api/student/ai/conversations/{id}/messages`
 *
 * The backend answers with both the stored user message and the assistant's
 * reply, so the screen can render them straight away.
 */
export async function sendAiMessage(
  conversationId: string,
  content: string,
): Promise<AiSendMessageResult> {
  return http.post<AiSendMessageResult>(
    `/api/student/ai/conversations/${conversationId}/messages`,
    { content },
    { timeoutMs: config.aiTimeoutMs },
  );
}

/** `PATCH /api/student/ai/messages/{id}/feedback` */
export async function rateAiMessage(
  messageId: string,
  wasHelpful: boolean,
  feedback?: string,
): Promise<void> {
  await http.patch<{ updated: boolean }>(
    `/api/student/ai/messages/${messageId}/feedback`,
    { wasHelpful, feedback },
  );
}

/**
 * `GET /api/student/ai/roadmap`
 *
 * A 404 means the assistant has not generated a roadmap for this student
 * yet — a normal state, resolved to `null`. Any other failure is rethrown
 * so the screen can show a retry button instead of an empty roadmap that
 * looks like "nothing to show".
 */
export async function getAiRoadmap(): Promise<AiRoadmap | null> {
  try {
    return await http.get<AiRoadmap>("/api/student/ai/roadmap");
  } catch (error) {
    if (isNotFoundError(error)) return null;
    throw error;
  }
}

/** `POST /api/student/ai/roadmap` — regenerates the plan. */
export async function regenerateAiRoadmap(
  request: AiRoadmapRequest = {},
): Promise<AiRoadmap> {
  return http.post<AiRoadmap>(
    "/api/student/ai/roadmap",
    {
      goal: request.goal,
      maxCreditsPerSemester: request.maxCreditsPerSemester,
    },
    { timeoutMs: config.aiTimeoutMs },
  );
}

/**
 * The starter prompts shown on an empty thread. The backend has no prompt
 * endpoint, so they live here — they are plain questions, not mock data.
 */
export const AI_PROMPT_SUGGESTIONS: AiPromptSuggestion[] = [
  {
    id: "prompt-credits",
    label: "How many credits do I still need to graduate?",
    prompt:
      "How many credits do I still need to graduate, and how should I spread them across the remaining semesters?",
  },
  {
    id: "prompt-prereq",
    label: "What are the prerequisites for my next courses?",
    prompt:
      "Which courses should I take next, and what are their prerequisites?",
  },
  {
    id: "prompt-gpa",
    label: "How can I improve my GPA?",
    prompt:
      "My current GPA is not what I want it to be. How can I improve it and which courses should I prioritise?",
  },
  {
    id: "prompt-graduation",
    label: "Am I on track to graduate on time?",
    prompt:
      "Am I on track to graduate on time? Please check my earned credits against the curriculum requirements.",
  },
];
