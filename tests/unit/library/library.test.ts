import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/modules/library/adapters/postgres-library-repository', () => ({
  postgresLibraryRepository: {
    listPublicResources: vi.fn(),
    findPublicResourceBySlug: vi.fn(),
    listPublicFacets: vi.fn(),
    recordAccess: vi.fn(),
    listPublishedForSitemap: vi.fn(),
    listAdminResources: vi.fn(),
    getAdminResource: vi.fn(),
    createResource: vi.fn(),
    updateResource: vi.fn(),
    setResourceStatus: vi.fn(),
    listAdminCategories: vi.fn(),
    createCategory: vi.fn(),
    updateCategory: vi.fn(),
    listAdminTags: vi.fn(),
    createTag: vi.fn(),
    updateTag: vi.fn(),
    setVisibility: vi.fn(),
  },
}));

vi.mock('@/modules/library/adapters/supabase-library-storage', () => ({
  supabaseLibraryStorage: {
    upload: vi.fn(),
    remove: vi.fn(),
    signedUrl: vi.fn(),
  },
}));

const { postgresLibraryRepository: repo } = await import(
  '@/modules/library/adapters/postgres-library-repository'
);
const { supabaseLibraryStorage: storage } = await import(
  '@/modules/library/adapters/supabase-library-storage'
);
const {
  createLibraryCategory,
  createLibraryResource,
  createLibraryTag,
  listAdminResources,
  setLibraryResourceStatus,
  setLibraryVisibility,
  updateLibraryCategory,
  updateLibraryResource,
  updateLibraryTag,
} = await import('@/modules/library/application/manage-library');
const { parsePublicListInput } = await import('@/modules/library/application/public-library');
const {
  formatFileSize,
  missingPublishFields,
  parseTagList,
  resourceTypeLabel,
  rightsBasisLabel,
  validateCoverFile,
  validateLibraryFile,
  validateMetadataFields,
} = await import('@/modules/library');

const ACTOR_ID = '00000000-0000-0000-0000-000000000113';
const CATEGORY_ID = '11111111-1111-4111-8111-111111111111';
const RESOURCE_ID = '22222222-2222-4222-8222-222222222222';
const TAG_ID = '33333333-3333-4333-8333-333333333333';

const mockRepo = repo as unknown as { [K in keyof typeof repo]: ReturnType<typeof vi.fn> };
const mockStorage = storage as unknown as { [K in keyof typeof storage]: ReturnType<typeof vi.fn> };

const validBody = {
  slug: 'study-timetable-guide',
  title: 'Study Timetable Guide',
  summary: 'A practical guide to planning a weekly study timetable you can keep.',
  description: '# Plan your week\n\nReview it each Sunday.',
  categoryId: CATEGORY_ID,
  academyId: '',
  resourceType: 'pdf',
  externalUrl: '',
  authorName: 'SkillNation Team',
  sourceName: 'SkillNation',
  licenceName: 'CC BY 4.0',
  licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  rightsBasis: 'licensed',
  rightsNote: '',
  tags: 'study, exams, study',
};

const pdfUpload = {
  name: 'guide.pdf',
  type: 'application/pdf',
  size: 3,
  bytes: new Uint8Array([1, 2, 3]),
};

const coverUpload = {
  name: 'cover.jpg',
  type: 'image/jpeg',
  size: 2,
  bytes: new Uint8Array([4, 5]),
};

