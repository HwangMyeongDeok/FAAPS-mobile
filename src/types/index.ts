// ============================================================
// FAAPS-mobile domain types.
//
// These mirror the FAAPS backend contracts one-to-one: every field name
// comes straight from a backend record (Spring `record` components are
// serialised as camelCase by Jackson).
// ============================================================

export type RoleCode = "ADMIN" | "ADVISOR" | "STUDENT";

export type UserStatus = "ACTIVE" | "INACTIVE" | "SUSPENDED" | "LOCKED";

export type AcademicStatus =
  | "ACTIVE"
  | "PROBATION"
  | "SUSPENDED"
  | "GRADUATED"
  | "WITHDRAWN"
  | "LEAVE_OF_ABSENCE";

// ------------------------------------------------------------
// Auth
// ------------------------------------------------------------

/** `AuthSession` — returned by login / refresh / me. */
export interface AuthSession {
  id: string;
  fullName: string;
  email: string;
  role: RoleCode | string;
  status: UserStatus | string;
  /** Backend `AuthSession.mustChangePassword` (default password still in use). */
  mustChangePassword?: boolean;
  avatarUrl?: string | null;
}

export interface AuthCredentials {
  email: string;
  password: string;
}

// ------------------------------------------------------------
// Password reset
// ------------------------------------------------------------

/**
 * `AuthController.forgotPassword` → `{ success, message }`.
 *
 * The backend always answers with the same generic message so that the
 * endpoint cannot be used to probe which emails exist.
 */
export interface ForgotPasswordResult {
  success: boolean;
  message: string;
}

/** `AuthController.resetPassword` → `{ success, message }`. */
export interface ResetPasswordResult {
  success: boolean;
  message: string;
}

// ------------------------------------------------------------
// Student profile
// ------------------------------------------------------------

/** `StudentAcademicService.Profile` */
export interface StudentProfile {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  accountStatus: string;
  studentCode: string | null;
  majorId: string | null;
  majorCode: string | null;
  majorName: string | null;
  majorGroupId: string | null;
  majorGroupCode: string | null;
  majorGroupName: string | null;
  curriculumVersionId: string | null;
  cohort: string | null;
  currentSemester: number | null;
  currentGpa: number | null;
  totalCreditsEarned: number | null;
  academicStatus: AcademicStatus | string | null;
  dateOfBirth: string | null;
  onboardingCompleted?: boolean;
}

/**
 * `UserProfileService.UserProfile` (`GET /api/profile`) — the account fields
 * shared by every role. The academic fields live in `StudentProfile`.
 */
export interface UserIdentity {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  dateOfBirth: string | null;
  role: string;
  status: string;
  authProvider: "LOCAL" | "GOOGLE" | string;
  avatarUrl: string | null;
}

/** Body of `PUT /api/profile`. A null date of birth keeps the stored one. */
export interface UpdateIdentityInput {
  fullName: string;
  phone: string | null;
  dateOfBirth: string | null;
}

/** `StudentAdvisorService.Advisor` */
export interface StudentAdvisor {
  id: string;
  advisorCode: string;
  fullName: string;
  email: string;
  phone: string | null;
  specialization: string | null;
  maxAdvisees: number;
  status: string;
  assignmentStartDate: string | null;
  assignedDate: string | null;
  groupName: string | null;
  isPrimary: boolean;
}

// ------------------------------------------------------------
// Academic progress
// ------------------------------------------------------------

/** `StudentAcademicService.SemesterSummary` */
export interface SemesterSummary {
  code: string;
  name: string;
  creditsEnrolled: number;
  creditsEarned: number;
  /** Credits of the term's courses that have no result yet. */
  creditsInProgress: number;
  semesterGpa: number | null;
  cumulativeGpa: number | null;
  standing: string | null;
}

/** `StudentAcademicService.Progress` */
export interface AcademicProgress {
  requiredCredits: number;
  earnedCredits: number;
  curriculumCourses: number;
  currentGpa: number | null;
  completedCourses: number;
  semesters: SemesterSummary[];
}

/** `StudentAcademicService.TranscriptRow` */
export interface TranscriptRow {
  id: string;
  courseCode: string;
  courseName: string;
  credits: number;
  semesterCode: string;
  semesterName: string;
  finalScore: number | null;
  status: string;
  attemptNumber: number;
  creditsEarned: number;
}

/** `StudentAcademicService.Curriculum` */
export interface Curriculum {
  id: string;
  version: string;
  name: string;
  description: string | null;
  majorCode: string;
  majorName: string;
}

/** `StudentAcademicService.CurriculumCourse` */
export interface CurriculumCourse {
  courseId: string;
  code: string;
  name: string;
  credits: number;
  semesterNumber: number;
  mandatory: boolean;
  groupName: string | null;
  /** Set when the student passed a declared substitute instead of this course. */
  satisfiedViaCode?: string | null;
}

// ------------------------------------------------------------
// Study plans
// ------------------------------------------------------------

/** `StudentPlanDtos.Semester` */
export interface PlanSemester {
  id: string;
  code: string;
  name: string;
  startDate: string;
  endDate: string;
}

/** `StudentPlanDtos.PlanHeader` */
export interface PlanHeader {
  id: string;
  semesterId: string;
  semesterCode: string;
  version: number;
  status: string;
  planType: string;
  totalCredits: number;
  previousPlanId: string | null;
  submittedAt: string | null;
  reviewedByUserId: string | null;
  reviewedAt: string | null;
  reviewNotes: string | null;
  /** What the student wrote when submitting; null on plans sent without a comment. */
  studentNotes: string | null;
  createdAt: string;
}

