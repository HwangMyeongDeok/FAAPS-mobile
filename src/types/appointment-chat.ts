/**
 * Consultation chat & feedback types.
 *
 * Ported from faaps-fe `appointmentServiceTypes.ts`. Verified against
 * faaps-be: `RatingInput(overall, criterion1, criterion2, criterion3, comment)`
 * — 4 star values total (overall + 3 criteria); DB `appointment_ratings` has
 * `criterion_1..3` + `overall`. There is no criterion4 anywhere.
 */
export interface AppointmentChatMessage {
  id: string;
  appointmentId: string;
  senderUserId: string | null;
  senderRole: "STUDENT" | "ADVISOR" | "AI";
  senderName: string | null;
  senderAvatarUrl?: string | null;
  invokedByUserId: string | null;
  content: string;
  /** BE serialises `Instant` (zoned, e.g. `2026-11-12T02:00:00Z`). */
  createdAt: string;
}

export interface AppointmentRatingInput {
  overall: number;
  criterion1: number;
  criterion2: number;
  criterion3: number;
  comment: string;
}

export interface AppointmentRating extends AppointmentRatingInput {
  id: string;
  raterUserId: string;
  raterRole: "STUDENT" | "ADVISOR";
  createdAt: string;
}

export interface AppointmentRatings {
  myRating: AppointmentRating | null;
  counterpartRating: AppointmentRating | null;
}

export interface AppointmentReport {
  sessionId?: string;
  summary: string;
  /** Redacted (null) for students by the backend. */
  internalNote?: string | null;
  actionItems: { id?: string; content: string; dueDate?: string }[];
}

export interface AppointmentChatLiveStatus {
  typingUser: {
    senderRole: "STUDENT" | "ADVISOR";
    senderName: string | null;
    senderAvatarUrl: string | null;
  } | null;
  aiTyping: boolean;
  streamingAiMessage: { id: string; content: string } | null;
}

/** Student-facing criterion labels, in criterion1..3 order (web `RATING_CRITERIA.student`). */
export const STUDENT_RATING_CRITERIA = ["Helpfulness", "Punctuality", "Attitude"] as const;
