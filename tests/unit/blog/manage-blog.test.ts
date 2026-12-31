import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/modules/blog/adapters/postgres-blog-repository', () => ({
  postgresBlogRepository: {
    listAdminPosts: vi.fn(),
    getAdminPost: vi.fn(),
    createPost: vi.fn(),
    updatePost: vi.fn(),
    setStatus: vi.fn(),
    rollback: vi.fn(),
    listVersions: vi.fn(),
  },
}));

vi.mock('@/modules/blog/adapters/supabase-blog-storage', () => ({
  supabaseBlogStorage: {
    upload: vi.fn(),
    remove: vi.fn(),
    signedUrl: vi.fn(),
  },
}));

const { postgresBlogRepository: repo } = await import('@/modules/blog/adapters/postgres-blog-repository');
const { supabaseBlogStorage: storage } = await import('@/modules/blog/adapters/supabase-blog-storage');
const {
  createBlogPost,
  getAdminBlogPost,
  listAdminBlogPosts,
  listBlogVersions,
  rollbackBlogPost,
  setBlogPostStatus,
  updateBlogPost,
} = await import('@/modules/blog/application/manage-blog');

const mock = repo as unknown as { [K in keyof typeof repo]: ReturnType<typeof vi.fn> };
const store = storage as unknown as { [K in keyof typeof storage]: ReturnType<typeof vi.fn> };
const ACTOR = '00000000-0000-0000-0000-000000000001';
const POST = '11111111-1111-4111-8111-111111111111';
const CATEGORY = '22222222-2222-4222-8222-222222222222';

const validBody = {
  slug: 'study-timetable-guide',
  title: 'How to build a study timetable',
  excerpt: 'A practical plan for building a weekly study timetable you can keep.',
  categoryId: CATEGORY,
  coverImagePath: '/images/blog-ai-tools.jpg',
  coverImageAlt: 'A student writing a timetable',
  authorDisplayName: 'ednori Team',
  seoTitle: '',
  seoDescription: '',
  tags: 'Study, study ,career',
  bodySections: [{ heading: 'Start small', paragraphs: ['Plan two hours first.'], bullets: ['Keep it visible.'] }],
};

const current = {
  id: POST,
  slug: 'study-timetable-guide',
  title: 'How to build a study timetable',
  excerpt: 'A practical plan for building a weekly study timetable you can keep.',
  coverImagePath: 'blog/covers/old.jpg',
  coverImageAlt: 'A student writing a timetable',
  category: { id: CATEGORY, slug: 'study-skills', name: 'Study Skills' },
  tags: [{ slug: 'study', name: 'Study' }],
  authorDisplayName: 'ednori Team',
  publishedAt: null,
  bodySections: [{ heading: 'Start small', paragraphs: ['Plan two hours first.'] }],
  seoTitle: null,
  seoDescription: null,
  status: 'draft',
  publishAt: null,
  version: 1,
  createdBy: ACTOR,
  updatedBy: ACTOR,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
};

const cover = { name: 'cover.png', type: 'image/png', size: 3, bytes: new Uint8Array([1, 2, 3]) };

function codedError(code: string, message = 'message'): Error {
  return Object.assign(new Error(message), { code });
}

