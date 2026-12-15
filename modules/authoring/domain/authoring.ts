/**
 * Platform-owned course authoring (SN-FS-CM-F01…F05, SN-FS-ADM-F34).
 *
 * The read model mirrors what the console editor needs; it is deliberately separate from the public
 * catalogue types, which only ever expose published shapes and hide drafts.
 */

export type CourseLevel = 'beginner' | 'intermediate' | 'advanced';

/** SN-BR-301: a course has exactly one owner type. The console authors platform courses; P10-3 adds
 *  the instructor-owned variant, whose account is always the caller (`auth.uid()`). */
export type CourseOwner = 'platform' | 'instructor';

/** SN-FS-CM-F04 names four lesson types, and P8-45 (16 December 2026, at the owner's request)
 *  adds `audio`: a protected media file the learner plays in the audio view. `mixed` and `quiz`
 *  exist in the schema but are not authorable in R1, so they are not accepted by the use cases. */
export type LessonKind = 'video' | 'text' | 'image' | 'resource' | 'audio';

export type AuthoringLesson = {
  id: string;
  title: string;
  type: LessonKind;
  position: number;
  body: string | null;
  mediaAssetId: string | null;
  imageUrl: string | null;
  /** F05/F06: the upload a lesson's image or resource came from, so the editor can resend it. */
  imageAssetId: string | null;
  resourceAssetId: string | null;
  /** P8-45: the upload an audio lesson's protected file came from, resent on every save. */
  audioAssetId: string | null;
  resourceUrl: string | null;
  resourceName: string | null;
  /** F06: the size the provider reported for an uploaded resource; null for an https link. */
  resourceSizeBytes: number | null;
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
  /** Read for F12's price rule. Instructor courses are free until paid access is R3. */
  accessType: string;
  priceMinor: number;
  /** P8-47: the optional final quiz, certificate, and whether the certificate needs a quiz pass. */
  quizEnabled: boolean;
  certificateEnabled: boolean;
  certificateRequiresQuiz: boolean;
  chapters: AuthoringChapter[];
};

export type AuthoringFailureCode =
  | 'validation_failed'
  | 'not_found'
  | 'conflict'
  | 'not_editable'
  /** The actor has no approved instructor profile (SN-FS-IM-F12). */
  | 'not_approved';

export type AuthoringResult<T> =
  | { ok: true; value: T }
  | { ok: false; code: AuthoringFailureCode; message: string };
