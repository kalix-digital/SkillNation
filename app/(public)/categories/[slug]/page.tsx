import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CatalogueSort } from '@/components/catalogue/catalogue-sort';
import { CategoryIcon, categoryTileClass } from '@/components/catalogue/category-icon';
import { CourseCard } from '@/components/catalogue/course-card';
import { getSiteUrl } from '@/lib/site-url';
import { academiesEnabled } from '@/lib/settings';
import {
  listCategorySummaries,
  listCourses,
  type CourseLevel,
  type CourseSummary,
} from '@/modules/catalogue';

/**
 * One course category (Product Owner's mock, 13 December 2026).
 *
 * The hero counts and the level tabs carry real catalogue numbers: the course count is the
 * published, approved count from `listCategorySummaries`, and the level counts come from the same
 * read as the cards. The mock's "1.2M+ students" and "4.8/5 category rating" are not drawn, because
 * there are no enrolments or reviews to count yet, and subcategories do not exist in the taxonomy,
 * so the sidebar lists the other real categories instead.
 */
export const dynamic = 'force-dynamic';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const LEVELS = [
  { value: 'all', label: 'All Courses' },
  { value: 'beginner', label: 'Beginner' },
  { value: 'intermediate', label: 'Intermediate' },
  { value: 'advanced', label: 'Advanced' },
] as const;

const SORTS = ['popular', 'newest', 'price_asc', 'price_desc'] as const;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

async function read<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    console.error(
      '[catalogue] category page read failed:',
      error instanceof Error ? error.message : 'unknown error',
    );
    throw error;
  }
}

function buildHref(
  slug: string,
  base: Record<string, string | undefined>,
  overrides: Record<string, string | undefined>,
) {
  const merged = { ...base, ...overrides };
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(merged)) {
    if (value) params.set(key, value);
  }
  const query = params.toString();
  return query ? `/categories/${slug}?${query}` : `/categories/${slug}`;
}

function ArrowIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
    </svg>
  );
}

