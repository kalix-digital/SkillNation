import type { CourseReviewState } from '../domain/moderation';
import type { ModerationRepository } from '../ports/moderation-repository';
import { postgresModerationRepository } from '../adapters/postgres-moderation-repository';
import { isCourseId } from './ids';

export type SubmitCourseOutcome =
  | { ok: true; course: CourseReviewState }
  | { ok: false; code: 'not_ready'; message: string; fields: Record<string, string> }
  | { ok: false; code: 'unauthenticated' | 'forbidden' | 'not_found' | 'invalid_state'; message: string };

/**
 * POST /api/v1/instructor/courses/{courseId}/submit (SN-API-049, SN-FS-CM-001 F13).
 *
 * The checklist is not re-implemented here: `submit_course` reproduces F12 against the rows and
 * answers with the failing `ReadinessId`, which this use case returns as the field the editor
 * already labels. The page's `courseReadiness` stays the explanation before the call.
 */
export async function submitCourse(
  actorId: string,
  courseId: string,
  repository: ModerationRepository = postgresModerationRepository,
): Promise<SubmitCourseOutcome> {
  if (!isCourseId(courseId)) {
    return { ok: false, code: 'not_found', message: 'That course does not exist.' };
  }

  const result = await repository.submit(actorId, courseId);

  switch (result.status) {
    case 'ok':
      return { ok: true, course: result.course };
    case 'not_ready':
      return {
        ok: false,
        code: 'not_ready',
        message: 'Finish the checklist before submitting this course.',
        fields: { [result.field]: 'This item blocks submission.' },
      };
    case 'forbidden':
      return { ok: false, code: 'forbidden', message: 'You cannot submit this course.' };
    case 'not_found':
      return { ok: false, code: 'not_found', message: 'That course does not exist.' };
    case 'invalid_state':
      return { ok: false, code: 'invalid_state', message: 'Only a draft course can be submitted.' };
    default:
      return { ok: false, code: 'unauthenticated', message: 'Sign in to continue.' };
  }
}
