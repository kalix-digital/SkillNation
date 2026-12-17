import { postgresCatalogueRepository } from '../adapters/postgres-catalogue-repository';
import type { CourseSort, ListCoursesResult, PriceFilter } from '../ports/catalogue-repository';

const SORTS: CourseSort[] = ['newest', 'popular', 'price_asc', 'price_desc'];
const PRICES: PriceFilter[] = ['all', 'free', 'paid'];

export type ListCoursesInput = {
  search?: string | null;
  category?: string | null;
  academy?: string | null;
  price?: string | null;
  sort?: string | null;
  limit?: string | null;
  cursor?: string | null;
};

export type ListCoursesOutput = {
  result: ListCoursesResult;
  error?: { field: string; message: string };
};

/** GET /api/v1/courses (SN-API-011). Filters are validated against allow-lists (SN-SDD-001 s7). */
export async function listCourses(input: ListCoursesInput): Promise<ListCoursesOutput> {
  const limitRaw = Number(input.limit ?? 20);
  if (!Number.isInteger(limitRaw) || limitRaw < 1 || limitRaw > 50) {
    return { result: { items: [], nextCursor: null }, error: { field: 'limit', message: 'Use 1–50.' } };
  }

  const sort = (input.sort ?? 'newest') as CourseSort;
  if (!SORTS.includes(sort)) {
    return { result: { items: [], nextCursor: null }, error: { field: 'sort', message: 'Unsupported sort.' } };
  }

  const price = (input.price ?? 'all') as PriceFilter;
  if (!PRICES.includes(price)) {
    return { result: { items: [], nextCursor: null }, error: { field: 'price', message: 'Unsupported filter.' } };
  }

  const search = input.search?.trim();
  if (search && search.length > 80) {
    return {
      result: { items: [], nextCursor: null },
      error: { field: 'search', message: 'Search is limited to 80 characters.' },
    };
  }

  const category = input.category?.trim();
  if (category && !/^[a-z0-9-]{1,64}$/.test(category)) {
    return {
      result: { items: [], nextCursor: null },
      error: { field: 'category', message: 'Invalid category.' },
    };
  }

  const academy = input.academy?.trim();
  if (academy && !/^[a-z0-9-]{1,64}$/.test(academy)) {
    return {
      result: { items: [], nextCursor: null },
      error: { field: 'academy', message: 'Invalid academy.' },
    };
  }

  const result = await postgresCatalogueRepository.listCourses({
    search: search || undefined,
    categorySlug: category || undefined,
    academySlug: academy || undefined,
    price,
    sort,
    limit: limitRaw,
    cursor: input.cursor ?? null,
  });

  return { result };
}

export type SearchCoursesInput = {
  search: string;
  price?: 'all' | 'free' | 'paid';
  page?: number;
  pageSize?: number;
};

/** P14-6 unified search read (SN-FS-CH-F26): published courses with a true matching count. */
export async function searchCourses(input: SearchCoursesInput) {
  return postgresCatalogueRepository.searchCourses({
    search: input.search.trim().slice(0, 100),
    price: input.price ?? 'all',
    page: Math.max(1, Math.floor(input.page ?? 1)),
    pageSize: Math.min(20, Math.max(1, Math.floor(input.pageSize ?? 4))),
  });
}
