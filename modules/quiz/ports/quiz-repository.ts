import type {
  CourseQuizSummary,
  QuizAttempt,
  QuizAttemptSummary,
  QuizAuthoring,
  QuizExportData,
  QuizResultRow,
  SaveQuestionInput,
  SaveQuizInput,
  StudentQuiz,
} from '../domain/quiz';

export interface QuizRepository {
  courseQuizForAuthoring(accountId: string, courseId: string): Promise<CourseQuizSummary | null>;
  getQuizAuthoring(accountId: string, quizId: string): Promise<QuizAuthoring | null>;
  saveQuiz(accountId: string, input: SaveQuizInput): Promise<{ id: string }>;
  saveQuestion(accountId: string, input: SaveQuestionInput): Promise<{ id: string }>;
  deleteQuestion(accountId: string, questionId: string): Promise<boolean>;
  listAttempts(accountId: string, quizId: string): Promise<QuizAttemptSummary[]>;
  exportData(accountId: string, quizId: string): Promise<QuizExportData | null>;
  courseQuizForStudent(accountId: string, courseId: string): Promise<StudentQuiz | null>;
  startAttempt(accountId: string, quizId: string): Promise<string>;
  getAttempt(accountId: string, attemptId: string): Promise<QuizAttempt | null>;
  saveAnswer(accountId: string, attemptId: string, questionId: string, answer: unknown): Promise<boolean>;
  submitAttempt(accountId: string, attemptId: string): Promise<QuizAttempt>;
  listMyResults(accountId: string): Promise<QuizResultRow[]>;
}
