/**
 * Appointments service — booking a 1-1 session with the advisor.
 *
 * Ported from faaps-fe `src/modules/appointment/services/appointmentService.ts`
 * (the student-facing half). Times are sent back exactly as the backend
 * produced them: `available-slots` answers Vietnam wall-clock strings without
 * a zone, and `AppointmentBookingHelper.parseDateTime` converts zoned input to
 * the server timezone. Round-tripping the string unchanged keeps the booking
 * at the slot the advisor published, whatever timezone the device is in.
 */
import { http } from "@/lib/http";
import type {
  AdvisorOption,
  AvailableSlot,
  BookAppointmentInput,
  BookedAppointment,
} from "@/types";

/**
 * `GET /api/appointments/available-slots?date=&advisorId=`
 *
 * The backend returns the free 30-minute windows on the requested day. When
 * no advisor is given it uses the student's assigned advisor.
 */
export async function getAvailability(
  date: string,
  advisorId?: string,
): Promise<AvailableSlot[]> {
  const query = new URLSearchParams({ date });
  if (advisorId) query.set("advisorId", advisorId);
  const slots = await http.get<AvailableSlot[]>(
    `/api/appointments/available-slots?${query}`,
  );
  return slots ?? [];
}

/** `GET /api/appointments/available-slots/by-advisor?date=` — advisor id → free slots; advisors with none are left out. */
export async function getAvailabilityByAdvisor(date: string): Promise<Record<string, AvailableSlot[]>> {
  return http.get<Record<string, AvailableSlot[]>>(`/api/appointments/available-slots/by-advisor?date=${date}`);
}

/**
 * `GET /api/student/appointments/advisors`
 *
 * Already sorted by the backend (assigned advisor first, then name). The
 * response is a plain array, but older builds wrapped it in `{ data }`.
 */
export async function getBookableAdvisors(): Promise<AdvisorOption[]> {
  const data = await http.get<AdvisorOption[] | { data: AdvisorOption[] }>(
    "/api/student/appointments/advisors",
  );
  if (Array.isArray(data)) return data;
  return data?.data ?? [];
}

/** `GET /api/student/appointments` */
export async function getMyAppointments(): Promise<BookedAppointment[]> {
  const appointments = await http.get<BookedAppointment[]>("/api/student/appointments");
  return appointments ?? [];
}

/**
 * `POST /api/student/appointments`
 *
 * `startTime` / `endTime` are ISO local date-times in Vietnam time,
 * e.g. `2026-11-12T09:00:00`. `consultationMode` is required by the backend.
 */
export async function bookAppointment(
  input: BookAppointmentInput,
): Promise<BookedAppointment> {
  return http.post<BookedAppointment>("/api/student/appointments", {
    // Omit empty optionals instead of sending null: `advisorId: null` would be
    // read as "no advisor" and the backend falls back to the assigned one.
    ...(input.advisorId ? { advisorId: input.advisorId } : {}),
    startTime: input.startTime,
    ...(input.endTime ? { endTime: input.endTime } : {}),
    reason: input.reason,
    consultationMode: input.consultationMode,
    ...(input.consultationMode === "OFFLINE" && input.preferredLocation
      ? { preferredLocation: input.preferredLocation }
      : {}),
    ...(input.advisingRequestId ? { advisingRequestId: input.advisingRequestId } : {}),
  });
}

/** `PUT /api/appointments/{id}/cancel` */
export async function cancelAppointment(
  appointmentId: string,
  reason?: string,
): Promise<BookedAppointment> {
  return http.put<BookedAppointment>(
    `/api/appointments/${appointmentId}/cancel`,
    reason ? { reason } : undefined,
  );
}

/**
 * `PUT /api/appointments/{id}/reschedule`
 *
 * A student may only move a request the advisor has not confirmed yet, at
 * least 30 minutes before it starts. Times are the advisor's own slot strings.
 */
export async function rescheduleAppointment(
  appointmentId: string,
  startTime: string,
  endTime: string,
): Promise<BookedAppointment> {
  return http.put<BookedAppointment>(`/api/appointments/${appointmentId}/reschedule`, { startTime, endTime });
}

/** `POST /api/student/appointments/history/delete` — hides past sessions from the student's own list. */
export async function deleteAppointmentHistory(ids: string[]): Promise<{ deletedCount: number }> {
  return http.post<{ deletedCount: number }>("/api/student/appointments/history/delete", { ids });
}

/* ── The session itself: chat, report, rating ──────────────────────────── */

/** `AppointmentChatService.Message`. `createdAt` is a UTC instant. */
export interface AppointmentChatMessage {
  id: string;
  appointmentId: string;
  senderUserId: string | null;
  senderRole: "STUDENT" | "ADVISOR" | "AI";
  senderName: string | null;
  content: string;
  createdAt: string;
}

/** Who is writing right now, from the backend's presence store. */
export interface AppointmentChatStatus {
  typingUser: { senderRole: string; senderName: string | null } | null;
  aiTyping: boolean;
  streamingAiMessage: { id: string; content: string } | null;
}

export interface AppointmentReport {
  sessionId: string;
  summary: string;
  outcome?: string | null;
  actionItems: { id: string; content: string; dueDate: string }[];
}

/** Criteria 1–3 are helpfulness, punctuality and attitude for a student. */
export interface AppointmentRating {
  overall: number;
  criterion1: number;
  criterion2: number;
  criterion3: number;
  comment: string;
}

/** `GET /api/student/appointments/{id}/messages` — oldest first. */
export async function getAppointmentMessages(id: string): Promise<AppointmentChatMessage[]> {
  return (await http.get<AppointmentChatMessage[]>(`/api/student/appointments/${id}/messages`)) ?? [];
}

/** `POST /api/student/appointments/{id}/messages` — "@AI" in the text asks the shared assistant. */
export async function sendAppointmentMessage(id: string, content: string): Promise<AppointmentChatMessage> {
  return http.post<AppointmentChatMessage>(`/api/student/appointments/${id}/messages`, { content });
}

/** `GET /api/student/appointments/{id}/messages/status` */
export async function getAppointmentChatStatus(id: string): Promise<AppointmentChatStatus> {
  return http.get<AppointmentChatStatus>(`/api/student/appointments/${id}/messages/status`);
}

/** `GET /api/student/appointments/{id}/report` — `summary` is "" until the advisor files it. */
export async function getAppointmentReport(id: string): Promise<AppointmentReport> {
  return http.get<AppointmentReport>(`/api/student/appointments/${id}/report`);
}

/** `GET /api/student/appointments/{id}/ratings` */
export async function getMyAppointmentRating(id: string): Promise<AppointmentRating | null> {
  const data = await http.get<{ myRating: AppointmentRating | null }>(`/api/student/appointments/${id}/ratings`);
  return data?.myRating ?? null;
}

/** `POST /api/student/appointments/{id}/rating` — once per session. */
export async function rateAppointment(id: string, rating: AppointmentRating): Promise<void> {
  await http.post(`/api/student/appointments/${id}/rating`, rating);
}
