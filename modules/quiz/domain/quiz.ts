/**
 * Online quiz domain types (SN-QZ-001 Phase 1). Runtime checks live in modules/quiz/rules.ts
 * and modules/quiz/application/quiz.ts; this file declares types only.
 */

export type QuizQuestionType = 'single_choice' | 'multiple_choice' | 'true_false' | 'short_answer';
export type QuizStatus = 'draft' | 'published' | 'archived';
export type QuizScope = 'course' | 'standalone';

export type QuizOption = { id: string; text: string };

export type QuizQuestion = {
  id: string;
  prompt: string;
  type: QuizQuestionType;
  options: QuizOption[];
  /** Option ids for choice questions; accepted texts for short-answer questions. */
  correctOptionIds: string[];
  explanation: string | null;
  points: number;
  position: number;
};

export type QuizAuthoring = {
  id: string;
  courseId: string | null;
  title: string;
  scope: QuizScope;
  status: QuizStatus;
  passPercent: number;
  attemptLimit: number | null;
  timeLimitMinutes: number | null;
  randomizeQuestions: boolean;
  randomizeOptions: boolean;
  proctoringEnabled: boolean;
  questions: QuizQuestion[];
};

export type CourseQuizSummary = {
  quizId: string;
  courseId: string;
  title: string;
  status: QuizStatus;
  questionCount: number;
  attemptCount: number;
};

export type StudentQuiz = {
  quizId: string;
  title: string;
  passPercent: number;
  attemptLimit: number | null;
  timeLimitMinutes: number | null;
  questionCount: number;
  attemptsUsed: number;
  inProgressAttemptId: string | null;
  bestPercent: number | null;
  passed: boolean;
};

export type AttemptQuestion = {
  id: string;
  prompt: string;
  type: QuizQuestionType;
  options: QuizOption[];
  points: number;
  position: number;
  answer?: unknown;
  correctOptionIds?: string[];
  explanation?: string | null;
  isCorrect?: boolean;
};

export type AttemptStatus = 'in_progress' | 'submitted' | 'timed_out';

export type QuizAttempt = {
  attemptId: string;
  quizId: string;
  title: string;
  status: AttemptStatus;
  passPercent: number;
  timeLimitMinutes: number | null;
  randomizeOptions?: boolean;
  proctoringEnabled?: boolean;
  proctoringMode?: 'web' | 'mobile';
  consentAt?: string | null;
  startedAt: string;
  submittedAt: string | null;
  scorePercent: number | null;
  passed: boolean | null;
  scorePoints: number | null;
  totalPoints: number | null;
  answeredCount: number;
  unansweredCount: number;
  durationSeconds: number | null;
  questions: AttemptQuestion[];
};

export type QuizResultRow = {
  attemptId: string;
  quizId: string;
  quizTitle: string;
  courseId: string | null;
  courseTitle: string | null;
  courseSlug: string | null;
  scorePercent: number;
  passed: boolean;
  status: AttemptStatus;
  startedAt: string;
  submittedAt: string | null;
  durationSeconds: number | null;
};

export type QuizAttemptSummary = {
  attemptId: string;
  studentName: string;
  studentId: string | null;
  email: string;
  startedAt: string;
  submittedAt: string | null;
  durationSeconds: number | null;
  status: AttemptStatus;
  scorePercent: number;
  passed: boolean;
  answeredCount: number;
  unansweredCount: number;
  /** Behaviour counts and risk flags for the export (SN-QZ-001 s7 and s9). */
  lookedAway: number;
  noFace: number;
  multipleFaces: number;
  differentFace: number;
  appSwitches: number;
  screenMinimized: number;
  screenshot: number;
  tabSwitches: number;
  windowBlurs: number;
  fullscreenExits: number;
  riskFlags: string[];
};

export type QuizQuestionStat = {
  questionId: string;
  prompt: string;
  type: QuizQuestionType;
  position: number;
  points: number;
  attemptCount: number;
  correctCount: number;
  unansweredCount: number;
};

export type QuizExportData = {
  quizId: string;
  title: string;
  scope: QuizScope;
  status: QuizStatus;
  passPercent: number;
  proctoringEnabled: boolean;
  behaviourAvailable: boolean;
  courseTitle: string | null;
  courseSlug: string | null;
  instructorName: string;
  generatedAt: string;
  dateFrom: string | null;
  dateTo: string | null;
  attempts: QuizAttemptSummary[];
  questions: QuizQuestionStat[];
};

export type QuizExportFormat = 'docx' | 'xlsx' | 'pdf';

export type QuizLink = {
  id: string;
  token: string;
  opensAt: string | null;
  closesAt: string | null;
  maxAttempts: number | null;
  hasAccessCode: boolean;
  paymentRequired: boolean;
  priceMinor: number | null;
  currency: string | null;
  revokedAt: string | null;
  attemptCount: number;
  createdAt: string;
};

export type StandaloneQuizSummary = {
  quizId: string;
  title: string;
  scope: QuizScope;
  status: QuizStatus;
  courseId: string | null;
  courseTitle: string | null;
  questionCount: number;
  attemptCount: number;
  linkCount: number;
  updatedAt: string;
};

export type QuizLinkWindowState = 'open' | 'not_open_yet' | 'closed';

