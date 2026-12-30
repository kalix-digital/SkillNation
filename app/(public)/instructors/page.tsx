import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { DirectorySort } from '@/components/catalogue/directory-sort';
import { FilterDisclosure } from '@/components/catalogue/filter-disclosure';
import { getSiteUrl } from '@/lib/site-url';
import { listPublicInstructors, type InstructorSummary } from '@/modules/instructor';

/**
 * Instructor directory (Product Owner's mock, 13 December 2026).
 *
 * The mock shows a category filter, an experience-level filter, a rating filter, star ratings,
 * student counts in the hundred thousands and a Follow button. The catalogue has none of those:
 * no reviews, no follow feature, and instructors carry expertise tags instead of categories. So the
 * filter panel lists the real expertise tags with their real counts, the cards show the real course
 * and learner counts from the public profile projection, and the button opens the profile.
 */
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Instructors',
  description:
    'Meet the ednori instructors. Filter by expertise and open a profile to see the courses they teach.',
  alternates: { canonical: `${getSiteUrl()}/instructors` },
  openGraph: {
    title: 'Instructors · ednori',
    description:
      'Meet the ednori instructors. Filter by expertise and open a profile to see the courses they teach.',
    url: `${getSiteUrl()}/instructors`,
    type: 'website',
  },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function list(value: string | string[] | undefined): string[] {
  if (!value) return [];
  return (Array.isArray(value) ? value : [value]).filter(Boolean);
}

function buildHref(base: Record<string, string | undefined>, overrides: Record<string, string | undefined>) {
  const merged = { ...base, ...overrides };
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(merged)) {
    if (value) params.set(key, value);
  }
  const query = params.toString();
  return query ? `/instructors?${query}` : '/instructors';
}

function initials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

function ArrowIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
    </svg>
  );
}

function VerifiedBadge() {
  return (
    <span
      title="Approved instructor"
      className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-violet-accent text-white"
    >
      <svg viewBox="0 0 24 24" className="h-2.5 w-2.5" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="4">
        <path strokeLinecap="round" strokeLinejoin="round" d="m5 13 4 4L19 7" />
      </svg>
      <span className="sr-only">Approved instructor</span>
    </span>
  );
}

function stat(count: number, label: string) {
  return (
    <span className="flex items-center gap-1.5">
      <span className="font-bold text-ink-primary">{count}</span>
      <span className="text-ink-muted">{label}</span>
    </span>
  );
}

function InstructorCard({ instructor, layout }: { instructor: InstructorSummary; layout: 'grid' | 'list' }) {
  return (
    <article
      className={`group flex h-full rounded-2xl border border-white/10 bg-surface-raised/80 p-4 transition-transform duration-200 hover:-translate-y-0.5 hover:border-white/25 ${
        layout === 'list' ? 'flex-col gap-3 sm:flex-row sm:items-center' : 'flex-col'
      }`}
    >
      <span
        aria-hidden="true"
        className="inline-flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-tile-violet text-xl font-extrabold text-white shadow-lg shadow-black/25"
      >
        {initials(instructor.displayName)}
      </span>

      <div className="min-w-0 flex-1">
        <h2 className="mt-3 flex items-center gap-1.5 text-base font-bold leading-snug text-ink-primary sm:mt-0">
          <Link href={`/instructors/${instructor.slug}`} className="hover:underline">
            {instructor.displayName}
          </Link>
          <VerifiedBadge />
        </h2>
        {instructor.headline && (
          <p className="mt-1 line-clamp-2 text-sm text-ink-secondary">{instructor.headline}</p>
        )}

        {instructor.expertise.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {instructor.expertise.slice(0, 3).map((area) => (
              <li key={area} className="rounded-full bg-violet-accent/15 px-2.5 py-0.5 text-[11px] text-violet-accent">
                {area}
              </li>
            ))}
          </ul>
        )}

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-white/5 pt-3 text-xs">
          <div className="flex items-center gap-3">
            {stat(instructor.learnerCount, instructor.learnerCount === 1 ? 'learner' : 'learners')}
            {stat(instructor.courseCount, instructor.courseCount === 1 ? 'course' : 'courses')}
          </div>
          <Link
            href={`/instructors/${instructor.slug}`}
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-violet-accent px-3 py-1.5 text-[11px] font-bold text-white transition-colors hover:bg-violet-accent/85"
          >
            View profile
            <ArrowIcon className="h-3 w-3" />
          </Link>
        </div>
      </div>
    </article>
  );
}

