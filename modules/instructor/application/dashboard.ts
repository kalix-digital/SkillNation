import type { DashboardAnalytics, DashboardCourse, DashboardStudent } from '../domain/dashboard';
import type { InstructorDashboardRepository } from '../ports/dashboard-repository';
import {
  postgresDashboardRepository,
  isFailure,
} from '../adapters/postgres-dashboard-repository';

/**
 * The dashboard reads (SN-API-042, SN-API-051, SN-FS-IM-F10).
 *
 * The database owns the ownership filter and the approved-instructor gate, so these use cases only
 * validate what the caller supplies and translate the refusal into the shared envelope's code.
 */
export type DashboardOutcome<T> =
  | { ok: true; value: T }
  | { ok: false; code: 'unauthenticated' | 'not_approved' | 'validation_failed'; field?: string; message?: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function refusal(error: { status: 'unauthenticated' | 'forbidden' }): DashboardOutcome<never> {
  return error.status === 'unauthenticated'
    ? { ok: false, code: 'unauthenticated' }
    : { ok: false, code: 'not_approved' };
}

/** GET /api/v1/instructor/courses (SN-API-042). */
export async function getOwnedCourses(
  actorId: string,
  repository: InstructorDashboardRepository = postgresDashboardRepository,
): Promise<DashboardOutcome<DashboardCourse[]>> {
  const result = await repository.myCourses(actorId);
  if (isFailure(result)) return refusal(result);
  return { ok: true, value: result };
}

/** GET /api/v1/instructor/analytics (SN-API-051, SN-FR-057). */
export async function getMyAnalytics(
  actorId: string,
  repository: InstructorDashboardRepository = postgresDashboardRepository,
): Promise<DashboardOutcome<DashboardAnalytics>> {
  const result = await repository.myAnalytics(actorId);
  if (isFailure(result)) return refusal(result);
  return { ok: true, value: result };
}

export type StudentQuery = { courseId?: string | null; limit?: number | null };

/**
 * SN-FS-IM-F10's list. No API route exists for it (SN-API-001 defines none), so the page calls this
 * use case directly, as `/instructor` already does for the application status.
 */
export async function listOwnStudents(
  actorId: string,
  query: StudentQuery = {},
  repository: InstructorDashboardRepository = postgresDashboardRepository,
): Promise<DashboardOutcome<DashboardStudent[]>> {
  const rawCourse = typeof query.courseId === 'string' ? query.courseId.trim() : '';
  if (rawCourse.length > 0 && !UUID.test(rawCourse)) {
    return {
      ok: false,
      code: 'validation_failed',
      field: 'courseId',
      message: 'Choose one of your courses.',
    };
  }

  const limit = query.limit ?? 200;
  if (!Number.isInteger(limit) || limit < 1 || limit > 500) {
    return { ok: false, code: 'validation_failed', field: 'limit', message: 'Use 1–500.' };
  }

  const result = await repository.myStudents(actorId, {
    courseId: rawCourse.length > 0 ? rawCourse : null,
    limit,
  });
  if (isFailure(result)) return refusal(result);
  return { ok: true, value: result };
}
