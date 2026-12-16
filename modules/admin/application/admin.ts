import { postgresAdminRepository } from '../adapters/postgres-admin-repository';
import type {
  AccountStatus,
  AdminAcademy,
  AdminCategory,
  AdminCourse,
  AdminResult,
  AdminUser,
  AuditEntry,
} from '../domain/admin';

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STATUSES: AccountStatus[] = ['active', 'suspended', 'deactivated'];

function optionalText(value: unknown): string | null | undefined {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') return undefined;
  return value.trim() || null;
}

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
  const { slug, name, description, academyId } = (body ?? {}) as Record<string, unknown>;
  if (typeof slug !== 'string' || !SLUG.test(slug) || slug.length > 60) {
    return { ok: false, code: 'validation_failed', message: 'Slug must be lowercase words joined by hyphens.' };
  }
  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 60) {
    return { ok: false, code: 'validation_failed', message: 'Name must be 2–60 characters.' };
  }
  if (typeof academyId !== 'string' || !UUID.test(academyId)) {
    return { ok: false, code: 'validation_failed', message: 'Choose an academy.' };
  }

  try {
    const created = await postgresAdminRepository.createCategory(actorId, {
      slug,
      name: name.trim(),
      description: typeof description === 'string' ? description.trim() : null,
      academyId,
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
  const { name, description, isActive, position, academyId } = (body ?? {}) as Record<string, unknown>;

  if (name !== undefined && (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 60)) {
    return { ok: false, code: 'validation_failed', message: 'Name must be 2–60 characters.' };
  }
  if (isActive !== undefined && typeof isActive !== 'boolean') {
    return { ok: false, code: 'validation_failed', message: 'isActive must be true or false.' };
  }
  if (position !== undefined && (typeof position !== 'number' || !Number.isInteger(position) || position < 0)) {
    return { ok: false, code: 'validation_failed', message: 'Position must be a whole number.' };
  }
  if (academyId !== undefined && (typeof academyId !== 'string' || !UUID.test(academyId))) {
    return { ok: false, code: 'validation_failed', message: 'Choose a valid academy.' };
  }

  const updated = await postgresAdminRepository.updateCategory(actorId, id, {
    name: typeof name === 'string' ? name.trim() : undefined,
    description: typeof description === 'string' ? description.trim() : undefined,
    isActive: typeof isActive === 'boolean' ? isActive : undefined,
    position: typeof position === 'number' ? position : undefined,
    academyId: typeof academyId === 'string' ? academyId : undefined,
  });
  if (!updated) return { ok: false, code: 'not_found' };
  return { ok: true, value: updated };
}

/** GET /api/v1/admin/academies (SN-API-130, SN-FS-ACA-001 F10). */
export async function listAcademies(actorId: string): Promise<AdminAcademy[]> {
  return postgresAdminRepository.listAcademies(actorId);
}

/** POST /api/v1/admin/academies (SN-API-130, SN-FS-ACA-001 F01). */
export async function createAcademy(
  actorId: string,
  body: unknown,
): Promise<AdminResult<{ id: string; slug: string }>> {
  const { slug, name, tagline, description } = (body ?? {}) as Record<string, unknown>;
  if (typeof slug !== 'string' || !SLUG.test(slug) || slug.length < 2 || slug.length > 60) {
    return {
      ok: false,
      code: 'validation_failed',
      message: 'Slug must be 2–60 lowercase words joined by hyphens.',
    };
  }
  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) {
    return { ok: false, code: 'validation_failed', message: 'Name must be 2–80 characters.' };
  }
  const cleanTagline = optionalText(tagline);
  if (cleanTagline === undefined || (cleanTagline && cleanTagline.length > 120)) {
    return { ok: false, code: 'validation_failed', message: 'Tagline must be at most 120 characters.' };
  }
  const cleanDescription = optionalText(description);
  if (cleanDescription === undefined || (cleanDescription && cleanDescription.length > 2000)) {
    return { ok: false, code: 'validation_failed', message: 'Description must be at most 2000 characters.' };
  }

  try {
    const created = await postgresAdminRepository.createAcademy(actorId, {
      slug,
      name: name.trim(),
      tagline: cleanTagline,
      description: cleanDescription,
    });
    if (!created) return { ok: false, code: 'not_found' };
    return { ok: true, value: created };
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (message.includes('duplicate key')) {
      return { ok: false, code: 'conflict', message: 'An academy with that slug or name already exists.' };
    }
    throw error;
  }
}

/** PATCH /api/v1/admin/academies/{id} (SN-API-130, SN-FS-ACA-001 F01). */
export async function updateAcademy(
  actorId: string,
  id: string,
  body: unknown,
): Promise<AdminResult<{ id: string }>> {
  const { name, tagline, description } = (body ?? {}) as Record<string, unknown>;
  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) {
    return { ok: false, code: 'validation_failed', message: 'Name must be 2–80 characters.' };
  }
  const cleanTagline = optionalText(tagline);
  if (cleanTagline === undefined || (cleanTagline && cleanTagline.length > 120)) {
    return { ok: false, code: 'validation_failed', message: 'Tagline must be at most 120 characters.' };
  }
  const cleanDescription = optionalText(description);
  if (cleanDescription === undefined || (cleanDescription && cleanDescription.length > 2000)) {
    return { ok: false, code: 'validation_failed', message: 'Description must be at most 2000 characters.' };
  }

  try {
    const updated = await postgresAdminRepository.updateAcademy(actorId, id, {
      name: name.trim(),
      tagline: cleanTagline,
      description: cleanDescription,
    });
    if (!updated) return { ok: false, code: 'not_found' };
    return { ok: true, value: updated };
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (message.includes('duplicate key')) {
      return { ok: false, code: 'conflict', message: 'An academy with that name already exists.' };
    }
    if (message.includes('not_found')) return { ok: false, code: 'not_found' };
    throw error;
  }
}

