import type { PoolClient } from 'pg';
import { signBlogCover } from '@/modules/blog/application/public-blog';
import { readAs } from '@/lib/db';
import type {
  ArticleBookmark,
  BookmarkItem,
  BookmarkKind,
  CourseBookmark,
  InstructorBookmark,
  ToggleBookmarkResult,
} from '../domain/bookmark';
import type { BookmarkRepository } from '../ports/bookmark-repository';

type BookmarkRow = {
  id: string;
  kind: BookmarkKind;
  target_id: string;
  created_at: Date;
};

type CourseRow = {
  id: string;
  slug: string;
  title: string;
  thumbnail_path: string | null;
  category_slug: string;
  category_name: string;
  instructor_name: string | null;
  rating_average: number | string | null;
  review_count: number;
  progress_percent: number | null;
  enrolment_status: string | null;
};

type InstructorRow = {
  slug: string;
  display_name: string;
  headline: string | null;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const postgresBookmarkRepository: BookmarkRepository = {
  async listForAccount(accountId: string): Promise<BookmarkItem[]> {
    return readAs(
      'authenticated',
      async (client: PoolClient) => {
        const rows = await client.query<BookmarkRow>(
          `select id, kind::text as kind, target_id, created_at
           from identity.bookmarks
           where account_id = auth.uid()
           order by created_at desc`,
        );

        const courseIds = rows.rows
          .filter((row) => row.kind === 'course' && UUID.test(row.target_id))
          .map((row) => row.target_id);
        const instructorSlugs = rows.rows
          .filter((row) => row.kind === 'instructor')
          .map((row) => row.target_id);
        const articleSlugs = rows.rows
          .filter((row) => row.kind === 'article')
          .map((row) => row.target_id);

        const courses = new Map<string, CourseRow>();
        if (courseIds.length > 0) {
          const result = await client.query<CourseRow>(
            `select c.id, c.slug, c.title, c.thumbnail_path,
                    cat.slug as category_slug, cat.name as category_name,
                    ipn.display_name as instructor_name,
                    (select avg(r.rating)::float8 from reviews.reviews r
                     where r.course_id = c.id and r.state = 'published') as rating_average,
                    (select count(*)::int from reviews.reviews r
                     where r.course_id = c.id and r.state = 'published') as review_count,
                    cp.percent as progress_percent,
                    e.status::text as enrolment_status
             from catalogue.courses c
             join catalogue.categories cat on cat.id = c.category_id
             left join instructor.instructor_profiles ip on ip.id = c.instructor_profile_id
             left join identity.profiles ipn on ipn.account_id = ip.account_id
             left join enrolment.enrolments e
               on e.course_id = c.id and e.account_id = auth.uid() and e.status <> 'cancelled'
             left join enrolment.course_progress cp
               on cp.course_id = c.id and cp.account_id = auth.uid()
             where c.id = any($1::uuid[])
               and c.deleted_at is null
               and c.lifecycle_state = 'published'
               and c.moderation_state = 'approved'`,
            [courseIds],
          );
          for (const row of result.rows) courses.set(row.id, row);
        }

        const instructors = new Map<string, InstructorRow>();
        if (instructorSlugs.length > 0) {
          const result = await client.query<InstructorRow>(
            `select ip.slug, p.display_name, ip.headline
             from instructor.instructor_profiles ip
             join identity.profiles p on p.account_id = ip.account_id
             where ip.slug = any($1::text[]) and ip.status = 'approved'`,
            [instructorSlugs],
          );
          for (const row of result.rows) instructors.set(row.slug, row);
        }

        const articles = new Map<
          string,
          { slug: string; title: string; excerpt: string; cover_image_path: string | null; published_at: Date | null }
        >();
        if (articleSlugs.length > 0) {
          const result = await client.query<{
            slug: string;
            title: string;
            excerpt: string;
            cover_image_path: string | null;
            published_at: Date | null;
          }>(
            `select slug, title, excerpt, cover_image_path, published_at
             from content.blog_posts
             where slug = any($1::text[])
               and status = 'published' and deleted_at is null
               and published_at is not null and published_at <= now()`,
            [articleSlugs],
          );
          for (const row of result.rows) articles.set(row.slug, row);
        }

        const items: BookmarkItem[] = [];
        for (const row of rows.rows) {
          const createdAt = row.created_at.toISOString();
          if (row.kind === 'course') {
            const course = courses.get(row.target_id);
            if (!course) continue;
            const average = course.rating_average === null ? null : Number(course.rating_average);
            items.push({
              id: row.id,
              kind: 'course',
              targetId: String(course.id),
              createdAt,
              courseId: String(course.id),
              courseSlug: course.slug,
              title: course.title,
              thumbnailPath: course.thumbnail_path,
              categorySlug: course.category_slug,
              categoryName: course.category_name,
              instructorName: course.instructor_name,
              ratingAverage: average,
              reviewCount: course.review_count,
              progressPercent: course.progress_percent,
              enrolmentStatus: course.enrolment_status,
            } satisfies CourseBookmark);
          } else if (row.kind === 'instructor') {
            const instructor = instructors.get(row.target_id);
            if (!instructor) continue;
            items.push({
              id: row.id,
              kind: 'instructor',
              targetId: instructor.slug,
              createdAt,
              title: instructor.display_name,
              headline: instructor.headline,
            } satisfies InstructorBookmark);
          } else {
            const post = articles.get(row.target_id);
            if (!post) continue;
            items.push({
              id: row.id,
              kind: 'article',
              targetId: post.slug,
              createdAt,
              title: post.title,
              excerpt: post.excerpt,
              image: (await signBlogCover(post.cover_image_path)) ?? '',
              date: (post.published_at ?? row.created_at).toISOString(),
            } satisfies ArticleBookmark);
          }
        }
        return items;
      },
      accountId,
    );
  },

  async has(accountId: string, kind: BookmarkKind, targetId: string): Promise<boolean> {
    return readAs(
      'authenticated',
      async (client: PoolClient) => {
        const result = await client.query(
          `select 1 from identity.bookmarks
           where account_id = auth.uid() and kind = $1::identity.bookmark_kind and target_id = $2`,
          [kind, targetId],
        );
        return (result.rowCount ?? 0) > 0;
      },
      accountId,
    );
  },

  async toggle(
    accountId: string,
    kind: BookmarkKind,
    targetId: string,
  ): Promise<ToggleBookmarkResult> {
    return readAs(
      'authenticated',
      async (client: PoolClient) => {
        const existing = await client.query(
          `select id from identity.bookmarks
           where account_id = auth.uid() and kind = $1::identity.bookmark_kind and target_id = $2`,
          [kind, targetId],
        );

        if ((existing.rowCount ?? 0) > 0) {
          await client.query(
            `delete from identity.bookmarks
             where account_id = auth.uid() and kind = $1::identity.bookmark_kind and target_id = $2`,
            [kind, targetId],
          );
          return { ok: true as const, bookmarked: false };
        }

        if (kind === 'course') {
          const course = await client.query(
            `select 1 from catalogue.courses c
             where c.id::text = $1 and c.deleted_at is null
               and c.lifecycle_state = 'published' and c.moderation_state = 'approved'`,
            [targetId],
          );
          if ((course.rowCount ?? 0) === 0) {
            return { ok: false as const, code: 'not_found' as const, message: 'That course is not open for bookmarking.' };
          }
        }

        if (kind === 'instructor') {
          const instructor = await client.query(
            `select 1 from instructor.instructor_profiles ip
             where ip.slug = $1 and ip.status = 'approved'`,
            [targetId],
          );
          if ((instructor.rowCount ?? 0) === 0) {
            return { ok: false as const, code: 'not_found' as const, message: 'That instructor is not open for bookmarking.' };
          }
        }

        if (kind === 'article') {
          const post = await client.query(
            `select 1 from content.blog_posts
             where slug = $1 and status = 'published' and deleted_at is null
               and published_at is not null and published_at <= now()`,
            [targetId],
          );
          if ((post.rowCount ?? 0) === 0) {
            return { ok: false as const, code: 'not_found' as const, message: 'That article is not open for bookmarking.' };
          }
        }

        await client.query(
          `insert into identity.bookmarks (account_id, kind, target_id)
           values (auth.uid(), $1::identity.bookmark_kind, $2)
           on conflict (account_id, kind, target_id) do nothing`,
          [kind, targetId],
        );
        return { ok: true as const, bookmarked: true };
      },
      accountId,
    );
  },
};
