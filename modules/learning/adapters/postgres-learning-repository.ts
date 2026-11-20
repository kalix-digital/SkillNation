import type { PoolClient } from 'pg';
import { readAs } from '@/lib/db';
import type { LessonPayload, ProgressUpdate } from '../domain/lesson';
import type { AccessCheck, LearningRepository } from '../ports/learning-repository';

type GateRow = {
  is_preview: boolean;
  is_published: boolean;
  entitled: boolean;
  course_published: boolean;
};

/**
 * YouTube unlisted embeds are how free and preview lessons are delivered (SN-ADR-009). The
 * privacy-enhanced host is required by SN-SEC-001 s8 and ADR-009 consent rules.
 */
function youtubeUrl(assetId: string): string {
  const params = new URLSearchParams({ rel: '0', modestbranding: '1', enablejsapi: '1' });
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(assetId)}?${params.toString()}`;
}

export const postgresLearningRepository: LearningRepository = {
  async checkAccess(accountId: string, courseId: string, lessonId: string): Promise<AccessCheck> {
    return readAs(
      'authenticated',
      async (client: PoolClient) => {
        const result = await client.query<GateRow>(
          'select is_preview, is_published, entitled, course_published from catalogue.lesson_gate($1, $2)',
          [courseId, lessonId],
        );
        const gate = result.rows[0];
        if (!gate || !gate.is_published) return { allowed: false, code: 'lesson_not_found' } as AccessCheck;
        // Unpublishing or archiving removes a course from the catalogue but retains entitlements
        // (SN-FS-CM-F16, SN-FS-CM-F17), so an entitled learner still opens its lessons.
        if (gate.entitled) return { allowed: true, entitled: true } as AccessCheck;
        // Without an entitlement there is nothing to retain: a course that is not live exposes no
        // lessons at all, not even its preview chapters, and a live one gates the rest.
        if (!gate.course_published) {
          return { allowed: false, code: 'preview_not_available' } as AccessCheck;
        }
        if (!gate.is_preview) {
          return { allowed: false, code: 'entitlement_required' } as AccessCheck;
        }
        return { allowed: true, entitled: false } as AccessCheck;
      },
      accountId,
    );
  },

  async lesson(accountId: string, courseId: string, lessonId: string): Promise<LessonPayload | null> {
    return readAs(
      'authenticated',
      async (client) => {
        const result = await client.query<{
          id: string;
          title: string;
          lesson_type: string;
          duration_seconds: number | null;
          body_markdown: string | null;
          media_asset_id: string | null;
          media_source: string | null;
          image_path: string | null;
          resource_name: string | null;
          position: number;
          chapter_position: number;
          lesson_ids: string[] | null;
          completed_at: Date | null;
          position_seconds: number | null;
        }>(
          // One statement for the whole payload: the lesson, the reading order it sits in and the
          // caller's progress. Each was its own round trip, and at this deployment's database
          // latency a round trip costs more than the whole §3.4 budget (SN-ACC-001 §6.3).
          `with target as (
             select l.id, l.title, l.lesson_type::text as lesson_type, l.duration_seconds,
                    l.body_markdown, l.media_asset_id, l.media_source, l.image_path,
                    l.resource_name, l.position, ch.position as chapter_position
             from catalogue.lessons l
             join catalogue.chapters ch on ch.id = l.chapter_id
             where l.id = $1 and l.course_id = $2 and l.is_published
           ), nav as (
             select array_agg(l.id order by ch.position asc, l.position asc) as ids
             from catalogue.chapters ch
             join catalogue.lessons l on l.chapter_id = ch.id
             where ch.course_id = $2 and l.is_published
           )
           select t.*, nav.ids as lesson_ids, p.completed_at, p.position_seconds
           from target t
           cross join nav
           left join enrolment.lesson_progress p
             on p.account_id = $3 and p.lesson_id = t.id`,
          [lessonId, courseId, accountId],
        );

        const row = result.rows[0];
        if (!row) return null;

        // Navigation is resolved here so the player never guesses the next lesson.
        const ids = row.lesson_ids ?? [];
        const index = ids.indexOf(lessonId);

        const media =
          row.media_asset_id && row.media_source === 'youtube'
            ? {
                provider: 'youtube' as const,
                playbackUrl: youtubeUrl(row.media_asset_id),
                expiresAt: null,
              }
            : null;

        return {
          lesson: {
            id: row.id,
            title: row.title,
            type: row.lesson_type,
            durationSeconds: row.duration_seconds,
            body: row.body_markdown,
            imageUrl: row.image_path,
            media,
            resources: row.resource_name ? [{ id: row.id, name: row.resource_name, sizeBytes: null }] : [],
          },
          navigation: {
            previousLessonId: index > 0 ? (ids[index - 1] ?? null) : null,
            nextLessonId: index >= 0 ? (ids[index + 1] ?? null) : null,
          },
          progress: {
            completed: row.completed_at != null,
            positionSeconds: row.position_seconds ?? 0,
          },
        } satisfies LessonPayload;
      },
      accountId,
    );
  },

  async complete(accountId: string, courseId: string, lessonId: string): Promise<ProgressUpdate> {
    return readAs(
      'authenticated',
      async (client) => {
        const result = await client.query<{ completed_at: Date }>(
          `insert into enrolment.lesson_progress (account_id, lesson_id, course_id, completed_at)
           values ($1, $2, $3, now())
           on conflict (account_id, lesson_id) do update
             set completed_at = coalesce(enrolment.lesson_progress.completed_at, now()),
                 updated_at = now()
           returning completed_at`,
          [accountId, lessonId, courseId],
        );

        const progress = await client.query<{
          completed_lessons: number;
          total_lessons: number;
          percent: number;
        }>(
          `select completed_lessons, total_lessons, percent
           from enrolment.course_progress
           where account_id = $1 and course_id = $2`,
          [accountId, courseId],
        );

        const row = progress.rows[0];
        const completed = result.rows[0];
        if (!completed) throw new Error('lesson_progress upsert returned no row');
        return {
          lessonId,
          completedAt: completed.completed_at.toISOString(),
          progress: {
            completedLessons: row?.completed_lessons ?? 0,
            totalLessons: row?.total_lessons ?? 0,
            percent: row?.percent ?? 0,
          },
        };
      },
      accountId,
    );
  },

  async savePosition(
    accountId: string,
    courseId: string,
    lessonId: string,
    positionSeconds: number,
  ): Promise<{ positionSeconds: number }> {
    return readAs(
      'authenticated',
      async (client) => {
        const result = await client.query<{ position_seconds: number }>(
          `insert into enrolment.lesson_progress (account_id, lesson_id, course_id, position_seconds)
           values ($1, $2, $3, $4)
           on conflict (account_id, lesson_id) do update
             set position_seconds = excluded.position_seconds,
                 updated_at = now()
           returning position_seconds`,
          [accountId, lessonId, courseId, positionSeconds],
        );
        const saved = result.rows[0];
        if (!saved) throw new Error('lesson_progress upsert returned no row');
        return { positionSeconds: saved.position_seconds };
      },
      accountId,
    );
  },
};
