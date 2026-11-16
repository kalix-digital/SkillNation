import Link from 'next/link';
import { CourseCard } from '@/components/catalogue/course-card';
import { ReadError } from '@/components/catalogue/read-error';
import { listCategories, listCourses } from '@/modules/catalogue';

/** Catalogue (SN-UIS-001 s3.2, SN-WF-001 s3). Filters live in the URL so they are shareable. */
export const dynamic = 'force-dynamic';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

type Read<T> = { ok: true; value: T } | { ok: false };

/** Keeps a failed read distinguishable from an empty result, and leaves the cause in the server log. */
async function read<T>(run: () => Promise<T>): Promise<Read<T>> {
  try {
    return { ok: true, value: await run() };
  } catch (error) {
    console.error('[catalogue] read failed:', error instanceof Error ? error.message : 'unknown error');
    return { ok: false };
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
    read(listCategories),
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
          className="w-full rounded-full border border-surface-line bg-surface-raised px-4 py-2.5 text-sm text-ink-primary placeholder:text-ink-muted"
        />
        <select
          name="price"
          defaultValue={price}
          aria-label="Price"
          className="rounded-full border border-surface-line bg-surface-raised px-4 py-2.5 text-sm"
        >
          <option value="all">All prices</option>
          <option value="free">Free</option>
          <option value="paid">Paid</option>
        </select>
        <select
          name="sort"
          defaultValue={sort}
          aria-label="Sort"
          className="rounded-full border border-surface-line bg-surface-raised px-4 py-2.5 text-sm"
        >
          <option value="newest">Newest</option>
          <option value="popular">Popular</option>
          <option value="price_asc">Price low–high</option>
          <option value="price_desc">Price high–low</option>
        </select>
        {category && <input type="hidden" name="category" value={category} />}
        <button type="submit" className="btn-primary !py-2.5">Apply</button>
      </form>

      {!categories.ok && (
        <p role="status" className="mt-5 text-sm text-ink-muted">
          Categories are unavailable right now.
        </p>
      )}

      {categories.ok && categories.value.length > 0 && (
        <nav aria-label="Categories" className="mt-5 flex gap-2 overflow-x-auto pb-1">
          <Link
            href={buildHref(current, { category: undefined, cursor: undefined })}
            className={`whitespace-nowrap rounded-full border px-3 py-1.5 text-sm ${
              category ? 'border-surface-line text-ink-secondary' : 'border-ember-from text-ink-primary'
            }`}
          >
            All
          </Link>
          {categories.value.map((item) => (
            <Link
              key={item.id}
              href={buildHref(current, { category: item.slug, cursor: undefined })}
              className={`whitespace-nowrap rounded-full border px-3 py-1.5 text-sm ${
                category === item.slug
                  ? 'border-ember-from text-ink-primary'
                  : 'border-surface-line text-ink-secondary'
              }`}
            >
              {item.name}
            </Link>
          ))}
        </nav>
      )}

      {!courses.ok ? (
        <ReadError
          title="We couldn't load the courses"
          detail="This is a problem on our side — the catalogue is not empty, it failed to load. Nothing has been lost."
          retryHref={buildHref(current, {})}
        />
      ) : courses.value.result.items.length === 0 ? (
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
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {courses.value.result.items.map((course) => (
            <CourseCard key={course.id} course={course} />
          ))}
        </div>
      )}

      {courses.ok && courses.value.result.nextCursor && (
        <div className="mt-10 text-center">
          <Link
            className="btn-ghost"
            href={buildHref(current, { cursor: courses.value.result.nextCursor ?? undefined })}
          >
            Load more
          </Link>
        </div>
      )}
    </main>
  );
}