function StatIcon({ name }: { name: 'book' | 'layers' }) {
  const common = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, 'aria-hidden': true } as const;
  if (name === 'layers') {
    return (
      <svg {...common} className="h-6 w-6">
        <path strokeLinecap="round" strokeLinejoin="round" d="m12 3 9 5-9 5-9-5Z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="m3 13 9 5 9-5" />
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

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const categories = await listCategorySummaries().catch(() => []);
  const category = categories.find((item) => item.slug === slug);
  if (!category) return { title: 'Category not found' };

  const description =
    category.description ??
    `Browse every published ednori course in ${category.name} and find the one that fits your goal.`;
  const url = `${getSiteUrl()}/categories/${category.slug}`;

  return {
    title: `${category.name} courses`,
    description,
    alternates: { canonical: url },
    openGraph: {
      title: `${category.name} courses · ednori`,
      description,
      url,
      type: 'website',
    },
  };
}

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: SearchParams;
}) {
  const { slug } = await params;
  const query = await searchParams;
  const levelParam = first(query.level) ?? 'all';
  const level = (LEVELS.some((item) => item.value === levelParam) ? levelParam : 'all') as
    | 'all'
    | CourseLevel;
  const sortParam = first(query.sort) ?? 'popular';
  const sort = (SORTS.includes(sortParam as (typeof SORTS)[number]) ? sortParam : 'popular') as string;

  const categories = await read(listCategorySummaries);
  const category = categories.find((item) => item.slug === slug);
  if (!category) notFound();

  const courses = await read(() => listCourses({ category: slug, sort, limit: '50' }));
  const items: CourseSummary[] = courses.result.items;

  const levelCounts: Record<string, number> = { all: items.length, beginner: 0, intermediate: 0, advanced: 0 };
  for (const course of items) levelCounts[course.level] = (levelCounts[course.level] ?? 0) + 1;

  const shown = level === 'all' ? items : items.filter((course) => course.level === level);
  const hubOpen = await academiesEnabled();
  // SN-FS-ACA-001 F08: sibling active categories in the same academy come first in the sidebar.
  const siblingCategories = category.academy
    ? categories.filter((item) => item.academy?.id === category.academy?.id && item.slug !== slug)
    : [];
  const otherCategories = categories
    .filter((item) => item.slug !== slug && !siblingCategories.some((sibling) => sibling.id === item.id))
    .slice(0, 6);
  const levelsWithCourses = LEVELS.filter((item) => item.value !== 'all' && (levelCounts[item.value] ?? 0) > 0).length;
  const current = { level: level === 'all' ? undefined : level, sort };
  const summary = `Showing ${shown.length} ${shown.length === 1 ? 'course' : 'courses'}${
    level !== 'all' ? ` at ${level} level` : ''
  }${items.length >= 50 ? ' — the first 50 in this category.' : '.'}`;
  const headlineRest = category.name.split(' ').slice(1).join(' ');

  return (
    <main>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-white/5 bg-[radial-gradient(120%_120%_at_85%_0%,rgba(124,58,237,0.22)_0%,rgba(10,10,15,0)_55%)]">
        <div className="relative mx-auto grid max-w-page items-center gap-8 px-5 pb-8 pt-8 sm:px-8 lg:grid-cols-[1.15fr_1fr] lg:gap-6 lg:pb-10">
          <div className="relative z-10">
            <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-sm text-ink-secondary">
              <Link href="/" className="hover:text-ink-primary">
                Home
              </Link>
              <span aria-hidden="true" className="text-ink-muted">
                ›
              </span>
              <Link href="/categories" className="hover:text-ink-primary">
                All Categories
              </Link>
              <span aria-hidden="true" className="text-ink-muted">
                ›
              </span>
              {category.academy && hubOpen && (
                <>
                  <Link href={`/academies/${category.academy.slug}`} className="hover:text-ink-primary">
                    {category.academy.name}
                  </Link>
                  <span aria-hidden="true" className="text-ink-muted">
                    ›
                  </span>
                </>
              )}
              <span className="text-ink-primary">{category.name}</span>
            </nav>

            <div className="mt-5 flex items-start gap-5">
              <span
                className={`inline-flex h-20 w-20 shrink-0 items-center justify-center rounded-3xl text-white shadow-xl shadow-black/30 sm:h-24 sm:w-24 ${categoryTileClass(category.slug)}`}
              >
                <CategoryIcon slug={category.slug} className="h-10 w-10 sm:h-12 sm:w-12" />
              </span>
              <div className="min-w-0">
                {category.academy && hubOpen ? (
                  <Link
                    href={`/academies/${category.academy.slug}`}
                    className="inline-flex rounded-full bg-violet-accent/20 px-3 py-1 text-xs font-bold uppercase tracking-wide text-violet-accent hover:bg-violet-accent/30"
                  >
                    {category.academy.name}
                  </Link>
                ) : (
                  <span className="inline-flex rounded-full bg-violet-accent/20 px-3 py-1 text-xs font-bold uppercase tracking-wide text-violet-accent">
                    Course category
                  </span>
                )}
                <h1 className="mt-2 text-[2.2rem] font-extrabold leading-[1.04] tracking-[-0.03em] sm:text-5xl lg:text-[3.4rem]">
                  {headlineRest ? (
                    <>
                      {category.name.split(' ')[0]}{' '}
                      <span className="bg-headline-accent bg-clip-text text-transparent">{headlineRest}</span>
                    </>
                  ) : (
                    <span className="bg-headline-accent bg-clip-text text-transparent">{category.name}</span>
                  )}
                </h1>
              </div>
            </div>

            <p className="mt-4 max-w-lg text-base leading-relaxed text-ink-secondary sm:text-lg">
              {category.description ??
                `Every published ${category.name} course on ednori, with its lessons, price and instructor.`}
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-5">
              <dl className="flex flex-wrap items-center gap-x-5 gap-y-3">
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-tile-violet text-white">
                    <StatIcon name="book" />
                  </span>
                  <div>
                    <dt className="sr-only">Courses</dt>
                    <dd>
                      <span className="block text-xl font-extrabold leading-none tracking-tight text-ink-primary">
                        {category.courseCount}
                      </span>
                      <span className="mt-1 block text-xs text-ink-secondary">
                        {category.courseCount === 1 ? 'Course' : 'Courses'}
                      </span>
                    </dd>
                  </div>
                </div>
                <div className="flex items-center gap-3 border-l border-white/10 pl-5">
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-tile-orange text-white">
                    <StatIcon name="layers" />
                  </span>
                  <div>
                    <dt className="sr-only">Course levels</dt>
                    <dd>
                      <span className="block text-xl font-extrabold leading-none tracking-tight text-ink-primary">
                        {levelsWithCourses}
                      </span>
                      <span className="mt-1 block text-xs text-ink-secondary">
                        {levelsWithCourses === 1 ? 'Level' : 'Levels'}
                      </span>
                    </dd>
                  </div>
                </div>
              </dl>

              <a
                href="#courses"
                className="inline-flex items-center gap-2 rounded-full bg-ember-gradient px-6 py-3 text-sm font-bold text-surface-base shadow-lg shadow-black/20 transition-transform hover:-translate-y-0.5"
              >
                Explore Courses
                <ArrowIcon />
              </a>
            </div>
          </div>

          {/* Hero image: shown on tablet and desktop, hidden on phones. */}
          <div className="relative hidden md:block">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-1/2 h-[85%] w-[85%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(124,58,237,0.45)_0%,rgba(10,10,15,0)_70%)]"
            />
            <Image
              src="/images/category-hero.png"
              alt=""
              width={1044}
              height={700}
              priority
              sizes="(min-width: 1024px) 42vw, 92vw"
              className="relative h-auto w-full"
              style={{
                maskImage: 'linear-gradient(to bottom, #000 90%, transparent 100%)',
                WebkitMaskImage: 'linear-gradient(to bottom, #000 90%, transparent 100%)',
              }}
            />
          </div>
        </div>
      </section>

      <div className="mx-auto grid max-w-page gap-8 px-5 py-8 sm:px-8 lg:grid-cols-[1fr_19rem]">
        {/* Courses */}
        <section id="courses" aria-labelledby="category-courses" className="scroll-mt-20">
          <h2 id="category-courses" className="sr-only">
            {category.name} courses
          </h2>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <ul className="-mx-1 flex flex-wrap items-center gap-1 overflow-x-auto">
              {LEVELS.map((option) => {
                const active = level === option.value;
                return (
                  <li key={option.value}>
                    <Link
                      href={buildHref(category.slug, current, {
                        level: option.value === 'all' ? undefined : option.value,
                      })}
                      aria-current={active ? 'page' : undefined}
                      className={`inline-flex whitespace-nowrap rounded-full px-4 py-2 text-sm transition-colors ${
                        active
                          ? 'bg-violet-accent font-semibold text-white'
                          : 'text-ink-secondary hover:bg-surface-overlay hover:text-ink-primary'
                      }`}
                    >
                      {option.label} ({levelCounts[option.value] ?? 0})
                    </Link>
                  </li>
                );
              })}
            </ul>

            <div className="flex items-center gap-3">
              <label htmlFor="category-sort" className="hidden text-sm text-ink-secondary sm:block">
                Sort by:
              </label>
              <CatalogueSort value={sort} params={current} action={`/categories/${category.slug}`} />
            </div>
          </div>

          <p className="mt-4 text-sm text-ink-secondary">{summary}</p>

          {shown.length === 0 ? (
            <div className="mt-5 rounded-2xl border border-white/10 bg-surface-raised p-10 text-center">
              <p className="text-lg font-semibold">
                {items.length === 0 ? 'No courses in this category yet' : `No ${level} courses yet`}
              </p>
              <p className="mt-2 text-sm text-ink-secondary">
                {items.length === 0
                  ? 'Courses appear here once they are published and approved.'
                  : 'Try another level, or see every course in this category.'}
              </p>
              <Link className="btn-ghost mt-5" href={items.length === 0 ? '/courses' : buildHref(category.slug, {}, {})}>
                {items.length === 0 ? 'Browse all courses' : 'See all courses'}
              </Link>
            </div>
          ) : (
            <ul className="mt-5 grid gap-5 min-[480px]:grid-cols-2">
              {shown.map((course) => (
                <li key={course.id}>
                  <CourseCard course={course} />
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Sidebar */}
        <aside aria-labelledby="category-sidebar" className="space-y-5 lg:sticky lg:top-6 lg:self-start">
          <h2 id="category-sidebar" className="sr-only">
            More categories and teaching on ednori
          </h2>

          {category.academy && hubOpen && siblingCategories.length > 0 && (
            <div className="rounded-2xl border border-white/10 bg-surface-raised/70 p-5">
              <h3 className="flex items-center gap-2 text-base font-bold text-ink-primary">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-tile-violet text-white">
                  <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 9.5 12 5l9 4.5-9 4.5-9-4.5Z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6.5 11.3v4.2c0 1.4 2.5 2.8 5.5 2.8s5.5-1.4 5.5-2.8v-4.2" />
                  </svg>
                </span>
                More in {category.academy.name}
              </h3>
              <ul className="mt-3 divide-y divide-white/5">
                {siblingCategories.map((item) => (
                  <li key={item.id}>
                    <Link
                      href={`/categories/${item.slug}`}
                      className="flex items-center gap-3 py-2.5 text-sm text-ink-secondary transition-colors hover:text-ink-primary"
                    >
                      <span
                        className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white ${categoryTileClass(item.slug)}`}
                      >
                        <CategoryIcon slug={item.slug} className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1 truncate">{item.name}</span>
                      <span className="text-xs text-ink-muted">{item.courseCount}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              <Link
                href={`/academies/${category.academy.slug}`}
                className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-violet-accent hover:underline"
              >
                Visit {category.academy.name}
                <ArrowIcon className="h-3.5 w-3.5" />
              </Link>
            </div>
          )}

          <div className="rounded-2xl border border-white/10 bg-surface-raised/70 p-5">
            <h3 className="flex items-center gap-2 text-base font-bold text-ink-primary">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-tile-orange text-white">
                <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="m12 3 9 5-9 5-9-5Z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="m3 13 9 5 9-5" />
                </svg>
              </span>
              Other categories
            </h3>

            {otherCategories.length === 0 ? (
              <p className="mt-3 text-sm text-ink-muted">
                {siblingCategories.length > 0
                  ? 'No other categories outside this academy yet.'
                  : 'This is the only category so far.'}
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-white/5">
                {otherCategories.map((item) => (
                  <li key={item.id}>
                    <Link
                      href={`/categories/${item.slug}`}
                      className="flex items-center gap-3 py-2.5 text-sm text-ink-secondary transition-colors hover:text-ink-primary"
                    >
                      <span
                        className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white ${categoryTileClass(item.slug)}`}
                      >
                        <CategoryIcon slug={item.slug} className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1 truncate">{item.name}</span>
                      <span className="text-xs text-ink-muted">{item.courseCount}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}

            <Link
              href="/categories"
              className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-violet-accent hover:underline"
            >
              All categories
              <ArrowIcon className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="relative overflow-hidden rounded-2xl bg-newsletter p-5">
            <div aria-hidden="true" className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-white/15" />
            <h3 className="relative text-lg font-extrabold leading-tight text-white">
              Become an
              <br />
              Instructor
            </h3>
            <p className="relative mt-2 text-sm leading-relaxed text-white/85">
              Share your knowledge and teach in {category.name}.
            </p>
            <Link
              href="/teach"
              className="relative mt-4 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-bold text-surface-base transition-transform hover:-translate-y-0.5"
            >
              Apply Now
              <ArrowIcon />
            </Link>
          </div>
        </aside>
      </div>

      {/* Closing band */}
      <section aria-labelledby="category-journey" className="mx-auto max-w-page px-5 pb-10 sm:px-8">
        <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-[radial-gradient(120%_120%_at_0%_0%,rgba(124,58,237,0.45)_0%,rgba(17,17,24,1)_55%)] p-6 sm:p-8">
          <div className="relative flex flex-wrap items-center justify-between gap-5">
            <div>
              <h2 id="category-journey" className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                Start Your <span className="bg-headline-accent bg-clip-text text-transparent">Learning Journey</span> Today!
              </h2>
              <p className="mt-2 text-sm text-white/80">
                Browse every ednori course and pick the skill you want next.
              </p>
            </div>
            <Link
              href="/courses"
              className="inline-flex items-center gap-2 rounded-full bg-ember-gradient px-6 py-3 text-sm font-bold text-surface-base shadow-lg shadow-black/20 transition-transform hover:-translate-y-0.5"
            >
              Browse All Courses
              <ArrowIcon />
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
