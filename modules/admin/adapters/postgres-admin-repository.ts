import type { PoolClient } from 'pg';
import { readAs } from '@/lib/db';
import type {
  AccountStatus,
  AdminAcademy,
  AdminCategory,
  AdminCourse,
  AdminUser,
  AuditEntry,
  CourseLifecycle,
  OperationalMetrics,
} from '../domain/admin';
import type { AdminRepository, AuditQuery, CoursesQuery, UsersQuery } from '../ports/admin-repository';

const asJson = (value: unknown): string => JSON.stringify(value ?? null);

export const postgresAdminRepository: AdminRepository = {
  async listUsers(actorId: string, query: UsersQuery): Promise<AdminUser[]> {
    const limit = query.limit ?? 50;
    const search = (query.search ?? '').trim();

    return readAs('authenticated', async (client: PoolClient) => {
      const result = await client.query<{
        id: string;
        email: string;
        display_name: string | null;
        status: AccountStatus;
        roles: string[] | null;
        enrolments: number;
      }>(
        `select a.id, a.email::text, p.display_name, a.status::text,
                (select array_agg(r.role::text) from identity.role_assignments r
                  where r.account_id = a.id) as roles,
                (select count(*) from enrolment.enrolments e
                  where e.account_id = a.id and e.status <> 'cancelled')::int as enrolments
         from identity.accounts a
         left join identity.profiles p on p.account_id = a.id
         where $1 = ''
            or a.email ilike '%' || $1 || '%'
            or p.display_name ilike '%' || $1 || '%'
            or a.id::text = $1
         order by a.created_at desc
         limit $2`,
        [search, limit],
      );

      return result.rows.map((row) => ({
        id: row.id,
        email: row.email,
        displayName: row.display_name,
        status: row.status,
        roles: row.roles ?? [],
        enrolments: row.enrolments,
      }));
    }, actorId);
  },

  async setUserStatus(actorId, userId, status, reason) {
    return readAs(
      'authenticated',
      async (client) => {
        const before = await client.query<{ status: string }>(
          'select status::text from identity.accounts where id = $1',
          [userId],
        );
        if (!before.rows[0]) return null;

        const updated = await client.query<{ id: string; email: string; status: AccountStatus }>(
          `update identity.accounts set status = $2::identity.account_status
           where id = $1 returning id, email::text, status::text`,
          [userId, status],
        );

        await client.query(
          'select admin.record_audit($1, $2, $3, $4::jsonb, $5::jsonb)',
          [
            'user.status_changed',
            'account',
            userId,
            asJson({ status: before.rows[0].status }),
            asJson({ status, reason }),
          ],
        );

        return updated.rows[0] ?? null;
      },
      actorId,
    );
  },

  async listCourses(actorId: string, query: CoursesQuery): Promise<AdminCourse[]> {
    const limit = query.limit ?? 50;
    const lifecycle = query.lifecycle && query.lifecycle !== 'all' ? query.lifecycle : null;

    return readAs('authenticated', async (client) => {
      const result = await client.query<{
        id: string;
        slug: string;
        title: string;
        lifecycle: CourseLifecycle;
        moderation: string;
        owner_type: string;
        lesson_count: number;
        enrolments: number;
      }>(
        `select c.id, c.slug, c.title, c.lifecycle_state::text as lifecycle,
                c.moderation_state::text as moderation, c.owner_type::text as owner_type,
                (select count(*) from catalogue.lessons l where l.course_id = c.id and l.is_published)::int as lesson_count,
                (select count(*) from enrolment.enrolments e where e.course_id = c.id and e.status <> 'cancelled')::int as enrolments
         from catalogue.courses c
         where c.deleted_at is null
           and ($1::text is null or c.lifecycle_state::text = $1)
         order by c.updated_at desc
         limit $2`,
        [lifecycle, limit],
      );

      return result.rows.map((row) => ({
        id: row.id,
        slug: row.slug,
        title: row.title,
        lifecycle: row.lifecycle,
        moderation: row.moderation,
        ownerType: row.owner_type,
        lessonCount: row.lesson_count,
        enrolments: row.enrolments,
      }));
    }, actorId);
  },

  async setCourseLifecycle(actorId, courseId, action, reason) {
    return readAs(
      'authenticated',
      async (client) => {
        const course = await client.query<{
          lifecycle: string;
          moderation: string;
          lessons: number;
        }>(
          `select c.lifecycle_state::text as lifecycle, c.moderation_state::text as moderation,
                  (select count(*) from catalogue.lessons l
                    where l.course_id = c.id and l.is_published)::int as lessons
           from catalogue.courses c
           where c.id = $1 and c.deleted_at is null`,
          [courseId],
        );

        const row = course.rows[0];
        if (!row) return { ok: false as const, code: 'not_found' as const };

        if (action === 'publish') {
          // SN-FS-ADM-F32: publishing requires an approved course that actually has lessons.
          if (row.moderation !== 'approved') {
            return { ok: false as const, code: 'course_not_approved' as const };
          }
          if (row.lessons === 0) {
            return { ok: false as const, code: 'course_has_no_lessons' as const };
          }
          if (row.lifecycle === 'archived') {
            return { ok: false as const, code: 'invalid_transition' as const };
          }
        }

        // Only a published course can be taken down, and archival happens once.
        if (action === 'unpublish' && row.lifecycle !== 'published') {
          return { ok: false as const, code: 'invalid_transition' as const };
        }
        if (action === 'archive' && row.lifecycle === 'archived') {
          return { ok: false as const, code: 'invalid_transition' as const };
        }

        const next: CourseLifecycle =
          action === 'publish' ? 'published' : action === 'archive' ? 'archived' : 'unpublished';

        await client.query(
          `update catalogue.courses
           set lifecycle_state = $2::catalogue.course_lifecycle,
               published_at = case when $2 = 'published' then coalesce(published_at, now()) else published_at end,
               archived_at = case when $2 = 'archived' then now() else archived_at end
           where id = $1`,
          [courseId, next],
        );

        await client.query(
          'select admin.record_audit($1, $2, $3, $4::jsonb, $5::jsonb)',
          [
            `course.${action}`,
            'course',
            courseId,
            asJson({ lifecycle: row.lifecycle }),
            asJson({ lifecycle: next, reason }),
          ],
        );

        return { ok: true as const, lifecycle: next };
      },
      actorId,
    );
  },

  async listCategories(actorId: string): Promise<AdminCategory[]> {
    return readAs('authenticated', async (client) => {
      const result = await client.query<{
        id: string;
        slug: string;
        name: string;
        description: string | null;
        position: number;
        is_active: boolean;
        course_count: number;
        academy_id: string;
        academy_name: string;
      }>(
        `select k.id, k.slug, k.name, k.description, k.position, k.is_active,
                k.academy_id, a.name as academy_name,
                (select count(*) from catalogue.courses c where c.category_id = k.id and c.deleted_at is null)::int as course_count
         from catalogue.categories k
         join catalogue.academies a on a.id = k.academy_id
         order by k.position asc, k.name asc`,
      );

      return result.rows.map((row) => ({
        id: row.id,
        slug: row.slug,
        name: row.name,
        description: row.description,
        position: row.position,
        isActive: row.is_active,
        courseCount: row.course_count,
        academyId: row.academy_id,
        academyName: row.academy_name,
      }));
    }, actorId);
  },

  async createCategory(actorId, input) {
    return readAs(
      'authenticated',
      async (client) => {
        const academy = await client.query<{ id: string }>(
          'select id from catalogue.academies where id = $1',
          [input.academyId],
        );
        if (!academy.rows[0]) return null;

        const inserted = await client.query<{ id: string; slug: string }>(
          `insert into catalogue.categories (slug, name, description, academy_id, position)
           values ($1, $2, $3, $4, coalesce((select max(position) + 1 from catalogue.categories), 1))
           returning id, slug`,
          [input.slug, input.name, input.description ?? null, input.academyId],
        );

        const row = inserted.rows[0];
        if (!row) return null;

        await client.query(
          'select admin.record_audit($1, $2, $3, $4::jsonb, $5::jsonb)',
          [
            'category.created',
            'category',
            row.id,
            null,
            asJson({ slug: input.slug, name: input.name, academyId: input.academyId }),
          ],
        );

        return row;
      },
      actorId,
    );
  },

  async updateCategory(actorId, id, input) {
    return readAs(
      'authenticated',
      async (client) => {
        const before = await client.query<{
          name: string;
          is_active: boolean;
          position: number;
          academy_id: string;
        }>(
          'select name, is_active, position, academy_id from catalogue.categories where id = $1',
          [id],
        );
        if (!before.rows[0]) return null;

        if (input.academyId) {
          const academy = await client.query<{ id: string }>(
            'select id from catalogue.academies where id = $1',
            [input.academyId],
          );
          if (!academy.rows[0]) return null;
        }

        const updated = await client.query<{ id: string }>(
          `update catalogue.categories
           set name = coalesce($2, name),
               description = coalesce($3, description),
               is_active = coalesce($4, is_active),
               position = coalesce($5, position),
               academy_id = coalesce($6, academy_id)
           where id = $1
           returning id`,
          [
            id,
            input.name ?? null,
            input.description ?? null,
            input.isActive ?? null,
            input.position ?? null,
            input.academyId ?? null,
          ],
        );

        await client.query(
          'select admin.record_audit($1, $2, $3, $4::jsonb, $5::jsonb)',
          ['category.updated', 'category', id, asJson(before.rows[0]), asJson(input)],
        );

        return updated.rows[0] ?? null;
      },
      actorId,
    );
  },

  async listAcademies(actorId: string): Promise<AdminAcademy[]> {
    return readAs('authenticated', async (client) => {
      const result = await client.query<{
        id: string;
        slug: string;
        name: string;
        tagline: string | null;
        description: string | null;
        position: number;
        is_active: boolean;
        category_count: number;
        course_count: number;
        published_course_count: number;
      }>(
        `select a.id, a.slug, a.name, a.tagline, a.description, a.position, a.is_active,
                (select count(*) from catalogue.categories k where k.academy_id = a.id)::int as category_count,
                (select count(*) from catalogue.courses c
                   join catalogue.categories k on k.id = c.category_id
                  where k.academy_id = a.id and c.deleted_at is null)::int as course_count,
                (select count(*) from catalogue.courses c
                   join catalogue.categories k on k.id = c.category_id
                  where k.academy_id = a.id
                    and c.lifecycle_state = 'published'
                    and c.moderation_state = 'approved'
                    and c.deleted_at is null)::int as published_course_count
         from catalogue.academies a
         order by a.position asc, a.name asc`,
      );

      return result.rows.map((row) => ({
        id: row.id,
        slug: row.slug,
        name: row.name,
        tagline: row.tagline,
        description: row.description,
        position: row.position,
        isActive: row.is_active,
        categoryCount: row.category_count,
        courseCount: row.course_count,
        publishedCourseCount: row.published_course_count,
      }));
    }, actorId);
  },

  async createAcademy(actorId, input) {
    return readAs(
      'authenticated',
      async (client) => {
        const inserted = await client.query<{ id: string }>(
          'select catalogue.create_academy($1, $2, $3, $4) as id',
          [input.slug, input.name, input.tagline ?? null, input.description ?? null],
        );
        const id = inserted.rows[0]?.id;
        if (!id) return null;
        return { id, slug: input.slug };
      },
      actorId,
    );
  },

  async updateAcademy(actorId, id, input) {
    return readAs(
      'authenticated',
      async (client) => {
        const exists = await client.query<{ id: string }>('select id from catalogue.academies where id = $1', [id]);
        if (!exists.rows[0]) return null;
        await client.query('select catalogue.update_academy($1, $2, $3, $4)', [
          id,
          input.name,
          input.tagline ?? null,
          input.description ?? null,
        ]);
        return { id };
      },
      actorId,
    );
  },

  async setAcademyActive(actorId, id, isActive) {
    return readAs(
      'authenticated',
      async (client) => {
        const exists = await client.query<{ id: string }>('select id from catalogue.academies where id = $1', [id]);
        if (!exists.rows[0]) return null;
        await client.query('select catalogue.set_academy_active($1, $2)', [id, isActive]);
        return { id, isActive };
      },
      actorId,
    );
  },

  async reorderAcademies(actorId, ids) {
    try {
      await readAs(
        'authenticated',
        async (client) => {
          await client.query('select catalogue.reorder_academies($1::uuid[])', [ids]);
        },
        actorId,
      );
      return { ok: true as const };
    } catch (error) {
      const code = (error as { code?: string })?.code;
      if (code === 'P0002' || (error instanceof Error && error.message.includes('not_found'))) {
        return { ok: false as const, code: 'not_found' as const };
      }
      if (code === '22023') return { ok: false as const, code: 'validation_failed' as const };
      throw error;
    }
  },

  async assignCategoryAcademy(actorId, categoryId, academyId) {
    try {
      return await readAs(
        'authenticated',
        async (client) => {
          const exists = await client.query<{ id: string }>(
            'select id from catalogue.categories where id = $1',
            [categoryId],
          );
          if (!exists.rows[0]) return null;
          await client.query('select catalogue.assign_category_academy($1, $2)', [categoryId, academyId]);
          return { id: categoryId };
        },
        actorId,
      );
    } catch (error) {
      const code = (error as { code?: string })?.code;
      if (code === 'P0002' || (error instanceof Error && error.message.includes('not_found'))) return null;
      throw error;
    }
  },

  async setAcademyVisibility(actorId, enabled) {
    await readAs(
      'authenticated',
      async (client) => {
        await client.query('select catalogue.set_academy_visibility($1)', [enabled]);
      },
      actorId,
    );
  },

  async listAudit(actorId: string, query: AuditQuery): Promise<AuditEntry[]> {
    const limit = query.limit ?? 50;
    return readAs('authenticated', async (client) => {
      const result = await client.query<{
        id: string;
        action: string;
        target_type: string;
        target_id: string | null;
        created_at: Date;
        before: unknown;
        after: unknown;
        email: string | null;
      }>(
        `select a.id, a.action, a.target_type, a.target_id, a.created_at, a.before, a.after,
                acc.email::text as email
         from admin.audit_log a
         left join identity.accounts acc on acc.id = a.actor_account_id
         where ($1::text is null or a.action = $1)
           and ($2::text is null or a.target_type = $2)
         order by a.created_at desc
         limit $3`,
        [query.action || null, query.targetType || null, limit],
      );

      return result.rows.map((row) => ({
        id: row.id,
        action: row.action,
        targetType: row.target_type,
        targetId: row.target_id,
        actorEmail: row.email,
        createdAt: row.created_at.toISOString(),
        before: row.before,
        after: row.after,
      }));
    }, actorId);
  },

  async counts(actorId: string) {
    return readAs('authenticated', async (client) => {
      const result = await client.query<{
        accounts: number;
        courses: number;
        published: number;
        enrolments: number;
        categories: number;
      }>(
        `select (select count(*) from identity.accounts)::int as accounts,
                (select count(*) from catalogue.courses where deleted_at is null)::int as courses,
                (select count(*) from catalogue.courses
                  where lifecycle_state = 'published' and deleted_at is null)::int as published,
                (select count(*) from enrolment.enrolments where status <> 'cancelled')::int as enrolments,
                (select count(*) from catalogue.categories)::int as categories`,
      );
      return result.rows[0]!;
    }, actorId);
  },

  async operationalMetrics(actorId: string): Promise<OperationalMetrics> {
    return readAs('authenticated', async (client) => {
      const result = await client.query<{
        accounts: number;
        enrolments: number;
        completions: number;
        registrations_7: number;
        enrolments_7: number;
        completions_7: number;
        registrations_30: number;
        enrolments_30: number;
        completions_30: number;
      }>(
        `select
           (select count(*) from identity.accounts)::int as accounts,
           (select count(*) from enrolment.enrolments where status <> 'cancelled')::int as enrolments,
           (select count(*) from enrolment.enrolments where completed_at is not null)::int as completions,
           (select count(*) from identity.accounts where created_at >= now() - interval '7 days')::int as registrations_7,
           (select count(*) from enrolment.enrolments where status <> 'cancelled' and enrolled_at >= now() - interval '7 days')::int as enrolments_7,
           (select count(*) from enrolment.enrolments where completed_at >= now() - interval '7 days')::int as completions_7,
           (select count(*) from identity.accounts where created_at >= now() - interval '30 days')::int as registrations_30,
           (select count(*) from enrolment.enrolments where status <> 'cancelled' and enrolled_at >= now() - interval '30 days')::int as enrolments_30,
           (select count(*) from enrolment.enrolments where completed_at >= now() - interval '30 days')::int as completions_30`,
      );
      const row = result.rows[0]!;
      return {
        totals: { accounts: row.accounts, enrolments: row.enrolments, completions: row.completions },
        last7Days: { registrations: row.registrations_7, enrolments: row.enrolments_7, completions: row.completions_7 },
        last30Days: { registrations: row.registrations_30, enrolments: row.enrolments_30, completions: row.completions_30 },
      };
    }, actorId);
  },
};
