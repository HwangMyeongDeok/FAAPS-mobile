/**
 * Consultation chat & feedback service (student half).
 *
 * Ported from faaps-fe `appointmentService.ts` chat/report/rating methods.
 * Paths are role-fixed to `student` because the mobile app only ships the
 * student experience; the BE route is `/api/{role}/appointments/{id}/...`.
 *
 * Sending a message stays REST (the BE rejects STOMP SEND frames:
 * "Client messages are not supported"); STOMP is receive-only for events.
 */
import { http, refreshSession } from "@/lib/http";
import type {
  AppointmentChatLiveStatus,
  AppointmentChatMessage,
  AppointmentRatingInput,
  AppointmentRatings,
  AppointmentReport,
} from "@/types/appointment-chat";

const base = (id: string) => `/api/student/appointments/${id}`;

export async function getChatMessages(id: string): Promise<AppointmentChatMessage[]> {
  const data = await http.get<AppointmentChatMessage[]>(`${base(id)}/messages`);
  return data ?? [];
}

export function sendChatMessage(id: string, content: string): Promise<AppointmentChatMessage> {
  return http.post<AppointmentChatMessage>(`${base(id)}/messages`, { content });
}

export function getChatStatus(id: string): Promise<AppointmentChatLiveStatus> {
  return http.get<AppointmentChatLiveStatus>(`${base(id)}/messages/status`);
}

export async function sendTypingStatus(id: string, typing: boolean): Promise<void> {
  try {
    await http.post<void>(`${base(id)}/messages/typing`, { typing });
  } catch {
    /* typing is best-effort presence; never surface it as an error */
  }
}

export function getStudentReport(id: string): Promise<AppointmentReport> {
  return http.get<AppointmentReport>(`${base(id)}/report`);
}

export function getRatings(id: string): Promise<AppointmentRatings> {
  return http.get<AppointmentRatings>(`${base(id)}/ratings`);
}

export function submitRating(
  id: string,
  body: AppointmentRatingInput,
): Promise<{ submitted: boolean }> {
  return http.post<{ submitted: boolean }>(`${base(id)}/rating`, body);
}

/** Renew the HTTP session cookie before a STOMP reconnect (web `guardStompSession` equivalent). */
export { refreshSession };
