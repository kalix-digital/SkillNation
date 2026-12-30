import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { CategoryIcon, categoryTileClass } from '@/components/catalogue/category-icon';
import { CategorySort } from '@/components/catalogue/category-sort';
import { getSiteUrl } from '@/lib/site-url';
import { listCategorySummaries, type CategorySummary } from '@/modules/catalogue';

/**
 * Course categories (Product Owner's mock, 12 December 2026).
 *
 * Each tile is a real category from the catalogue with the number of published, approved courses
 * the category holds. The search field filters the tiles by name; the sort and the grid/list toggle
 * live in the URL, like the course list.
 */
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Course categories',
  description:
    'Explore every ednori course category and find the course that fits your goal.',
  alternates: { canonical: `${getSiteUrl()}/categories` },
  openGraph: {
    title: 'Course categories · ednori',
    description: 'Explore every ednori course category and find the course that fits your goal.',
    url: `${getSiteUrl()}/categories`,
    type: 'website',
  },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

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
  return query ? `/categories?${query}` : '/categories';
}

async function read<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    console.error('[catalogue] category read failed:', error instanceof Error ? error.message : 'unknown error');
    throw error;
  }
}

function courseCountLabel(count: number): string {
  return `${count} ${count === 1 ? 'Course' : 'Courses'}`;
}

function ArrowIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
    </svg>
  );
}

function FeatureIcon({ name }: { name: 'book' | 'shield' | 'headset' }) {
  const common = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, 'aria-hidden': true } as const;
  if (name === 'shield') {
    return (
      <svg {...common} className="h-6 w-6">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 3 5 6v6c0 4.2 3 7.6 7 9 4-1.4 7-4.8 7-9V6Z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="m9 12 2 2 4-4" />
      </svg>
    );
  }
  if (name === 'headset') {
    return (
      <svg {...common} className="h-6 w-6">
        <path strokeLinecap="round" strokeLinejoin="round" d="M4 14v-2a8 8 0 0 1 16 0v2" />
        <rect x="3" y="13" width="4" height="6" rx="2" />
        <rect x="17" y="13" width="4" height="6" rx="2" />
      </svg>
    );
  }
  return (
    <svg {...common} className="h-6 w-6">
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v18H6.5A2.5 2.5 0 0 0 4 23Z" />
      <path strokeLinecap="round" d="M4 5.5v15" />
    </svg>
  );
}

