import type { PoolClient } from 'pg';
import { readAs } from '@/lib/db';
import type {
  CourseDecision,
  CourseDecisionRecord,
  CourseReview,
  CourseReviewState,
  ReviewQueueCourse,
} from '../domain/moderation';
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

type ReviewRow = {
  id: string;
  lifecycle_state: string;
  moderation_state: string;
  submitted_at: Date | null;
  last_decision: string | null;
  last_reason: string | null;
  last_decided_at: Date | null;
};

type QueueRow = {
  id: string;
  slug: string;
  title: string;
  owner: string;
  submitted_at: Date | null;
  chapters: { title: string; lessons: number }[] | null;
  prior: { decision: string; reason: string | null; decidedAt: string }[] | null;
};

function record(
  decision: string | null,
  reason: string | null,
  decidedAt: Date | string | null,
): CourseDecisionRecord | null {
  if (!decision || !decidedAt) return null;
  return {
    decision: decision as CourseDecision,
    reason,
    decidedAt: decidedAt instanceof Date ? decidedAt.toISOString() : decidedAt,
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

  async review(actorId: string, courseId: string): Promise<CourseReview | null> {
    return readAs(
      'authenticated',
      async (client) => {
        const result = await client.query<ReviewRow>(
          `select c.id, c.lifecycle_state::text as lifecycle_state,
                  c.moderation_state::text as moderation_state, c.submitted_at,
                  d.decision::text as last_decision, d.reason as last_reason,
                  d.created_at as last_decided_at
           from catalogue.courses c
           left join lateral (
             select m.decision, m.reason, m.created_at
             from catalogue.course_moderation m
             where m.course_id = c.id
             order by m.created_at desc
             limit 1
           ) d on true
           where c.id = $1 and c.deleted_at is null`,
          [courseId],
        );
        const row = result.rows[0];
        if (!row) return null;
        return {
          ...toState(row),
          lastDecision: record(row.last_decision, row.last_reason, row.last_decided_at),
        };
      },
      // The row-level policies read `auth.uid()`: the owner sees their own course, and a reviewer's
      // staff role admits every course.
      actorId,
    );
  },

  async history(actorId: string, courseId: string): Promise<CourseDecisionRecord[]> {
    return readAs(
      'authenticated',
      async (client) => {
        const result = await client.query<{
          decision: string;
          reason: string | null;
          created_at: Date;
        }>(
          `select decision::text as decision, reason, created_at
           from catalogue.course_moderation
           where course_id = $1
           order by created_at desc`,
          [courseId],
        );
        return result.rows
          .map((row) => record(row.decision, row.reason, row.created_at))
          .filter((entry): entry is CourseDecisionRecord => entry !== null);
      },
      // The owner reads their own decisions (`course_moderation_owner_read`) and a reviewer reads
      // every course their staff role admits.
      actorId,
    );
  },

  async queue(actorId: string): Promise<ReviewQueueCourse[]> {
    return readAs(
      'authenticated',
      async (client) => {
        const result = await client.query<QueueRow>(
          `select c.id, c.slug, c.title,
                  coalesce(p.display_name, 'An instructor') as owner,
                  c.submitted_at,
                  (select json_agg(json_build_object(
                            'title', ch.title,
                            'lessons', (select count(*) from catalogue.lessons l
                                         where l.chapter_id = ch.id))
                          order by ch.position)
                     from catalogue.chapters ch
                    where ch.course_id = c.id) as chapters,
                  (select json_agg(json_build_object(
                            'decision', d.decision::text,
                            'reason', d.reason,
                            'decidedAt', d.created_at)
                          order by d.created_at desc)
                     from (select m.decision, m.reason, m.created_at
                             from catalogue.course_moderation m
                            where m.course_id = c.id
                            order by m.created_at desc
                            limit 3) d) as prior
           from catalogue.courses c
           left join identity.profiles p on p.account_id = c.owner_account_id
           where c.deleted_at is null
             and c.lifecycle_state = 'submitted'
             and c.moderation_state = 'pending'
           order by c.submitted_at asc nulls last
           limit 100`,
        );

        const now = Date.now();
        return result.rows.map((row) => ({
          id: row.id,
          slug: row.slug,
          title: row.title,
          owner: row.owner,
          submittedAt: row.submitted_at ? row.submitted_at.toISOString() : null,
          ageHours: row.submitted_at
            ? Math.max(0, Math.floor((now - row.submitted_at.getTime()) / 3_600_000))
            : 0,
          chapters: (row.chapters ?? []).map((chapter) => ({
            title: chapter.title,
            lessons: Number(chapter.lessons),
          })),
          priorDecisions: (row.prior ?? [])
            .map((prior) => record(prior.decision, prior.reason, prior.decidedAt))
            .filter((prior): prior is CourseDecisionRecord => prior !== null),
        }));
      },
      // Staff-only by policy: the queue reads `courses_read`, which admits the three reviewer roles.
      actorId,
    );
  },
};