describe('Library metadata validation (SN-FS-LIB-001 F04/F05, §5)', () => {
  it('normalises valid metadata and deduplicates tag slugs', () => {
    const result = validateMetadataFields(validBody, { requireSlug: true });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value).toMatchObject({
      slug: 'study-timetable-guide',
      title: 'Study Timetable Guide',
      academyId: null,
      externalUrl: null,
      licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
      tags: ['study', 'exams'],
      rightsNote: null,
      resourceType: 'pdf',
    });
  });

  it('reports the exact invalid fields', () => {
    const result = validateMetadataFields(
      {
        ...validBody,
        slug: 'Bad Slug',
        title: 'abc',
        summary: 'too short',
        resourceType: 'video',
        externalUrl: 'javascript:alert(1)',
        authorName: 'A',
        sourceName: '',
        licenceName: 'X',
        licenceUrl: 'http://example.test/licence',
        rightsBasis: 'unknown',
        tags: 'Study Skills',
        categoryId: 'not-a-uuid',
      },
      { requireSlug: true },
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(Object.keys(result.fields).sort()).toEqual(
      [
        'authorName',
        'categoryId',
        'licenceName',
        'licenceUrl',
        'resourceType',
        'rightsBasis',
        'slug',
        'sourceName',
        'summary',
        'tags',
        'title',
      ].sort(),
    );
  });

  it('accepts only https external links for external resources and clears the link for hosted files', () => {
    expect(validateMetadataFields({ ...validBody, resourceType: 'external_link', externalUrl: '' }, { requireSlug: true }).ok).toBe(false);
    expect(
      validateMetadataFields(
        { ...validBody, resourceType: 'external_link', externalUrl: 'http://example.test/file' },
        { requireSlug: true },
      ).ok,
    ).toBe(false);
    const external = validateMetadataFields(
      { ...validBody, resourceType: 'external_link', externalUrl: 'https://example.test/file' },
      { requireSlug: true },
    );
    expect(external.ok && external.value.externalUrl).toBe('https://example.test/file');
    const hosted = validateMetadataFields(
      { ...validBody, externalUrl: 'https://example.test/ignored' },
      { requireSlug: true },
    );
    expect(hosted.ok && hosted.value.externalUrl).toBeNull();
  });

  it('allows a draft without a rights note but reports it as missing at publish', () => {
    const result = validateMetadataFields(validBody, { requireSlug: true });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(
      missingPublishFields({
        authorName: result.value.authorName,
        sourceName: result.value.sourceName,
        licenceName: result.value.licenceName,
        rightsBasis: result.value.rightsBasis,
        rightsNote: result.value.rightsNote,
        rightsConfirmedAt: null,
      }),
    ).toEqual(['rights note', 'rights confirmation']);
  });

  it('returns no missing fields once rights and attestation are complete', () => {
    expect(
      missingPublishFields({
        authorName: 'SkillNation Team',
        sourceName: 'SkillNation',
        licenceName: 'CC BY 4.0',
        rightsBasis: 'licensed',
        rightsNote: 'Written by the team.',
        rightsConfirmedAt: '2026-12-18T10:00:00.000Z',
      }),
    ).toEqual([]);
  });

  it('requires no rights note for platform-authored and public-domain resources', () => {
    for (const rightsBasis of ['platform_authored', 'public_domain'] as const) {
      expect(
        missingPublishFields({
          authorName: 'SkillNation Team',
          sourceName: 'SkillNation',
          licenceName: 'Public Domain',
          rightsBasis,
          rightsNote: null,
          rightsConfirmedAt: null,
        }),
      ).toEqual(['rights confirmation']);
    }
  });

  it('parses comma lists and array tags into lowercase unique slugs', () => {
    expect(parseTagList(' Exams, Study , exams ')).toEqual(['exams', 'study']);
    expect(parseTagList(['Study', 'exams', 'study'])).toEqual(['study', 'exams']);
    expect(parseTagList(null)).toEqual([]);
  });
});

