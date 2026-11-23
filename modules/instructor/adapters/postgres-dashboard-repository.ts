import { readAs } from '@/lib/db';
import type { DashboardAnalytics, DashboardCourse, DashboardStudent } from '../domain/dashboard';
import type { DashboardFailure, InstructorDashboardRepository } from '../ports/dashboard-repository';

type CourseRow = {
  id: string;
  slug: string;
  title: string;
  lifecycle: string;
  moderation: string;
  published_at: Date | null;
  updated_at: Date;
  lessons: number;
  learners: number;
  completions: number;
  average_percent: number;
};

type StudentRow = {
  course_id: string;
  course_title: string;
  learner: string;
  percent: number;
  enrolled_at: Date;
  completed_at: Date | null;
};

/**
 * `instructor.require_approved()` raises `42501 unauthenticated` or `42501 forbidden`; everything
 * else is a real fault and is rethrown so the route answers 500 rather than an empty dashboard.
 */
function mapRefusal(error: unknown): DashboardFailure {
  const code = (error as { code?: string })?.code;
  const message = error instanceof Error ? error.message : '';
  if (code === '42501' || message.includes('unauthenticated') || message.includes('forbidden')) {
    return { status: message.includes('unauthenticated') ? 'unauthenticated' : 'forbidden' };
  }
  throw error;
}

function isFailure(value: unknown): value is DashboardFailure {
  return typeof value === 'object' && value !== null && 'status' in value;
}

export const postgresDashboardRepository: InstructorDashboardRepository = {
  async myCourses(actorId: string) {
    try {
      return await readAs(
        'authenticated',
        async (client) => {
          const result = await client.query<CourseRow>(
            `select id, slug, title, lifecycle, moderation, published_at, updated_at,
                    lessons, learners, completions, average_percent
               from instructor.my_courses()`,
          );
          return result.rows.map<DashboardCourse>((row) => ({
            id: row.id,
            slug: row.slug,
            title: row.title,
            lifecycle: row.lifecycle,
            moderation: row.moderation,
            publishedAt: row.published_at ? row.published_at.toISOString() : null,
            updatedAt: row.updated_at.toISOString(),
            lessons: Number(row.lessons),
            learners: Number(row.learners),
            completions: Number(row.completions),
            averagePercent: Number(row.average_percent),
          }));
        },
        actorId,
      );
    } catch (error) {
      return mapRefusal(error);
    }
  },

  async myAnalytics(actorId: string) {
    try {
      return await readAs(
        'authenticated',
        async (client) => {
          const result = await client.query<{ analytics: DashboardAnalytics }>(
            `select instructor.my_analytics() as analytics`,
          );
          const analytics = result.rows[0]?.analytics;
          if (!analytics) throw new Error('my_analytics returned no row');
          return {
            courses: Number(analytics.courses),
            published: Number(analytics.published),
            learners: Number(analytics.learners),
            completions: Number(analytics.completions),
            averagePercent: Number(analytics.averagePercent),
          } satisfies DashboardAnalytics;
        },
        actorId,
      );
    } catch (error) {
      return mapRefusal(error);
    }
  },

  async myStudents(actorId: string, query: { courseId: string | null; limit: number }) {
    try {
      return await readAs(
        'authenticated',
        async (client) => {
          const result = await client.query<StudentRow>(
            `select course_id, course_title, learner, percent, enrolled_at, completed_at
               from instructor.my_students($1::uuid, $2::int)`,
            [query.courseId, query.limit],
          );
          return result.rows.map<DashboardStudent>((row) => ({
            courseId: row.course_id,
            courseTitle: row.course_title,
            learner: row.learner,
            percent: Number(row.percent),
            enrolledAt: row.enrolled_at.toISOString(),
            completedAt: row.completed_at ? row.completed_at.toISOString() : null,
          }));
        },
        actorId,
      );
    } catch (error) {
      return mapRefusal(error);
    }
  },
};

export { isFailure };
