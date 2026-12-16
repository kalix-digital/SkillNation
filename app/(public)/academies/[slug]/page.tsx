import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CategoryIcon, categoryTileClass } from '@/components/catalogue/category-icon';
import { CourseCard } from '@/components/catalogue/course-card';
import { getSiteUrl } from '@/lib/site-url';
import { academiesEnabled } from '@/lib/settings';
import {
  getAcademyBySlug,
  listCourses,
  type CourseSummary,
} from '@/modules/catalogue';

/**
 * Public academy detail (P14-2, SN-FS-ACA-001 F06, F07, F12, F13).
 *
 * Shows only active categories and published courses. Counts are computed from real rows. An
 * invalid, unknown or inactive slug returns the not-found page, as does a closed hub flag.
 */
export const dynamic = 'force-dynamic';

async function read<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    console.error(
      '[catalogue] academy page read failed:',
      error instanceof Error ? error.message : 'unknown error',
    );
    throw error;
  }
}

function ArrowIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
    </svg>
  );
}

function countLabel(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  if (!(await academiesEnabled())) return { title: 'Academy not found' };
  const academy = await getAcademyBySlug(slug).catch(() => null);
  if (!academy) return { title: 'Academy not found' };

  const description =
    academy.tagline ??
    academy.description ??
    `Browse ${academy.name} categories and published courses on SkillNation.`;
  const url = `${getSiteUrl()}/academies/${academy.slug}`;

  return {
    title: `${academy.name} courses`,
    description,
    alternates: { canonical: url },
    openGraph: {
      title: `${academy.name} · SkillNation`,
      description,
      url,
      type: 'website',
    },
  };
}

export default async function AcademyPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!(await academiesEnabled())) notFound();

  const academy = await read(() => getAcademyBySlug(slug));
  if (!academy) notFound();

  const courses = await read(() => listCourses({ academy: slug, sort: 'popular', limit: '50' }));
  const items: CourseSummary[] = courses.result.items;
  const categories = academy.categories;
  const summary = `Showing ${items.length} published ${items.length === 1 ? 'course' : 'courses'}${
    items.length >= 50 ? ' — the first 50 in this academy.' : '.'
  }`;

  return (
    <main>
      <section className="relative overflow-hidden border-b border-white/5 bg-[radial-gradient(120%_120%_at_85%_0%,rgba(124,58,237,0.22)_0%,rgba(10,10,15,0)_55%)]">
        <div className="mx-auto max-w-page px-5 pb-9 pt-8 sm:px-8 lg:pb-11">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-sm text-ink-secondary">
            <Link href="/" className="hover:text-ink-primary">
              Home
            </Link>
            <span aria-hidden="true" className="text-ink-muted">
              ›
            </span>
            <Link href="/academies" className="hover:text-ink-primary">
              Academies
            </Link>
            <span aria-hidden="true" className="text-ink-muted">
              ›
            </span>
            <span className="text-ink-primary">{academy.name}</span>
          </nav>

          <span className="mt-5 inline-flex rounded-full bg-violet-accent/20 px-3 py-1 text-xs font-bold uppercase tracking-wide text-violet-accent">
            Academy
          </span>
          <h1 className="mt-3 max-w-3xl text-[2.3rem] font-extrabold leading-[1.04] tracking-[-0.03em] sm:text-5xl lg:text-[3.6rem]">
            {academy.name}
          </h1>
          {academy.tagline && (
            <p className="mt-3 max-w-xl text-base font-medium text-ink-secondary sm:text-lg">
              {academy.tagline}
            </p>
          )}
          {academy.description && (
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-secondary sm:text-base">
              {academy.description}
            </p>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-5">
            <dl className="flex flex-wrap items-center gap-x-5 gap-y-3">
              <div>
                <dt className="text-xs uppercase tracking-wide text-ink-muted">Active categories</dt>
                <dd className="text-xl font-extrabold tracking-tight text-ink-primary">
                  {categories.length}
                </dd>
              </div>
              <div className="border-l border-white/10 pl-5">
                <dt className="text-xs uppercase tracking-wide text-ink-muted">Published courses</dt>
                <dd className="text-xl font-extrabold tracking-tight text-ink-primary">
                  {academy.courseCount}
                </dd>
              </div>
            </dl>
            <a
              href="#academy-courses"
              className="inline-flex items-center gap-2 rounded-full bg-ember-gradient px-6 py-3 text-sm font-bold text-surface-base shadow-lg shadow-black/20 transition-transform hover:-translate-y-0.5"
            >
              Explore Courses
              <ArrowIcon />
            </a>
          </div>
        </div>
      </section>

      <section aria-labelledby="academy-categories" className="mx-auto max-w-page px-5 pt-9 sm:px-8">
        <h2 id="academy-categories" className="flex items-center gap-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
          <span aria-hidden="true" className="inline-block h-1 w-8 rounded bg-ember-from" />
          Categories
        </h2>

        {categories.length === 0 ? (
          <div className="mt-5 rounded-2xl border border-white/10 bg-surface-raised p-8 text-center">
            <p className="text-base font-semibold">No active categories in this academy yet</p>
            <p className="mt-2 text-sm text-ink-secondary">
              Categories appear here once a Course Manager maps them to {academy.name}.
            </p>
          </div>
        ) : (
          <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((category) => (
              <li key={category.id}>
                <Link
                  href={`/categories/${category.slug}`}
                  className="group flex h-full items-center gap-4 rounded-2xl border border-white/10 bg-surface-raised/70 p-4 transition-transform duration-200 hover:-translate-y-0.5 hover:border-white/25"
                >
                  <span
                    className={`inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white shadow-lg shadow-black/25 ${categoryTileClass(category.slug)}`}
                  >
                    <CategoryIcon slug={category.slug} className="h-6 w-6" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-base font-bold leading-snug text-ink-primary">
                      {category.name}
                    </span>
                    <span className="mt-0.5 block text-sm text-ink-secondary">
                      {countLabel(category.courseCount, 'published course', 'published courses')}
                    </span>
                  </span>
                  <span
                    aria-hidden="true"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/15 text-ink-secondary transition-colors group-hover:border-violet-accent group-hover:text-violet-accent"
                  >
                    <ArrowIcon className="h-3.5 w-3.5" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section
        id="academy-courses"
        aria-labelledby="academy-courses-heading"
        className="mx-auto max-w-page scroll-mt-20 px-5 py-10 sm:px-8"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="academy-courses-heading" className="flex items-center gap-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
            <span aria-hidden="true" className="inline-block h-1 w-8 rounded bg-ember-from" />
            Courses
          </h2>
          <Link
            href={`/courses?academy=${academy.slug}`}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-violet-accent hover:underline"
          >
            Filter all courses by academy
            <ArrowIcon className="h-3.5 w-3.5" />
          </Link>
        </div>

        <p className="mt-3 text-sm text-ink-secondary">{summary}</p>

        {items.length === 0 ? (
          <div className="mt-5 rounded-2xl border border-white/10 bg-surface-raised p-10 text-center">
            <p className="text-lg font-semibold">No published courses yet</p>
            <p className="mt-2 text-sm text-ink-secondary">
              Courses appear here once they are published and approved in a category mapped to{' '}
              {academy.name}.
            </p>
            <Link className="btn-ghost mt-5" href="/courses">
              Browse all courses
            </Link>
          </div>
        ) : (
          <ul className="mt-5 grid gap-5 min-[480px]:grid-cols-2 lg:grid-cols-3">
            {items.map((course) => (
              <li key={course.id}>
                <CourseCard course={course} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
