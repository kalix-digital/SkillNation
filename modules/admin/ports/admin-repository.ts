import type {
  AccountStatus,
  AdminCategory,
  AdminCourse,
  AdminUser,
  AuditEntry,
  CourseLifecycle,
  OperationalMetrics,
} from '../domain/admin';

export type UsersQuery = { search?: string | null; limit?: number };
export type CoursesQuery = { lifecycle?: string | null; limit?: number };
export type AuditQuery = { action?: string | null; targetType?: string | null; limit?: number };

/** Persistence port (SN-SDD-001 s4). Every mutation writes its audit entry in the same transaction. */
export interface AdminRepository {
  listUsers(actorId: string, query: UsersQuery): Promise<AdminUser[]>;
  setUserStatus(
    actorId: string,
    userId: string,
    status: AccountStatus,
    reason: string,
  ): Promise<{ id: string; email: string; status: AccountStatus } | null>;
  listCourses(actorId: string, query: CoursesQuery): Promise<AdminCourse[]>;
  /** `action` is publish / unpublish / archive (SN-FS-ADM-F32). */
  setCourseLifecycle(
    actorId: string,
    courseId: string,
    action: 'publish' | 'unpublish' | 'archive',
    reason: string,
  ): Promise<
    | { ok: true; lifecycle: CourseLifecycle }
    | {
        ok: false;
        code: 'not_found' | 'course_not_approved' | 'course_has_no_lessons' | 'invalid_transition';
      }
  >;
  listCategories(actorId: string): Promise<AdminCategory[]>;
  createCategory(
    actorId: string,
    input: { slug: string; name: string; description?: string | null },
  ): Promise<{ id: string; slug: string } | null>;
  updateCategory(
    actorId: string,
    id: string,
    input: { name?: string; description?: string | null; isActive?: boolean; position?: number },
  ): Promise<{ id: string } | null>;
  listAudit(actorId: string, query: AuditQuery): Promise<AuditEntry[]>;
  counts(actorId: string): Promise<{ accounts: number; courses: number; published: number; enrolments: number; categories: number }>;
  operationalMetrics(actorId: string): Promise<OperationalMetrics>;
}
