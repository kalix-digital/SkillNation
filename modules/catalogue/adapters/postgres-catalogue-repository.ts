import type { PoolClient } from 'pg';
import { readAs } from '@/lib/db';
import { decodeCursor, encodeCursor } from '@/lib/pagination/cursor';
import type {
  Academy,
  AcademyCategory,
  AcademyDetail,
  Category,
  CourseDetail,
  CourseLevel,
  CourseSummary,
  AccessType,
  LessonType,
  ReferralRequirement,
} from '../domain/course';
import type {
  CatalogueRepository,
  ListCoursesQuery,
  ListCoursesResult,
  SearchCoursesQuery,
  SearchCoursesResult,
} from '../ports/catalogue-repository';

type CourseRow = {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  level: CourseLevel;
  access_type: AccessType;
  price_minor: string;
  currency: string;
  thumbnail_path: string | null;
  published_at: Date | null;
  category_id: string;
  category_slug: string;
  category_name: string;
  instructor_slug: string | null;
  instructor_name: string | null;
  lesson_count: number;
  duration_seconds: number;
  enrolment_count: number;
};

const BASE_COLUMNS = `
  c.id, c.slug, c.title, c.subtitle, c.level, c.access_type, c.price_minor, c.currency,
  c.thumbnail_path, c.published_at,
  cat.id as category_id, cat.slug as category_slug, cat.name as category_name,
  ip.slug as instructor_slug, p.display_name as instructor_name,
  count(l.id)::int as lesson_count,
  coalesce(sum(l.duration_seconds), 0)::int as duration_seconds,
  catalogue.enrolment_count(c.id) as enrolment_count`;

const BASE_JOINS = `
  from catalogue.courses c
  join catalogue.categories cat on cat.id = c.category_id
  left join instructor.instructor_profiles ip on ip.id = c.instructor_profile_id
  left join identity.profiles p on p.account_id = ip.account_id
  left join catalogue.chapters ch on ch.course_id = c.id
  left join catalogue.lessons l on l.chapter_id = ch.id and l.is_published`;

const GROUP_BY = `group by c.id, cat.id, cat.slug, cat.name, ip.slug, p.display_name`;

const POPULAR_COUNT = `catalogue.enrolment_count(c.id)`;

function toSummary(row: CourseRow): CourseSummary {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    subtitle: row.subtitle,
    category: { id: row.category_id, slug: row.category_slug, name: row.category_name },
    level: row.level,
    accessType: row.access_type,
    price: { amount: Number(row.price_minor), currency: row.currency.trim() },
    thumbnailUrl: null, // object storage signing arrives with uploads in R2
    instructor:
      row.instructor_slug && row.instructor_name
        ? { slug: row.instructor_slug, displayName: row.instructor_name }
        : null,
    rating: null,
    lessonCount: row.lesson_count,
    durationMinutes: Math.round(row.duration_seconds / 60),
    publishedAt: row.published_at ? row.published_at.toISOString() : null,
  };
}

/** Keyset predicate and ordering per sort, so pagination never uses OFFSET (SN-ADR-020). */
function keyset(
  sort: ListCoursesQuery['sort'],
  cursorKey: string,
  cursorId: string,
): { where: string; order: string; keyFor: (row: CourseRow) => string } {
  switch (sort) {
    case 'price_asc':
      return {
        where: `(c.price_minor, c.id) > ($CURSORKEY::bigint, $CURSORID::uuid)`,
        order: `order by c.price_minor asc, c.id asc`,
        keyFor: (row) => String(row.price_minor),
      };
    case 'price_desc':
      return {
        where: `(c.price_minor, c.id) < ($CURSORKEY::bigint, $CURSORID::uuid)`,
        order: `order by c.price_minor desc, c.id desc`,
        keyFor: (row) => String(row.price_minor),
      };
    case 'popular':
      return {
        where: `(${POPULAR_COUNT} < $CURSORKEY::bigint
                  or (${POPULAR_COUNT} = $CURSORKEY::bigint and c.id < $CURSORID::uuid))`,
        order: `order by ${POPULAR_COUNT} desc, c.id desc`,
        keyFor: (row) => String(row.enrolment_count),
      };
    default:
      return {
        where: `(c.published_at, c.id) < ($CURSORKEY::timestamptz, $CURSORID::uuid)`,
        order: `order by c.published_at desc, c.id desc`,
        keyFor: (row) => (row.published_at ?? new Date(0)).toISOString(),
      };
  }
}