describe('Library file rules (SN-FS-LIB-001 F15, §5)', () => {
  it('accepts PDF, DOCX, PPTX and XLSX up to 25 MB', () => {
    const types = [
      ['application/pdf', 'file.pdf'],
      ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'file.docx'],
      ['application/vnd.openxmlformats-officedocument.presentationml.presentation', 'file.pptx'],
      ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'file.xlsx'],
    ] as const;
    for (const [type, name] of types) {
      expect(validateLibraryFile({ name, type, size: 25 * 1024 * 1024 })).toMatchObject({ ok: true, mimeType: type });
    }
  });

  it('refuses executables, scripts, HTML, SVG, archives, empty files and files over 25 MB', () => {
    for (const type of [
      'text/html',
      'image/svg+xml',
      'application/zip',
      'application/x-msdownload',
      'text/javascript',
    ]) {
      expect(validateLibraryFile({ name: 'file.bin', type, size: 100 })).toMatchObject({ ok: false });
    }
    expect(validateLibraryFile({ name: 'empty.pdf', type: 'application/pdf', size: 0 })).toMatchObject({ ok: false });
    expect(
      validateLibraryFile({ name: 'big.pdf', type: 'application/pdf', size: 25 * 1024 * 1024 + 1 }),
    ).toMatchObject({ ok: false });
    expect(validateLibraryFile({ name: 'wrong.docx', type: 'application/pdf', size: 100 })).toMatchObject({ ok: false });
  });

  it('accepts cover JPEG, PNG and WebP up to 2 MB and refuses larger or other types', () => {
    expect(validateCoverFile({ name: 'cover.jpg', type: 'image/jpeg', size: 2 * 1024 * 1024 })).toMatchObject({ ok: true });
    expect(validateCoverFile({ name: 'cover.png', type: 'image/png', size: 100 })).toMatchObject({ ok: true });
    expect(validateCoverFile({ name: 'cover.webp', type: 'image/webp', size: 100 })).toMatchObject({ ok: true });
    expect(validateCoverFile({ name: 'cover.svg', type: 'image/svg+xml', size: 100 })).toMatchObject({ ok: false });
    expect(validateCoverFile({ name: 'cover.jpg', type: 'image/jpeg', size: 2 * 1024 * 1024 + 1 })).toMatchObject({ ok: false });
  });
});

describe('Library public list query (SN-API-124, SN-FS-LIB-001 F06)', () => {
  it('normalises valid filters, sort and page', () => {
    const parsed = parsePublicListInput({
      search: '  timetable ',
      category: 'Study-Skills',
      tag: 'exams',
      type: 'PDF',
      academy: 'academic',
      sort: 'downloads',
      page: '2',
    });
    expect(parsed).toEqual({
      ok: true,
      query: {
        search: 'timetable',
        category: 'study-skills',
        tag: 'exams',
        type: 'pdf',
        academy: 'academic',
        sort: 'downloads',
        page: 2,
        pageSize: 12,
      },
    });
  });

  it('defaults sort to newest and page to 1', () => {
    const parsed = parsePublicListInput({ sort: 'unknown', page: '' });
    expect(parsed.ok && parsed.query.sort).toBe('newest');
    expect(parsed.ok && parsed.query.page).toBe(1);
  });

  it('rejects invalid filters, type, long search and bad page values', () => {
    expect(parsePublicListInput({ search: 'a'.repeat(101) })).toMatchObject({ ok: false, field: 'q' });
    expect(parsePublicListInput({ category: 'Bad Category' })).toMatchObject({ ok: false, field: 'category' });
    expect(parsePublicListInput({ tag: 'Bad Tag' })).toMatchObject({ ok: false, field: 'tag' });
    expect(parsePublicListInput({ academy: 'Bad Academy' })).toMatchObject({ ok: false, field: 'academy' });
    expect(parsePublicListInput({ type: 'video' })).toMatchObject({ ok: false, field: 'type' });
    expect(parsePublicListInput({ page: '0' })).toMatchObject({ ok: false, field: 'page' });
    expect(parsePublicListInput({ page: '1.5' })).toMatchObject({ ok: false, field: 'page' });
  });
});

