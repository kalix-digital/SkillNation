import type {
  CourseAccessSettings,
  CourseVisibility,
  JoinResult,
  PrivateCourseInfo,
} from '../domain/private-course';

export type AddStudentInput = { email: string } | { studentId: string };

export interface PrivateCourseRepository {
  settings(accountId: string, courseId: string): Promise<CourseAccessSettings | null>;
  setVisibility(accountId: string, courseId: string, visibility: CourseVisibility): Promise<CourseVisibility>;
  createLink(accountId: string, courseId: string, expiresAt: string | null): Promise<string>;
  revokeLink(accountId: string, courseId: string): Promise<boolean>;
  addStudent(accountId: string, courseId: string, input: AddStudentInput): Promise<{ id: string; email: string; studentId: string | null }>;
  removeStudent(accountId: string, courseId: string, studentRowId: string): Promise<{ entitlementsRevoked: number; enrolmentsCancelled: number }>;
  resolveLink(token: string, accountId: string | null): Promise<PrivateCourseInfo | null>;
  join(accountId: string, token: string): Promise<JoinResult>;
  studentId(accountId: string): Promise<string | null>;
  setStudentHandle(accountId: string, handle: string): Promise<string>;
}
