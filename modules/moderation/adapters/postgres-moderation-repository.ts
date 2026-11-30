import type { PoolClient } from 'pg';
import { readAs } from '@/lib/db';
import type { CourseDecision, CourseReviewState } from '../domain/moderation';
import type {
  DecideCourseResult,
  ModerationRepository,
  SubmitCourseResult,
} from '../ports/moderation-repository';

/**
 * The two transition functions (SN-CMS-001 §5.2/§5.4), called as the signed-in account so
 * `auth.uid()` is the caller the functions guard. Nothing here writes the review columns itself:
 * the guard from G1 refuses an application-role update, which is the point of moving the
 * transitions into security-definer functions (D1).
 */

type CourseRow = {
  id: string;
  lifecycle_state: string;
  moderation_state: string;
  submitted_at: Date | null;
};

function toState(row: CourseRow): CourseReviewState {
  return {
    id: row.id,
    lifecycle: row.lifecycle_state,
    moderation: row.moderation_state,
    submittedAt: row.submitted_at ? row.submitted_at.toISOString() : null,
  };
}

type Refusal = {
  code: string | undefined;
  message: string;
  detail: string;
  hint: string;
};

function refusal(error: unknown): Refusal {
  const source = error as { code?: string; detail?: string; hint?: string };
  return {
    code: source?.code,
    message: error instanceof Error ? error.message : '',
    detail: source?.detail ?? '',
    hint: source?.hint ?? '',
  };
}

/**
 * `validate_course_readiness` raises `22023 course_not_ready` with `detail = 'readiness'` and the
 * failing item in the HINT; `decide_course` raises `22023 validation_failed` with the field in the
 * DETAIL; `invalid_state` is the same SQLSTATE with its own message (SN-CMS-001 §5.2, §5.4).
 */
function submitRefusal(error: unknown): SubmitCourseResult {
  const { code, message, hint } = refusal(error);

  if (message.includes('course_not_ready')) return { status: 'not_ready', field: hint || 'readiness' };
  if (message.includes('invalid_state')) return { status: 'invalid_state' };
  if (message.includes('unauthenticated')) return { status: 'unauthenticated' };
  if (message.includes('forbidden') || code === '42501') return { status: 'forbidden' };
  if (message.includes('not_found') || code === 'P0002') return { status: 'not_found' };
  if (code === '22023') return { status: 'not_ready', field: hint || 'readiness' };

  throw error;
}

function decideRefusal(error: unknown): DecideCourseResult {
  const { code, message, detail } = refusal(error);

  if (message.includes('validation_failed')) {
    return { status: 'validation_failed', field: detail || 'reason' };
  }
  if (message.includes('invalid_state')) return { status: 'invalid_state' };
  if (message.includes('unauthenticated')) return { status: 'unauthenticated' };
  if (message.includes('forbidden') || code === '42501') return { status: 'forbidden' };
  if (message.includes('not_found') || code === 'P0002') return { status: 'not_found' };
  if (code === '22023') return { status: 'validation_failed', field: detail || 'reason' };

  throw error;
}

export const postgresModerationRepository: ModerationRepository = {
  async submit(actorId: string, courseId: string): Promise<SubmitCourseResult> {
    try {
      const course = await readAs(
        'authenticated',
        async (client: PoolClient) => {
          const result = await client.query<CourseRow>(
            `select id, lifecycle_state::text as lifecycle_state,
                    moderation_state::text as moderation_state, submitted_at
             from catalogue.submit_course($1::uuid)`,
            [courseId],
          );
          const row = result.rows[0];
          if (!row) throw new Error('submit_course returned no row');
          return toState(row);
        },
        actorId,
      );
      return { status: 'ok', course };
    } catch (error) {
      return submitRefusal(error);
    }
  },

  async decide(
    actorId: string,
    courseId: string,
    decision: CourseDecision,
    reason: string | null,
    correlationId: string,
  ): Promise<DecideCourseResult> {
    try {
      const course = await readAs(
        'authenticated',
        async (client: PoolClient) => {
          const result = await client.query<CourseRow>(
            `select id, lifecycle_state::text as lifecycle_state,
                    moderation_state::text as moderation_state, submitted_at
             from catalogue.decide_course($1::uuid, $2::catalogue.moderation_decision, $3::text, $4::text)`,
            [courseId, decision, reason, correlationId],
          );
          const row = result.rows[0];
          if (!row) throw new Error('decide_course returned no row');
          return toState(row);
        },
        actorId,
      );
      return { status: 'ok', course };
    } catch (error) {
      return decideRefusal(error);
    }
  },
};