describe('admin blog use cases (SN-API-139)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    store.upload.mockResolvedValue(true);
    store.remove.mockResolvedValue(undefined);
    mock.createPost.mockResolvedValue({ id: POST });
    mock.updatePost.mockResolvedValue(undefined);
    mock.setStatus.mockResolvedValue(undefined);
    mock.rollback.mockResolvedValue(undefined);
  });

  it('delegates admin reads', async () => {
    mock.listAdminPosts.mockResolvedValue([current]);
    mock.getAdminPost.mockResolvedValue(current);
    mock.listVersions.mockResolvedValue([{ id: 'v1' }]);
    await expect(listAdminBlogPosts(ACTOR)).resolves.toEqual([current]);
    await expect(getAdminBlogPost(ACTOR, POST)).resolves.toBe(current);
    await expect(listBlogVersions(ACTOR, POST)).resolves.toEqual([{ id: 'v1' }]);
  });

  it('creates a post with parsed tags and no cover', async () => {
    await expect(createBlogPost(ACTOR, validBody)).resolves.toEqual({ ok: true, value: { id: POST } });
    expect(mock.createPost).toHaveBeenCalledWith(
      ACTOR,
      expect.objectContaining({ tags: ['study', 'career'], slug: 'study-timetable-guide' }),
    );
    expect(store.upload).not.toHaveBeenCalled();
  });

  it('normalises array tags and bodyless input', async () => {
    await createBlogPost(ACTOR, { ...validBody, tags: [' Study ', '', 'CAREER'] });
    expect(mock.createPost).toHaveBeenLastCalledWith(
      ACTOR,
      expect.objectContaining({ tags: ['study', 'career'] }),
    );
    await createBlogPost(ACTOR, { ...validBody, tags: 42 });
    expect(mock.createPost).toHaveBeenLastCalledWith(
      ACTOR,
      expect.objectContaining({ slug: 'study-timetable-guide', tags: [] }),
    );
    await expect(createBlogPost(ACTOR, null)).resolves.toMatchObject({ ok: false, code: 'validation_failed' });
  });

  it('creates a post with an uploaded cover and removes it on a database failure', async () => {
    await expect(createBlogPost(ACTOR, validBody, { cover })).resolves.toEqual({ ok: true, value: { id: POST } });
    const [path] = store.upload.mock.calls[0]!;
    expect(path).toMatch(/^blog\/covers\/[0-9a-f-]+\.png$/);
    expect(mock.createPost).toHaveBeenCalledWith(ACTOR, expect.objectContaining({ coverImagePath: path }));

    mock.createPost.mockRejectedValueOnce(codedError('23505', 'duplicate key'));
    await expect(createBlogPost(ACTOR, validBody, { cover })).resolves.toMatchObject({ ok: false, code: 'conflict' });
    expect(store.remove).toHaveBeenCalledTimes(1);
  });

  it('refuses an invalid cover type, size or upload failure before writing', async () => {
    await expect(
      createBlogPost(ACTOR, validBody, { cover: { ...cover, name: 'cover.gif', type: 'image/gif' } }),
    ).resolves.toMatchObject({ ok: false, code: 'validation_failed', fields: { coverImage: expect.any(String) } });
    await expect(
      createBlogPost(ACTOR, validBody, { cover: { ...cover, size: 2 * 1024 * 1024 + 1 } }),
    ).resolves.toMatchObject({ ok: false, code: 'validation_failed' });

    store.upload.mockResolvedValueOnce(false);
    await expect(createBlogPost(ACTOR, validBody, { cover })).resolves.toEqual({
      ok: false,
      code: 'unavailable',
      message: 'The cover image could not be uploaded. Please try again.',
    });
    expect(mock.createPost).not.toHaveBeenCalled();
  });

  it('updates a post, merging omitted fields from the current row', async () => {
    mock.getAdminPost.mockResolvedValue(current);
    await expect(updateBlogPost(ACTOR, POST, {})).resolves.toEqual({ ok: true, value: { id: POST } });
    expect(mock.updatePost).toHaveBeenCalledWith(
      ACTOR,
      POST,
      expect.objectContaining({
        slug: current.slug,
        title: current.title,
        coverImagePath: current.coverImagePath,
        tags: ['study'],
      }),
    );
    await updateBlogPost(ACTOR, POST, {
      slug: 'new-slug',
      title: 'New title',
      excerpt: 'New excerpt long enough for the rules.',
      categoryId: CATEGORY,
      coverImagePath: '',
      coverImageAlt: 'Alt',
      authorDisplayName: 'Author',
      seoTitle: 'SEO',
      seoDescription: 'Description',
      tags: ['new'],
      bodySections: [{ paragraphs: ['New body text.'] }],
    });
    expect(mock.updatePost).toHaveBeenLastCalledWith(
      ACTOR,
      POST,
      expect.objectContaining({ slug: 'new-slug', coverImagePath: null, tags: ['new'] }),
    );
  });

  it('refuses updates for a missing post, bad fields or a slug change after publish', async () => {
    mock.getAdminPost.mockResolvedValueOnce(null);
    await expect(updateBlogPost(ACTOR, POST, {})).resolves.toEqual({ ok: false, code: 'not_found' });

    mock.getAdminPost.mockResolvedValueOnce(current);
    await expect(updateBlogPost(ACTOR, POST, { title: 'x' })).resolves.toMatchObject({
      ok: false,
      code: 'validation_failed',
    });

    mock.getAdminPost.mockResolvedValueOnce({ ...current, publishedAt: '2026-12-02T00:00:00.000Z' });
    await expect(updateBlogPost(ACTOR, POST, { slug: 'other-slug' })).resolves.toEqual({
      ok: false,
      code: 'invalid_state',
      message: 'The slug cannot change after the first publish.',
    });
    expect(mock.updatePost).not.toHaveBeenCalled();
  });

  it('handles cover replacement, old cover cleanup and storage failures', async () => {
    mock.getAdminPost.mockResolvedValue(current);
    await expect(updateBlogPost(ACTOR, POST, {}, { cover })).resolves.toEqual({ ok: true, value: { id: POST } });
    expect(store.remove).toHaveBeenCalledWith('blog/covers/old.jpg');

    store.upload.mockResolvedValueOnce(false);
    await expect(updateBlogPost(ACTOR, POST, {}, { cover })).resolves.toMatchObject({ ok: false, code: 'unavailable' });

    const badCover = { ...cover, name: 'cover.gif', type: 'image/gif' };
    await expect(updateBlogPost(ACTOR, POST, {}, { cover: badCover })).resolves.toMatchObject({
      ok: false,
      code: 'validation_failed',
    });
  });

  it('removes a new cover when the update fails and maps database errors', async () => {
    mock.getAdminPost.mockResolvedValue(current);
    mock.updatePost.mockRejectedValueOnce(codedError('42501'));
    await expect(updateBlogPost(ACTOR, POST, {}, { cover })).resolves.toMatchObject({ ok: false, code: 'forbidden' });
    expect(store.remove).toHaveBeenCalledTimes(1);
    expect(store.remove.mock.calls[0]![0]).toMatch(/^blog\/covers\//);
  });

  it('maps every database error code to a blog failure', async () => {
    const cases: [unknown, string][] = [
      [codedError('P0002'), 'not_found'],
      [new Error('not_found'), 'not_found'],
      [codedError('23505'), 'conflict'],
      [new Error('duplicate key value'), 'conflict'],
      [codedError('42501'), 'forbidden'],
      [codedError('55000', ''), 'invalid_state'],
      [codedError('55000', 'already published'), 'invalid_state'],
      [codedError('22023', ''), 'validation_failed'],
      [codedError('22023', 'bad field'), 'validation_failed'],
      [codedError('23514', ''), 'validation_failed'],
      [codedError('23503', ''), 'validation_failed'],
      [codedError('23502', ''), 'validation_failed'],
      [codedError('22P02', ''), 'validation_failed'],
    ];
    for (const [error, code] of cases) {
      mock.createPost.mockRejectedValueOnce(error);
      await expect(createBlogPost(ACTOR, validBody)).resolves.toMatchObject({ ok: false, code });
    }
    mock.createPost.mockRejectedValueOnce(new Error('connection lost'));
    await expect(createBlogPost(ACTOR, validBody)).rejects.toThrow('connection lost');
  });

  it('validates status actions, schedules and publication dates', async () => {
    await expect(setBlogPostStatus(ACTOR, POST, {})).resolves.toMatchObject({ ok: false, code: 'validation_failed' });
    await expect(setBlogPostStatus(ACTOR, POST, { action: 'explode' })).resolves.toMatchObject({
      ok: false,
      code: 'validation_failed',
    });
    await expect(setBlogPostStatus(ACTOR, POST, { action: 'schedule' })).resolves.toMatchObject({
      ok: false,
      code: 'validation_failed',
    });
    await expect(setBlogPostStatus(ACTOR, POST, { action: 'schedule', publishAt: 'bad' })).resolves.toMatchObject({
      ok: false,
      code: 'validation_failed',
    });
    await expect(
      setBlogPostStatus(ACTOR, POST, { action: 'schedule', publishAt: '2000-01-01T00:00:00Z' }),
    ).resolves.toMatchObject({ ok: false, code: 'validation_failed' });

    const future = new Date(Date.now() + 86_400_000).toISOString();
    await expect(setBlogPostStatus(ACTOR, POST, { action: 'schedule', publishAt: future })).resolves.toEqual({
      ok: true,
      value: { id: POST },
    });
    expect(mock.setStatus).toHaveBeenLastCalledWith(ACTOR, POST, 'schedule', future);

    await expect(setBlogPostStatus(ACTOR, POST, { action: 'publish', publishAt: 'bad' })).resolves.toMatchObject({
      ok: false,
      code: 'validation_failed',
    });
    await expect(setBlogPostStatus(ACTOR, POST, { action: 'publish', publishAt: future })).resolves.toEqual({
      ok: true,
      value: { id: POST },
    });
    expect(mock.setStatus).toHaveBeenLastCalledWith(ACTOR, POST, 'publish', future);
    await expect(setBlogPostStatus(ACTOR, POST, { action: 'publish', publishAt: ' ' })).resolves.toEqual({
      ok: true,
      value: { id: POST },
    });
    expect(mock.setStatus).toHaveBeenLastCalledWith(ACTOR, POST, 'publish', null);

    mock.setStatus.mockRejectedValueOnce(codedError('55000', 'bad state'));
    await expect(setBlogPostStatus(ACTOR, POST, { action: 'archive' })).resolves.toMatchObject({
      ok: false,
      code: 'invalid_state',
    });
  });

  it('validates rollback versions and maps errors', async () => {
    for (const version of [0, -1, 1.5, 'one', null]) {
      await expect(rollbackBlogPost(ACTOR, POST, { version })).resolves.toMatchObject({
        ok: false,
        code: 'validation_failed',
      });
    }
    await expect(rollbackBlogPost(ACTOR, POST, { version: 2 })).resolves.toEqual({ ok: true, value: { id: POST } });
    expect(mock.rollback).toHaveBeenCalledWith(ACTOR, POST, 2);
    mock.rollback.mockRejectedValueOnce(codedError('P0002'));
    await expect(rollbackBlogPost(ACTOR, POST, { version: 2 })).resolves.toMatchObject({ ok: false, code: 'not_found' });
    await expect(rollbackBlogPost(ACTOR, POST, null)).resolves.toMatchObject({ ok: false, code: 'validation_failed' });
  });
});
