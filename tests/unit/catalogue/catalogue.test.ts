import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/modules/catalogue/adapters/postgres-catalogue-repository', () => ({
  postgresCatalogueRepository: {
    listCourses: vi.fn(),
    findCourseBySlug: vi.fn(),
    listCategories: vi.fn(),
    listAcademies: vi.fn(),
    findAcademyBySlug: vi.fn(),
  },
}));

const { postgresCatalogueRepository: repo } = await import(
  '@/modules/catalogue/adapters/postgres-catalogue-repository'
);
const { listCourses } = await import('@/modules/catalogue/application/list-courses');
const { getCourseBySlug } = await import('@/modules/catalogue/application/get-course');
const { listCategories } = await import('@/modules/catalogue/application/list-categories');
const { listAcademies } = await import('@/modules/catalogue/application/list-academies');
const { getAcademyBySlug } = await import('@/modules/catalogue/application/get-academy');

const listCoursesQuery = vi.mocked(repo.listCourses);
const findCourseBySlug = vi.mocked(repo.findCourseBySlug);
const listCategoryRows = vi.mocked(repo.listCategories);
const listAcademyRows = vi.mocked(repo.listAcademies);
const findAcademyBySlug = vi.mocked(repo.findAcademyBySlug);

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
      academySlug: undefined,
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

  it('refuses an academy slug that is not lowercase words (SN-FS-ACA-001 F09)', async () => {
    for (const academy of ['Creative', 'has space', 'a'.repeat(65), 'a_b']) {
      await expect(listCourses({ academy })).resolves.toEqual({
        result: empty,
        error: { field: 'academy', message: 'Invalid academy.' },
      });
    }
    expect(listCoursesQuery).not.toHaveBeenCalled();
  });

  it('passes a valid academy filter through and drops a blank one', async () => {
    await listCourses({ academy: 'islamic-education' });
    expect(listCoursesQuery).toHaveBeenCalledWith(
      expect.objectContaining({ academySlug: 'islamic-education' }),
    );
    await listCourses({ academy: '   ' });
    expect(listCoursesQuery).toHaveBeenLastCalledWith(
      expect.objectContaining({ academySlug: undefined }),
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
        academy: { id: 'academy-1', slug: 'creative', name: 'Creative Academy' },
      },
    ]);
    await expect(listCategories()).resolves.toHaveLength(1);
  });
});

describe('academies (SN-API-120/121, SN-FS-ACA-001 F05/F06/F12)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('delegates the active academy list unchanged', async () => {
    listAcademyRows.mockResolvedValue([
      {
        id: 'academy-1',
        slug: 'creative',
        name: 'Creative Academy',
        tagline: 'Design, create and tell stories.',
        description: null,
        iconKey: 'palette',
        accentColour: 'category.pink',
        position: 5,
        categoryCount: 1,
        courseCount: 2,
      },
    ]);
    await expect(listAcademies()).resolves.toHaveLength(1);
    expect(listAcademyRows).toHaveBeenCalledTimes(1);
  });

  it('does not query for a malformed or too-long academy slug', async () => {
    await expect(getAcademyBySlug('Not A Slug')).resolves.toBeNull();
    await expect(getAcademyBySlug('a'.repeat(61))).resolves.toBeNull();
    await expect(getAcademyBySlug('creative--')).resolves.toBeNull();
    expect(findAcademyBySlug).not.toHaveBeenCalled();
  });

  it('returns the repository detail or null for hidden and unknown academies', async () => {
    findAcademyBySlug.mockResolvedValueOnce(null);
    await expect(getAcademyBySlug('language')).resolves.toBeNull();
    expect(findAcademyBySlug).toHaveBeenCalledWith('language');

    const detail = {
      id: 'academy-1',
      slug: 'creative',
      name: 'Creative Academy',
      tagline: null,
      description: null,
      iconKey: null,
      accentColour: null,
      position: 5,
      categoryCount: 1,
      courseCount: 0,
      categories: [],
    };
    findAcademyBySlug.mockResolvedValueOnce(detail);
    await expect(getAcademyBySlug('creative')).resolves.toEqual(detail);
  });
});