describe('Library resource uploads and draft creation (SN-FS-LIB-001 F03/F15)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockStorage.upload.mockResolvedValue(true);
    mockStorage.remove.mockResolvedValue(undefined);
    mockRepo.createResource.mockResolvedValue({ id: RESOURCE_ID });
  });

  it('uploads the file and cover, then creates the draft with server-generated paths', async () => {
    const result = await createLibraryResource(ACTOR_ID, validBody, { file: pdfUpload, cover: coverUpload });
    expect(result).toEqual({ ok: true, value: { id: RESOURCE_ID } });
    expect(mockStorage.upload).toHaveBeenCalledTimes(2);
    const [filePath, fileBytes, fileType] = mockStorage.upload.mock.calls[0]!;
    expect(filePath).toMatch(/^library\/files\/[0-9a-f-]+\.pdf$/);
    expect(fileBytes).toEqual(pdfUpload.bytes);
    expect(fileType).toBe('application/pdf');
    const [coverPath, , coverType] = mockStorage.upload.mock.calls[1]!;
    expect(coverPath).toMatch(/^library\/covers\/[0-9a-f-]+\.jpg$/);
    expect(coverType).toBe('image/jpeg');

    expect(mockRepo.createResource).toHaveBeenCalledWith(
      ACTOR_ID,
      expect.objectContaining({
        slug: 'study-timetable-guide',
        filePath,
        coverImagePath: coverPath,
        fileName: 'guide.pdf',
        fileSizeBytes: 3,
        mimeType: 'application/pdf',
        externalUrl: null,
        rightsNote: null,
        tags: ['study', 'exams'],
      }),
    );
  });

  it('refuses an invalid file before any upload or row write', async () => {
    const result = await createLibraryResource(ACTOR_ID, validBody, {
      file: { ...pdfUpload, name: 'evil.html', type: 'text/html' },
    });
    expect(result).toMatchObject({ ok: false, code: 'validation_failed' });
    expect(mockStorage.upload).not.toHaveBeenCalled();
    expect(mockRepo.createResource).not.toHaveBeenCalled();
  });

  it('refuses a hosted draft with no file and an external-link draft with a file', async () => {
    expect(await createLibraryResource(ACTOR_ID, validBody, {})).toMatchObject({
      ok: false,
      code: 'validation_failed',
    });
    expect(
      await createLibraryResource(
        ACTOR_ID,
        { ...validBody, resourceType: 'external_link', externalUrl: 'https://example.test/guide' },
        { file: pdfUpload },
      ),
    ).toMatchObject({ ok: false, code: 'validation_failed' });
    expect(mockRepo.createResource).not.toHaveBeenCalled();
  });

  it('leaves no row when the upload fails', async () => {
    mockStorage.upload.mockResolvedValue(false);
    const result = await createLibraryResource(ACTOR_ID, validBody, { file: pdfUpload });
    expect(result).toMatchObject({ ok: false, code: 'unavailable' });
    expect(mockRepo.createResource).not.toHaveBeenCalled();
  });

  it('removes uploaded objects when the database write fails, leaving no partial row', async () => {
    mockRepo.createResource.mockRejectedValue(Object.assign(new Error('duplicate key'), { code: '23505' }));
    const result = await createLibraryResource(ACTOR_ID, validBody, { file: pdfUpload, cover: coverUpload });
    expect(result).toMatchObject({ ok: false, code: 'conflict' });
    expect(mockStorage.remove).toHaveBeenCalledTimes(2);
    expect(mockStorage.remove.mock.calls[0]![0]).toMatch(/^library\/files\//);
    expect(mockStorage.remove.mock.calls[1]![0]).toMatch(/^library\/covers\//);
  });

  it('creates an external-link draft without uploading anything', async () => {
    const result = await createLibraryResource(
      ACTOR_ID,
      { ...validBody, resourceType: 'external_link', externalUrl: 'https://example.test/guide' },
      {},
    );
    expect(result).toEqual({ ok: true, value: { id: RESOURCE_ID } });
    expect(mockStorage.upload).not.toHaveBeenCalled();
    expect(mockRepo.createResource).toHaveBeenCalledWith(
      ACTOR_ID,
      expect.objectContaining({
        resourceType: 'external_link',
        externalUrl: 'https://example.test/guide',
        filePath: null,
        mimeType: null,
      }),
    );
  });
});

const currentResource = {
  id: RESOURCE_ID,
  slug: 'study-timetable-guide',
  title: 'Study Timetable Guide',
  summary: 'A practical guide to planning a weekly study timetable you can keep.',
  description: 'Body',
  categoryId: CATEGORY_ID,
  category: { id: CATEGORY_ID, slug: 'study-skills', name: 'Study Skills' },
  academyId: null,
  academy: null,
  resourceType: 'pdf' as const,
  filePath: 'library/files/existing.pdf',
  fileName: 'existing.pdf',
  fileSizeBytes: 2048,
  mimeType: 'application/pdf',
  externalUrl: null,
  coverImagePath: null,
  authorName: 'SkillNation Team',
  sourceName: 'SkillNation',
  licenceName: 'CC BY 4.0',
  licenceUrl: null,
  rightsBasis: 'platform_authored' as const,
  rightsNote: null,
  status: 'draft' as const,
  rightsConfirmedBy: null,
  rightsConfirmedAt: null,
  createdBy: ACTOR_ID,
  updatedBy: ACTOR_ID,
  createdAt: '2026-12-18T10:00:00.000Z',
  updatedAt: '2026-12-18T10:00:00.000Z',
  downloadCount: 0,
  publishedAt: null,
  tags: [{ slug: 'exams', name: 'Exams' }],
};

