import type { AuthoringCourse, CourseLevel, CourseOwner, LessonKind } from '../domain/authoring';

export type CreateCourseInput = {
  title: string;
  categoryId: string;
  level: CourseLevel;
  language: string;
  /** F01: platform-owned from the console, instructor-owned (owner = caller) from P10-3. */
  owner: CourseOwner;
  /** P8-47: optional quiz and certificate choice made while the course is registered. */
  quizEnabled: boolean;
  certificateEnabled: boolean;
  certificateRequiresQuiz: boolean;
};

/** Only the keys that are present are written; an explicit null clears a nullable column. */
export type CoursePatch = Partial<{
  title: string;
  subtitle: string | null;
  description: string | null;
  outcomes: string[];
  requirements: string[];
  categoryId: string;
  level: CourseLevel;
  language: string;
  thumbnailUrl: string | null;
  promoMediaUrl: string | null;
  quizEnabled: boolean;
  certificateEnabled: boolean;
  certificateRequiresQuiz: boolean;
}>;

export type LessonInput = {
  title: string;
  type: LessonKind;
  body: string | null;
  /** YouTube video id (video), or the stored object path of an uploaded audio file (audio). */
  youtubeId: string | null;
  imageUrl: string | null;
  /** The confirmed upload this media came from, when it was an upload rather than a link. */
  imageAssetId: string | null;
  /** P8-45: set only for an audio lesson whose protected file came from an upload. */
  audioAssetId: string | null;
  resourceUrl: string | null;
  resourceName: string | null;
  resourceAssetId: string | null;
  /** F06: recorded from the confirmed object, never from the client. */
  resourceSizeBytes: number | null;
  durationSeconds: number | null;
};

/** `not_found` and `not_editable` are decided against the stored row, so they belong to the port. */
export type WriteOutcome<T> =
  | { ok: true; value: T }
  | { ok: false; code: 'not_found' | 'not_editable' };

/**
 * Persistence port (SN-SDD-001 s4). Every mutation records its audit entry in the same transaction
 * (SN-BR-701), and lifecycle guards are evaluated against the row being changed, never the client.
 */
export interface AuthoringRepository {
  getCourse(actorId: string, courseId: string): Promise<AuthoringCourse | null>;
  /** SN-FS-IM-F06/F12: authoring is a capability of an approved instructor profile. */
  isApprovedInstructor(actorId: string): Promise<boolean>;
  categoryExists(actorId: string, categoryId: string): Promise<boolean>;
  createCourse(actorId: string, input: CreateCourseInput): Promise<{ id: string; slug: string }>;
  updateCourse(actorId: string, courseId: string, patch: CoursePatch): Promise<WriteOutcome<{ id: string }>>;

  addChapter(actorId: string, courseId: string, title: string): Promise<WriteOutcome<{ id: string }>>;
  renameChapter(
    actorId: string,
    courseId: string,
    chapterId: string,
    title: string,
  ): Promise<WriteOutcome<{ id: string }>>;
  /** Swaps positions with the neighbouring chapter; the ends of the list are a no-op. */
  moveChapter(
    actorId: string,
    courseId: string,
    chapterId: string,
    direction: 'up' | 'down',
  ): Promise<WriteOutcome<{ id: string }>>;
  deleteChapter(actorId: string, courseId: string, chapterId: string): Promise<WriteOutcome<{ id: string }>>;

  addLesson(
    actorId: string,
    courseId: string,
    chapterId: string,
    input: LessonInput,
  ): Promise<WriteOutcome<{ id: string }>>;
  updateLesson(
    actorId: string,
    courseId: string,
    lessonId: string,
    input: LessonInput,
  ): Promise<WriteOutcome<{ id: string }>>;
  deleteLesson(actorId: string, courseId: string, lessonId: string): Promise<WriteOutcome<{ id: string }>>;
}
