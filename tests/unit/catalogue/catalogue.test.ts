import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/modules/catalogue/adapters/postgres-catalogue-repository', () => ({
  postgresCatalogueRepository: {
    listCourses: vi.fn(),
    findCourseBySlug: vi.fn(),
    listCategories: vi.fn(),
  },
}));

const { postgresCatalogueRepository: repo } = await import(
  '@/modules/catalogue/adapters/postgres-catalogue-repository'
);
const { listCourses } = await import('@/modules/catalogue/application/list-courses');
const { getCourseBySlug } = await import('@/modules/catalogue/application/get-course');
const { listCategories } = await import('@/modules/catalogue/application/list-categories');

const listCoursesQuery = vi.mocked(repo.listCourses);
const findCourseBySlug = vi.mocked(repo.findCourseBySlug);
const listCategoryRows = vi.mocked(repo.listCategories);

const empty = { items: [], nextCursor: null };

describe('course search filters (SN-API-011, SN-SDD-001 s7)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listCoursesQuery.mockResolvedValue(empty);
  });

  it('applies the documented defaults', async () => {
    await listCourses({});
    expect(listCoursesQuery).toHaveBeenCalledWith({
      search: undefined,
      categorySlug: undefined,
      price: 'all',
      sort: 'newest',
      limit: 20,
      cursor: null,
    });
  });

  it.each(['0', '51', '-1', '1.5', 'many'])('refuses limit %j', async (limit) => {
    const output = await listCourses({ limit });
    expect(output).toEqual({ result: empty, error: { field: 'limit', message: 'Use 1–50.' } });
    expect(listCoursesQuery).not.toHaveBeenCalled();
  });

  it('accepts the boundary limits', async () => {
    await listCourses({ limit: '1' });
    await listCourses({ limit: '50' });
    expect(listCoursesQuery).toHaveBeenNthCalledWith(1, expect.objectContaining({ limit: 1 }));
    expect(listCoursesQuery).toHaveBeenNthCalledWith(2, expect.objectContaining({ limit: 50 }));
  });

  it('accepts every documented sort', async () => {
    for (const sort of ['newest', 'popular', 'price_asc', 'price_desc']) {
      await expect(listCourses({ sort })).resolves.toEqual({ result: empty });
    }
  });

  it('refuses an unsupported sort', async () => {
    await expect(listCourses({ sort: 'cheapest' })).resolves.toEqual({
      result: empty,
      error: { field: 'sort', message: 'Unsupported sort.' },
    });
  });

  it('refuses an unsupported price filter', async () => {
    await expect(listCourses({ price: 'discounted' })).resolves.toEqual({
      result: empty,
      error: { field: 'price', message: 'Unsupported filter.' },
    });
  });

  it('limits the search term to 80 characters after trimming', async () => {
    expect((await listCourses({ search: 'a'.repeat(81) })).error?.field).toBe('search');
    await listCourses({ search: `  ${'a'.repeat(80)}  ` });
    expect(listCoursesQuery).toHaveBeenCalledWith(expect.objectContaining({ search: 'a'.repeat(80) }));
  });

  it('drops a blank search and category instead of filtering on empty strings', async () => {
    await listCourses({ search: '   ', category: '  ' });
    expect(listCoursesQuery).toHaveBeenCalledWith(
      expect.objectContaining({ search: undefined, categorySlug: undefined }),
    );
  });

  it('refuses a category slug that is not lowercase words', async () => {
    expect((await listCourses({ category: 'Design' })).error?.field).toBe('category');
    expect((await listCourses({ category: 'has space' })).error?.field).toBe('category');
    expect((await listCourses({ category: 'a'.repeat(65) })).error?.field).toBe('category');
  });

  it('passes a valid category and cursor through', async () => {
    await listCourses({ category: 'web-development', cursor: 'abc' });
    expect(listCoursesQuery).toHaveBeenCalledWith(
      expect.objectContaining({ categorySlug: 'web-development', cursor: 'abc' }),
    );
  });
});

describe('course detail by slug (SN-API-012)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('does not query for a malformed slug', async () => {
    await expect(getCourseBySlug('Not A Slug')).resolves.toBeNull();
    await expect(getCourseBySlug('a'.repeat(121))).resolves.toBeNull();
    expect(findCourseBySlug).not.toHaveBeenCalled();
  });

  it('returns whatever the repository reports, including null for non-public courses', async () => {
    findCourseBySlug.mockResolvedValue(null);
    await expect(getCourseBySlug('learning-typescript')).resolves.toBeNull();
    expect(findCourseBySlug).toHaveBeenCalledWith('learning-typescript');
  });
});

describe('categories (SN-API-013)', () => {
  it('delegates the category list unchanged', async () => {
    listCategoryRows.mockResolvedValue([
      {
        id: 'cat-1',
        slug: 'design',
        name: 'Design',
        description: null,
        accentColour: '#c2410c',
        position: 0,
      },
    ]);
    await expect(listCategories()).resolves.toHaveLength(1);
  });
});