export const postgresCatalogueRepository: CatalogueRepository = {
  async searchCourses(query: SearchCoursesQuery): Promise<SearchCoursesResult> {
    const params: unknown[] = [`%${query.search}%`];
    const where = [
      `c.lifecycle_state = 'published'`,
      `c.moderation_state = 'approved'`,
      `c.deleted_at is null`,
      `(c.title ilike $1 or c.subtitle ilike $1)`,
    ];
    if (query.price === 'free') where.push(`c.access_type <> 'paid'`);
    if (query.price === 'paid') where.push(`c.access_type = 'paid'`);

    const countParams = [...params];
    const countWhere = [...where];
    const countSql = `select count(*)::int as total
      from catalogue.courses c
      join catalogue.categories cat on cat.id = c.category_id
      where ${countWhere.join(' and ')}`;

    params.push(query.pageSize, (query.page - 1) * query.pageSize);
    const listSql = `select ${BASE_COLUMNS} ${BASE_JOINS}
      where ${where.join(' and ')}
      ${GROUP_BY}
      order by c.published_at desc nulls last, c.id desc
      limit $${params.length - 1} offset $${params.length}`;

    return readAs('anon', async (client: PoolClient) => {
      const [countResult, listResult] = await Promise.all([
        client.query<{ total: number }>(countSql, countParams),
        client.query<CourseRow>(listSql, params),
      ]);
      return {
        items: listResult.rows.map(toSummary),
        total: countResult.rows[0]?.total ?? 0,
      };
    });
  },

  async listCourses(query: ListCoursesQuery): Promise<ListCoursesResult> {
    const sort = query.sort ?? 'newest';
    const cursor = decodeCursor(query.cursor);
    const params: unknown[] = [];
    const where: string[] = [
      `c.lifecycle_state = 'published'`,
      `c.moderation_state = 'approved'`,
      `c.deleted_at is null`,
    ];

    if (query.categorySlug) {
      params.push(query.categorySlug);
      where.push(`cat.slug = $${params.length}`);
    }

    if (query.academySlug) {
      params.push(query.academySlug);
      where.push(
        `exists (select 1 from catalogue.categories ac
                   join catalogue.academies a on a.id = ac.academy_id
                  where ac.id = c.category_id
                    and a.slug = $${params.length}
                    and a.is_active)`,
      );
    }

    if (query.price === 'free') {
      where.push(`c.access_type <> 'paid'`);
    } else if (query.price === 'paid') {
      where.push(`c.access_type = 'paid'`);
    }

    if (query.search) {
      params.push(`%${query.search}%`);
      where.push(`(c.title ilike $${params.length} or c.subtitle ilike $${params.length})`);
    }

    const shape = keyset(sort, 'CURSORKEY', 'CURSORID');
    if (cursor) {
      params.push(cursor.key, cursor.id);
      const keyIndex = params.length - 1;
      const idIndex = params.length;
      where.push(
        shape.where.replace('$CURSORKEY', `$${keyIndex}`).replace('$CURSORID', `$${idIndex}`),
      );
    }

    params.push(query.limit + 1);
    const limitIndex = params.length;

    const sql = `select ${BASE_COLUMNS} ${BASE_JOINS}
      where ${where.join(' and ')}
      ${GROUP_BY}
      ${shape.order}
      limit $${limitIndex}`;

    const rows = await readAs('anon', async (client: PoolClient) => {
      const result = await client.query<CourseRow>(sql, params);
      return result.rows;
    });

    const hasMore = rows.length > query.limit;
    const page = hasMore ? rows.slice(0, query.limit) : rows;
    const last = page.at(-1);

    return {
      items: page.map(toSummary),
      nextCursor:
        hasMore && last ? encodeCursor({ key: shape.keyFor(last), id: last.id }) : null,
    };
  },

  async findCourseBySlug(slug: string): Promise<CourseDetail | null> {
    return readAs('anon', async (client) => {
      const courseResult = await client.query<CourseRow & {
        description: string | null;
        outcomes: unknown;
        requirements: unknown;
        preview_chapter_count: number;
      }>(
        `select ${BASE_COLUMNS}, c.description, c.outcomes, c.requirements, c.preview_chapter_count
         ${BASE_JOINS}
         where c.slug = $1
           and c.lifecycle_state = 'published'
           and c.moderation_state = 'approved'
           and c.deleted_at is null
         ${GROUP_BY}`,
        [slug],
      );

      const course = courseResult.rows[0];
      if (!course) return null;

      const curriculum = await client.query<{
        chapter_id: string;
        chapter_title: string;
        chapter_position: number;
        is_preview: boolean;
        lesson_id: string | null;
        lesson_title: string | null;
        lesson_type: LessonType | null;
        lesson_position: number | null;
        duration_seconds: number | null;
      }>(
        `select ch.id as chapter_id, ch.title as chapter_title, ch.position as chapter_position,
                ch.is_preview,
                l.id as lesson_id, l.title as lesson_title, l.lesson_type, l.position as lesson_position,
                l.duration_seconds
         from catalogue.chapters ch
         left join catalogue.lessons l on l.chapter_id = ch.id and l.is_published
         where ch.course_id = $1
         order by ch.position asc, l.position asc`,
        [course.id],
      );

      const chapters = new Map<string, CourseDetail['chapters'][number]>();
      for (const row of curriculum.rows) {
        let chapter = chapters.get(row.chapter_id);
        if (!chapter) {
          chapter = {
            id: row.chapter_id,
            title: row.chapter_title,
            position: row.chapter_position,
            lessons: [],
          };
          chapters.set(row.chapter_id, chapter);
        }
        if (row.lesson_id && row.lesson_title) {
          chapter.lessons.push({
            id: row.lesson_id,
            title: row.lesson_title,
            type: row.lesson_type ?? 'video',
            position: row.lesson_position ?? 0,
            durationSeconds: row.duration_seconds,
            isPreview: row.is_preview,
            // Public viewer: preview chapters open, everything else is gated. Entitled viewers get
            // their own decision from can_read_lesson() when the identity flow lands.
            locked: !row.is_preview,
          });
        }
      }

      const summary = toSummary(course as CourseRow);
      return {
        ...summary,
        description: course.description,
        outcomes: Array.isArray(course.outcomes) ? (course.outcomes as string[]) : [],
        requirements: Array.isArray(course.requirements) ? (course.requirements as string[]) : [],
        previewChapterCount: course.preview_chapter_count,
        chapters: [...chapters.values()],
      };
    });
  },

  async referralRequirement(
    courseId: string,
    accountId: string | null,
  ): Promise<ReferralRequirement | null> {
    return readAs(
      accountId ? 'authenticated' : 'anon',
      async (client) => {
        const result = await client.query<{
          threshold: number;
          qualified_count: number;
          remaining: number;
          unlocked: boolean;
        }>('select * from referral.course_requirement($1)', [courseId]);

        const row = result.rows[0];
        if (!row) return null;

        return {
          threshold: row.threshold,
          qualifiedCount: row.qualified_count,
          remaining: row.remaining,
          unlocked: row.unlocked,
        };
      },
      accountId ?? undefined,
    );
  },

  async listCategoryCounts(): Promise<Record<string, number>> {
    return readAs('anon', async (client) => {
      const result = await client.query<{ slug: string; course_count: number }>(
        `select cat.slug, count(c.id)::int as course_count
         from catalogue.categories cat
         left join catalogue.courses c on c.category_id = cat.id
           and c.lifecycle_state = 'published'
           and c.moderation_state = 'approved'
           and c.deleted_at is null
         where cat.is_active
         group by cat.slug`,
      );
      const counts: Record<string, number> = {};
      for (const row of result.rows) counts[row.slug] = row.course_count;
      return counts;
    });
  },

  async listCategories(): Promise<Category[]> {
    return readAs('anon', async (client) => {
      const result = await client.query<{
        id: string;
        slug: string;
        name: string;
        description: string | null;
        accent_colour: string | null;
        position: number;
        academy_id: string | null;
        academy_slug: string | null;
        academy_name: string | null;
      }>(
        `select cat.id, cat.slug, cat.name, cat.description, cat.accent_colour, cat.position,
                a.id as academy_id, a.slug as academy_slug, a.name as academy_name
         from catalogue.categories cat
         left join catalogue.academies a on a.id = cat.academy_id and a.is_active
         where cat.is_active
         order by cat.position asc`,
      );
      return result.rows.map((row) => ({
        id: row.id,
        slug: row.slug,
        name: row.name,
        description: row.description,
        accentColour: row.accent_colour,
        position: row.position,
        academy:
          row.academy_id && row.academy_slug && row.academy_name
            ? { id: row.academy_id, slug: row.academy_slug, name: row.academy_name }
            : null,
      }));
    });
  },

  async listAcademies(): Promise<Academy[]> {
    return readAs('anon', async (client) => {
      const result = await client.query<AcademyRow>(
        `select a.id, a.slug, a.name, a.tagline, a.description, a.icon_key, a.accent_colour,
                a.position,
                (select count(*) from catalogue.categories cat
                  where cat.academy_id = a.id and cat.is_active)::int as category_count,
                (select count(*) from catalogue.courses c
                   join catalogue.categories cat on cat.id = c.category_id
                  where cat.academy_id = a.id
                    and c.lifecycle_state = 'published'
                    and c.moderation_state = 'approved'
                    and c.deleted_at is null)::int as course_count
         from catalogue.academies a
         where a.is_active
         order by a.position asc, a.name asc`,
      );
      return result.rows.map(toAcademy);
    });
  },

  async findAcademyBySlug(slug: string): Promise<AcademyDetail | null> {
    return readAs('anon', async (client) => {
      const academyResult = await client.query<AcademyRow>(
        `select a.id, a.slug, a.name, a.tagline, a.description, a.icon_key, a.accent_colour,
                a.position,
                (select count(*) from catalogue.categories cat
                  where cat.academy_id = a.id and cat.is_active)::int as category_count,
                (select count(*) from catalogue.courses c
                   join catalogue.categories cat on cat.id = c.category_id
                  where cat.academy_id = a.id
                    and c.lifecycle_state = 'published'
                    and c.moderation_state = 'approved'
                    and c.deleted_at is null)::int as course_count
         from catalogue.academies a
         where a.slug = $1 and a.is_active`,
        [slug],
      );

      const row = academyResult.rows[0];
      if (!row) return null;

      const categories = await client.query<{
        id: string;
        slug: string;
        name: string;
        description: string | null;
        accent_colour: string | null;
        position: number;
        course_count: number;
      }>(
        `select cat.id, cat.slug, cat.name, cat.description, cat.accent_colour, cat.position,
                (select count(*) from catalogue.courses c
                  where c.category_id = cat.id
                    and c.lifecycle_state = 'published'
                    and c.moderation_state = 'approved'
                    and c.deleted_at is null)::int as course_count
         from catalogue.categories cat
         where cat.academy_id = $1 and cat.is_active
         order by cat.position asc, cat.name asc`,
        [row.id],
      );

      const academyRef = { id: row.id, slug: row.slug, name: row.name };
      const mapped: AcademyCategory[] = categories.rows.map((category) => ({
        id: category.id,
        slug: category.slug,
        name: category.name,
        description: category.description,
        accentColour: category.accent_colour,
        position: category.position,
        academy: academyRef,
        courseCount: category.course_count,
      }));

      return { ...toAcademy(row), categories: mapped };
    });
  },
};

type AcademyRow = {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  description: string | null;
  icon_key: string | null;
  accent_colour: string | null;
  position: number;
  category_count: number;
  course_count: number;
};

function toAcademy(row: AcademyRow): Academy {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    tagline: row.tagline,
    description: row.description,
    iconKey: row.icon_key,
    accentColour: row.accent_colour,
    position: row.position,
    categoryCount: row.category_count,
    courseCount: row.course_count,
  };
}
