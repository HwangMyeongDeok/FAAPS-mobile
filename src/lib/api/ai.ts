/**
 * AI Assistant service — chat thread, streamed answers, attachments,
 * proposals and feedback, plus the generated roadmap.
 *
 * Ported from faaps-fe `modules/ai/services/aiStudentService.ts`. The only
 * web-only pieces that changed:
 *   · the SSE stream uses `expo/fetch` (on web it is `globalThis.fetch`,
 *     on native it is Expo's streaming fetch);
 *   · the multipart body appends a real `File`/`Blob` on web and the
 *     `{ uri, name, type }` part on native (never `[object Object]`);
 *   · `Content-Type` is never set by hand for FormData (see `http.ts`,
 *     which drops it so the runtime writes the boundary).
 */
import { Platform } from "react-native";
import { fetch as expoFetch } from "expo/fetch";

import { config } from "@/config/api";
import { getCsrfToken, http, isNotFoundError } from "@/lib/http";
import type {
  AiChatMessage,
  AiConversation,
  AiCustomRoadmapTerm,
  AiPlanProposal,
  AiRoadmap,
  AiRoadmapRequest,
  AiRoadmapVersionKind,
  AiRoadmapVersions,
  GraduationOutlook,
  AiSendMessageResult,
  SaveAiCustomRoadmapRequest,
  StudyJourneyGoal,
} from "@/types/ai";

/**
 * A chat answer can run several model calls (tool calls, then the reply),
 * so it gets far more than the 30s default.
 */
export const AI_REPLY_TIMEOUT_MS = config.aiTimeoutMs;

/**
 * `POST /student/ai/roadmap/ai` gets its own, much longer budget: the backend
 * rebuilds the system plan, asks the model to arrange it, repairs the result
 * and writes a study guide per course (two AI calls in parallel). Web uses
 * 300 s for exactly this call, so mobile does too.
 */
export const AI_ROADMAP_TIMEOUT_MS = 300_000;

/** The web composer's limit; the backend itself only caps `currentPage`. */
export const AI_MAX_MESSAGE = 2000;

/** `StudentAiAttachmentHelper.MAX_BYTES` in faaps-be. */
export const AI_MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

/** What the web file input accepts. */
export const AI_ALLOWED_EXTENSIONS = [
  ".xlsx",
  ".xls",
  ".csv",
  ".pdf",
  ".txt",
  ".md",
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
] as const;

export const AI_IMAGE_EXTENSIONS = [".png", ".jpg", ".jpeg", ".webp"] as const;

