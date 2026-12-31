/**
 * AI Assistant domain types — mirrors `StudentAiDtos`.
 *
 * Two surfaces share one service layer:
 *   • `AiChatView`     — a conversational thread with cited sources
 *   • `ai-roadmap.tsx` — a generated semester-by-semester study plan
 */

/* ------------------------------------------------------------ */
/* Chat                                                            */
/* ------------------------------------------------------------ */

export type AiMessageSender = "USER" | "ASSISTANT";

/** `StudentAiDtos.AiChatSourceDto` */
export interface AiChatSource {
  chunkId: string;
  documentTitle: string;
  sectionTitle: string | null;
  quotedText: string | null;
  relevanceScore: number | null;
  rankPosition: number | null;
}

/**
 * `StudentAiDtos.AiChatAttachmentDto` — a link attached to an answer: a
 * syllabus, a learning-plan resource, a document or a FAAPS page.
 */
export interface AiChatAttachment {
  kind: string;
  title: string;
  url: string;
  description: string | null;
  courseCode: string | null;
}

/** What an AI proposal changes. Older proposals have no kind (= ROADMAP). */
export type AiProposalKind = "ROADMAP" | "DRAFT" | "TASKS" | "GRADES";

/** `StudentAiDtos.AiProposalTermDto` */
export interface AiProposalTerm {
  semesterCode: string;
  totalCredits: number;
  courses: string[];
}

/**
 * `StudentAiDtos.AiPlanProposalDto` — a change the assistant prepared;
 * `PENDING` until the student applies or dismisses it.
 */
export interface AiPlanProposal {
  id: string;
  status: "PENDING" | "APPLIED" | "DISMISSED" | string;
  summary: string | null;
  changes: string[] | null;
  warnings: string[] | null;
  terms: AiProposalTerm[] | null;
  projectedGraduationTerm: string | null;
  kind: AiProposalKind | null;
}

/** `StudentAiDtos.AiChatMessageDto` */
export interface AiChatMessage {
  id: string;
  conversationId: string;
  sender: AiMessageSender;
  content: string;
  questionCategory: string | null;
  isUnsupported: boolean;
  isFallback: boolean;
  confidenceScore: number | null;
  sources: AiChatSource[];
  /** `true` = helpful, `false` = not helpful, `null` = not rated yet. */
  wasHelpful: boolean | null;
  feedback: string | null;
  createdAt: string;
  /** Links attached to an assistant answer (may be missing on old messages). */
  attachments?: AiChatAttachment[];
  /** A change the assistant proposed in this answer, if any. */
  proposal?: AiPlanProposal | null;
}

/** `StudentAiDtos.SendAiMessageResultDto` */
export interface AiSendMessageResult {
  userMessage: AiChatMessage;
  assistantMessage: AiChatMessage;
}

/** `StudentAiDtos.AiConversationDto` */
export interface AiConversation {
  id: string;
  userId: string;
  title: string;
  status: string;
  messageCount: number;
  lastMessageAt: string | null;
  createdAt: string;
}

/* ------------------------------------------------------------ */
/* Roadmap                                                         */
/* ------------------------------------------------------------ */

/** The backend uses `IN_PROGRESS` / `PLANNED` for the roadmap terms. */
export type AiSemesterStatus = "IN_PROGRESS" | "PLANNED" | string;

/** `StudentAiDtos.StudyResourceDto` */
export interface AiStudyResource {
  title: string;
  kind: string;
  note: string | null;
}

/** `StudentAiDtos.StudyGuideDto` — the AI-written guide of one course (AI version only). */
export interface AiStudyGuide {
  approach: string | null;
  focus: string[] | null;
  scorePlan: string | null;
  weeklyHours: number | null;
  resources: AiStudyResource[] | null;
}

/** `StudentAiDtos.RoadmapCourseDto` */
export interface AiRoadmapCourse {
  courseId: string;
  courseCode: string;
  courseName: string;
  credits: number;
  categoryName: string | null;
  isMandatory: boolean;
  priority: string | null;
  status: string | null;
  reason: string | null;
  prerequisites: string[];
  /** True when the student failed this course before and has to retake it. */
  retake?: boolean;
  /** How to study this course, picked from its kind (coding, maths, language, OJT, capstone...). */
  studyTip?: string | null;
  /** Score to aim for (10-point scale) so the target GPA is reached; null when it cannot be computed. */
  targetScore?: number | null;
  /** The student's usual score in courses of this kind, from the transcript. */
  expectedScore?: number | null;
  /** A detailed study guide written by the AI planner (AI version only); may be null. */
  guide?: AiStudyGuide | null;
}