export type StudentQuizLink = {
  linkId: string;
  quizId: string;
  title: string;
  passPercent: number;
  questionCount: number;
  timeLimitMinutes: number | null;
  attemptLimit: number | null;
  maxAttempts: number | null;
  opensAt: string | null;
  closesAt: string | null;
  windowState: QuizLinkWindowState;
  requiresCode: boolean;
  codeVerified: boolean;
  paymentRequired: boolean;
  priceMinor: number | null;
  currency: string | null;
  paid: boolean;
  attemptsUsed: number;
  inProgressAttemptId: string | null;
  bestPercent: number | null;
  passed: boolean;
};

export type SaveQuizLinkInput = {
  linkId: string | null;
  quizId: string;
  opensAt: string | null;
  closesAt: string | null;
  maxAttempts: number | null;
  /** null keeps the current code (or none), '' removes it, any other value sets it. */
  accessCode: string | null;
  paymentRequired: boolean;
  priceMinor: number | null;
  currency: string | null;
};

export type ProctoringEventType =
  | 'no_face'
  | 'different_face'
  | 'multiple_faces'
  | 'looked_away'
  | 'app_background'
  | 'app_switch'
  | 'screen_minimized'
  | 'screenshot'
  | 'tab_switch'
  | 'window_blur'
  | 'fullscreen_exit';

export type ProctoringStatus = {
  attemptId: string;
  enabled: boolean;
  status: AttemptStatus;
  proctoringMode: 'web' | 'mobile';
  consentAt: string | null;
  eventCount: number;
  photoCount: number;
  referenceCaptured: boolean;
  referenceCapturedAt: string | null;
  intervalSeconds: number;
  retentionDays: number;
};

export type FacePhotoResult = {
  photoId: string;
  kind: 'reference' | 'capture';
  capturedAt: string;
  deleteAfter: string;
};

export type ProctorEvent = {
  eventId: string;
  eventType: ProctoringEventType;
  occurredAt: string;
  detail: Record<string, unknown>;
};

export type ProctorPhoto = {
  photoId: string;
  kind: 'reference' | 'capture';
  capturedAt: string;
  deleteAfter: string;
};

export type ProctorCounts = Record<ProctoringEventType, number>;

export type ProctoringAttemptSummary = {
  attemptId: string;
  studentName: string;
  studentId: string | null;
  email: string;
  startedAt: string;
  submittedAt: string | null;
  status: AttemptStatus;
  scorePercent: number | null;
  passed: boolean | null;
  consentAt: string | null;
  proctoringMode?: 'web' | 'mobile';
  counts: ProctorCounts;
  photoCount: number;
  hasReference: boolean;
  riskFlags: string[];
  events: ProctorEvent[];
  photos: ProctorPhoto[];
};

export type QuizProctoringSummary = {
  quizId: string;
  title: string;
  proctoringEnabled: boolean;
  retentionDays: number;
  attempts: ProctoringAttemptSummary[];
};

export type ProctorPhotoPath = {
  photoId: string;
  attemptId: string;
  kind: 'reference' | 'capture';
  storagePath: string;
  capturedAt: string;
  deleteAfter: string;
};

export type QuizRetention = { retentionDays: number; updatedAt: string | null };

export type QuizFailureCode =
  | 'not_found'
  | 'link_not_found'
  | 'invalid_window'
  | 'invalid_price'
  | 'invalid_currency'
  | 'invalid_access_code'
  | 'access_code_required'
  | 'payment_required'
  | 'quiz_not_open'
  | 'quiz_closed'
  | 'forbidden'
  | 'unauthenticated'
  | 'invalid_input'
  | 'invalid_title'
  | 'invalid_pass_percent'
  | 'invalid_attempt_limit'
  | 'invalid_time_limit'
  | 'invalid_status'
  | 'invalid_prompt'
  | 'invalid_question_type'
  | 'invalid_points'
  | 'invalid_position'
  | 'invalid_options'
  | 'invalid_correct_answer'
  | 'invalid_explanation'
  | 'quiz_not_available'
  | 'entitlement_required'
  | 'attempt_limit_reached'
  | 'quiz_empty'
  | 'attempt_not_found'
  | 'attempt_closed'
  | 'question_not_found'
  | 'proctoring_not_enabled'
  | 'consent_required'
  | 'invalid_event_type'
  | 'invalid_photo'
  | 'reference_exists'
  | 'proctoring_limit'
  | 'invalid_retention'
  | 'reference_photo_required'
  | 'quiz_has_attempts'
  | 'quiz_has_orders'
  | 'storage_unavailable';

export type QuizResult<T> =
  | { ok: true; value: T }
  | { ok: false; code: QuizFailureCode; message: string; fields?: Record<string, string> };

export type SaveQuizInput = {
  quizId: string | null;
  courseId: string | null;
  title: string;
  passPercent: number;
  attemptLimit: number | null;
  timeLimitMinutes: number | null;
  randomizeQuestions: boolean;
  randomizeOptions: boolean;
  proctoringEnabled: boolean;
  status: QuizStatus;
};

export type SaveQuestionInput = {
  questionId: string | null;
  quizId: string;
  prompt: string;
  type: QuizQuestionType;
  options: QuizOption[];
  correctOptionIds: string[];
  explanation: string | null;
  points: number;
  position: number | null;
};