/** `.pdf` from "Bang_diem.PDF" → ".pdf"; "" when there is no extension. */
export function extensionOf(name: string): string {
  const clean = (name || "").split(/[?#]/)[0];
  const index = clean.lastIndexOf(".");
  return index >= 0 ? clean.slice(index).toLowerCase() : "";
}

/** A readable reason when the attachment cannot be sent, or null when it can. */
export function validateAttachment(file: { name: string; size?: number | null }): string | null {
  const ext = extensionOf(file.name);
  if (!(AI_ALLOWED_EXTENSIONS as readonly string[]).includes(ext)) {
    return `Unsupported file type${ext ? ` (${ext})` : ""}. Allowed: ${AI_ALLOWED_EXTENSIONS.join(", ")}.`;
  }
  if (file.size != null && file.size > AI_MAX_ATTACHMENT_BYTES) {
    return "File must be 10 MB or smaller.";
  }
  return null;
}

/** A file chosen on the device, ready to be posted as multipart. */
export interface AiAttachmentInput {
  uri: string;
  name: string;
  type: string;
  size?: number | null;
  /** Web only: the picked `File`, when the picker provides one. */
  file?: File | Blob | null;
}

export interface SendAiMessageInput {
  content: string;
  /** The FAAPS page the student is chatting from ("AI Assistant (/(app)/(tabs)/ai)"). */
  currentPage?: string;
}

/**
 * Incremental UTF-8 decoding for the SSE stream.
 *
 * Hermes ships no `TextDecoder` (Expo only installs `TextDecoderStream`), so
 * the native build cannot rely on the global. When it exists it is used;
 * otherwise a small decoder keeps the bytes of a split multi-byte character
 * until the next chunk arrives, so accented Vietnamese text never breaks.
 */
function createUtf8Decoder(): (chunk: Uint8Array) => string {
  if (typeof TextDecoder !== "undefined") {
    const decoder = new TextDecoder();
    return (chunk) => decoder.decode(chunk, { stream: true });
  }
  let carry: number[] = [];
  return (chunk) => {
    const bytes = carry.length ? [...carry, ...chunk] : Array.from(chunk);
    carry = [];
    let out = "";
    let i = 0;
    while (i < bytes.length) {
      const b = bytes[i];
      const size = b < 0x80 ? 1 : b >= 0xf0 ? 4 : b >= 0xe0 ? 3 : b >= 0xc0 ? 2 : 1;
      if (i + size > bytes.length) {
        // Incomplete sequence: keep it for the next chunk.
        carry = bytes.slice(i);
        break;
      }
      const cp =
        size === 1 ? b
        : size === 2 ? ((b & 0x1f) << 6) | (bytes[i + 1] & 0x3f)
        : size === 3 ? ((b & 0x0f) << 12) | ((bytes[i + 1] & 0x3f) << 6) | (bytes[i + 2] & 0x3f)
        : ((b & 0x07) << 18) | ((bytes[i + 1] & 0x3f) << 12) | ((bytes[i + 2] & 0x3f) << 6) | (bytes[i + 3] & 0x3f);
      out += String.fromCodePoint(cp);
      i += size;
    }
    return out;
  };
}

/* ── Conversations ─────────────────────────────────────────────────────── */

/** `GET /api/student/ai/conversations` */
export async function getAiConversations(): Promise<AiConversation[]> {
  const list = await http.get<AiConversation[]>("/api/student/ai/conversations");
  return list ?? [];
}

/** `POST /api/student/ai/conversations` */
export async function createAiConversation(title?: string): Promise<AiConversation> {
  return http.post<AiConversation>(
    "/api/student/ai/conversations",
    title ? { title } : {},
  );
}

/** `DELETE /api/student/ai/conversations/{id}` */
export async function deleteAiConversation(conversationId: string): Promise<void> {
  await http.delete<void>(`/api/student/ai/conversations/${conversationId}`);
}

/** `GET /api/student/ai/conversations/{id}/messages` */
export async function getAiMessages(conversationId: string): Promise<AiChatMessage[]> {
  const list = await http.get<AiChatMessage[]>(
    `/api/student/ai/conversations/${conversationId}/messages`,
  );
  return list ?? [];
}

/* ── Sending ───────────────────────────────────────────────────────────── */

/** `POST .../messages` — the plain request, used when the stream cannot be opened. */
export async function sendAiMessage(
  conversationId: string,
  body: SendAiMessageInput,
): Promise<AiSendMessageResult> {
  return http.post<AiSendMessageResult>(
    `/api/student/ai/conversations/${conversationId}/messages`,
    body,
    { timeoutMs: AI_REPLY_TIMEOUT_MS },
  );
}

/**
 * `POST .../messages/stream` (SSE).
 *
 * `onText` receives the whole answer so far each time a piece arrives:
 * `delta` appends, `reset` clears (the backend switched model), `done`
 * carries the saved question and answer, `error` carries a message.
 *
 * Falls back to the plain request ONLY when the stream cannot be opened
 * (network failure, non-2xx, no body) — an error event or a dropped
 * connection mid-answer is thrown instead, so the AI is never called twice.
 */
export async function streamAiMessage(
  conversationId: string,
  body: SendAiMessageInput,
  onText: (textSoFar: string) => void,
  signal?: AbortSignal,
): Promise<AiSendMessageResult> {
  const csrf = await getCsrfToken().catch(() => null);
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "text/event-stream",
  };
  if (csrf) headers[csrf.headerName] = csrf.token;

  let response: Response;
  try {
    response = await expoFetch(
      `${config.apiBaseUrl}/api/student/ai/conversations/${conversationId}/messages/stream`,
      {
        method: "POST",
        credentials: "include",
        headers,
        body: JSON.stringify(body),
        signal,
      },
    );
  } catch (error) {
    // A deliberate cancellation is not a transport failure.
    if (signal?.aborted) throw error;
    return sendAiMessage(conversationId, body);
  }
  if (!response.ok || !response.body) {
    return sendAiMessage(conversationId, body);
  }

  const reader = response.body.getReader();
  const decode = createUtf8Decoder();
  let buffer = "";
  let text = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decode(value);
      buffer = buffer.replace(/\r\n/g, "\n");
      let cut = buffer.indexOf("\n\n");
      while (cut >= 0) {
        const block = buffer.slice(0, cut);
        buffer = buffer.slice(cut + 2);
        cut = buffer.indexOf("\n\n");
        const event = /^event: (.*)$/m.exec(block)?.[1]?.trim();
        const data = block
          .split("\n")
          .filter((line) => line.startsWith("data:"))
          .map((line) => line.slice(5).trimStart())
          .join("\n");
        if (!event) continue;
        const payload = data ? JSON.parse(data) : {};
        if (event === "delta") {
          text += payload.text ?? "";
          onText(text);
        } else if (event === "reset") {
          text = "";
          onText(text);
        } else if (event === "done") {
          return payload as AiSendMessageResult;
        } else if (event === "error") {
          throw new Error(payload.message || "Unable to send the message.");
        }
      }
    }
  } finally {
    reader.cancel().catch(() => undefined);
  }
  throw new Error("The answer stopped before it finished. Please try again.");
}

