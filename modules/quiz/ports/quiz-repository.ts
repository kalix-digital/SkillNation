import type {
  CourseQuizSummary,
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
  exportData(accountId: string, quizId: string): Promise<QuizExportData | null>;
  listQuizLinks(accountId: string, quizId: string): Promise<QuizLink[]>;
  saveQuizLink(accountId: string, input: SaveQuizLinkInput): Promise<{ id: string }>;
  revokeQuizLink(accountId: string, linkId: string): Promise<boolean>;
  courseQuizForStudent(accountId: string, courseId: string): Promise<StudentQuiz | null>;
  quizLinkForStudent(accountId: string, token: string): Promise<StudentQuizLink | null>;
  verifyQuizCode(accountId: string, token: string, code: string): Promise<boolean>;
  startAttempt(accountId: string, quizId: string): Promise<string>;
  startLinkAttempt(accountId: string, token: string, code: string | null): Promise<string>;
  getAttempt(accountId: string, attemptId: string): Promise<QuizAttempt | null>;
  saveAnswer(accountId: string, attemptId: string, questionId: string, answer: unknown): Promise<boolean>;
  submitAttempt(accountId: string, attemptId: string): Promise<QuizAttempt>;
  listMyResults(accountId: string): Promise<QuizResultRow[]>;
}
