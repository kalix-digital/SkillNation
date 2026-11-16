/**
 * Platform-owned course authoring (SN-FS-CM-F01…F05, SN-FS-ADM-F34).
 *
 * The read model mirrors what the console editor needs; it is deliberately separate from the public
 * catalogue types, which only ever expose published shapes and hide drafts.
 */

export type CourseLevel = 'beginner' | 'intermediate' | 'advanced';

/** SN-FS-CM-F04 names four lesson types. `mixed` and `quiz` exist in the schema but are not
 *  authorable in R1, so they are not accepted by the use cases. */
export type LessonKind = 'video' | 'text' | 'image' | 'resource';

export type AuthoringLesson = {
  id: string;
  title: string;
  type: LessonKind;
  position: number;
  body: string | null;
  mediaAssetId: string | null;
  imageUrl: string | null;
  resourceUrl: string | null;
  resourceName: string | null;
  durationSeconds: number | null;
  isPublished: boolean;
};

export type AuthoringChapter = {
  id: string;
  title: string;
  position: number;
  lessons: AuthoringLesson[];
};

export type AuthoringCourse = {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  description: string | null;
  outcomes: string[];
  requirements: string[];
  categoryId: string;
  categoryName: string;
  level: CourseLevel;
  language: string;
  lifecycle: string;
  moderation: string;
  thumbnailUrl: string | null;
  promoMediaUrl: string | null;
  chapters: AuthoringChapter[];
};

export type AuthoringFailureCode = 'validation_failed' | 'not_found' | 'conflict' | 'not_editable';

export type AuthoringResult<T> =
  | { ok: true; value: T }
  | { ok: false; code: AuthoringFailureCode; message: string };
