import type { PoolClient } from 'pg';
import { readAs } from '@/lib/db';
import { notifyEnrolment } from '@/modules/notifications';
import { decodeCursor, encodeCursor } from '@/lib/pagination/cursor';
import type {
  DailyActivity,
  EnrolmentDetail,
  EnrolmentSource,
  EnrolmentStatus,
  EnrolmentSummary,
  Progress,
} from '../domain/enrolment';
import type {
  EnrolLookup,
  EnrolmentRepository,
  ListEnrolmentsResult,
} from '../ports/enrolment-repository';

type EnrolmentRow = {
  course_id: string;
  slug: string;
  title: string;
  thumbnail_path: string | null;
  category_slug: string;
  category_name: string;
  status: EnrolmentStatus;
  source: EnrolmentSource;
  enrolled_at: Date;
  last_activity_at: Date | null;
  completed_at: Date | null;
  completed_lessons: number | null;
  total_lessons: number | null;
  percent: number | null;
  next_lesson_id: string | null;
  next_lesson_title: string | null;
  instructor_name: string | null;
  duration_seconds: number | null;
  learned_seconds: number | null;
  sort_key: Date;
};

const ZERO_PROGRESS: Progress = { completedLessons: 0, totalLessons: 0, percent: 0 };

function toProgress(row: { completed_lessons: number | null; total_lessons: number | null; percent: number | null }): Progress {
  return {
    completedLessons: row.completed_lessons ?? 0,
    totalLessons: row.total_lessons ?? 0,
    percent: row.percent ?? 0,
  };
}

function toSummary(row: EnrolmentRow): EnrolmentSummary {
  return {
    courseId: row.course_id,
    slug: row.slug,
    title: row.title,
    thumbnailUrl: null, // object storage signing arrives with uploads in R2
    category: { slug: row.category_slug, name: row.category_name },
    status: row.status,
    source: row.source,
    enrolledAt: row.enrolled_at.toISOString(),
    lastActivityAt: row.last_activity_at ? row.last_activity_at.toISOString() : null,
    completedAt: row.completed_at ? row.completed_at.toISOString() : null,
    progress: toProgress(row),
    durationMinutes:
      row.duration_seconds === null ? null : Math.max(1, Math.round(row.duration_seconds / 60)),
    learnedSeconds: row.learned_seconds ?? 0,
    nextLesson:
      row.next_lesson_id && row.next_lesson_title
        ? { id: row.next_lesson_id, title: row.next_lesson_title }
        : null,
    instructorName: row.instructor_name,
  };
}

