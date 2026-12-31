import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/modules/library/adapters/postgres-library-repository', () => ({
  postgresLibraryRepository: {
    listAdminResources: vi.fn(),
    listAdminCategories: vi.fn(),
    listAdminTags: vi.fn(),
    getAdminResource: vi.fn(),
    createResource: vi.fn(),
    updateResource: vi.fn(),
    setResourceStatus: vi.fn(),
    createCategory: vi.fn(),
    updateCategory: vi.fn(),
    createTag: vi.fn(),
    updateTag: vi.fn(),
    setVisibility: vi.fn(),
  },
}));

vi.mock('@/modules/library/adapters/supabase-library-storage', () => ({
  supabaseLibraryStorage: {
    upload: vi.fn(),
    remove: vi.fn(),
  },
}));

const { postgresLibraryRepository: repo } = await import('@/modules/library/adapters/postgres-library-repository');
const { supabaseLibraryStorage: storage } = await import('@/modules/library/adapters/supabase-library-storage');
const {
  createLibraryCategory,
  createLibraryResource,
  createLibraryTag,
  setLibraryResourceStatus,
  setLibraryVisibility,
  updateLibraryCategory,
  updateLibraryResource,
  updateLibraryTag,
} = await import('@/modules/library/application/manage-library');

const mock = repo as unknown as { [K in keyof typeof repo]: ReturnType<typeof vi.fn> };
const store = storage as unknown as { [K in keyof typeof storage]: ReturnType<typeof vi.fn> };
const ACTOR = '00000000-0000-0000-0000-000000000001';
const RESOURCE = '22222222-2222-4222-8222-222222222222';
const CATEGORY = '11111111-1111-4111-8111-111111111111';
const TAG = '33333333-3333-4333-8333-333333333333';

const validBody = {
  slug: 'study-timetable-guide',
  title: 'Study Timetable Guide',
  summary: 'A practical guide to planning a weekly study timetable you can keep.',
  description: 'Body',
  categoryId: CATEGORY,
  academyId: '',
  resourceType: 'pdf',
  externalUrl: '',
  authorName: 'ednori Team',
  sourceName: 'ednori',
  licenceName: 'CC BY 4.0',
  licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  rightsBasis: 'licensed',
  rightsNote: 'Written by the team.',
  tags: 'study',
};

const pdf = { name: 'guide.pdf', type: 'application/pdf', size: 3, bytes: new Uint8Array([1, 2, 3]) };
const cover = { name: 'cover.jpg', type: 'image/jpeg', size: 2, bytes: new Uint8Array([4, 5]) };

const currentResource = {
  id: RESOURCE,
  slug: 'study-timetable-guide',
  title: 'Study Timetable Guide',
  summary: 'A practical guide to planning a weekly study timetable you can keep.',
  description: 'Body',
  categoryId: CATEGORY,
  category: { id: CATEGORY, slug: 'study-skills', name: 'Study Skills' },
  academyId: null,
  academy: null,
  resourceType: 'pdf' as const,
  filePath: 'library/files/existing.pdf',
  fileName: 'existing.pdf',
  fileSizeBytes: 2048,
  mimeType: 'application/pdf',
  externalUrl: null,
  coverImagePath: 'library/covers/old.jpg',
  authorName: 'ednori Team',
  sourceName: 'ednori',
  licenceName: 'CC BY 4.0',
  licenceUrl: null,
  rightsBasis: 'platform_authored' as const,
  rightsNote: null,
  status: 'draft' as const,
  rightsConfirmedBy: null,
  rightsConfirmedAt: null,
  createdBy: ACTOR,
  updatedBy: ACTOR,
  createdAt: '2026-12-18T10:00:00.000Z',
  updatedAt: '2026-12-18T10:00:00.000Z',
  downloadCount: 0,
  publishedAt: null,
  tags: [{ slug: 'study', name: 'Study' }],
};

function codedError(code: string, message = 'message'): Error {
  return Object.assign(new Error(message), { code });
}