export default async function CategoriesPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const search = first(params.search)?.trim() ?? '';
  const sort = first(params.sort) === 'name' ? 'name' : 'popular';
  const view = first(params.view) === 'list' ? 'list' : 'grid';

  const all = await read(listCategorySummaries);

  const needle = search.toLowerCase();
  const categories = all
    .filter((category) => !needle || category.name.toLowerCase().includes(needle))
    .sort((a, b) =>
      sort === 'name' ? a.name.localeCompare(b.name) : b.courseCount - a.courseCount || a.name.localeCompare(b.name),
    );

  const current = { search, sort, view };
  const cardClass =
    'group flex h-full items-center gap-4 rounded-2xl border border-white/10 bg-surface-raised/70 p-4 transition-transform duration-200 hover:-translate-y-0.5 hover:border-white/25';

  return (
    <main>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-white/5 bg-[radial-gradient(120%_120%_at_85%_0%,rgba(124,58,237,0.22)_0%,rgba(10,10,15,0)_55%)]">
        <div className="relative mx-auto grid max-w-page items-center gap-8 px-5 pb-10 pt-8 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:gap-6 lg:pb-12">
          <div className="relative z-10">
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm text-ink-secondary">
              <Link href="/" className="hover:text-ink-primary">
                Home
              </Link>
              <span aria-hidden="true" className="text-ink-muted">
                ›
              </span>
              <span className="text-ink-primary">Course Categories</span>
            </nav>

            <h1 className="mt-4 text-[2.5rem] font-extrabold leading-[1.03] tracking-[-0.03em] sm:text-6xl lg:text-[4rem]">
              Course{' '}
              <span className="bg-headline-accent bg-clip-text text-transparent">Categories</span>
            </h1>
            <p className="mt-4 max-w-lg text-base leading-relaxed text-ink-secondary sm:text-lg">
              Explore our wide range of course categories and find the perfect course to achieve your
              goals.
            </p>

            <form
              role="search"
              action="/categories"
              method="get"
              className="mt-7 flex items-center gap-2 rounded-full border border-white/10 bg-surface-overlay/90 p-1.5 pl-5 sm:max-w-xl"
            >
              <label htmlFor="categories-search" className="sr-only">
                Search for categories
              </label>
              <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-ink-muted" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="7" />
                <path strokeLinecap="round" d="m20 20-3.5-3.5" />
              </svg>
              <input
                id="categories-search"
                type="search"
                name="search"
                defaultValue={search}
                placeholder="Search for categories..."
                className="min-w-0 flex-1 bg-transparent py-2 text-sm text-ink-primary placeholder:text-ink-muted focus:outline-none"
              />
              {sort !== 'popular' && <input type="hidden" name="sort" value={sort} />}
              {view !== 'grid' && <input type="hidden" name="view" value={view} />}
              <button
                type="submit"
                className="shrink-0 rounded-full bg-ember-gradient px-6 py-2.5 text-sm font-bold text-surface-base"
              >
                Search
              </button>
            </form>
          </div>

          {/* Hero image: shown on tablet and desktop, hidden on phones. */}
          <div className="relative hidden md:block">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-1/2 h-[80%] w-[80%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(255,122,24,0.42)_0%,rgba(10,10,15,0)_70%)]"
            />
            <p
              aria-hidden="true"
              className="relative z-10 mb-1 -rotate-6 text-right font-script text-[1.5rem] font-bold leading-[0.95] text-ink-primary drop-shadow-[0_2px_10px_rgba(10,10,15,0.8)] sm:absolute sm:right-10 sm:top-4 sm:mb-0 sm:text-[1.8rem] lg:text-[2.1rem]"
            >
              Learn
              <br />
              Without
              <br />
              <span className="bg-headline-accent bg-clip-text text-transparent">Limits</span>
            </p>
            <Image
              src="/images/categories-hero.png"
              alt="A learner in headphones pointing at a laptop screen"
              width={1013}
              height={819}
              priority
              sizes="(min-width: 1024px) 44vw, 92vw"
              className="relative h-auto w-full"
              style={{
                maskImage: 'linear-gradient(to bottom, #000 88%, transparent 100%)',
                WebkitMaskImage: 'linear-gradient(to bottom, #000 88%, transparent 100%)',
              }}
            />
          </div>
        </div>
      </section>

      {/* Browse */}
      <section aria-labelledby="browse-categories" className="mx-auto max-w-page px-5 py-9 sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 id="browse-categories" className="flex items-center gap-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
            <span aria-hidden="true" className="inline-block h-1 w-8 rounded bg-ember-from" />
            Browse Categories
          </h2>

          <div className="flex items-center gap-3">
            <label htmlFor="category-sort" className="hidden text-sm text-ink-secondary sm:block">
              Sort by:
            </label>
            <CategorySort value={sort} params={current} />

            <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-surface-raised/70 p-1">
              <Link
                href={buildHref(current, { view: undefined })}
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
                href={buildHref(current, { view: 'list' })}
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

        <h3 className="sr-only">Category results</h3>

        {categories.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-white/10 bg-surface-raised p-10 text-center">
            <p className="text-lg font-semibold">No categories found</p>
            <p className="mt-2 text-sm text-ink-secondary">
              {search ? `Nothing matches “${search}”. Try another word.` : 'Categories appear here once they are published.'}
            </p>
            {search && (
              <Link className="btn-ghost mt-5" href="/categories">
                Clear search
              </Link>
            )}
          </div>
        ) : (
          <ul
            className={
              view === 'list' ? 'mt-6 space-y-3' : 'mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4'
            }
          >
            {categories.map((category: CategorySummary) => (
              <li key={category.id}>
                <Link href={`/categories/${category.slug}`} className={cardClass}>
                  <span
                    className={`inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-white shadow-lg shadow-black/25 ${categoryTileClass(category.slug)}`}
                  >
                    <CategoryIcon slug={category.slug} className="h-7 w-7" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-base font-bold leading-snug text-ink-primary">{category.name}</span>
                    <span className="mt-0.5 block text-sm text-ink-secondary">{courseCountLabel(category.courseCount)}</span>
                  </span>
                  <span
                    aria-hidden="true"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/15 text-ink-secondary transition-colors group-hover:border-violet-accent group-hover:text-violet-accent"
                  >
                    <ArrowIcon />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Closing call to action */}
      <section aria-labelledby="join-today" className="mx-auto max-w-page px-5 pb-10 sm:px-8">
        <div className="relative overflow-hidden rounded-3xl bg-newsletter p-6 sm:p-8">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-10 bottom-0 h-52 w-52 rounded-full bg-[radial-gradient(circle,rgba(10,10,15,0.35)_0%,rgba(10,10,15,0)_70%)]"
          />
          <div className="relative grid items-center gap-6 lg:grid-cols-[9rem_1.3fr_auto_1fr]">
            <Image
              src="/images/join-books.png"
              alt=""
              width={833}
              height={563}
              sizes="9rem"
              className="h-24 w-auto justify-self-start lg:h-28"
            />

            <div>
              <p className="text-sm font-semibold text-surface-base/80">Ready to start learning?</p>
              <h2 id="join-today" className="mt-1 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                Join ednori Today!
              </h2>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-white/85">
                Access practical courses, learn from industry experts, and achieve your goals.
              </p>
            </div>

            <Link
              href="/register"
              className="inline-flex items-center justify-center gap-2 justify-self-start rounded-full bg-ember-gradient px-6 py-3 text-sm font-bold text-surface-base shadow-lg shadow-black/20 transition-transform hover:-translate-y-0.5"
            >
              Create Free Account
              <ArrowIcon />
            </Link>

            <ul className="grid grid-cols-3 gap-3 border-white/25 lg:border-l lg:pl-6">
              {[
                { icon: 'book' as const, label: 'Free to join' },
                { icon: 'shield' as const, label: 'Reviewed courses' },
                { icon: 'headset' as const, label: 'Contact support' },
              ].map((feature) => (
                <li key={feature.label} className="text-center text-white">
                  <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-white/15">
                    <FeatureIcon name={feature.icon} />
                  </span>
                  <span className="mt-2 block text-xs font-semibold leading-snug">{feature.label}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </main>
  );
}
