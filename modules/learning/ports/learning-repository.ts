import type { LessonAccessCode, LessonPayload, LessonResourceFile, ProgressUpdate } from '../domain/lesson';

export type AccessCheck =
  | { allowed: true; entitled: boolean }
  | { allowed: false; code: LessonAccessCode };

/** Persistence port (SN-SDD-001 s4). */
export interface LearningRepository {
  /** Gate first (SN-API-001 s4.3), so 403 is never reported as 404. */
  checkAccess(accountId: string, courseId: string, lessonId: string): Promise<AccessCheck>;
  lesson(accountId: string, courseId: string, lessonId: string): Promise<LessonPayload | null>;
  /** SN-API-026: the stored resource of one lesson, for signing. The caller has already passed the gate. */
  resourceFile(accountId: string, courseId: string, lessonId: string): Promise<LessonResourceFile | null>;
  complete(accountId: string, courseId: string, lessonId: string): Promise<ProgressUpdate>;
  savePosition(
    accountId: string,
    courseId: string,
    lessonId: string,
    positionSeconds: number,
  ): Promise<{ positionSeconds: number }>;
}
