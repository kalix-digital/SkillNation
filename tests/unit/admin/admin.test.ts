import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/modules/admin/adapters/postgres-admin-repository', () => ({
  postgresAdminRepository: {
    listUsers: vi.fn(),
    setUserStatus: vi.fn(),
    listCourses: vi.fn(),
    setCourseLifecycle: vi.fn(),
    listCategories: vi.fn(),
    createCategory: vi.fn(),
    updateCategory: vi.fn(),
    listAudit: vi.fn(),
    counts: vi.fn(),
    operationalMetrics: vi.fn(),
  },
}));

const { postgresAdminRepository: repo } = await import('@/modules/admin/adapters/postgres-admin-repository');
const admin = await import('@/modules/admin/application/admin');

const listUsers = vi.mocked(repo.listUsers);
const setUserStatus = vi.mocked(repo.setUserStatus);
const listCourses = vi.mocked(repo.listCourses);
const setCourseLifecycle = vi.mocked(repo.setCourseLifecycle);
const createCategory = vi.mocked(repo.createCategory);
const updateCategory = vi.mocked(repo.updateCategory);
const listAudit = vi.mocked(repo.listAudit);

const ACTOR = 'admin-1';
const USER_ID = '11111111-1111-1111-1111-111111111111';

describe('admin list paging bounds (SN-API-100)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listUsers.mockResolvedValue([]);
    listCourses.mockResolvedValue([]);
    listAudit.mockResolvedValue([]);
  });

  it('defaults to the documented page size', async () => {
    await admin.listUsers(ACTOR, {});
    expect(listUsers).toHaveBeenCalledWith(ACTOR, { search: undefined, limit: 50 });
  });

  it('accepts the maximum', async () => {
    await admin.listUsers(ACTOR, { limit: '100' });
    expect(listUsers).toHaveBeenCalledWith(ACTOR, { search: undefined, limit: 100 });
  });

  it.each(['0', '101', '-1', '2.5', 'abc', ''])('refuses limit %s before touching the database', async (limit) => {
    const result = await admin.listUsers(ACTOR, { limit });
    expect(result).toEqual({ ok: false, field: 'limit', message: 'Use 1–100.' });
    expect(listUsers).not.toHaveBeenCalled();
  });

  it('applies the same bound to the course list', async () => {
    await expect(admin.listCourses(ACTOR, { limit: '0' })).resolves.toEqual({
      ok: false,
      field: 'limit',
      message: 'Use 1–100.',
    });
  });

  it('falls back to 50 for an invalid audit limit instead of refusing the page', async () => {
    await admin.listAudit(ACTOR, { limit: '9999' });
    expect(listAudit).toHaveBeenCalledWith(ACTOR, {
      action: undefined,
      targetType: undefined,
      limit: 50,
    });
  });

  it('accepts an audit limit up to 200', async () => {
    await admin.listAudit(ACTOR, { limit: '200', action: 'user.status_changed' });
    expect(listAudit).toHaveBeenCalledWith(ACTOR, {
      action: 'user.status_changed',
      targetType: undefined,
      limit: 200,
    });
  });
});

describe('account status change needs a status and a reason (SN-FS-ADM-F12)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('refuses an unknown status', async () => {
    await expect(admin.setUserStatus(ACTOR, USER_ID, { status: 'deleted', reason: 'abuse' })).resolves.toEqual({
      ok: false,
      code: 'validation_failed',
      message: 'Choose active, suspended or deactivated.',
    });
    expect(setUserStatus).not.toHaveBeenCalled();
  });

  it('refuses a missing or too-short reason', async () => {
    const short = await admin.setUserStatus(ACTOR, USER_ID, { status: 'suspended', reason: ' no ' });
    expect(short).toEqual({ ok: false, code: 'validation_failed', message: 'A reason is required.' });
    expect(setUserStatus).not.toHaveBeenCalled();
  });

  it('answers not_found when the account does not exist', async () => {
    setUserStatus.mockResolvedValue(null);
    await expect(
      admin.setUserStatus(ACTOR, USER_ID, { status: 'suspended', reason: 'chargeback fraud' }),
    ).resolves.toEqual({ ok: false, code: 'not_found' });
  });

  it('trims the reason and returns the updated account', async () => {
    const updated = { id: USER_ID, email: 'learner@example.com', status: 'suspended' as const };
    setUserStatus.mockResolvedValue(updated);
    const result = await admin.setUserStatus(ACTOR, USER_ID, {
      status: 'suspended',
      reason: '  chargeback fraud  ',
    });
    expect(result).toEqual({ ok: true, value: updated });
    expect(setUserStatus).toHaveBeenCalledWith(ACTOR, USER_ID, 'suspended', 'chargeback fraud');
  });
});

describe('course lifecycle actions (SN-FS-ADM-F32)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('refuses an unknown action', async () => {
    const result = await admin.setCourseLifecycle(ACTOR, 'course-1', { action: 'delete', reason: 'cleanup' });
    expect(result).toEqual({
      ok: false,
      code: 'validation_failed',
      message: 'Choose publish, unpublish or archive.',
    });
  });

  it('requires a reason', async () => {
    const result = await admin.setCourseLifecycle(ACTOR, 'course-1', { action: 'archive', reason: '' });
    expect(result).toEqual({ ok: false, code: 'validation_failed', message: 'A reason is required.' });
    expect(setCourseLifecycle).not.toHaveBeenCalled();
  });

  it('passes the trimmed reason through and keeps the lifecycle', async () => {
    setCourseLifecycle.mockResolvedValue({ ok: true, lifecycle: 'published' });
    const result = await admin.setCourseLifecycle(ACTOR, 'course-1', {
      action: 'publish',
      reason: '  content reviewed  ',
    });
    expect(result).toEqual({ ok: true, value: { lifecycle: 'published' } });
    expect(setCourseLifecycle).toHaveBeenCalledWith(ACTOR, 'course-1', 'publish', 'content reviewed');
  });

  it('forwards the repository refusal code unchanged', async () => {
    setCourseLifecycle.mockResolvedValue({ ok: false, code: 'invalid_transition' });
    await expect(
      admin.setCourseLifecycle(ACTOR, 'course-1', { action: 'unpublish', reason: 'content error' }),
    ).resolves.toEqual({ ok: false, code: 'invalid_transition' });
  });
});

