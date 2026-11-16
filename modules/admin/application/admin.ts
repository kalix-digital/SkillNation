import { postgresAdminRepository } from '../adapters/postgres-admin-repository';
import type {
  AccountStatus,
  AdminCategory,
  AdminCourse,
  AdminResult,
  AdminUser,
  AuditEntry,
} from '../domain/admin';

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const STATUSES: AccountStatus[] = ['active', 'suspended', 'deactivated'];

/** The only place the API's page size is bounded, so the adapter can trust what it is given. */
function pageSize(value: string | null | undefined, max: number): number | null {
  const limit = Number(value ?? 50);
  return Number.isInteger(limit) && limit >= 1 && limit <= max ? limit : null;
}

/** GET /api/v1/admin/users (SN-API-100, SN-FS-ADM-F10). */
export async function listUsers(actorId: string, query: { search?: string | null; limit?: string | null }): Promise<
  { ok: true; users: AdminUser[] } | { ok: false; field: string; message: string }
> {
  const limit = pageSize(query.limit, 100);
  if (limit === null) return { ok: false, field: 'limit', message: 'Use 1–100.' };
  return { ok: true, users: await postgresAdminRepository.listUsers(actorId, { search: query.search, limit }) };
}

/** PATCH /api/v1/admin/users/{userId} (SN-API-101, SN-FS-ADM-F12). A reason is mandatory. */
export async function setUserStatus(
  actorId: string,
  userId: string,
  body: unknown,
): Promise<AdminResult<{ id: string; status: AccountStatus }>> {
  const { status, reason } = (body ?? {}) as Record<string, unknown>;

  if (typeof status !== 'string' || !STATUSES.includes(status as AccountStatus)) {
    return { ok: false, code: 'validation_failed', message: 'Choose active, suspended or deactivated.' };
  }
  if (typeof reason !== 'string' || reason.trim().length < 3) {
    return { ok: false, code: 'validation_failed', message: 'A reason is required.' };
  }

  const updated = await postgresAdminRepository.setUserStatus(
    actorId,
    userId,
    status as AccountStatus,
    reason.trim(),
  );
  if (!updated) return { ok: false, code: 'not_found' };
  return { ok: true, value: updated };
}

/** GET /api/v1/admin/courses (SN-FS-ADM-F30). */
export async function listCourses(actorId: string, query: { lifecycle?: string | null; limit?: string | null }): Promise<
  { ok: true; courses: AdminCourse[] } | { ok: false; field: string; message: string }
> {
  const limit = pageSize(query.limit, 100);
  if (limit === null) return { ok: false, field: 'limit', message: 'Use 1–100.' };
  return { ok: true, courses: await postgresAdminRepository.listCourses(actorId, { lifecycle: query.lifecycle, limit }) };
}

/** POST /api/v1/admin/courses/{courseId}/publish (SN-API-105, SN-FS-ADM-F32). */
export async function setCourseLifecycle(
  actorId: string,
  courseId: string,
  body: unknown,
): Promise<AdminResult<{ lifecycle: string }>> {
  const { action, reason } = (body ?? {}) as Record<string, unknown>;
  if (action !== 'publish' && action !== 'unpublish' && action !== 'archive') {
    return { ok: false, code: 'validation_failed', message: 'Choose publish, unpublish or archive.' };
  }
  if (typeof reason !== 'string' || reason.trim().length < 3) {
    return { ok: false, code: 'validation_failed', message: 'A reason is required.' };
  }

  const result = await postgresAdminRepository.setCourseLifecycle(
    actorId,
    courseId,
    action,
    reason.trim(),
  );
  return result.ok ? { ok: true, value: { lifecycle: result.lifecycle } } : { ok: false, code: result.code };
}

/** GET /api/v1/admin/categories (SN-API-106). */
export async function listCategories(actorId: string): Promise<AdminCategory[]> {
  return postgresAdminRepository.listCategories(actorId);
}

/** POST /api/v1/admin/categories (SN-API-106, SN-FS-ADM-F33). */
export async function createCategory(
  actorId: string,
  body: unknown,
): Promise<AdminResult<{ id: string; slug: string }>> {
  const { slug, name, description } = (body ?? {}) as Record<string, unknown>;
  if (typeof slug !== 'string' || !SLUG.test(slug) || slug.length > 60) {
    return { ok: false, code: 'validation_failed', message: 'Slug must be lowercase words joined by hyphens.' };
  }
  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 60) {
    return { ok: false, code: 'validation_failed', message: 'Name must be 2–60 characters.' };
  }

  try {
    const created = await postgresAdminRepository.createCategory(actorId, {
      slug,
      name: name.trim(),
      description: typeof description === 'string' ? description.trim() : null,
    });
    if (!created) return { ok: false, code: 'not_found' };
    return { ok: true, value: created };
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (message.includes('duplicate key')) {
      return { ok: false, code: 'conflict', message: 'A category with that slug already exists.' };
    }
    throw error;
  }
}

/** PATCH /api/v1/admin/categories/{id} (SN-API-106). */
export async function updateCategory(
  actorId: string,
  id: string,
  body: unknown,
): Promise<AdminResult<{ id: string }>> {
  const { name, description, isActive, position } = (body ?? {}) as Record<string, unknown>;

  if (name !== undefined && (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 60)) {
    return { ok: false, code: 'validation_failed', message: 'Name must be 2–60 characters.' };
  }
  if (isActive !== undefined && typeof isActive !== 'boolean') {
    return { ok: false, code: 'validation_failed', message: 'isActive must be true or false.' };
  }
  if (position !== undefined && (typeof position !== 'number' || !Number.isInteger(position) || position < 0)) {
    return { ok: false, code: 'validation_failed', message: 'Position must be a whole number.' };
  }

  const updated = await postgresAdminRepository.updateCategory(actorId, id, {
    name: typeof name === 'string' ? name.trim() : undefined,
    description: typeof description === 'string' ? description.trim() : undefined,
    isActive: typeof isActive === 'boolean' ? isActive : undefined,
    position: typeof position === 'number' ? position : undefined,
  });
  if (!updated) return { ok: false, code: 'not_found' };
  return { ok: true, value: updated };
}

/** GET /api/v1/admin/audit-log (SN-API-110, SN-FS-ADM-F70). */
export async function listAudit(actorId: string, query: {
  action?: string | null;
  targetType?: string | null;
  limit?: string | null;
}): Promise<AuditEntry[]> {
  return postgresAdminRepository.listAudit(actorId, {
    action: query.action,
    targetType: query.targetType,
    limit: pageSize(query.limit, 200) ?? 50,
  });
}

export async function dashboardCounts(actorId: string) {
  return postgresAdminRepository.counts(actorId);
}

/** Basic operational reporting (SN-FR-148, SN-FR-151 R1). */
export async function operationalMetrics(actorId: string) {
  return postgresAdminRepository.operationalMetrics(actorId);
}
