import { getPool, readAs } from '@/lib/db';
import type { AccountExport, ExportedEnrolment } from '../domain/account-export';

/** Reads the learner's own rows through RLS and records the export request (SN-FS-SM-F13). */

type ProfileRow = {
  display_name: string | null;
  bio: string | null;
  locale: string | null;
  country_code: string | null;
  created_at: Date;
  status: string;
};

type EnrolmentRow = {
  course_id: string;
  slug: string;
  title: string;
  status: string;
  source: string;
  enrolled_at: Date;
  last_activity_at: Date | null;
  completed_at: Date | null;
  completed_lessons: number | null;
  total_lessons: number | null;
  percent: number | null;
};

type LessonRow = {
  course_id: string;
  lesson_id: string;
  title: string;
  completed_at: Date | null;
  position_seconds: number | null;
};

export async function collectExport(accountId: string, email: string): Promise<AccountExport> {
  return readAs(
    'authenticated',
    async (client) => {
      const account = await client.query<ProfileRow>(
        `select a.status::text as status, a.created_at,
                p.display_name, p.bio, p.locale, p.country_code
         from identity.accounts a
         left join identity.profiles p on p.account_id = a.id
         where a.id = $1`,
        [accountId],
      );
      const row = account.rows[0];

      const verified = await client.query<{ email_verified_at: Date | null }>(
        `select email_verified_at from identity.accounts where id = $1`,
        [accountId],
      );

      const enrolments = await client.query<EnrolmentRow>(
        `select e.course_id, c.slug, c.title, e.status::text, e.source::text,
                e.enrolled_at, e.last_activity_at, e.completed_at,
                cp.completed_lessons, cp.total_lessons, cp.percent
         from enrolment.enrolments e
         join catalogue.courses c on c.id = e.course_id
         left join enrolment.course_progress cp
           on cp.account_id = e.account_id and cp.course_id = e.course_id
         where e.account_id = $1
         order by e.enrolled_at desc`,
        [accountId],
      );

      const lessons = await client.query<LessonRow>(
        `select ch.course_id, l.id as lesson_id, l.title, lp.completed_at, lp.position_seconds
         from enrolment.lesson_progress lp
         join catalogue.lessons l on l.id = lp.lesson_id
         join catalogue.chapters ch on ch.id = l.chapter_id
         where lp.account_id = $1
         order by ch.course_id, ch.position, l.position`,
        [accountId],
      );

      const lessonsByCourse = new Map<string, LessonRow[]>();
      for (const lesson of lessons.rows) {
        const list = lessonsByCourse.get(lesson.course_id) ?? [];
        list.push(lesson);
        lessonsByCourse.set(lesson.course_id, list);
      }

      const exportedEnrolments: ExportedEnrolment[] = enrolments.rows.map((enrolment) => ({
        courseId: enrolment.course_id,
        slug: enrolment.slug,
        title: enrolment.title,
        status: enrolment.status,
        source: enrolment.source,
        enrolledAt: enrolment.enrolled_at.toISOString(),
        lastActivityAt: enrolment.last_activity_at ? enrolment.last_activity_at.toISOString() : null,
        completedAt: enrolment.completed_at ? enrolment.completed_at.toISOString() : null,
        progress: {
          completedLessons: enrolment.completed_lessons ?? 0,
          totalLessons: enrolment.total_lessons ?? 0,
          percent: enrolment.percent ?? 0,
        },
        lessons: (lessonsByCourse.get(enrolment.course_id) ?? []).map((lesson) => ({
          lessonId: lesson.lesson_id,
          title: lesson.title,
          completedAt: lesson.completed_at ? lesson.completed_at.toISOString() : null,
          positionSeconds: lesson.position_seconds ?? 0,
        })),
      }));

      return {
        exportedAt: new Date().toISOString(),
        account: {
          id: accountId,
          email,
          status: row?.status ?? 'active',
          createdAt: (row?.created_at ?? new Date()).toISOString(),
          emailVerifiedAt: verified.rows[0]?.email_verified_at
            ? verified.rows[0].email_verified_at.toISOString()
            : null,
        },
        profile: {
          displayName: row?.display_name ?? null,
          bio: row?.bio ?? null,
          locale: row?.locale ?? null,
          countryCode: row?.country_code ?? null,
        },
        enrolments: exportedEnrolments,
        orders: [],
      };
    },
    accountId,
  );
}

export type ExportReservation =
  | { ok: true }
  | { ok: false; retryAfterSeconds: number };

/**
 * Atomically reserves the learner's 24-hour export window (SN-FS-SM-F13).
 *
 * A conditional insert records the request only when none exists in the last 24 hours, so concurrent
 * requests cannot both pass the check. The reservation is committed before the export is built: a later
 * collection failure consumes the window, which is preferable to issuing two exports.
 */
export async function reserveExport(accountId: string): Promise<ExportReservation> {
  const pool = getPool();

  const reserved = await pool.query<{ requested_at: Date }>(
    `insert into identity.data_export_requests (account_id, format)
     select $1, 'json'
     where not exists (
       select 1 from identity.data_export_requests
       where account_id = $1 and requested_at > now() - interval '24 hours'
     )
     returning requested_at`,
    [accountId],
  );

  if (reserved.rows[0]) return { ok: true };

  const latest = await pool.query<{ requested_at: Date }>(
    `select requested_at from identity.data_export_requests
     where account_id = $1
     order by requested_at desc
     limit 1`,
    [accountId],
  );
  const last = latest.rows[0]?.requested_at;
  const remainingMs = last ? last.getTime() + 24 * 60 * 60 * 1000 - Date.now() : 1000;
  return { ok: false, retryAfterSeconds: Math.max(1, Math.ceil(remainingMs / 1000)) };
}
