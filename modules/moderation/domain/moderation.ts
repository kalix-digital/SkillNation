/**
 * Course submission and moderation (SN-FS-CM-001 §4 F13/F14, SN-FS-ADM-001 F30/F31).
 *
 * Declarations only — the state machine, the readiness checklist, the reason rule and the
 * self-review ban are enforced by `catalogue.submit_course` and `catalogue.decide_course`
 * (SN-CMS-001 D1), and the use cases mirror the answer the caller can act on.
 */

/** F13's review state: `submitted` on the lifecycle with `pending` on moderation (SN-CMS-001 D2). */
export type CourseReviewState = {
  id: string;
  lifecycle: string;
  moderation: string;
  /** Set by submission, cleared by any decision (SN-CMS-001 D7). */
  submittedAt: string | null;
};

/** The three answers SN-API-104 accepts. */
export type CourseDecision = 'approve' | 'reject' | 'request_changes';

/** A decided course, as the console and the owner's notice see it. */
export type DecidedCourse = CourseReviewState & {
  /** The reviewer's reason, echoed for the confirmation message; null on approval. */
  reason: string | null;
};

/** One recorded decision, read by the owner's editor and by the queue. */
export type CourseDecisionRecord = {
  decision: CourseDecision;
  /** The reviewer's note; null on approval (D6). */
  reason: string | null;
  decidedAt: string;
};

/** F13's review state plus the last thing a reviewer said (SN-CMS-001 §5.6). */
export type CourseReview = CourseReviewState & {
  lastDecision: CourseDecisionRecord | null;
};

/** One chapter of F30's curriculum sample. */
export type QueueChapter = {
  title: string;
  lessons: number;
};

/** One row of the review queue (SN-FS-ADM-F30, SN-CMS-001 §5.6). */
export type ReviewQueueCourse = {
  id: string;
  slug: string;
  title: string;
  /** The owning instructor's public display name. */
  owner: string;
  submittedAt: string | null;
  /** Age in whole hours since `submitted_at`, which autosave never moves (D7). */
  ageHours: number;
  chapters: QueueChapter[];
  /** The three most recent decisions, newest first. */
  priorDecisions: CourseDecisionRecord[];
};