/** `StudentAiDtos.RoadmapSemesterDto` */
export interface AiRoadmapSemester {
  semesterNumber: number;
  semesterCode: string;
  title: string;
  totalCredits: number;
  status: AiSemesterStatus | string;
  courses: AiRoadmapCourse[];
  note: string | null;
  /** The study method suggested for this term as a whole. */
  studyMethod?: string | null;
  /** Credit-weighted average of the course targets of this term. */
  targetGpa?: number | null;
  /** Cumulative GPA after this term if every target is met. */
  projectedCumulativeGpa?: number | null;
  /** Curriculum semester(s) the term's courses belong to: "Sem 7", "Sem 7–8", "Prep". */
  semesterLabel?: string | null;
}

/** `StudentAiDtos.RoadmapGoalCheckDto` — how the plan compares with the student's goals. */
export interface AiRoadmapGoalCheck {
  startTerm: string | null;
  targetGraduationTerm: string | null;
  projectedGraduationTerm: string | null;
  onTrack: boolean | null;
  remainingCredits: number;
  recommendedCreditsPerTerm: number;
  currentGpa: number | null;
  targetGpa: number | null;
  /** Average score needed on the remaining credits; null without a target. */
  requiredAverageScore: number | null;
  retakeCount: number;
}

/** `StudentAiDtos.JourneyCourseDto` — one course of a transcript term. */
export interface AiJourneyCourse {
  courseCode: string;
  courseName: string;
  credits: number;
  score: number | null;
  status: string;
  targetScore: number | null;
  expectedScore: number | null;
  studyTip: string | null;
  review: string | null;
  reviewTone: string | null;
}

/** `StudentAiDtos.JourneyTermDto` — a term already studied (or in progress). */
export interface AiJourneyTerm {
  semesterCode: string;
  title: string;
  /** COMPLETED or IN_PROGRESS. */
  status: string;
  credits: number;
  termGpa: number | null;
  cumulativeGpa: number | null;
  courses: AiJourneyCourse[];
  semesterLabel: string | null;
}

/** `StudentAiDtos.StudyRoadmapDto` */
export interface AiRoadmap {
  id: string;
  studentId: string;
  title: string;
  summary: string | null;
  generatedAt: string;
  modelName: string | null;
  confidenceScore: number | null;
  totalSemesters: number;
  totalCredits: number;
  semesters: AiRoadmapSemester[];
  goalCheck?: AiRoadmapGoalCheck | null;
  warnings?: string[] | null;
  studyMethods?: string[] | null;
  /** Terms already in the transcript, oldest first. */
  completedTerms?: AiJourneyTerm[] | null;
  /** The term in progress now, with targets for its courses. */
  currentTerm?: AiJourneyTerm | null;
}

/** `StudentAiDtos.GenerateRoadmapDto` */
export interface AiRoadmapRequest {
  goal?: string;
  maxCreditsPerSemester?: number;
  /** `semesters.id` of the graduation term the student aims for. */
  expectedGraduationSemesterId?: string;
  orientation?: AiRoadmapOrientation;
  targetGpa?: number;
}

/** Career direction, shared by the goals form and the roadmap request. */
export type AiRoadmapOrientation = "JOB" | "ACADEMIC" | "RESEARCH" | "ENTREPRENEURIAL";

/** The three roadmap versions: the rule-based plan, its AI refinement and the student's own edit. */
export type AiRoadmapVersionKind = "SYSTEM" | "AI" | "CUSTOM";

/** Which graduation terms the roadmap planner can reach (`GraduationOutlookDto`). */
export interface GraduationOutlook {
  startTerm: string;
  earliestTerm: string | null;
  recommendedTerm: string | null;
  remainingCredits: number;
  maxCreditsPerTerm: number;
}

/** `StudentAiDtos.RoadmapVersionsDto` */
export interface AiRoadmapVersions {
  /** The version the student follows; null before any roadmap exists. */
  activeKind: AiRoadmapVersionKind | null;
  system: AiRoadmap | null;
  ai: AiRoadmap | null;
  custom: AiRoadmap | null;
  /** The version the custom plan was edited from (SYSTEM or AI). */
  customBasedOn: "SYSTEM" | "AI" | null;
}

/** One term of a custom plan: which courses the student puts in it. */
export interface AiCustomRoadmapTerm {
  semesterCode: string;
  courseIds: string[];
}

/** `PUT /student/ai/roadmap/custom` */
export interface SaveAiCustomRoadmapRequest {
  basedOn: AiRoadmapVersionKind;
  terms: AiCustomRoadmapTerm[];
  targetGpa?: number | null;
  courseTargetScores?: Record<string, number> | null;
}

/** `GET/PUT /student/study-journey` */
export interface StudyJourneyGoal {
  expectedGraduationTerm: string | null;
  expectedGraduationSemesterId: string | null;
  careerOrientation: AiRoadmapOrientation;
  targetJobRole: string | null;
  targetGpa: number | null;
}