describe('Library resource update and status rules (SN-FS-LIB-001 F05/F12)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockStorage.upload.mockResolvedValue(true);
    mockStorage.remove.mockResolvedValue(undefined);
    mockRepo.getAdminResource.mockResolvedValue(currentResource);
    mockRepo.updateResource.mockResolvedValue({ id: RESOURCE_ID });
  });

  it('keeps the existing hosted file when metadata is edited without a new upload', async () => {
    const result = await updateLibraryResource(ACTOR_ID, RESOURCE_ID, { title: 'Updated Guide Title' }, {});
    expect(result).toEqual({ ok: true, value: { id: RESOURCE_ID } });
    expect(mockStorage.upload).not.toHaveBeenCalled();
    expect(mockRepo.updateResource).toHaveBeenCalledWith(
      ACTOR_ID,
      RESOURCE_ID,
      expect.objectContaining({
        title: 'Updated Guide Title',
        filePath: 'library/files/existing.pdf',
        fileName: 'existing.pdf',
        fileSizeBytes: 2048,
        mimeType: 'application/pdf',
      }),
    );
  });

  it('refuses to switch from external link to a hosted type with no uploaded file', async () => {
    mockRepo.getAdminResource.mockResolvedValueOnce({
      ...currentResource,
      resourceType: 'external_link',
      filePath: null,
      fileName: null,
      fileSizeBytes: null,
      mimeType: null,
      externalUrl: 'https://example.test/guide',
    });
    const result = await updateLibraryResource(ACTOR_ID, RESOURCE_ID, { resourceType: 'pdf' }, {});
    expect(result).toMatchObject({ ok: false, code: 'validation_failed' });
    expect(mockRepo.updateResource).not.toHaveBeenCalled();
  });

  it('requires a rights confirmation to publish', async () => {
    const result = await setLibraryResourceStatus(ACTOR_ID, RESOURCE_ID, { action: 'publish' });
    expect(result).toMatchObject({ ok: false, code: 'validation_failed' });
    expect(mockRepo.setResourceStatus).not.toHaveBeenCalled();
  });

  it('forwards publish with confirmation and requires a reason for archive and takedown', async () => {
    mockRepo.setResourceStatus.mockResolvedValue(undefined);
    expect(
      await setLibraryResourceStatus(ACTOR_ID, RESOURCE_ID, { action: 'publish', confirmRights: true }),
    ).toEqual({ ok: true, value: { id: RESOURCE_ID, action: 'publish' } });
    expect(mockRepo.setResourceStatus).toHaveBeenCalledWith(ACTOR_ID, RESOURCE_ID, 'publish', null, true);

    expect(await setLibraryResourceStatus(ACTOR_ID, RESOURCE_ID, { action: 'archive', reason: ' ' })).toMatchObject({
      ok: false,
      code: 'validation_failed',
    });
    expect(await setLibraryResourceStatus(ACTOR_ID, RESOURCE_ID, { action: 'takedown' })).toMatchObject({
      ok: false,
      code: 'validation_failed',
    });
    expect(
      await setLibraryResourceStatus(ACTOR_ID, RESOURCE_ID, { action: 'takedown', reason: 'Rights concern' }),
    ).toEqual({ ok: true, value: { id: RESOURCE_ID, action: 'takedown' } });
    expect(mockRepo.setResourceStatus).toHaveBeenLastCalledWith(
      ACTOR_ID,
      RESOURCE_ID,
      'takedown',
      'Rights concern',
      false,
    );
  });
});