/**
 * `POST .../messages/upload` (multipart: `content`, `file`, `currentPage`).
 *
 * The `file` part is the trap the web fix addressed: on web the browser
 * needs a `File`/`Blob`; React Native needs `{ uri, name, type }`. Anything
 * else is serialised as "[object Object]" and the backend sees no file.
 */
export async function uploadAiMessage(
  conversationId: string,
  content: string,
  attachment: AiAttachmentInput,
  currentPage?: string,
): Promise<AiSendMessageResult> {
  const body = new FormData();
  body.append("content", content);
  if (Platform.OS === "web") {
    const file = attachment.file ?? (await (await fetch(attachment.uri)).blob());
    body.append("file", file, attachment.name);
  } else {
    body.append("file", {
      uri: attachment.uri,
      name: attachment.name,
      type: attachment.type,
    } as unknown as Blob);
  }
  if (currentPage) body.append("currentPage", currentPage);
  return http.post<AiSendMessageResult>(
    `/api/student/ai/conversations/${conversationId}/messages/upload`,
    body,
    { timeoutMs: AI_REPLY_TIMEOUT_MS },
  );
}

/* ── Proposals & feedback ──────────────────────────────────────────────── */

/** `POST /api/student/ai/proposals/{id}/apply` */
export async function applyAiProposal(proposalId: string): Promise<AiPlanProposal> {
  return http.post<AiPlanProposal>(`/api/student/ai/proposals/${proposalId}/apply`);
}

/** `POST /api/student/ai/proposals/{id}/dismiss` */
export async function dismissAiProposal(proposalId: string): Promise<AiPlanProposal> {
  return http.post<AiPlanProposal>(`/api/student/ai/proposals/${proposalId}/dismiss`);
}

/** `PATCH /api/student/ai/messages/{id}/feedback` */
export async function rateAiMessage(
  messageId: string,
  wasHelpful: boolean,
  feedback?: string,
): Promise<{ updated: boolean }> {
  return http.patch<{ updated: boolean }>(
    `/api/student/ai/messages/${messageId}/feedback`,
    feedback === undefined ? { wasHelpful } : { wasHelpful, feedback },
  );
}

/* ── Roadmap ───────────────────────────────────────────────────────────── */

