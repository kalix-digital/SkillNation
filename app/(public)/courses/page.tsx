import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { CatalogueSort } from '@/components/catalogue/catalogue-sort';
import { FilterDisclosure } from '@/components/catalogue/filter-disclosure';
import { CourseCard } from '@/components/catalogue/course-card';
import { getPageActor } from '@/lib/auth/page-actor';
import { getSiteUrl } from '@/lib/site-url';
import { listAcademies, listCategories, listCourses, type CourseSummary } from '@/modules/catalogue';

/** Catalogue (SN-UIS-001 s3.2, SN-WF-001 s3). Filters live in the URL so they are shareable. */
export const dynamic = 'force-dynamic';

// Without this the catalogue inherited the site's default title, so every filtered view shared
// one undifferentiated result in search and in the browser tab (P12 audit).
export const metadata: Metadata = {
  title: 'All courses',
  description:
    'Browse every published ednori course. Filter by academy, category, price and sort order, and search by course or instructor.',
  alternates: { canonical: `${getSiteUrl()}/courses` },
  openGraph: {
    title: 'All courses · ednori',
    description: 'Browse every published ednori course by academy, category, price and sort order.',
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

/** One glyph per category, so the filter rows read at a glance (Product Owner mock, 12 December 2026). */
const CATEGORY_TILE: Record<string, string> = {
  'ui-ux-design': 'bg-tile-pink',
  'web-development': 'bg-tile-blue',
  'digital-marketing': 'bg-tile-orange',
  'practical-learning': 'bg-tile-violet',
};

function CategoryGlyph({ slug }: { slug: string }) {
  const common = {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    'aria-hidden': true,
  } as const;
  if (slug === 'web-development') {
    return (
      <svg {...common} className="h-4 w-4">
        <path strokeLinecap="round" strokeLinejoin="round" d="m8 8-4 4 4 4M16 8l4 4-4 4" />
      </svg>
    );
  }
  if (slug === 'ui-ux-design') {
    return (
      <svg {...common} className="h-4 w-4">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v18M3 12h18M5.5 5.5l13 13M18.5 5.5l-13 13" />
      </svg>
    );
  }
  if (slug === 'digital-marketing') {
    return (
      <svg {...common} className="h-4 w-4">
        <path strokeLinecap="round" strokeLinejoin="round" d="M4 9v6h4l6 4V5L8 9H4Z" />
        <path strokeLinecap="round" d="M18 9a4 4 0 0 1 0 6" />
      </svg>
    );
  }
  return (
    <svg {...common} className="h-4 w-4">
      <path strokeLinecap="round" strokeLinejoin="round" d="m12 3 2.5 5.5L20 9l-4 4 1 6-5-2.8L7 19l1-6-4-4 5.5-.5Z" />
    </svg>
  );
}

function HeroStatIcon({ name }: { name: 'book' | 'grid' | 'people' }) {
  const common = {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    'aria-hidden': true,
  } as const;
  if (name === 'grid') {
    return (
      <svg {...common} className="h-7 w-7">
        <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
        <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
        <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
        <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
      </svg>
    );
  }
  if (name === 'people') {
    return (
      <svg {...common} className="h-7 w-7">
        <circle cx="9" cy="8.5" r="3" />
        <path strokeLinecap="round" d="M3.5 19a5.5 5.5 0 0 1 11 0M16 5.8a3 3 0 0 1 0 5.4M17.5 19a5 5 0 0 0-3-4.6" />
      </svg>
    );
  }
  return (
    <svg {...common} className="h-7 w-7">
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v18H6.5A2.5 2.5 0 0 0 4 23Z" />
      <path strokeLinecap="round" d="M4 5.5v15" />
    </svg>
  );
}

/**
 * Counts for the hero strip. Every figure is a real catalogue read; when the read fails the tile
 * prints "—" rather than a number that was guessed.
 */
async function loadCounts(): Promise<{
  courses: number | null;
  categories: number | null;
  instructors: number | null;
}> {
  try {
    const [categories, courses] = await Promise.all([listCategories(), listCourses({ limit: '50' })]);
    const items: CourseSummary[] = courses.result.items;
    const instructors = new Set(
      items.map((course) => course.instructor?.slug).filter((slug): slug is string => Boolean(slug)),
    );
    return { courses: items.length, categories: categories.length, instructors: instructors.size };
  } catch (error) {
    console.error(
      '[catalogue] courses hero read failed:',
      error instanceof Error ? error.message : 'unknown error',
    );
    return { courses: null, categories: null, instructors: null };
  }
}

export default async function CoursesPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const search = first(params.search)?.trim() ?? '';
  const category = first(params.category) ?? '';
  const academy = first(params.academy)?.trim() ?? '';
  const price = first(params.price) ?? 'all';
  const sort = first(params.sort) ?? 'popular';
  const view = first(params.view) === 'list' ? 'list' : 'grid';
  const cursor = first(params.cursor);

  const actor = await getPageActor();
  const [categories, courses, counts, academies] = await Promise.all([
    // The filter chips are the only thing lost when categories fail, so the page still renders and
    // says so in place; a failed course read is fatal and throws.
    read(listCategories).catch(() => null),
    read(() => listCourses({ search, category, academy, price, sort, cursor, limit: '20' })),
    loadCounts(),
    read(listAcademies).catch(() => null),
  ]);

  // SN-FS-ACA-001 F09: `?academy=<slug>` resolves through category links inside listCourses.
  const academyList = academies ?? [];
  const currentAcademy = academy ? academyList.find((item) => item.slug === academy) ?? null : null;
  const currentCategory = categories ? categories.find((item) => item.slug === category) ?? null : null;
  // An academy holds its own categories, so the category list narrows to the chosen academy and a
  // category that sits outside a newly chosen academy is dropped from the link.
  const categoryList = (categories ?? []).filter((item) => !academy || item.academy?.slug === academy);
  const academyHref = (slug?: string) =>
    buildHref(current, {
      academy: slug || undefined,
      category: slug && currentCategory?.academy?.slug !== slug ? undefined : category || undefined,
      cursor: undefined,
    });
  const invalidAcademy = courses.error?.field === 'academy';
  const current = { search, category, academy: academy || undefined, price, sort, view };
  // Filters the forms must carry so a search or a sort never drops them.
  const keep = {
    search: search || undefined,
    category: category || undefined,
    academy: academy || undefined,
    price: price !== 'all' ? price : undefined,
    sort,
    view,
  };
  const hasFilters = Boolean(search || category || academy || (price && price !== 'all'));
  const items = courses.result.items;

  const stat = (value: number | null) => (value === null ? '—' : `${value}`);
  const stats = [
    { value: stat(counts.courses), label: 'Courses', icon: 'book' as const },
    { value: stat(counts.categories), label: 'Categories', icon: 'grid' as const },
    { value: stat(counts.instructors), label: 'Instructors', icon: 'people' as const },
  ];

  return (
    <main>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-white/5 bg-[radial-gradient(120%_120%_at_85%_0%,rgba(124,58,237,0.22)_0%,rgba(10,10,15,0)_55%)]">
        <div className="relative mx-auto grid max-w-page items-center gap-8 px-5 pb-10 pt-8 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:gap-6 lg:pb-12">
          <div className="relative z-10">
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm text-ink-secondary">
              <Link href={actor ? '/dashboard' : '/'} className="hover:text-ink-primary">
                {actor ? 'Dashboard' : 'Home'}
              </Link>
              <span aria-hidden="true" className="text-ink-muted">
                ›
              </span>
              <span className="text-ink-primary">All Courses</span>
            </nav>

            <h1 className="mt-4 text-[2.7rem] font-extrabold leading-[1.02] tracking-[-0.03em] sm:text-6xl lg:text-[4.1rem]">
              All <span className="bg-headline-accent bg-clip-text text-transparent">Courses</span>
            </h1>
            <p className="mt-4 max-w-lg text-base leading-relaxed text-ink-secondary sm:text-lg">
              Discover world-class courses to build new skills, advance your career and achieve your
              goals.
            </p>

            <form
              role="search"
              action="/courses"
              method="get"
              className="mt-7 flex items-center gap-2 rounded-full border border-white/10 bg-surface-overlay/90 p-1.5 pl-5 sm:max-w-xl"
            >
              <label htmlFor="courses-hero-search" className="sr-only">
                Search for courses
              </label>
              <svg
                viewBox="0 0 24 24"
                className="h-5 w-5 shrink-0 text-ink-muted"
                aria-hidden="true"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <circle cx="11" cy="11" r="7" />
                <path strokeLinecap="round" d="m20 20-3.5-3.5" />
              </svg>
              <input
                id="courses-hero-search"
                type="search"
                name="search"
                defaultValue={search}
                placeholder="Search for courses..."
                className="min-w-0 flex-1 bg-transparent py-2 text-sm text-ink-primary placeholder:text-ink-muted focus:outline-none"
              />
              {category && <input type="hidden" name="category" value={category} />}
              {academy && <input type="hidden" name="academy" value={academy} />}
              {price !== 'all' && <input type="hidden" name="price" value={price} />}
              <input type="hidden" name="sort" value={sort} />
              {view !== 'grid' && <input type="hidden" name="view" value={view} />}
              <button
                type="submit"
                className="shrink-0 rounded-full bg-ember-gradient px-6 py-2.5 text-sm font-bold text-surface-base"
              >
                Search
              </button>
            </form>

            <dl className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
              {stats.map((item, index) => (
                <div
                  key={item.label}
                  className={`flex items-center gap-3 ${index > 0 ? 'sm:border-l sm:border-white/10 sm:pl-6' : ''}`}
                >
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-tile-violet text-white">
                    <HeroStatIcon name={item.icon} />
                  </span>
                  <div>
                    <dt className="sr-only">{item.label}</dt>
                    <dd>
                      <span className="block text-xl font-extrabold leading-none tracking-tight text-ink-primary">
                        {item.value}
                      </span>
                      <span className="mt-1 block text-xs text-ink-secondary">{item.label}</span>
                    </dd>
                  </div>
                </div>
              ))}
            </dl>
          </div>

          {/* Hero image: shown on tablet and desktop, hidden on phones. */}
          <div className="relative hidden md:block">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-1/2 h-[85%] w-[85%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(255,122,24,0.42)_0%,rgba(10,10,15,0)_70%)]"
            />
            {/* Over the photo from `sm` up. */}
            <p
              aria-hidden="true"
              className="relative z-10 mb-1 -rotate-6 text-right font-script text-[1.5rem] font-bold leading-[0.95] text-ink-primary drop-shadow-[0_2px_10px_rgba(10,10,15,0.8)] sm:absolute sm:right-10 sm:top-4 sm:mb-0 sm:text-[1.8rem] lg:text-[2.1rem]"
            >
              Learn
              <br />
              Grow
              <br />
              <span className="bg-headline-accent bg-clip-text text-transparent">Succeed</span>
            </p>
            {/* A cut-out PNG, so the page surface shows behind the learner like the home hero. */}
            <Image
              src="/images/courses-hero.png"
              alt="A learner writing in a notebook beside an open laptop"
              width={857}
              height={820}
              priority
              sizes="(min-width: 1024px) 44vw, 92vw"
              className="relative h-auto w-full"
              style={{
                // The cut-out ends at the waist; the last band fades into the surface, so no hard
                // edge sits across the page.
                maskImage: 'linear-gradient(to bottom, #000 88%, transparent 100%)',
                WebkitMaskImage: 'linear-gradient(to bottom, #000 88%, transparent 100%)',
              }}
            />
          </div>
        </div>
      </section>

      <div className="mx-auto grid max-w-page gap-6 px-5 py-8 sm:px-8 lg:grid-cols-[19rem_1fr] lg:gap-8">
        {/* Filters */}
        <aside aria-labelledby="filter-courses" className="lg:sticky lg:top-6 lg:self-start">
          <FilterDisclosure>
            <div className="rounded-2xl border border-white/10 bg-surface-raised/70 p-5">
            {academyList.length > 0 && (
              <div className="mb-5 border-b border-white/10 pb-5">
                <h3 className="text-sm font-bold text-ink-primary">Academies</h3>
                <ul className="mt-3 space-y-1">
                  <li>
                    <Link
                      href={academyHref()}
                      aria-current={academy ? undefined : 'page'}
                      className={`flex items-center gap-3 rounded-xl px-2.5 py-2 text-sm ${
                        academy
                          ? 'text-ink-secondary hover:bg-surface-overlay hover:text-ink-primary'
                          : 'bg-violet-accent/15 font-semibold text-ink-primary'
                      }`}
                    >
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-violet-accent text-white">
                        <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M3 9.5 12 5l9 4.5-9 4.5-9-4.5Z" />
                          <path strokeLinecap="round" strokeLinejoin="round" d="M6.5 11.3v4.2c0 1.4 2.5 2.8 5.5 2.8s5.5-1.4 5.5-2.8v-4.2" />
                        </svg>
                      </span>
                      All Academies
                    </Link>
                  </li>
                  {academyList.map((item) => (
                    <li key={item.id}>
                      <Link
                        href={academyHref(item.slug)}
                        aria-current={academy === item.slug ? 'page' : undefined}
                        className={`flex items-center gap-3 rounded-xl px-2.5 py-2 text-sm ${
                          academy === item.slug
                            ? 'bg-violet-accent/15 font-semibold text-ink-primary'
                            : 'text-ink-secondary hover:bg-surface-overlay hover:text-ink-primary'
                        }`}
                      >
                        <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-violet-accent/20 text-violet-accent">
                          <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M3 9.5 12 5l9 4.5-9 4.5-9-4.5Z" />
                            <path strokeLinecap="round" strokeLinejoin="round" d="M6.5 11.3v4.2c0 1.4 2.5 2.8 5.5 2.8s5.5-1.4 5.5-2.8v-4.2" />
                          </svg>
                        </span>
                        {item.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <h3 className="text-sm font-bold text-ink-primary">Categories</h3>
            {categories === null ? (
              <p role="status" className="mt-2 text-sm text-ink-muted">
                Categories are unavailable right now.
              </p>
            ) : (
              <ul className="mt-3 space-y-1">
                <li>
                  <Link
                    href={buildHref(current, { category: undefined, cursor: undefined })}
                    aria-current={category ? undefined : 'page'}
                    className={`flex items-center gap-3 rounded-xl px-2.5 py-2 text-sm ${
                      category
                        ? 'text-ink-secondary hover:bg-surface-overlay hover:text-ink-primary'
                        : 'bg-violet-accent/15 font-semibold text-ink-primary'
                    }`}
                  >
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-violet-accent text-white">
                      <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
                        <path strokeLinecap="round" strokeLinejoin="round" d="m8 8-4 4 4 4M16 8l4 4-4 4" />
                      </svg>
                    </span>
                    All Categories
                  </Link>
                </li>
                {categoryList.length === 0 ? (
                  <li className="px-2.5 py-2 text-sm text-ink-muted">
                    No category is listed under this academy yet.
                  </li>
                ) : (
                  categoryList.map((item) => (
                    <li key={item.id}>
                      <Link
                        href={buildHref(current, { category: item.slug, cursor: undefined })}
                        aria-current={category === item.slug ? 'page' : undefined}
                        className={`flex items-center gap-3 rounded-xl px-2.5 py-2 text-sm ${
                          category === item.slug
                            ? 'bg-violet-accent/15 font-semibold text-ink-primary'
                            : 'text-ink-secondary hover:bg-surface-overlay hover:text-ink-primary'
                        }`}
                      >
                        <span
                          className={`inline-flex h-7 w-7 items-center justify-center rounded-lg text-white ${
                            CATEGORY_TILE[item.slug] ?? 'bg-surface-overlay'
                          }`}
                        >
                          <CategoryGlyph slug={item.slug} />
                        </span>
                        {item.name}
                      </Link>
                    </li>
                  ))
                )}
              </ul>
            )}

            <form action="/courses" method="get" className="mt-5 border-t border-white/10 pt-5">
              {search && <input type="hidden" name="search" value={search} />}
              {category && <input type="hidden" name="category" value={category} />}
              {academy && <input type="hidden" name="academy" value={academy} />}
              <input type="hidden" name="sort" value={sort} />
              {view !== 'grid' && <input type="hidden" name="view" value={view} />}

              <fieldset>
                <legend className="text-sm font-bold text-ink-primary">Course Type</legend>
                <div className="mt-3 space-y-2">
                  {[
                    { value: 'all', label: 'All Courses' },
                    { value: 'free', label: 'Free Courses' },
                    { value: 'paid', label: 'Paid Courses' },
                  ].map((option) => (
                    <label key={option.value} className="flex cursor-pointer items-center gap-2.5 text-sm text-ink-secondary">
                      <input
                        type="radio"
                        name="price"
                        value={option.value}
                        defaultChecked={price === option.value || (option.value === 'all' && !['free', 'paid'].includes(price))}
                        className="h-4 w-4 accent-violet-accent"
                      />
                      {option.label}
                    </label>
                  ))}
                </div>
              </fieldset>

              <button
                type="submit"
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full bg-ember-gradient px-6 py-3 text-sm font-bold text-surface-base"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="currentColor">
                  <path d="M3 5h18l-7 8v6l-4 2v-8Z" />
                </svg>
                Apply Filters
              </button>
              {hasFilters && (
                <Link href="/courses" className="mt-3 block text-center text-xs text-ink-muted hover:text-ink-primary">
                  Clear all filters
                </Link>
              )}
            </form>
            </div>
          </FilterDisclosure>
        </aside>

        {/* Results */}
        <section aria-labelledby="course-results">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm text-ink-secondary">
                Showing <span className="font-semibold text-ink-primary">{items.length}</span>
                {courses.result.nextCursor ? ' of the first page of ' : ' '}
                {items.length === 1 ? 'course' : 'courses'}
                {search ? ` for “${search}”` : ''}
                {academy ? ` in ${currentAcademy?.name ?? academy}` : ''}
                {category ? ` in ${currentCategory?.name ?? category}` : ''}
              </p>
              {academy && (
                <p className="mt-1 text-xs text-ink-muted">
                  Academy filter is on.{' '}
                  {currentAcademy && (
                    <Link href={`/academies/${currentAcademy.slug}`} className="text-violet-accent hover:underline">
                      View {currentAcademy.name}
                    </Link>
                  )}
                  {currentAcademy && ' · '}
                  <Link
                    href={buildHref(current, { academy: undefined, cursor: undefined })}
                    className="text-violet-accent hover:underline"
                  >
                    Clear academy filter
                  </Link>
                </p>
              )}
              {invalidAcademy && (
                <p role="alert" className="mt-1 text-xs text-ink-secondary">
                  That academy filter is not valid.{' '}
                  <Link href="/courses" className="text-violet-accent hover:underline">
                    Clear all filters
                  </Link>
                </p>
              )}
            </div>

            <div className="flex items-center gap-3">
              <label htmlFor="courses-sort" className="hidden text-sm text-ink-secondary sm:block">
                Sort by:
              </label>
              <CatalogueSort value={sort} params={keep} />

              <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-surface-raised/70 p-1">
                <Link
                  href={buildHref(current, { view: undefined, cursor: undefined })}
                  aria-label="Grid view"
                  aria-current={view === 'grid' ? 'true' : undefined}
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-lg ${
                    view === 'grid' ? 'bg-violet-accent/25 text-violet-accent' : 'text-ink-muted hover:text-ink-primary'
                  }`}
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="currentColor">
                    <rect x="3" y="3" width="8" height="8" rx="1.5" />
                    <rect x="13" y="3" width="8" height="8" rx="1.5" />
                    <rect x="3" y="13" width="8" height="8" rx="1.5" />
                    <rect x="13" y="13" width="8" height="8" rx="1.5" />
                  </svg>
                </Link>
                <Link
                  href={buildHref(current, { view: 'list', cursor: undefined })}
                  aria-label="List view"
                  aria-current={view === 'list' ? 'true' : undefined}
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-lg ${
                    view === 'list' ? 'bg-violet-accent/25 text-violet-accent' : 'text-ink-muted hover:text-ink-primary'
                  }`}
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" d="M4 6h16M4 12h16M4 18h16" />
                  </svg>
                </Link>
              </div>
            </div>
          </div>

          <h2 id="course-results" className="sr-only">
            Course results
          </h2>

          {items.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-white/10 bg-surface-raised p-10 text-center">
              <p className="text-lg font-semibold">No courses found</p>
              <p className="mt-2 text-sm text-ink-secondary">
                {hasFilters ? 'Try removing a filter or searching for something else.' : 'Courses appear here once they are published.'}
              </p>
              {hasFilters && (
                <Link className="btn-ghost mt-5" href="/courses">
                  Clear filters
                </Link>
              )}
            </div>
          ) : (
            <ul
              className={
                view === 'list'
                  ? 'mt-6 space-y-4'
                  : 'mt-6 grid gap-5 min-[480px]:grid-cols-2 xl:grid-cols-3'
              }
            >
              {items.map((course) => (
                <li key={course.id}>
                  <CourseCard course={course} layout={view} />
                </li>
              ))}
            </ul>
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
        </section>
      </div>
    </main>
  );
}