describe('category rules (SN-API-106, SN-FS-ADM-F33)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it.each(['Design', 'has space', 'double--hyphen', '-leading', 'trailing-', 'a_b'])(
    'rejects slug %s',
    async (slug) => {
      const result = await admin.createCategory(ACTOR, { slug, name: 'Design' });
      expect(result).toEqual({
        ok: false,
        code: 'validation_failed',
        message: 'Slug must be lowercase words joined by hyphens.',
      });
      expect(createCategory).not.toHaveBeenCalled();
    },
  );

  it('rejects a slug longer than 60 characters', async () => {
    const result = await admin.createCategory(ACTOR, { slug: 'a'.repeat(61), name: 'Design' });
    expect(result.ok).toBe(false);
  });

  it('requires a name of 2–60 characters', async () => {
    expect((await admin.createCategory(ACTOR, { slug: 'design', name: ' x ' })).ok).toBe(false);
    expect((await admin.createCategory(ACTOR, { slug: 'design', name: 'a'.repeat(61) })).ok).toBe(false);
  });

  it('creates the category with a trimmed name and description', async () => {
    createCategory.mockResolvedValue({ id: 'cat-1', slug: 'design' });
    const result = await admin.createCategory(ACTOR, {
      slug: 'design',
      name: '  Design  ',
      description: '  Visual craft  ',
    });
    expect(result).toEqual({ ok: true, value: { id: 'cat-1', slug: 'design' } });
    expect(createCategory).toHaveBeenCalledWith(ACTOR, {
      slug: 'design',
      name: 'Design',
      description: 'Visual craft',
    });
  });

  it('stores no description when none is sent', async () => {
    createCategory.mockResolvedValue({ id: 'cat-1', slug: 'design' });
    await admin.createCategory(ACTOR, { slug: 'design', name: 'Design' });
    expect(createCategory).toHaveBeenCalledWith(ACTOR, {
      slug: 'design',
      name: 'Design',
      description: null,
    });
  });

  it('reports a duplicate slug as a conflict instead of a database error', async () => {
    createCategory.mockRejectedValue(new Error('duplicate key value violates unique constraint "categories_slug_key"'));
    await expect(admin.createCategory(ACTOR, { slug: 'design', name: 'Design' })).resolves.toEqual({
      ok: false,
      code: 'conflict',
      message: 'A category with that slug already exists.',
    });
  });

  it('rethrows anything that is not a duplicate-key error', async () => {
    createCategory.mockRejectedValue(new Error('connection terminated'));
    await expect(admin.createCategory(ACTOR, { slug: 'design', name: 'Design' })).rejects.toThrow(
      'connection terminated',
    );
  });

  it('answers not_found when the insert returns nothing', async () => {
    createCategory.mockResolvedValue(null);
    await expect(admin.createCategory(ACTOR, { slug: 'design', name: 'Design' })).resolves.toEqual({
      ok: false,
      code: 'not_found',
    });
  });
});

describe('category update rules (SN-API-106)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects a bad name, a non-boolean flag and a negative position', async () => {
    expect((await admin.updateCategory(ACTOR, 'cat-1', { name: 'x' })).ok).toBe(false);
    expect((await admin.updateCategory(ACTOR, 'cat-1', { isActive: 'yes' })).ok).toBe(false);
    expect((await admin.updateCategory(ACTOR, 'cat-1', { position: -1 })).ok).toBe(false);
    expect((await admin.updateCategory(ACTOR, 'cat-1', { position: 1.5 })).ok).toBe(false);
    expect(updateCategory).not.toHaveBeenCalled();
  });

  it('normalises the accepted fields', async () => {
    updateCategory.mockResolvedValue({ id: 'cat-1' });
    await admin.updateCategory(ACTOR, 'cat-1', {
      name: '  Design  ',
      description: ' Craft ',
      isActive: false,
      position: 0,
    });
    expect(updateCategory).toHaveBeenCalledWith(ACTOR, 'cat-1', {
      name: 'Design',
      description: 'Craft',
      isActive: false,
      position: 0,
    });
  });

  it('answers not_found for a missing category', async () => {
    updateCategory.mockResolvedValue(null);
    await expect(admin.updateCategory(ACTOR, 'cat-1', { name: 'Design' })).resolves.toEqual({
      ok: false,
      code: 'not_found',
    });
  });
});

describe('admin read surfaces', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('lists categories through the adapter', async () => {
    vi.mocked(repo.listCategories).mockResolvedValue([
      {
        id: 'cat-1',
        slug: 'design',
        name: 'Design',
        description: null,
        isActive: true,
        position: 0,
        courseCount: 2,
      },
    ]);
    await expect(admin.listCategories(ACTOR)).resolves.toHaveLength(1);
    expect(repo.listCategories).toHaveBeenCalledWith(ACTOR);
  });
});