/**
 * `GET /api/student/ai/roadmap`
 *
 * A 404 means no roadmap was generated yet — a normal state, resolved to
 * `null`. Any other failure is rethrown so the screen can offer a retry.
 */
export async function getAiRoadmap(): Promise<AiRoadmap | null> {
  try {
    return await http.get<AiRoadmap>("/api/student/ai/roadmap");
  } catch (error) {
    if (isNotFoundError(error)) return null;
    throw error;
  }
}

/** `POST /api/student/ai/roadmap` — builds the SYSTEM version from the goals. */
export async function generateSystemRoadmap(
  request: AiRoadmapRequest = {},
  signal?: AbortSignal,
): Promise<AiRoadmap> {
  return http.post<AiRoadmap>(
    "/api/student/ai/roadmap",
    roadmapBody(request),
    { timeoutMs: AI_ROADMAP_TIMEOUT_MS, signal },
  );
}

/** The body web sends: every goal field, omitted when unset (the backend treats null as "not given"). */
function roadmapBody(request: AiRoadmapRequest): AiRoadmapRequest {
  return {
    goal: request.goal,
    maxCreditsPerSemester: request.maxCreditsPerSemester,
    expectedGraduationSemesterId: request.expectedGraduationSemesterId,
    orientation: request.orientation,
    targetGpa: request.targetGpa,
  };
}

/** `GET /api/student/ai/roadmap/graduation-outlook` — the graduation terms the planner can reach. */
export async function getGraduationOutlook(): Promise<GraduationOutlook> {
  return http.get<GraduationOutlook>("/api/student/ai/roadmap/graduation-outlook");
}

/** `GET /api/student/ai/roadmap/versions` — the SYSTEM, AI and CUSTOM versions and the active one. */
export async function getAiRoadmapVersions(): Promise<AiRoadmapVersions> {
  return http.get<AiRoadmapVersions>("/api/student/ai/roadmap/versions");
}

/**
 * `POST /api/student/ai/roadmap/ai` — rebuilds the system plan, then asks the
 * AI to improve it. Slow by nature (see `AI_ROADMAP_TIMEOUT_MS`), so it takes
 * an abort signal: the student can cancel from the screen.
 */
export async function generateAiRoadmap(
  request: AiRoadmapRequest = {},
  signal?: AbortSignal,
): Promise<AiRoadmap> {
  return http.post<AiRoadmap>(
    "/api/student/ai/roadmap/ai",
    roadmapBody(request),
    { timeoutMs: AI_ROADMAP_TIMEOUT_MS, signal },
  );
}

/** `PUT /api/student/ai/roadmap/active { kind }` — the version the student follows. */
export async function selectAiRoadmapVersion(
  kind: AiRoadmapVersionKind,
): Promise<AiRoadmapVersions> {
  return http.put<AiRoadmapVersions>("/api/student/ai/roadmap/active", { kind });
}

/** `PUT /api/student/ai/roadmap/custom` — the student's own arrangement of a version. */
export async function saveAiCustomRoadmap(
  request: SaveAiCustomRoadmapRequest,
): Promise<AiRoadmap> {
  return http.put<AiRoadmap>("/api/student/ai/roadmap/custom", request);
}

/** `GET /api/student/study-journey` */
export async function getStudyJourneyGoal(): Promise<StudyJourneyGoal> {
  return http.get<StudyJourneyGoal>("/api/student/study-journey");
}

/**
 * `PUT /api/student/study-journey`
 *
 * The backend never rejects the values: an unknown orientation falls back to
 * JOB and the target GPA is clamped to 0..10. The form is what keeps the data
 * honest, so it validates before calling this.
 */
export async function saveStudyJourneyGoal(
  goal: StudyJourneyGoal,
): Promise<StudyJourneyGoal> {
  return http.put<StudyJourneyGoal>("/api/student/study-journey", goal);
}

/** One term of a submission: the courses the student plans to take in it. */
export type { AiCustomRoadmapTerm };
