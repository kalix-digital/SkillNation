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
