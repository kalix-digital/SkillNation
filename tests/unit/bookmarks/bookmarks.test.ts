import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/modules/bookmarks/adapters/postgres-bookmark-repository', () => ({
  postgresBookmarkRepository: {
    listForAccount: vi.fn(),
    has: vi.fn(),
    toggle: vi.fn(),
  },
}));

vi.mock('@/modules/blog', () => ({
  publicBlogSlugExists: vi.fn(),
}));

const { postgresBookmarkRepository: repo } = await import('@/modules/bookmarks/adapters/postgres-bookmark-repository');
const { publicBlogSlugExists } = await import('@/modules/blog');
const { hasBookmark, listMyBookmarks, toggleMyBookmark } = await import('@/modules/bookmarks/application/bookmarks');

const mock = repo as unknown as { [K in keyof typeof repo]: ReturnType<typeof vi.fn> };
const ACCOUNT = '00000000-0000-0000-0000-000000000001';
const COURSE = '11111111-1111-4111-8111-111111111111';

describe('learner bookmarks (P8-48)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('lists the caller bookmarks', async () => {
    mock.listForAccount.mockResolvedValue([{ id: 'a' }]);
    await expect(listMyBookmarks(ACCOUNT)).resolves.toEqual([{ id: 'a' }]);
    expect(mock.listForAccount).toHaveBeenCalledWith(ACCOUNT);
  });

  it('checks a bookmark only for a valid kind and non-empty target', async () => {
    await expect(hasBookmark(ACCOUNT, 'bad', COURSE)).resolves.toBe(false);
    await expect(hasBookmark(ACCOUNT, 'course', '')).resolves.toBe(false);
    expect(mock.has).not.toHaveBeenCalled();

    mock.has.mockResolvedValue(true);
    await expect(hasBookmark(ACCOUNT, 'article', 'post')).resolves.toBe(true);
    expect(mock.has).toHaveBeenCalledWith(ACCOUNT, 'article', 'post');
  });

  it('validates the kind and target before toggling', async () => {
    await expect(toggleMyBookmark(ACCOUNT, 'bad', COURSE)).resolves.toMatchObject({
      ok: false,
      code: 'validation_failed',
    });
    await expect(toggleMyBookmark(ACCOUNT, 42, COURSE)).resolves.toMatchObject({
      ok: false,
      code: 'validation_failed',
    });
    await expect(toggleMyBookmark(ACCOUNT, 'course', '   ')).resolves.toMatchObject({
      ok: false,
      code: 'validation_failed',
    });
    await expect(toggleMyBookmark(ACCOUNT, 'course', 'x'.repeat(201))).resolves.toMatchObject({
      ok: false,
      code: 'validation_failed',
    });
    await expect(toggleMyBookmark(ACCOUNT, 'course', 'bad-id')).resolves.toEqual({
      ok: false,
      code: 'not_found',
      message: 'That course does not exist.',
    });
    vi.mocked(publicBlogSlugExists).mockResolvedValue(false);
    await expect(toggleMyBookmark(ACCOUNT, 'article', 'missing-post')).resolves.toEqual({
      ok: false,
      code: 'not_found',
      message: 'That article does not exist.',
    });
    expect(mock.toggle).not.toHaveBeenCalled();
  });

  it('toggles a valid course, instructor or article bookmark', async () => {
    mock.toggle.mockResolvedValue({ ok: true, bookmarked: true });
    await expect(toggleMyBookmark(ACCOUNT, 'course', COURSE)).resolves.toEqual({ ok: true, bookmarked: true });
    expect(mock.toggle).toHaveBeenCalledWith(ACCOUNT, 'course', COURSE);

    await expect(toggleMyBookmark(ACCOUNT, 'instructor', ' ada ')).resolves.toEqual({ ok: true, bookmarked: true });
    expect(mock.toggle).toHaveBeenLastCalledWith(ACCOUNT, 'instructor', 'ada');

    vi.mocked(publicBlogSlugExists).mockResolvedValue(true);
    await expect(toggleMyBookmark(ACCOUNT, 'article', 'post')).resolves.toEqual({ ok: true, bookmarked: true });
    expect(mock.toggle).toHaveBeenLastCalledWith(ACCOUNT, 'article', 'post');
  });
});
