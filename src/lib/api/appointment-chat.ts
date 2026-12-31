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

export async function getChatMessages(id: string): Promise<AppointmentChatMessage[]> {
  const data = await http.get<AppointmentChatMessage[]>(`/api/student/appointments/${id}/messages`);
  return data ?? [];
}

export function sendChatMessage(id: string, content: string): Promise<AppointmentChatMessage> {
  return http.post<AppointmentChatMessage>(`/api/student/appointments/${id}/messages`, { content });
}

export function getChatStatus(id: string): Promise<AppointmentChatLiveStatus> {
  return http.get<AppointmentChatLiveStatus>(`/api/student/appointments/${id}/messages/status`);
}

export async function sendTypingStatus(id: string, typing: boolean): Promise<void> {
  try {
    await http.post<void>(`/api/student/appointments/${id}/messages/typing`, { typing });
  } catch {
    /* typing is best-effort presence; never surface it as an error */
  }
}

export function getStudentReport(id: string): Promise<AppointmentReport> {
  return http.get<AppointmentReport>(`/api/student/appointments/${id}/report`);
}

export function getRatings(id: string): Promise<AppointmentRatings> {
  return http.get<AppointmentRatings>(`/api/student/appointments/${id}/ratings`);
}

export function submitRating(
  id: string,
  body: AppointmentRatingInput,
): Promise<{ submitted: boolean }> {
  return http.post<{ submitted: boolean }>(`/api/student/appointments/${id}/rating`, body);
}

/** Renew the HTTP session cookie before a STOMP reconnect (web `guardStompSession` equivalent). */
export { refreshSession };