describe('Library taxonomy and hub admin (SN-API-134, SN-FS-LIB-001 F01/F02/F18)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRepo.createCategory.mockResolvedValue({ id: CATEGORY_ID });
    mockRepo.createTag.mockResolvedValue({ id: TAG_ID });
    mockRepo.updateCategory.mockResolvedValue(undefined);
    mockRepo.updateTag.mockResolvedValue(undefined);
    mockRepo.listAdminCategories.mockResolvedValue([
      {
        id: CATEGORY_ID,
        slug: 'study-skills',
        name: 'Study Skills',
        description: null,
        position: 1,
        isActive: true,
        resourceCount: 0,
      },
    ]);
    mockRepo.listAdminTags.mockResolvedValue([{ id: TAG_ID, slug: 'exams', name: 'Exams', isActive: true }]);
    mockRepo.setVisibility.mockResolvedValue(undefined);
  });

  it('validates category and tag input before writing', async () => {
    expect(await createLibraryCategory(ACTOR_ID, { slug: 'Bad Slug', name: 'X' })).toMatchObject({
      ok: false,
      code: 'validation_failed',
    });
    expect(await createLibraryCategory(ACTOR_ID, { slug: 'study-skills', name: 'Study Skills', description: '' })).toEqual({
      ok: true,
      value: { id: CATEGORY_ID },
    });
    expect(await createLibraryTag(ACTOR_ID, { slug: 'exams', name: 'X' })).toMatchObject({
      ok: false,
      code: 'validation_failed',
    });
    expect(await createLibraryTag(ACTOR_ID, { slug: 'exams', name: 'Exams' })).toEqual({
      ok: true,
      value: { id: TAG_ID },
    });
  });

  it('merges partial category and tag edits with the current row', async () => {
    expect(await updateLibraryCategory(ACTOR_ID, CATEGORY_ID, { name: 'Study Skills', position: 2 })).toEqual({
      ok: true,
      value: { id: CATEGORY_ID },
    });
    expect(mockRepo.updateCategory).toHaveBeenCalledWith(ACTOR_ID, CATEGORY_ID, {
      name: 'Study Skills',
      description: null,
      position: 2,
      isActive: true,
    });
    expect(await updateLibraryTag(ACTOR_ID, TAG_ID, { isActive: false })).toEqual({
      ok: true,
      value: { id: TAG_ID },
    });
    expect(mockRepo.updateTag).toHaveBeenCalledWith(ACTOR_ID, TAG_ID, { name: 'Exams', isActive: false });
  });

  it('answers not_found for a missing category or tag', async () => {
    expect(await updateLibraryCategory(ACTOR_ID, 'missing', { name: 'Name' })).toMatchObject({ ok: false, code: 'not_found' });
    expect(await updateLibraryTag(ACTOR_ID, 'missing', { name: 'Name' })).toMatchObject({ ok: false, code: 'not_found' });
  });

  it('delegates the admin list and forwards the hub flag with boolean validation', async () => {
    mockRepo.listAdminResources.mockResolvedValue([]);
    expect(await listAdminResources(ACTOR_ID)).toEqual([]);
    expect(await setLibraryVisibility(ACTOR_ID, { enabled: 'true' })).toMatchObject({
      ok: false,
      code: 'validation_failed',
    });
    expect(await setLibraryVisibility(ACTOR_ID, { enabled: true })).toEqual({ ok: true, value: { enabled: true } });
    expect(mockRepo.setVisibility).toHaveBeenCalledWith(ACTOR_ID, true);
  });
});

describe('Library display labels and helpers', () => {
  it('formats file sizes and labels without a price or buy label', () => {
    expect(formatFileSize(500)).toBe('500 bytes');
    expect(formatFileSize(2048)).toBe('2 KB');
    expect(formatFileSize(2 * 1024 * 1024)).toBe('2 MB');
    expect(formatFileSize(1.5 * 1024 * 1024)).toBe('1.5 MB');
    expect(formatFileSize(null)).toBeNull();
    expect(resourceTypeLabel('external_link')).toBe('External link');
    expect(rightsBasisLabel('permission_granted')).toBe('Permission granted');
  });
});