describe('library admin edge cases (SN-FS-LIB-001)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    store.upload.mockResolvedValue(true);
    store.remove.mockResolvedValue(undefined);
    mock.createResource.mockResolvedValue({ id: RESOURCE });
    mock.updateResource.mockResolvedValue({ id: RESOURCE });
    mock.getAdminResource.mockResolvedValue(currentResource);
    mock.setResourceStatus.mockResolvedValue(undefined);
    mock.setVisibility.mockResolvedValue(undefined);
    mock.createCategory.mockResolvedValue({ id: CATEGORY });
    mock.createTag.mockResolvedValue({ id: TAG });
    mock.updateCategory.mockResolvedValue(undefined);
    mock.updateTag.mockResolvedValue(undefined);
    mock.listAdminCategories.mockResolvedValue([
      {
        id: CATEGORY,
        slug: 'study-skills',
        name: 'Study Skills',
        description: null,
        position: 1,
        isActive: true,
        resourceCount: 0,
      },
    ]);
    mock.listAdminTags.mockResolvedValue([{ id: TAG, slug: 'study', name: 'Study', isActive: true }]);
  });

  it('maps every database error code to a library failure', async () => {
    const cases: [unknown, string][] = [
      [codedError('P0002'), 'not_found'],
      [new Error('not_found'), 'not_found'],
      [codedError('23505'), 'conflict'],
      [new Error('duplicate key'), 'conflict'],
      [codedError('42501'), 'forbidden'],
      [codedError('55000', ''), 'invalid_state'],
      [codedError('55000', 'bad state'), 'invalid_state'],
      [codedError('22023', ''), 'validation_failed'],
      [codedError('22023', 'bad field'), 'validation_failed'],
      [codedError('23514', ''), 'validation_failed'],
      [codedError('23503', ''), 'validation_failed'],
      [codedError('23502', ''), 'validation_failed'],
      [codedError('22P02', ''), 'validation_failed'],
    ];
    for (const [error, code] of cases) {
      mock.createResource.mockRejectedValueOnce(error);
      await expect(createLibraryResource(ACTOR, validBody, { file: pdf })).resolves.toMatchObject({ ok: false, code });
    }
    mock.createResource.mockRejectedValueOnce(new Error('connection lost'));
    await expect(createLibraryResource(ACTOR, validBody, { file: pdf })).rejects.toThrow('connection lost');
  });

  it('validates category and tag field limits and errors', async () => {
    await expect(
      createLibraryCategory(ACTOR, { slug: 'study-skills', name: 'Study Skills', description: 'd'.repeat(501) }),
    ).resolves.toMatchObject({ ok: false, code: 'validation_failed' });
    await expect(createLibraryCategory(ACTOR, { slug: 'study-skills', name: 'x' })).resolves.toMatchObject({
      ok: false,
      code: 'validation_failed',
    });
    mock.createCategory.mockRejectedValueOnce(codedError('23505'));
    await expect(createLibraryCategory(ACTOR, { slug: 'study-skills', name: 'Study Skills' })).resolves.toMatchObject({
      ok: false,
      code: 'conflict',
    });

    await expect(
      updateLibraryCategory(ACTOR, CATEGORY, { description: 'd'.repeat(501) }),
    ).resolves.toMatchObject({ ok: false, code: 'validation_failed' });
    await expect(updateLibraryCategory(ACTOR, CATEGORY, { name: 'x' })).resolves.toMatchObject({
      ok: false,
      code: 'validation_failed',
    });
    await expect(updateLibraryCategory(ACTOR, CATEGORY, { position: -1 })).resolves.toMatchObject({
      ok: false,
      code: 'validation_failed',
    });
    await expect(updateLibraryCategory(ACTOR, CATEGORY, { isActive: 'true' })).resolves.toEqual({
      ok: true,
      value: { id: CATEGORY },
    });
    expect(mock.updateCategory).toHaveBeenLastCalledWith(ACTOR, CATEGORY, {
      name: 'Study Skills',
      description: null,
      position: 1,
      isActive: true,
    });
    mock.updateCategory.mockRejectedValueOnce(codedError('23503'));
    await expect(updateLibraryCategory(ACTOR, CATEGORY, { name: 'Study Skills' })).resolves.toMatchObject({
      ok: false,
      code: 'validation_failed',
    });

    await expect(createLibraryTag(ACTOR, { slug: 'x', name: 'Tag' })).resolves.toMatchObject({ ok: false });
    await expect(createLibraryTag(ACTOR, { slug: 'tag', name: 'x' })).resolves.toMatchObject({ ok: false });
    mock.createTag.mockRejectedValueOnce(codedError('22023', 'bad tag'));
    await expect(createLibraryTag(ACTOR, { slug: 'tag', name: 'Tag' })).resolves.toEqual({
      ok: false,
      code: 'validation_failed',
      message: 'bad tag',
    });

    await expect(updateLibraryTag(ACTOR, TAG, { name: 'x' })).resolves.toMatchObject({ ok: false });
    await expect(updateLibraryTag(ACTOR, TAG, { isActive: 'true' })).resolves.toEqual({
      ok: true,
      value: { id: TAG },
    });
    expect(mock.updateTag).toHaveBeenLastCalledWith(ACTOR, TAG, { name: 'Study', isActive: true });
    await expect(updateLibraryTag(ACTOR, 'missing', { name: 'Study' })).resolves.toEqual({
      ok: false,
      code: 'not_found',
    });
    mock.updateTag.mockRejectedValueOnce(codedError('P0002'));
    await expect(updateLibraryTag(ACTOR, TAG, { name: 'Study' })).resolves.toMatchObject({ ok: false, code: 'not_found' });
  });

  it('covers upload failures and cleanup on create', async () => {
    store.upload.mockResolvedValueOnce(false);
    await expect(createLibraryResource(ACTOR, validBody, { file: pdf })).resolves.toEqual({
      ok: false,
      code: 'unavailable',
      message: 'Uploads are not available right now.',
    });

    store.upload.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    await expect(createLibraryResource(ACTOR, validBody, { file: pdf, cover })).resolves.toMatchObject({
      ok: false,
      code: 'unavailable',
    });
    expect(store.remove).toHaveBeenCalledTimes(2);
    expect(store.remove.mock.calls[0]![0]).toMatch(/^library\/files\//);
    expect(store.remove.mock.calls[1]![0]).toMatch(/^library\/covers\//);

    await expect(
      createLibraryResource(ACTOR, validBody, { cover: { ...cover, name: 'cover.gif', type: 'image/gif' } }),
    ).resolves.toMatchObject({ ok: false, code: 'validation_failed' });
    await expect(createLibraryResource(ACTOR, { ...validBody, title: 'x' }, { file: pdf })).resolves.toMatchObject({
      ok: false,
      code: 'validation_failed',
    });
  });

  it('covers update not-found, upload failure, external link conversion and cleanup', async () => {
    mock.getAdminResource.mockResolvedValueOnce(null);
    await expect(updateLibraryResource(ACTOR, RESOURCE, {})).resolves.toEqual({ ok: false, code: 'not_found' });

    mock.getAdminResource.mockResolvedValueOnce(currentResource);
    store.upload.mockResolvedValueOnce(false);
    await expect(updateLibraryResource(ACTOR, RESOURCE, {}, { file: pdf })).resolves.toMatchObject({
      ok: false,
      code: 'unavailable',
    });

    mock.getAdminResource.mockResolvedValueOnce(currentResource);
    store.upload.mockResolvedValueOnce(false);
    await expect(updateLibraryResource(ACTOR, RESOURCE, {}, { cover })).resolves.toMatchObject({
      ok: false,
      code: 'unavailable',
    });

    mock.getAdminResource.mockResolvedValueOnce(currentResource);
    const external = { ...validBody, resourceType: 'external_link', externalUrl: 'https://example.test/file' };
    await expect(updateLibraryResource(ACTOR, RESOURCE, external)).resolves.toEqual({
      ok: true,
      value: { id: RESOURCE },
    });
    expect(mock.updateResource).toHaveBeenLastCalledWith(
      ACTOR,
      RESOURCE,
      expect.objectContaining({
        filePath: null,
        fileName: null,
        fileSizeBytes: null,
        mimeType: null,
        externalUrl: 'https://example.test/file',
        coverImagePath: 'library/covers/old.jpg',
        confirmRights: false,
      }),
    );

    mock.getAdminResource.mockResolvedValueOnce(currentResource);
    mock.updateResource.mockResolvedValueOnce(null);
    await expect(updateLibraryResource(ACTOR, RESOURCE, {}, { file: pdf })).resolves.toEqual({
      ok: false,
      code: 'not_found',
    });
    expect(store.remove).toHaveBeenCalled();

    mock.getAdminResource.mockResolvedValueOnce(currentResource);
    mock.updateResource.mockRejectedValueOnce(codedError('23505'));
    await expect(updateLibraryResource(ACTOR, RESOURCE, {}, { file: pdf })).resolves.toMatchObject({
      ok: false,
      code: 'conflict',
    });

    mock.getAdminResource.mockResolvedValueOnce(currentResource);
    await expect(
      updateLibraryResource(ACTOR, RESOURCE, { description: 'd'.repeat(10001) }),
    ).resolves.toMatchObject({ ok: false, code: 'validation_failed' });
  });

  it('validates status actions and visibility, and maps errors', async () => {
    await expect(setLibraryResourceStatus(ACTOR, RESOURCE, {})).resolves.toMatchObject({ ok: false });
    await expect(setLibraryResourceStatus(ACTOR, RESOURCE, { action: 'delete' })).resolves.toMatchObject({
      ok: false,
    });
    await expect(setLibraryResourceStatus(ACTOR, RESOURCE, { action: 'archive' })).resolves.toMatchObject({
      ok: false,
    });
    await expect(
      setLibraryResourceStatus(ACTOR, RESOURCE, { action: 'restore', confirmRights: 'true' }),
    ).resolves.toEqual({ ok: true, value: { id: RESOURCE, action: 'restore' } });
    expect(mock.setResourceStatus).toHaveBeenLastCalledWith(ACTOR, RESOURCE, 'restore', null, false);

    mock.setResourceStatus.mockRejectedValueOnce(codedError('P0002'));
    await expect(setLibraryResourceStatus(ACTOR, RESOURCE, { action: 'publish', confirmRights: true })).resolves.toEqual({
      ok: false,
      code: 'not_found',
    });

    await expect(setLibraryVisibility(ACTOR, {})).resolves.toMatchObject({ ok: false });
    mock.setVisibility.mockRejectedValueOnce(codedError('42501'));
    await expect(setLibraryVisibility(ACTOR, { enabled: false })).resolves.toMatchObject({
      ok: false,
      code: 'forbidden',
    });
  });
});
