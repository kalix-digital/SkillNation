import type { Metadata } from 'next';
import Link from 'next/link';
import { CourseCard } from '@/components/catalogue/course-card';
import { getSiteUrl } from '@/lib/site-url';
import { listCategories, listCourses } from '@/modules/catalogue';

/** Catalogue (SN-UIS-001 s3.2, SN-WF-001 s3). Filters live in the URL so they are shareable. */
export const dynamic = 'force-dynamic';

// Without this the catalogue inherited the site's default title, so every filtered view shared
// one undifferentiated result in search and in the browser tab (P12 audit).
export const metadata: Metadata = {
  title: 'All courses',
  description:
    'Browse every published SkillNation course. Filter by category, price and sort order, and search by course or instructor.',
  alternates: { canonical: `${getSiteUrl()}/courses` },
  openGraph: {
    title: 'All courses · SkillNation',
    description: 'Browse every published SkillNation course by category, price and sort order.',
    url: `${getSiteUrl()}/courses`,
    type: 'website',
  },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * Logs the cause and rethrows, so a failed read reaches this route's error boundary. The response
 * then carries a server error status while the visitor sees the error state — an empty catalogue
 * and a broken one must never look the same, in the browser or in monitoring.
 */
async function read<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    console.error('[catalogue] read failed:', error instanceof Error ? error.message : 'unknown error');
    throw error;
  }
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function buildHref(base: Record<string, string | undefined>, overrides: Record<string, string | undefined>) {
  const merged = { ...base, ...overrides };
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(merged)) {
    if (value) params.set(key, value);
  }
  const query = params.toString();
  return query ? `/courses?${query}` : '/courses';
}

export default async function CoursesPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const search = first(params.search)?.trim() ?? '';
  const category = first(params.category) ?? '';
  const price = first(params.price) ?? 'all';
  const sort = first(params.sort) ?? 'newest';
  const cursor = first(params.cursor);

  const [categories, courses] = await Promise.all([
    // The filter chips are the only thing lost when categories fail, so the page still renders and
    // says so in place; a failed course read is fatal and throws.
    read(listCategories).catch(() => null),
    read(() => listCourses({ search, category, price, sort, cursor, limit: '20' })),
  ]);

  const current = { search, category, price, sort };
  const hasFilters = Boolean(search || category || (price && price !== 'all'));

  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      <h1 className="text-3xl font-semibold tracking-tight">All courses</h1>

      <form className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center" action="/courses" method="get">
        <input
          type="search"
          name="search"
          defaultValue={search}
          placeholder="Search courses…"
          aria-label="Search courses"
          className="w-full rounded-full border border-line-strong bg-surface-raised px-4 py-2.5 text-sm text-ink-primary placeholder:text-ink-muted"
        />
        <select
          name="price"
          defaultValue={price}
          aria-label="Price"
          className="w-full rounded-full border border-line-strong bg-surface-raised px-4 py-2.5 text-sm sm:w-auto"
        >
          <option value="all">All prices</option>
          <option value="free">Free</option>
          <option value="paid">Paid</option>
        </select>
        <select
          name="sort"
          defaultValue={sort}
          aria-label="Sort"
          className="w-full rounded-full border border-line-strong bg-surface-raised px-4 py-2.5 text-sm sm:w-auto"
        >
          <option value="newest">Newest</option>
          <option value="popular">Popular</option>
          <option value="price_asc">Price low–high</option>
          <option value="price_desc">Price high–low</option>
        </select>
        {category && <input type="hidden" name="category" value={category} />}
        <button type="submit" className="btn-primary !py-2.5 w-full sm:w-auto">
          Apply
        </button>
      </form>

      {categories === null && (
        <p role="status" className="mt-5 text-sm text-ink-muted">
          Categories are unavailable right now.
        </p>
      )}

      {categories && categories.length > 0 && (
        <nav aria-label="Categories" className="mt-5 flex gap-2 overflow-x-auto pb-1">
          <Link
            href={buildHref(current, { category: undefined, cursor: undefined })}
            aria-current={category ? undefined : 'page'}
            className={`whitespace-nowrap rounded-full border px-3 py-1.5 text-sm ${
              category
                ? 'border-surface-line text-ink-secondary'
                : 'border-ember-from font-semibold text-ink-primary underline underline-offset-4'
            }`}
          >
            All
          </Link>
          {categories.map((item) => (
            <Link
              key={item.id}
              href={buildHref(current, { category: item.slug, cursor: undefined })}
              aria-current={category === item.slug ? 'page' : undefined}
              className={`whitespace-nowrap rounded-full border px-3 py-1.5 text-sm ${
                category === item.slug
                  ? 'border-ember-from font-semibold text-ink-primary underline underline-offset-4'
                  : 'border-surface-line text-ink-secondary'
              }`}
            >
              {item.name}
            </Link>
          ))}
        </nav>
      )}

      {/* Keeps the card headings one level below the page title (SN-A11Y-001 A11Y-09). */}
      <h2 className="sr-only">Course results</h2>

      {/*
        Two columns from 480 px per UI-SPEC s11. The theme's `sm` is Tailwind's 640 px (RWD-12), so the 480 px step
        is an explicit variant here instead of a change to the shared breakpoint.
      */}
      {courses.result.items.length === 0 ? (
        <div className="mt-12 rounded-card border border-surface-line bg-surface-raised p-10 text-center">
          <p className="text-lg font-semibold">No courses found</p>
          <p className="mt-2 text-sm text-ink-secondary">
            {hasFilters ? 'Try removing a filter or searching for something else.' : 'Courses appear here once they are published.'}
          </p>
          {hasFilters && (
            <Link className="btn-ghost mt-5" href="/courses">Clear filters</Link>
          )}
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {courses.result.items.map((course) => (
            <CourseCard key={course.id} course={course} />
          ))}
        </div>
      )}

      {courses.result.nextCursor && (
        <div className="mt-10 text-center">
          <Link
            className="btn-ghost"
            href={buildHref(current, { cursor: courses.result.nextCursor ?? undefined })}
          >
            Load more
          </Link>
        </div>
      )}
    </main>
  );
}
