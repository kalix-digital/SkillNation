import { randomUUID } from 'node:crypto';
import type { PoolClient } from 'pg';
import { readAs } from '@/lib/db';
import type {
  CourseReview,
  CourseReviewPage,
  HelpfulResult,
  MyReview,
  ReviewableCourse,
  ReviewWriteResult,
} from '../domain/review';
import type { ReviewRepository } from '../ports/review-repository';

type SummaryRow = {
  average: string | number;
  review_count: number;
  stars_1: number;
  stars_2: number;
  stars_3: number;
  stars_4: number;
  stars_5: number;
};

type ReviewRow = {
  id: string;
  rating: number;
  body: string | null;
  created_at: Date;
  updated_at: Date;
  author_name: string;
  helpful_count: number;
  helpful_by_me: boolean;
  is_mine: boolean;
};

type MyReviewRow = {
  id: string;
  course_id: string;
  course_slug: string;
  course_title: string;
  thumbnail_path: string | null;
  category_slug: string;
  instructor_name: string | null;
  rating: number;
  body: string | null;
  state: string;
  created_at: Date;
  updated_at: Date;
  helpful_count: number;
};

type ReviewableRow = {
  course_id: string;
  course_slug: string;
  course_title: string;
  thumbnail_path: string | null;
  category_slug: string;
  review_id: string | null;
  rating: number | null;
  body: string | null;
};

export const postgresReviewRepository: ReviewRepository = {
  async coursePage(courseId: string, viewerId: string | null): Promise<CourseReviewPage> {
    const scope = viewerId ? 'authenticated' : 'anon';
    return readAs(
      scope,
      async (client: PoolClient) => {
        const summaryResult = await client.query<SummaryRow>(
          'select * from reviews.course_summary($1)',
          [courseId],
        );
        const listResult = await client.query<ReviewRow>(
          'select * from reviews.course_reviews($1)',
          [courseId],
        );
        const summary = summaryResult.rows[0];
        const reviews: CourseReview[] = listResult.rows.map((row) => ({
          id: row.id,
          rating: row.rating,
          body: row.body,
          createdAt: row.created_at.toISOString(),
          updatedAt: row.updated_at.toISOString(),
          authorName: row.author_name,
          helpfulCount: row.helpful_count,
          helpfulByMe: row.helpful_by_me,
          isMine: row.is_mine,
        }));
        return {
          summary: {
            average: summary ? Number(summary.average) : 0,
            reviewCount: summary?.review_count ?? 0,
            stars: {
              1: summary?.stars_1 ?? 0,
              2: summary?.stars_2 ?? 0,
              3: summary?.stars_3 ?? 0,
              4: summary?.stars_4 ?? 0,
              5: summary?.stars_5 ?? 0,
            },
          },
          reviews,
        };
      },
      viewerId ?? undefined,
    );
  },

  async myReviews(accountId: string): Promise<MyReview[]> {
    return readAs(
      'authenticated',
      async (client: PoolClient) => {
        const result = await client.query<MyReviewRow>('select * from reviews.my_reviews()');
        return result.rows.map((row) => ({
          id: row.id,
          courseId: row.course_id,
          courseSlug: row.course_slug,
          courseTitle: row.course_title,
          thumbnailPath: row.thumbnail_path,
          categorySlug: row.category_slug,
          instructorName: row.instructor_name,
          rating: row.rating,
          body: row.body,
          state: row.state,
          createdAt: row.created_at.toISOString(),
          updatedAt: row.updated_at.toISOString(),
          helpfulCount: row.helpful_count,
        }));
      },
      accountId,
    );
  },

  async reviewableCourses(accountId: string): Promise<ReviewableCourse[]> {
    return readAs(
      'authenticated',
      async (client: PoolClient) => {
        const result = await client.query<ReviewableRow>('select * from reviews.reviewable_courses()');
        return result.rows.map((row) => ({
          courseId: row.course_id,
          courseSlug: row.course_slug,
          courseTitle: row.course_title,
          thumbnailPath: row.thumbnail_path,
          categorySlug: row.category_slug,
          reviewId: row.review_id,
          rating: row.rating,
          body: row.body,
        }));
      },
      accountId,
    );
  },

  async saveReview(
    accountId: string,
    input: { courseId: string; rating: number; body: string | null },
  ): Promise<ReviewWriteResult> {
    return readAs(
      'authenticated',
      async (client: PoolClient) => {
        const existing = await client.query<{ id: string }>(
          'select id from reviews.reviews where course_id = $1 and account_id = auth.uid()',
          [input.courseId],
        );

        const current = existing.rows[0];
        if (current) {
          await client.query(
            `update reviews.reviews
             set rating = $2, body = $3
             where id = $1 and account_id = auth.uid()`,
            [current.id, input.rating, input.body],
          );
          return { ok: true as const, id: current.id };
        }

        const id = randomUUID();
        await client.query(
          `insert into reviews.reviews (id, course_id, account_id, rating, body, state)
           values ($1, $2, auth.uid(), $3, $4, 'published')`,
          [id, input.courseId, input.rating, input.body],
        );
        return { ok: true as const, id };
      },
      accountId,
    );
  },

  async deleteReview(accountId: string, reviewId: string): Promise<{ ok: true } | { ok: false; message: string }> {
    return readAs(
      'authenticated',
      async (client: PoolClient) => {
        const result = await client.query(
          'delete from reviews.reviews where id = $1 and account_id = auth.uid()',
          [reviewId],
        );
        if ((result.rowCount ?? 0) === 0) {
          return { ok: false as const, message: 'That review no longer exists.' };
        }
        return { ok: true as const };
      },
      accountId,
    );
  },

  async toggleHelpful(accountId: string, reviewId: string): Promise<HelpfulResult> {
    return readAs(
      'authenticated',
      async (client: PoolClient) => {
        const existing = await client.query(
          `select 1 from reviews.helpful_votes
           where review_id = $1 and account_id = auth.uid()`,
          [reviewId],
        );

        let helpful: boolean;
        if ((existing.rowCount ?? 0) > 0) {
          await client.query(
            'delete from reviews.helpful_votes where review_id = $1 and account_id = auth.uid()',
            [reviewId],
          );
          helpful = false;
        } else {
          const review = await client.query(
            `select 1 from reviews.reviews
             where id = $1 and state = 'published' and account_id <> auth.uid()`,
            [reviewId],
          );
          if ((review.rowCount ?? 0) === 0) {
            return {
              ok: false as const,
              code: 'not_allowed' as const,
              message: 'You can mark another learner\u2019s published review as helpful.',
            };
          }
          await client.query(
            `insert into reviews.helpful_votes (review_id, account_id)
             values ($1, auth.uid())
             on conflict (review_id, account_id) do nothing`,
            [reviewId],
          );
          helpful = true;
        }

        const count = await client.query<{ count: number }>(
          'select count(*)::int as count from reviews.helpful_votes where review_id = $1',
          [reviewId],
        );
        return { ok: true as const, helpful, count: count.rows[0]?.count ?? 0 };
      },
      accountId,
    );
  },
};
