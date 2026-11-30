import { randomUUID } from 'node:crypto';
import type { CourseDecision, CourseReviewState } from '../domain/moderation';
import type { ModerationRepository } from '../ports/moderation-repository';
import { postgresModerationRepository } from '../adapters/postgres-moderation-repository';
import { isCourseId } from './ids';

const DECISIONS: CourseDecision[] = ['approve', 'reject', 'request_changes'];
const REASON_MIN = 10;
const REASON_MAX = 1000;

export type DecideCourseOutcome =
  | { ok: true; course: CourseReviewState; decision: CourseDecision; reason: string | null }
  | { ok: false; code: 'validation_failed'; message: string; fields: Record<string, string> }
  | { ok: false; code: 'unauthenticated' | 'forbidden' | 'not_found' | 'invalid_state'; message: string };

/**
 * POST /api/v1/admin/courses/{courseId}/decision (SN-API-104, F14, SN-FS-ADM-001 F30/F31).
 *
 * SN-CMS-001 D6: a reason of 10–1000 characters is required to reject or request changes and is
 * refused on approval. `decide_course` enforces the same rule, the staff guard and SN-BR-209's
 * self-review ban; this copy spares the round trip. The correlation id is generated here and rides
 * into the audit row.
 */
export async function decideCourse(
  actorId: string,
  courseId: string,
  body: unknown,
  repository: ModerationRepository = postgresModerationRepository,
): Promise<DecideCourseOutcome> {
  if (!isCourseId(courseId)) {
    return { ok: false, code: 'not_found', message: 'That course does not exist.' };
  }

  const { decision, reason } = (body ?? {}) as Record<string, unknown>;
  if (typeof decision !== 'string' || !DECISIONS.includes(decision as CourseDecision)) {
    return {
      ok: false,
      code: 'validation_failed',
      message: 'Please correct the highlighted fields.',
      fields: { decision: 'Choose approve, reject or request changes.' },
    };
  }

  const text = typeof reason === 'string' ? reason.trim() : '';
  const fields: Record<string, string> = {};
  if (decision === 'approve' && text.length > 0) {
    fields.reason = 'Approval does not take a reason.';
  }
  if (decision !== 'approve' && (text.length < REASON_MIN || text.length > REASON_MAX)) {
    fields.reason = 'Give a reason between 10 and 1,000 characters.';
  }
  if (Object.keys(fields).length > 0) {
    return { ok: false, code: 'validation_failed', message: 'Please correct the highlighted fields.', fields };
  }

  const result = await repository.decide(
    actorId,
    courseId,
    decision as CourseDecision,
    text || null,
    randomUUID(),
  );

  switch (result.status) {
    case 'ok':
      return {
        ok: true,
        course: result.course,
        decision: decision as CourseDecision,
        reason: text || null,
      };
    case 'validation_failed':
      return {
        ok: false,
        code: 'validation_failed',
        message: 'Please correct the highlighted fields.',
        fields: { [result.field]: 'The review function rejected this field.' },
      };
    case 'forbidden':
      return { ok: false, code: 'forbidden', message: 'Staff access only.' };
    case 'not_found':
      return { ok: false, code: 'not_found', message: 'That course does not exist.' };
    case 'invalid_state':
      return {
        ok: false,
        code: 'invalid_state',
        message: 'That course is not waiting for a decision.',
      };
    default:
      return { ok: false, code: 'unauthenticated', message: 'Sign in to continue.' };
  }
}