/** POST /api/v1/admin/academies/{id}/active (SN-API-130, SN-FS-ACA-001 F02). */
export async function setAcademyActive(
  actorId: string,
  id: string,
  input: unknown,
): Promise<AdminResult<{ id: string; isActive: boolean }>> {
  const { isActive } = (input ?? {}) as Record<string, unknown>;
  if (typeof isActive !== 'boolean') {
    return { ok: false, code: 'validation_failed', message: 'isActive must be true or false.' };
  }
  const updated = await postgresAdminRepository.setAcademyActive(actorId, id, isActive);
  if (!updated) return { ok: false, code: 'not_found' };
  return { ok: true, value: updated };
}

/** POST /api/v1/admin/academies/reorder (SN-API-131). */
export async function reorderAcademies(
  actorId: string,
  body: unknown,
): Promise<AdminResult<{ ids: string[] }>> {
  const { ids } = (body ?? {}) as Record<string, unknown>;
  if (!Array.isArray(ids) || ids.length === 0 || ids.some((id) => typeof id !== 'string' || !UUID.test(id))) {
    return {
      ok: false,
      code: 'validation_failed',
      message: 'Send a complete ordered list of academy ids.',
    };
  }
  const result = await postgresAdminRepository.reorderAcademies(actorId, ids as string[]);
  if (!result.ok) return { ok: false, code: result.code };
  return { ok: true, value: { ids: ids as string[] } };
}

/** SN-API-132: assigning a category to an academy (SN-FS-ACA-001 F03). */
export async function assignCategoryAcademy(
  actorId: string,
  body: unknown,
): Promise<AdminResult<{ id: string }>> {
  const { categoryId, academyId } = (body ?? {}) as Record<string, unknown>;
  if (typeof categoryId !== 'string' || !UUID.test(categoryId)) {
    return { ok: false, code: 'validation_failed', message: 'Choose a category.' };
  }
  if (typeof academyId !== 'string' || !UUID.test(academyId)) {
    return { ok: false, code: 'validation_failed', message: 'Choose an academy.' };
  }
  const updated = await postgresAdminRepository.assignCategoryAcademy(actorId, categoryId, academyId);
  if (!updated) return { ok: false, code: 'not_found' };
  return { ok: true, value: updated };
}

/** Admin-only switch for the public academy hub (SN-FS-ACA-001 F12). */
export async function setAcademyVisibility(
  actorId: string,
  body: unknown,
): Promise<AdminResult<{ enabled: boolean }>> {
  const { enabled } = (body ?? {}) as Record<string, unknown>;
  if (typeof enabled !== 'boolean') {
    return { ok: false, code: 'validation_failed', message: 'enabled must be true or false.' };
  }
  await postgresAdminRepository.setAcademyVisibility(actorId, enabled);
  return { ok: true, value: { enabled } };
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
