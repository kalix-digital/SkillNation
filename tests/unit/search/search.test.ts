import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/settings', () => ({
  toolsEnabled: vi.fn(),
  libraryEnabled: vi.fn(),
}));

vi.mock('@/modules/catalogue', () => ({
  searchCourses: vi.fn(),
}));

vi.mock('@/modules/blog', () => ({
  listPublicBlogPosts: vi.fn(),
}));

vi.mock('@/modules/library', () => ({
  listPublicResources: vi.fn(),
  resourceTypeLabel: (type: string) => type,
}));

vi.mock('@/modules/tools', () => ({
  listTools: vi.fn(),
  toolCategoryLabel: (key: string) => key,
}));

const { toolsEnabled, libraryEnabled } = await import('@/lib/settings');
const { searchCourses } = await import('@/modules/catalogue');
const { listPublicBlogPosts } = await import('@/modules/blog');
const { listPublicResources } = await import('@/modules/library');
const { listTools } = await import('@/modules/tools');
const { parseSearchInput, runUnifiedSearch } = await import('@/modules/search/application/search');

const course = {
  slug: 'course-one',
  title: 'Course One',
  subtitle: 'Sub',
  category: { name: 'Design' },
  accessType: 'free',
  price: { amount: 0, currency: 'NGN' },
};

describe('unified search (SN-FS-CH-001)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(toolsEnabled).mockResolvedValue(true);
    vi.mocked(libraryEnabled).mockResolvedValue(true);
    vi.mocked(searchCourses).mockResolvedValue({ items: [course as never], total: 1 });
    vi.mocked(listTools).mockResolvedValue({
      items: [{ slug: 'vat', name: 'VAT', summary: 'Add VAT', categoryKey: 'business' } as never],
    });
    vi.mocked(listPublicResources).mockResolvedValue({
      items: [{ slug: 'guide', title: 'Guide', summary: 'Summary', resourceType: 'pdf', authorName: 'Ada' } as never],
      total: 1,
    } as never);
    vi.mocked(listPublicBlogPosts).mockResolvedValue({
      items: [{ slug: 'post', title: 'Post', excerpt: 'Excerpt', publishedAt: '2026-01-01T00:00:00Z' } as never],
      total: 1,
    } as never);
  });

  it('parses array values, defaults and validation errors', () => {
    expect(parseSearchInput({ q: ['des', 'ign'], type: ['Courses'], page: ['2'] })).toEqual({
      ok: true,
      q: 'des',
      type: 'courses',
      page: 2,
    });
    expect(parseSearchInput({ q: 42 })).toEqual({ ok: true, q: '', type: 'all', page: 1 });
    expect(parseSearchInput({ q: 'a' })).toMatchObject({ ok: false, field: 'q' });
    expect(parseSearchInput({ q: 'a'.repeat(101) })).toMatchObject({ ok: false, field: 'q' });
    expect(parseSearchInput({ type: 'videos' })).toMatchObject({ ok: false, field: 'type' });
    expect(parseSearchInput({ page: '0' })).toMatchObject({ ok: false, field: 'page' });
    expect(parseSearchInput({ page: '1.5' })).toMatchObject({ ok: false, field: 'page' });
    expect(parseSearchInput({ page: '10001' })).toMatchObject({ ok: false, field: 'page' });
    expect(parseSearchInput({ page: 'abc' })).toMatchObject({ ok: false, field: 'page' });
  });

  it('returns an empty result without queries for an empty search', async () => {
    const result = await runUnifiedSearch({});
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toMatchObject({
        q: '',
        type: 'all',
        page: 1,
        pageSize: 20,
        counts: { courses: 0, tools: 0, library: 0, articles: 0 },
        hasMore: false,
        live: { courses: true, tools: true, library: true, articles: true },
      });
    }
    expect(searchCourses).not.toHaveBeenCalled();
  });

  it('returns parsed validation failures before any lookup', async () => {
    await expect(runUnifiedSearch({ type: 'bad' })).resolves.toMatchObject({ ok: false, field: 'type' });
    expect(searchCourses).not.toHaveBeenCalled();
  });

  it('combines all active sources for type all', async () => {
    const result = await runUnifiedSearch({ q: 'design', type: 'all', page: '2' });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.counts).toEqual({ courses: 1, tools: 1, library: 1, articles: 1 });
    expect(result.value.courses).toHaveLength(1);
    expect(result.value.tools).toHaveLength(0);
    expect(result.value.library).toHaveLength(1);
    expect(result.value.articles).toHaveLength(1);
    expect(result.value.hasMore).toBe(false);
    expect(result.value.pageSize).toBe(20);
    expect(listPublicBlogPosts).toHaveBeenCalledWith({ search: 'design', page: 2, pageSize: 20 });
  });

  it('filters a single type and computes hasMore from the active count', async () => {
    const result = await runUnifiedSearch({ q: 'design', type: 'courses', page: 1 });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.pageSize).toBe(10);
    expect(result.value.tools).toEqual([]);
    expect(result.value.library).toEqual([]);
    expect(result.value.articles).toEqual([]);
    expect(result.value.hasMore).toBe(false);

    vi.mocked(searchCourses).mockResolvedValue({ items: [course as never], total: 25 });
    const more = await runUnifiedSearch({ q: 'design', type: 'courses', page: '1' });
    expect(more.ok && more.value.hasMore).toBe(true);
  });

  it('skips disabled tools and library and tolerates a tool search error', async () => {
    vi.mocked(toolsEnabled).mockResolvedValue(false);
    vi.mocked(libraryEnabled).mockResolvedValue(false);
    const disabled = await runUnifiedSearch({ q: 'design', type: 'all' });
    expect(disabled.ok).toBe(true);
    if (!disabled.ok) return;
    expect(disabled.value.tools).toEqual([]);
    expect(disabled.value.library).toEqual([]);
    expect(disabled.value.live).toEqual({ courses: true, tools: false, library: false, articles: true });
    expect(listTools).not.toHaveBeenCalled();

    vi.mocked(toolsEnabled).mockResolvedValue(true);
    vi.mocked(listTools).mockResolvedValue({ items: [] as never, error: { field: 'q', message: 'bad' } });
    const errored = await runUnifiedSearch({ q: 'design', type: 'tools', page: '1' });
    expect(errored.ok && errored.value.counts.tools).toBe(0);
  });

  it('slices tools and pages them separately from other sources', async () => {
    const tools = Array.from({ length: 12 }, (_, index) => ({
      slug: `tool-${index}`,
      name: `Tool ${index}`,
      summary: 'Summary',
      categoryKey: 'business',
    }));
    vi.mocked(listTools).mockResolvedValue({ items: tools as never });
    const page2 = await runUnifiedSearch({ q: 'design', type: 'tools', page: '2' });
    expect(page2.ok).toBe(true);
    if (!page2.ok) return;
    expect(page2.value.tools).toHaveLength(2);
    expect(page2.value.tools[0]?.slug).toBe('tool-10');

    const all = await runUnifiedSearch({ q: 'design', type: 'all', page: '2' });
    expect(all.ok).toBe(true);
    if (!all.ok) return;
    expect(all.value.tools).toHaveLength(0);
    expect(all.value.pageSize).toBe(20);
  });
});