export const postgresEnrolmentRepository: EnrolmentRepository = {
  async enrol(accountId: string, slug: string): Promise<EnrolLookup> {
    return readAs(
      'authenticated',
      async (client: PoolClient) => {
        const course = await client.query<{
          id: string;
          slug: string;
          title: string;
          access_type: string;
          lifecycle_state: string;
          moderation_state: string;
        }>(
          `select id, slug, title, access_type::text, lifecycle_state::text, moderation_state::text
           from catalogue.courses
           where slug = $1 and deleted_at is null`,
          [slug],
        );

        const row = course.rows[0];
        if (!row) return { status: 'missing' } as EnrolLookup;
        if (row.lifecycle_state !== 'published' || row.moderation_state !== 'approved') {
          return { status: 'unpublished', courseId: row.id } as EnrolLookup;
        }
        try {
          // A free course is enrolled directly; a paid one only when the learner already holds the
          // entitlement it unlocks (P11-1 slice E). Referral unlocks remain R4.
          const result =
            row.access_type === 'free'
              ? await client.query<{
                  enrolment_id: string;
                  entitlement_id: string;
                  already_enrolled: boolean;
                }>('select * from enrolment.enrol_free($1)', [row.id])
              : await client.query<{
                  enrolment_id: string;
                  entitlement_id: string;
                  already_enrolled: boolean;
                  source: string;
                }>('select * from enrolment.enrol_entitled($1)', [row.id]);

          const enrolment = result.rows[0];
          if (!enrolment) throw new Error('enrol_free returned no row');

          // Same transaction as the enrolment (SN-ADR-010): the notice exists exactly when the
          // enrolment does, and a re-enrolment does not send a second receipt.
          if (!enrolment.already_enrolled) {
            await notifyEnrolment(client, {
              accountId,
              courseId: row.id,
              courseTitle: row.title,
            });
          }

          return {
            status: 'ok',
            courseId: row.id,
            enrolmentId: enrolment.enrolment_id,
            entitlementId: enrolment.entitlement_id,
            source:
              row.access_type === 'free'
                ? 'free'
                : (('source' in enrolment ? enrolment.source : 'purchase') as EnrolmentSource),
            alreadyEnrolled: enrolment.already_enrolled,
          } as EnrolLookup;
        } catch (error) {
          const message = error instanceof Error ? error.message : '';
          if (message.includes('account_inactive')) return { status: 'inactive_account' } as EnrolLookup;
          // 0020: the function refuses protected actions for an unverified address (PRD US-02).
          if (message.includes('email_unverified')) return { status: 'email_unverified' } as EnrolLookup;
          if (message.includes('course_not_published')) {
            return { status: 'unpublished', courseId: row.id } as EnrolLookup;
          }
          if (message.includes('course_not_found')) return { status: 'missing' } as EnrolLookup;
          // Slice E: a paid course without the entitlement is the same refusal the free path gives.
          if (message.includes('entitlement_required')) {
            return { status: 'not_free', courseId: row.id } as EnrolLookup;
          }
          throw error;
        }
      },
      accountId,
    );
  },

  async progressFor(accountId: string, courseId: string): Promise<Progress> {
    return readAs(
      'authenticated',
      async (client) => {
        const result = await client.query<{
          completed_lessons: number;
          total_lessons: number;
          percent: number;
        }>(
          `select completed_lessons, total_lessons, percent
           from enrolment.course_progress
           where account_id = $1 and course_id = $2`,
          [accountId, courseId],
        );
        return result.rows[0] ? toProgress(result.rows[0]) : ZERO_PROGRESS;
      },
      accountId,
    );
  },

  async list(accountId: string, limit: number, cursor: string | null): Promise<ListEnrolmentsResult> {
    const decoded = decodeCursor(cursor);
    return readAs(
      'authenticated',
      async (client) => {
        const params: unknown[] = [accountId];
        const where = [`e.account_id = $1`, `e.status <> 'cancelled'`];

        if (decoded) {
          params.push(decoded.key, decoded.id);
          where.push(
            `(coalesce(e.last_activity_at, e.enrolled_at), e.course_id) < ($${params.length - 1}::timestamptz, $${params.length}::uuid)`,
          );
        }

        params.push(limit + 1);

        const result = await client.query<EnrolmentRow>(
          `select e.course_id, c.slug, c.title, c.thumbnail_path,
                  cat.slug as category_slug, cat.name as category_name,
                  ipn.display_name as instructor_name,
                  e.status::text, e.source::text,
                  e.enrolled_at, e.last_activity_at, e.completed_at,
                  cp.completed_lessons, cp.total_lessons, cp.percent,
                  nl.id as next_lesson_id, nl.title as next_lesson_title,
                  dl.seconds::int as duration_seconds,
                  lv.seconds::int as learned_seconds,
                  coalesce(e.last_activity_at, e.enrolled_at) as sort_key
           from enrolment.enrolments e
           join catalogue.courses c on c.id = e.course_id
           join catalogue.categories cat on cat.id = c.category_id
           left join instructor.instructor_profiles ip on ip.id = c.instructor_profile_id
           left join identity.profiles ipn on ipn.account_id = ip.account_id
           left join enrolment.course_progress cp
             on cp.account_id = e.account_id and cp.course_id = e.course_id
           left join lateral (
             select l.id, l.title
             from catalogue.chapters ch
             join catalogue.lessons l on l.chapter_id = ch.id
             left join enrolment.lesson_progress lp
               on lp.account_id = e.account_id and lp.lesson_id = l.id
             where ch.course_id = e.course_id
               and l.is_published
               and lp.completed_at is null
             order by ch.position asc, l.position asc
             limit 1
           ) nl on true
           left join lateral (
             select sum(l.duration_seconds) as seconds
             from catalogue.chapters ch
             join catalogue.lessons l on l.chapter_id = ch.id
             where ch.course_id = e.course_id and l.is_published
           ) dl on true
           left join lateral (
             select sum(case when lp.completed_at is not null then coalesce(l.duration_seconds, 0)
                             else coalesce(lp.position_seconds, 0) end) as seconds
             from catalogue.chapters ch
             join catalogue.lessons l on l.chapter_id = ch.id
             left join enrolment.lesson_progress lp
               on lp.account_id = e.account_id and lp.lesson_id = l.id
             where ch.course_id = e.course_id and l.is_published and lp.lesson_id is not null
           ) lv on true
           where ${where.join(' and ')}
           order by sort_key desc, e.course_id desc
           limit $${params.length}`,
          params,
        );

        const hasMore = result.rows.length > limit;
        const page = hasMore ? result.rows.slice(0, limit) : result.rows;
        const last = page.at(-1);

        return {
          items: page.map(toSummary),
          nextCursor:
            hasMore && last
              ? encodeCursor({ key: last.sort_key.toISOString(), id: last.course_id })
              : null,
        };
      },
      accountId,
    );
  },

  async detail(accountId: string, courseId: string): Promise<EnrolmentDetail | null> {
    return readAs(
      'authenticated',
      async (client) => {
        const enrolment = await client.query<{
          id: string;
          status: EnrolmentStatus;
          source: EnrolmentSource;
          enrolled_at: Date;
          completed_at: Date | null;
          last_activity_at: Date | null;
          slug: string;
          title: string;
          completed_lessons: number | null;
          total_lessons: number | null;
          percent: number | null;
        }>(
          `select e.id, e.status::text, e.source::text, e.enrolled_at, e.completed_at, e.last_activity_at,
                  c.slug, c.title, cp.completed_lessons, cp.total_lessons, cp.percent
           from enrolment.enrolments e
           join catalogue.courses c on c.id = e.course_id
           left join enrolment.course_progress cp
             on cp.account_id = e.account_id and cp.course_id = e.course_id
           where e.account_id = $1 and e.course_id = $2 and e.status <> 'cancelled'`,
          [accountId, courseId],
        );

        const row = enrolment.rows[0];
        if (!row) return null;

        const lessons = await client.query<{
          chapter_id: string;
          chapter_title: string;
          chapter_position: number;
          lesson_id: string;
          lesson_title: string;
          lesson_type: string;
          lesson_position: number;
          duration_seconds: number | null;
          completed_at: Date | null;
          position_seconds: number | null;
        }>(
          `select ch.id as chapter_id, ch.title as chapter_title, ch.position as chapter_position,
                  l.id as lesson_id, l.title as lesson_title, l.lesson_type::text,
                  l.position as lesson_position, l.duration_seconds,
                  lp.completed_at, lp.position_seconds
           from catalogue.chapters ch
           join catalogue.lessons l on l.chapter_id = ch.id and l.is_published
           left join enrolment.lesson_progress lp
             on lp.account_id = $1 and lp.lesson_id = l.id
           where ch.course_id = $2
           order by ch.position asc, l.position asc`,
          [accountId, courseId],
        );

        const chapters: EnrolmentDetail['chapters'] = [];
        const byId = new Map<string, EnrolmentDetail['chapters'][number]>();

        for (const lesson of lessons.rows) {
          let chapter = byId.get(lesson.chapter_id);
          if (!chapter) {
            chapter = {
              id: lesson.chapter_id,
              title: lesson.chapter_title,
              position: lesson.chapter_position,
              lessons: [],
            };
            byId.set(lesson.chapter_id, chapter);
            chapters.push(chapter);
          }
          chapter.lessons.push({
            id: lesson.lesson_id,
            title: lesson.lesson_title,
            type: lesson.lesson_type,
            position: lesson.lesson_position,
            durationSeconds: lesson.duration_seconds,
            completed: lesson.completed_at !== null,
            positionSeconds: lesson.position_seconds ?? 0,
          });
        }

        return {
          enrolmentId: row.id,
          courseId,
          slug: row.slug,
          title: row.title,
          status: row.status,
          source: row.source,
          enrolledAt: row.enrolled_at.toISOString(),
          completedAt: row.completed_at ? row.completed_at.toISOString() : null,
          lastActivityAt: row.last_activity_at ? row.last_activity_at.toISOString() : null,
          progress: toProgress(row),
          chapters,
        };
      },
      accountId,
    );
  },

  async entitled(accountId: string, courseId: string): Promise<boolean> {
    return readAs(
      'authenticated',
      async (client) => {
        const result = await client.query(
          `select 1 from enrolment.entitlements
           where account_id = $1 and course_id = $2 and revoked_at is null
             and (expires_at is null or expires_at > now())`,
          [accountId, courseId],
        );
        return result.rowCount !== null && result.rowCount > 0;
      },
      accountId,
    );
  },

  async dailyActivity(accountId: string, days: number): Promise<DailyActivity[]> {
    return readAs(
      'authenticated',
      async (client) => {
        const result = await client.query<{ day: Date; completed_lessons: number }>(
          `select gs.day::date as day, coalesce(da.completed_lessons, 0)::int as completed_lessons
           from generate_series(
             (current_date - (($2::int - 1) * interval '1 day'))::date,
             current_date,
             interval '1 day'
           ) as gs(day)
           left join (
             select (completed_at at time zone 'UTC')::date as day, count(*)::int as completed_lessons
             from enrolment.lesson_progress
             where account_id = $1 and completed_at is not null
               and completed_at >= (current_date - (($2::int - 1) * interval '1 day'))
             group by 1
           ) da on da.day = gs.day::date
           order by gs.day asc`,
          [accountId, days],
        );
        return result.rows.map((row) => ({
          day: row.day.toISOString().slice(0, 10),
          completedLessons: row.completed_lessons,
        }));
      },
      accountId,
    );
  },

  async exists(accountId: string, courseId: string): Promise<boolean> {
    return readAs(
      'authenticated',
      async (client) => {
        const result = await client.query(
          `select 1 from enrolment.enrolments
           where account_id = $1 and course_id = $2 and status <> 'cancelled'`,
          [accountId, courseId],
        );
        return result.rowCount !== null && result.rowCount > 0;
      },
      accountId,
    );
  },
};
