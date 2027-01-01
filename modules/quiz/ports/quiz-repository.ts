import type {
  CourseQuizSummary,
  FacePhotoResult,
  ProctorPhotoPath,
  ProctoringStatus,
  QuizRetention,
  QuizProctoringSummary,
  QuizAttempt,
  QuizAttemptSummary,
  QuizAuthoring,
  QuizExportData,
  QuizLink,
  QuizResultRow,
  SaveQuestionInput,
  SaveQuizInput,
  SaveQuizLinkInput,
  StandaloneQuizSummary,
  StudentQuiz,
  StudentQuizLink,
} from '../domain/quiz';

export interface QuizRepository {
  courseQuizForAuthoring(accountId: string, courseId: string): Promise<CourseQuizSummary | null>;
  getQuizAuthoring(accountId: string, quizId: string): Promise<QuizAuthoring | null>;
  saveQuiz(accountId: string, input: SaveQuizInput): Promise<{ id: string }>;
  saveStandaloneQuiz(accountId: string, input: SaveQuizInput): Promise<{ id: string }>;
  listInstructorQuizzes(accountId: string): Promise<StandaloneQuizSummary[]>;
  saveQuestion(accountId: string, input: SaveQuestionInput): Promise<{ id: string }>;
  deleteQuestion(accountId: string, questionId: string): Promise<boolean>;
  listAttempts(accountId: string, quizId: string): Promise<QuizAttemptSummary[]>;
  exportData(accountId: string, quizId: string, from?: string | null, to?: string | null): Promise<QuizExportData | null>;
  deleteQuiz(accountId: string, quizId: string): Promise<boolean>;
  listQuizLinks(accountId: string, quizId: string): Promise<QuizLink[]>;
  saveQuizLink(accountId: string, input: SaveQuizLinkInput): Promise<{ id: string }>;
  revokeQuizLink(accountId: string, linkId: string): Promise<boolean>;
  courseQuizForStudent(accountId: string, courseId: string): Promise<StudentQuiz | null>;
  quizLinkForStudent(accountId: string, token: string): Promise<StudentQuizLink | null>;
  verifyQuizCode(accountId: string, token: string, code: string): Promise<boolean>;
  startAttempt(accountId: string, quizId: string, client?: 'web' | 'mobile'): Promise<string>;
  startLinkAttempt(accountId: string, token: string, code: string | null, client?: 'web' | 'mobile'): Promise<string>;
  getAttempt(accountId: string, attemptId: string): Promise<QuizAttempt | null>;
  saveAnswer(accountId: string, attemptId: string, questionId: string, answer: unknown): Promise<boolean>;
  submitAttempt(accountId: string, attemptId: string): Promise<QuizAttempt>;
  listMyResults(accountId: string): Promise<QuizResultRow[]>;
  attemptProctoring(accountId: string, attemptId: string): Promise<ProctoringStatus | null>;
  recordConsent(accountId: string, attemptId: string): Promise<string>;
  recordProctorEvent(accountId: string, attemptId: string, eventType: string, detail: Record<string, unknown>): Promise<string>;
  registerFacePhoto(accountId: string, attemptId: string, kind: string, storagePath: string): Promise<FacePhotoResult>;
  proctoringSummary(accountId: string, quizId: string): Promise<QuizProctoringSummary>;
  proctorPhoto(accountId: string, photoId: string): Promise<ProctorPhotoPath | null>;
  flagFaceMismatch(accountId: string, attemptId: string): Promise<string>;
  getRetention(accountId: string): Promise<QuizRetention>;
  setRetention(accountId: string, days: number): Promise<QuizRetention>;
}
