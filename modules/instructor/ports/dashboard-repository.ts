import type { DashboardAnalytics, DashboardCourse, DashboardStudent } from '../domain/dashboard';

/**
 * What the database answers for a dashboard read. `forbidden` is both the unauthenticated case and
 * the not-an-approved-instructor case, because `instructor.require_approved()` raises `42501` for
 * each; the adapter keeps the message so the use case can tell them apart.
 */
export type DashboardFailure =
  | { status: 'unauthenticated' }
  | { status: 'forbidden' };

/** Persistence port for the P10-2 reads (SN-SDD-001 §4). */
export interface InstructorDashboardRepository {
  /** GET /api/v1/instructor/courses (SN-API-042). */
  myCourses(actorId: string): Promise<DashboardCourse[] | DashboardFailure>;
  /** GET /api/v1/instructor/analytics (SN-API-051). */
  myAnalytics(actorId: string): Promise<DashboardAnalytics | DashboardFailure>;
  /** SN-FS-IM-F10's list, optionally narrowed to one owned course. */
  myStudents(
    actorId: string,
    query: { courseId: string | null; limit: number },
  ): Promise<DashboardStudent[] | DashboardFailure>;
}