export default async function InstructorsPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const search = first(params.search)?.trim() ?? '';
  const sortParam = first(params.sort) === 'name' ? 'name' : 'popular';
  const view = first(params.view) === 'list' ? 'list' : 'grid';

  let all: InstructorSummary[];
  try {
    all = await listPublicInstructors();
  } catch (error) {
    console.error('[instructor] directory read failed:', error instanceof Error ? error.message : 'unknown error');
    throw error;
  }

  // Real expertise tags and their real counts, so the panel never shows an invented number.
  const topicCounts = new Map<string, number>();
  for (const instructor of all) {
    for (const area of instructor.expertise) topicCounts.set(area, (topicCounts.get(area) ?? 0) + 1);
  }
  const topics = [...topicCounts.keys()].sort((a, b) => a.localeCompare(b));
  const selected = list(params.topic).filter((topic) => topics.includes(topic));

  const needle = search.toLowerCase();
  const shown = all
    .filter((instructor) => {
      const haystack = [instructor.displayName, instructor.headline ?? '', ...instructor.expertise]
        .join(' ')
        .toLowerCase();
      if (needle && !haystack.includes(needle)) return false;
      if (selected.length === 0) return true;
      return selected.some((topic) => instructor.expertise.includes(topic));
    })
    .sort((a, b) =>
      sortParam === 'name' ? a.displayName.localeCompare(b.displayName) : b.courseCount - a.courseCount || a.displayName.localeCompare(b.displayName),
    );

  const current = {
    search: search || undefined,
    sort: sortParam,
    view: view === 'list' ? 'list' : undefined,
    topic: selected[0],
  };
  const hasFilters = Boolean(search || selected.length > 0);

  return (
    <main>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-white/5 bg-[radial-gradient(120%_120%_at_85%_0%,rgba(124,58,237,0.22)_0%,rgba(10,10,15,0)_55%)]">
        <div className="relative mx-auto grid max-w-page items-center gap-8 px-5 pb-10 pt-8 sm:px-8 lg:grid-cols-[1.1fr_1fr] lg:gap-6 lg:pb-12">
          <div className="relative z-10">
            <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-sm text-ink-secondary">
              <Link href="/" className="hover:text-ink-primary">
                Home
              </Link>
              <span aria-hidden="true" className="text-ink-muted">
                ›
              </span>
              <span className="text-ink-primary">Instructors</span>
            </nav>

            <span className="mt-4 inline-flex rounded-full bg-violet-accent/20 px-3 py-1 text-xs font-bold uppercase tracking-wide text-violet-accent">
              Our Experts
            </span>
            <h1 className="mt-3 text-[2.5rem] font-extrabold leading-[1.03] tracking-[-0.03em] sm:text-6xl lg:text-[3.9rem]">
              Instructor{' '}
              <span className="bg-headline-accent bg-clip-text text-transparent">Directory</span>
            </h1>
            <p className="mt-4 max-w-lg text-base leading-relaxed text-ink-secondary sm:text-lg">
              Learn from industry experts, experienced professionals and passionate educators from
              around the world.
            </p>

            <form
              role="search"
              action="/instructors"
              method="get"
              className="mt-7 flex items-center gap-2 rounded-full border border-white/10 bg-surface-overlay/90 p-1.5 pl-5 sm:max-w-xl"
            >
              <label htmlFor="instructors-search" className="sr-only">
                Search for instructors
              </label>
              <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-ink-muted" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="7" />
                <path strokeLinecap="round" d="m20 20-3.5-3.5" />
              </svg>
              <input
                id="instructors-search"
                type="search"
                name="search"
                defaultValue={search}
                placeholder="Search for instructors..."
                className="min-w-0 flex-1 bg-transparent py-2 text-sm text-ink-primary placeholder:text-ink-muted focus:outline-none"
              />
              {sortParam !== 'popular' && <input type="hidden" name="sort" value={sortParam} />}
              {view === 'list' && <input type="hidden" name="view" value="list" />}
              {selected.map((topic) => (
                <input key={topic} type="hidden" name="topic" value={topic} />
              ))}
              <button type="submit" className="shrink-0 rounded-full bg-ember-gradient px-6 py-2.5 text-sm font-bold text-surface-base">
                Search
              </button>
            </form>
          </div>

          {/* Hero image: shown on tablet and desktop, hidden on phones. */}
          <div className="relative hidden md:block">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-1/2 h-[85%] w-[85%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(255,122,24,0.42)_0%,rgba(10,10,15,0)_70%)]"
            />
            <p
              aria-hidden="true"
              className="relative z-10 mb-1 -rotate-6 text-right font-script text-[1.5rem] font-bold leading-[0.95] text-ink-primary drop-shadow-[0_2px_10px_rgba(10,10,15,0.8)] sm:absolute sm:right-6 sm:top-4 sm:mb-0 sm:text-[1.8rem] lg:text-[2.1rem]"
            >
              Learn
              <br />
              from the
              <br />
              <span className="bg-headline-accent bg-clip-text text-transparent">Best!</span>
            </p>
            <Image
              src="/images/instructors-hero.png"
              alt=""
              width={624}
              height={828}
              priority
              sizes="(min-width: 1024px) 38vw, 82vw"
              className="relative mx-auto h-auto w-full max-w-sm"
              style={{
                maskImage: 'linear-gradient(to bottom, #000 90%, transparent 100%)',
                WebkitMaskImage: 'linear-gradient(to bottom, #000 90%, transparent 100%)',
              }}
            />
          </div>
        </div>
      </section>

      <div className="mx-auto grid max-w-page gap-6 px-5 py-8 sm:px-8 lg:grid-cols-[17rem_1fr] lg:gap-8">
        {/* Filters */}
        <aside aria-labelledby="filter-instructors" className="lg:sticky lg:top-6 lg:self-start">
          <FilterDisclosure title="Filter Instructors" headingId="filter-instructors">
            <div className="rounded-2xl border border-white/10 bg-surface-raised/70 p-5">
              <form action="/instructors" method="get">
                <label htmlFor="filter-search" className="text-sm font-bold text-ink-primary">
                  Search
                </label>
                <input
                  id="filter-search"
                  type="search"
                  name="search"
                  defaultValue={search}
                  placeholder="Name or expertise"
                  className="mt-2 w-full rounded-xl border border-white/10 bg-surface-overlay/70 px-3 py-2 text-sm text-ink-primary placeholder:text-ink-muted focus:outline-none"
                />
                {sortParam !== 'popular' && <input type="hidden" name="sort" value={sortParam} />}
                {view === 'list' && <input type="hidden" name="view" value="list" />}

                <fieldset className="mt-5 border-t border-white/10 pt-4">
                  <legend className="text-sm font-bold text-ink-primary">Expertise</legend>
                  {topics.length === 0 ? (
                    <p role="status" className="mt-2 text-sm text-ink-muted">
                      Expertise tags appear here once an instructor adds them.
                    </p>
                  ) : (
                    <ul className="mt-3 space-y-2">
                      {topics.map((topic) => (
                        <li key={topic}>
                          <label className="flex cursor-pointer items-center justify-between gap-2 text-sm text-ink-secondary">
                            <span className="flex items-center gap-2.5">
                              <input
                                type="checkbox"
                                name="topic"
                                value={topic}
                                defaultChecked={selected.includes(topic)}
                                className="h-4 w-4 accent-violet-accent"
                              />
                              {topic}
                            </span>
                            <span className="text-xs text-ink-muted">{topicCounts.get(topic) ?? 0}</span>
                          </label>
                        </li>
                      ))}
                    </ul>
                  )}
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
                  <Link href="/instructors" className="mt-3 block text-center text-xs text-ink-muted hover:text-ink-primary">
                    Reset filters
                  </Link>
                )}
              </form>
            </div>
          </FilterDisclosure>
        </aside>

        {/* Results */}
        <section aria-labelledby="instructor-results">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-ink-secondary">
              Showing <span className="font-semibold text-ink-primary">{shown.length}</span> of{' '}
              <span className="font-semibold text-ink-primary">{all.length}</span>{' '}
              {all.length === 1 ? 'instructor' : 'instructors'}
            </p>

            <div className="flex items-center gap-3">
              <label htmlFor="instructors-sort" className="hidden text-sm text-ink-secondary sm:block">
                Sort by:
              </label>
              <DirectorySort value={sortParam} params={current} />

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

          <h2 id="instructor-results" className="sr-only">
            Instructor results
          </h2>

          {shown.length === 0 ? (
            <div className="mt-5 rounded-2xl border border-white/10 bg-surface-raised p-10 text-center">
              <p className="text-lg font-semibold">
                {all.length === 0 ? 'No instructors yet' : 'No instructors found'}
              </p>
              <p className="mt-2 text-sm text-ink-secondary">
                {all.length === 0
                  ? 'Approved instructors appear here once an application is approved.'
                  : 'Try another word or clear the filters.'}
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-3">
                {hasFilters && (
                  <Link className="btn-ghost" href="/instructors">
                    Reset filters
                  </Link>
                )}
                <Link className="btn-primary" href="/teach">
                  Apply to teach
                </Link>
              </div>
            </div>
          ) : (
            <ul
              className={
                view === 'list' ? 'mt-5 space-y-3' : 'mt-5 grid gap-4 min-[520px]:grid-cols-2 xl:grid-cols-3'
              }
            >
              {shown.map((instructor) => (
                <li key={instructor.slug}>
                  <InstructorCard instructor={instructor} layout={view} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Closing call to action */}
      <section aria-labelledby="become-instructor" className="mx-auto max-w-page px-5 pb-10 sm:px-8">
        <div className="relative overflow-hidden rounded-3xl bg-newsletter p-6 sm:p-8">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full bg-white/10"
          />
          <div className="relative flex flex-wrap items-center justify-between gap-5">
            <div>
              <h2 id="become-instructor" className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                Become an Instructor Today!
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/85">
                Share your knowledge, teach a reviewed course and reach learners on ednori.
              </p>
            </div>
            <Link
              href="/teach"
              className="inline-flex items-center gap-2 rounded-full bg-ember-gradient px-6 py-3 text-sm font-bold text-surface-base shadow-lg shadow-black/20 transition-transform hover:-translate-y-0.5"
            >
              Apply to Teach
              <ArrowIcon />
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
