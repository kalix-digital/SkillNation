import type { CourseDecisionRecord, CourseReview, ReviewQueueCourse } from '../domain/moderation';
import type { ModerationRepository } from '../ports/moderation-repository';
import { postgresModerationRepository } from '../adapters/postgres-moderation-repository';
import { isCourseId } from './ids';

/**
 * The review reads (SN-FS-ADM-F30, SN-CMS-001 §5.6).
 *
 * Both are plain reads under row-level security: the owner sees the decisions recorded on their own
 * course (`course_moderation_owner_read`) and a reviewer sees every course their staff role admits.
 * No transition goes through here — submission and decisions are the two security-definer functions.
 */

/** The editor's review state: F13's lifecycle pair, the submitted date and the last note. */
export async function getCourseReview(
  actorId: string,
  courseId: string,
  repository: ModerationRepository = postgresModerationRepository,
): Promise<CourseReview | null> {
  if (!isCourseId(courseId)) return null;
  return repository.review(actorId, courseId);
}

/** F30's queue: submitted and pending, oldest first, with the curriculum sample and prior decisions. */
export async function listCourseReviewQueue(
  actorId: string,
  repository: ModerationRepository = postgresModerationRepository,
): Promise<ReviewQueueCourse[]> {
  return repository.queue(actorId);
}

/**
 * Every decision recorded on one course, newest first (F14's history, SN-CMS-001 §5.6). The owner
 * reads their own; a reviewer reads any course their staff role admits.
 */
export async function getModerationHistory(
  actorId: string,
  courseId: string,
  repository: ModerationRepository = postgresModerationRepository,
): Promise<CourseDecisionRecord[]> {
  if (!isCourseId(courseId)) return [];
  return repository.history(actorId, courseId);
}
