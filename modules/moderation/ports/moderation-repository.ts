import type {
  CourseDecision,
  CourseDecisionRecord,
  CourseReview,
  CourseReviewState,
  ReviewQueueCourse,
} from '../domain/moderation';

/**
 * What the database says about a submission (SN-CMS-001 §5.2).
 *
 * `submit_course` raises its refusals as SQLSTATE plus a message, with the failing checklist item
 * in the HINT and the reason field in the DETAIL, so the adapter turns them back into these cases
 * and the use case never parses prose.
 */
export type SubmitCourseResult =
  | { status: 'ok'; course: CourseReviewState }
  | { status: 'unauthenticated' }
  | { status: 'forbidden' }
  | { status: 'not_found' }
  | { status: 'invalid_state' }
  /** F12 blocked the submission; `field` is the `ReadinessId` the editor's checklist uses. */
  | { status: 'not_ready'; field: string };

/** The refusals `decide_course` shares with the submission, plus the reason rule (SN-CMS-001 D6). */
export type DecideCourseResult =
  | { status: 'ok'; course: CourseReviewState }
  | { status: 'unauthenticated' }
  | { status: 'forbidden' }
  | { status: 'not_found' }
  | { status: 'invalid_state' }
  | { status: 'validation_failed'; field: string };

/** Persistence port (SN-SDD-001 s4). Each transition is one security-definer function. */
export interface ModerationRepository {
  /** POST /api/v1/instructor/courses/{courseId}/submit (SN-API-049, F13). */
  submit(actorId: string, courseId: string): Promise<SubmitCourseResult>;
  /** POST /api/v1/admin/courses/{courseId}/decision (SN-API-104, F14, F30/F31). */
  decide(
    actorId: string,
    courseId: string,
    decision: CourseDecision,
    reason: string | null,
    correlationId: string,
  ): Promise<DecideCourseResult>;
  /** The owner's or a reviewer's view of one course's review state. */
  review(actorId: string, courseId: string): Promise<CourseReview | null>;
  /** F30's queue: courses waiting for a decision, oldest submission first. */
  queue(actorId: string): Promise<ReviewQueueCourse[]>;
  /** Every decision on one course, newest first (the owner's review history). */
  history(actorId: string, courseId: string): Promise<CourseDecisionRecord[]>;
}