/** `StudentPlanDtos.PlanCourse` */
export interface PlanCourse {
  id: string;
  code: string;
  name: string;
  credits: number;
  priority: string | null;
  notes: string | null;
}

/** `StudentPlanDtos.CurriculumPlan` */
export interface CurriculumPlan {
  header: PlanHeader;
  courses: PlanCourse[];
  issues: string[];
}

// ------------------------------------------------------------
// Advisor assignment
// ------------------------------------------------------------

/**
 * `AssignmentRequestService.assignmentStatus` →
 * `GET /api/student/advisor-assignment`
 *
 * `advisorId` is null while the student has no advisor; `pendingRequestId`
 * is non-null while a request sent to the admins is still unresolved.
 */
export interface AdvisorAssignmentStatus {
  advisorId: string | null;
  pendingRequestId: string | null;
  canRequestAdvisor: boolean;
  canRequestAdvising: boolean;
}

/**
 * `AssignmentRequestService.requestAdvisor` →
 * `POST /api/student/advisor-assignment-requests`
 *
 * `created` is false when the request was already pending (idempotent).
 */
export interface AdvisorAssignmentRequestResult {
  id: string;
  status: string;
  created: boolean;
}

// ------------------------------------------------------------
// Advising
// ------------------------------------------------------------

/** `AdvisingConversationService.Request` */
export interface AdvisingRequest {
  id: string;
  studentId: string;
  studentName: string;
  advisorId: string;
  advisorName: string;
  title: string;
  description: string;
  requestType: string;
  status: string;
  resolutionSummary: string | null;
  /** Appointment booked from this ticket (`advising_sessions.id`), if any. */
  linkedAppointmentId?: string | null;
  createdAt: string;
  updatedAt: string;
}

/** `AdvisingConversationService.Message` */
export interface AdvisingMessage {
  id: string;
  senderId: string;
  senderName: string;
  content: string;
  internal: boolean;
  createdAt: string;
}

/** `AdvisingConversationService.Detail` */
export interface AdvisingDetail {
  request: AdvisingRequest;
  messages: AdvisingMessage[];
}

// ------------------------------------------------------------
// Appointments
// ------------------------------------------------------------

/** `AppointmentDtos.AvailableSlotDto` — ISO local date-times. */
export interface AvailableSlot {
  startTime: string;
  endTime: string;
}

/** `AppointmentDtos.BookedAppointmentDto` */
export interface BookedAppointment {
  id: string;
  studentId: string;
  studentName: string;
  studentCode: string;
  advisorId: string;
  advisorName: string;
  /** advising_requests.id when the appointment came from a ticket. */
  advisingRequestId?: string | null;
  startTime: string;
  endTime: string;
  reason: string;
  status: string;
  decisionNote: string | null;
  consultationSummary?: string | null;
  createdAt: string;
  consultationMode?: "CHAT" | "MEET" | "OFFLINE" | null;
  location?: string | null;
  meetingLink?: string | null;
  confirmedAt?: string | null;
  reportSubmittedAt?: string | null;
}

/** `ConsultationModePicker` on web: how the session happens. */
export type ConsultationMode = "CHAT" | "MEET" | "OFFLINE";

/** `AppointmentDtos.BookAppointmentDto` */
export interface BookAppointmentInput {
  /** Optional: the backend falls back to the student's assigned advisor. */
  advisorId?: string;
  /** ISO local date-time of the first slot, sent back exactly as received. */
  startTime: string;
  /** ISO local date-time of the last slot's end (multi-slot booking). */
  endTime?: string;
  reason: string;
  /** Required by the backend (`@NotBlank`). */
  consultationMode: ConsultationMode;
  /** Required when `consultationMode` is OFFLINE. */
  preferredLocation?: string;
  /** Links the appointment to one of the student's advising tickets. */
  advisingRequestId?: string;
}

/**
 * `AdvisorOptionDto` from `GET /student/appointments/advisors`.
 *
 * The backend sorts the assigned advisor first, then by name, and fills
 * `majors` / `cohorts` from cohort and student assignments. It has no
 * "same major group" flag, so the client must not invent one.
 */
export interface AdvisorOption {
  /** users.id — advisors.user_id. */
  id: string;
  fullName: string;
  email: string | null;
  /** The advisor hard-assigned to this student. */
  assigned?: boolean;
  /** Major codes the advisor covers (e.g. "SE", "AI"). */
  majors?: string[];
  /** Cohort codes the advisor covers (e.g. "K18"). */
  cohorts?: string[];
  /** Free slots on the selected day, filled client-side (not by the backend). */
  slots?: AvailableSlot[];
}

// ------------------------------------------------------------
// Notifications
// ------------------------------------------------------------

export type NotificationType =
  | "INFO"
  | "WARNING"
  | "REMINDER"
  | "PLAN_STATUS"
  | "MESSAGE"
  | "ADVISOR_REQUEST";

/** `NotificationService.Item` */
export interface AppNotification {
  id: string;
  recipientUserId: string;
  notificationType: NotificationType | string;
  title: string;
  message: string;
  actionUrl: string | null;
  relatedStudentId: string | null;
  resolvedAt: string | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

/** `NotificationService.Page` */
export interface NotificationPage {
  items: AppNotification[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}
