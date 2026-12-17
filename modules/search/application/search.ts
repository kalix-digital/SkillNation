import { libraryEnabled, toolsEnabled } from '@/lib/settings';
import { searchCourses } from '@/modules/catalogue';
import { listPublicBlogPosts } from '@/modules/blog';
import { listPublicResources, resourceTypeLabel } from '@/modules/library';
import { listTools, toolCategoryLabel } from '@/modules/tools';
import type {
  ArticleSearchItem,
  CourseSearchItem,
  LibrarySearchItem,
  SearchOutput,
  SearchType,
  ToolSearchItem,
} from '../domain/search';

const TYPES: SearchType[] = ['all', 'courses', 'tools', 'library', 'articles'];

export type ParsedSearchInput =
  | { ok: true; q: string; type: SearchType; page: number }
  | { ok: false; field: string; message: string };

function text(value: unknown): string {
  if (Array.isArray(value)) return text(value[0]);
  return typeof value === 'string' ? value.trim() : '';
}

export function parseSearchInput(raw: {
  q?: unknown;
  type?: unknown;
  page?: unknown;
}): ParsedSearchInput {
  const q = text(raw.q).slice(0, 101);
  if (q !== '' && (q.length < 2 || q.length > 100)) {
    return { ok: false, field: 'q', message: 'Search needs 2–100 characters.' };
  }
  const typeRaw = text(raw.type).toLowerCase();
  const type = (typeRaw === '' ? 'all' : typeRaw) as SearchType;
  if (!TYPES.includes(type)) {
    return { ok: false, field: 'type', message: 'Choose all, courses, tools, library or articles.' };
  }
  const pageRaw = text(raw.page);
  const page = pageRaw === '' ? 1 : Number(pageRaw);
  if (!Number.isInteger(page) || page < 1 || page > 10_000) {
    return { ok: false, field: 'page', message: 'Page must be a whole number of one or more.' };
  }
  return { ok: true, q, type, page };
}

/**
 * Searches each owning module's public read service. No table is read directly from this module,
 * no query is stored and only published/active rows can come back (SN-FS-CH-F26/F27).
 */
export async function runUnifiedSearch(input: {
  q?: unknown;
  type?: unknown;
  page?: unknown;
}): Promise<{ ok: true; value: SearchOutput } | { ok: false; field: string; message: string }> {
  const parsed = parseSearchInput(input);
  if (!parsed.ok) return parsed;

  const { q, type, page } = parsed;
  const pageSize = type === 'all' ? 20 : 10;

  const live = {
    courses: true,
    tools: await toolsEnabled(),
    library: await libraryEnabled(),
    articles: true,
  };

  const empty: SearchOutput = {
    q,
    type,
    page,
    pageSize,
    counts: { courses: 0, tools: 0, library: 0, articles: 0 },
    courses: [],
    tools: [],
    library: [],
    articles: [],
    hasMore: false,
    live,
  };
  if (q.length < 2) return { ok: true, value: empty };

  const active = (kind: Exclude<SearchType, 'all'>) => type === 'all' || type === kind;
  const limitFor = (kind: Exclude<SearchType, 'all'>) => (active(kind) ? pageSize : 1);
  const pageFor = (kind: Exclude<SearchType, 'all'>) => (type === 'all' || type === kind ? page : 1);

  const [courseResult, toolResult, libraryResult, articleResult] = await Promise.all([
    searchCourses({ search: q, page: pageFor('courses'), pageSize: limitFor('courses') }),
    live.tools
      ? listTools({ q }).then((result) => {
          if (result.error) return { items: [], total: 0 };
          return { items: result.items, total: result.items.length };
        })
      : Promise.resolve({ items: [], total: 0 }),
    live.library
      ? listPublicResources({
          search: q,
          page: pageFor('library'),
          pageSize: limitFor('library'),
          sort: 'newest',
        })
      : Promise.resolve({ items: [], total: 0 }),
    listPublicBlogPosts({
      search: q,
      page: pageFor('articles'),
      pageSize: limitFor('articles'),
    }),
  ]);

  const toolPage = pageFor('tools');
  const toolLimit = limitFor('tools');
  const toolSlice = toolResult.items.slice((toolPage - 1) * toolLimit, toolPage * toolLimit);

  const courses: CourseSearchItem[] = courseResult.items.map((item) => ({
    kind: 'course',
    slug: item.slug,
    title: item.title,
    summary: item.subtitle,
    categoryName: item.category.name,
    accessType: item.accessType,
    price: item.price,
  }));
  const tools: ToolSearchItem[] = toolSlice.map((item) => ({
    kind: 'tool',
    slug: item.slug,
    title: item.name,
    summary: item.summary,
    category: toolCategoryLabel(item.categoryKey),
  }));
  const library: LibrarySearchItem[] = libraryResult.items.map((item) => ({
    kind: 'library',
    slug: item.slug,
    title: item.title,
    summary: item.summary,
    resourceType: resourceTypeLabel(item.resourceType),
    authorName: item.authorName,
  }));
  const articles: ArticleSearchItem[] = articleResult.items.map((item) => ({
    kind: 'article',
    slug: item.slug,
    title: item.title,
    summary: item.excerpt,
    publishedAt: item.publishedAt,
  }));

  const counts = {
    courses: courseResult.total,
    tools: toolResult.total,
    library: libraryResult.total,
    articles: articleResult.total,
  };

  const activeCount =
    type === 'all'
      ? counts.courses + counts.tools + counts.library + counts.articles
      : counts[type];
  const hasMore = type !== 'all' && page * pageSize < activeCount;

  return {
    ok: true,
    value: {
      q,
      type,
      page,
      pageSize,
      counts,
      courses: active('courses') ? courses : [],
      tools: active('tools') ? tools : [],
      library: active('library') ? library : [],
      articles: active('articles') ? articles : [],
      hasMore,
      live,
    },
  };
}
