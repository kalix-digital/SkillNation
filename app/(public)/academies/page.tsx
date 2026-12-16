import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getSiteUrl } from '@/lib/site-url';
import { academiesEnabled } from '@/lib/settings';
import { listAcademies, type Academy } from '@/modules/catalogue';

/**
 * Public academy hub (P14-2, SN-FS-ACA-001 F05, F12, F13; SN-UIS-001 §3.5).
 *
 * Lists active academies with real category and published-course counts. The hub returns 404 while
 * the `feature_academies` setting is false; seed academies are active but the flag opens the page.
 */
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Academies',
  description:
    'Browse SkillNation academies and find the field of study that fits your goal.',
  alternates: { canonical: `${getSiteUrl()}/academies` },
  openGraph: {
    title: 'Academies · SkillNation',
    description: 'Browse SkillNation academies and find the field of study that fits your goal.',
    url: `${getSiteUrl()}/academies`,
    type: 'website',
  },
};

const TILE: Record<string, string> = {
  'category.yellow': 'bg-tile-orange',
  'category.orange': 'bg-tile-orange',
  'category.violet': 'bg-tile-violet',
  'category.blue': 'bg-tile-blue',
  'category.pink': 'bg-tile-pink',
  'category.green': 'bg-tile-violet',
};

async function read<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    console.error(
      '[catalogue] academy hub read failed:',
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

function AcademyGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="h-7 w-7" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 9.5 12 5l9 4.5-9 4.5-9-4.5Z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M6.5 11.3v4.2c0 1.4 2.5 2.8 5.5 2.8s5.5-1.4 5.5-2.8v-4.2M21 9.5v5" />
    </svg>
  );
}

function countLabel(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

function AcademyCard({ academy }: { academy: Academy }) {
  const tile = TILE[academy.accentColour ?? ''] ?? 'bg-tile-violet';
  return (
    <Link
      href={`/academies/${academy.slug}`}
      className="group flex h-full flex-col rounded-2xl border border-white/10 bg-surface-raised/70 p-5 transition-transform duration-200 hover:-translate-y-0.5 hover:border-white/25"
    >
      <div className="flex items-center gap-4">
        <span className={`inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-white shadow-lg shadow-black/25 ${tile}`}>
          <AcademyGlyph />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-lg font-bold leading-snug text-ink-primary">{academy.name}</span>
          {academy.tagline && (
            <span className="mt-0.5 block text-sm text-ink-secondary">{academy.tagline}</span>
          )}
        </span>
        <span
          aria-hidden="true"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/15 text-ink-secondary transition-colors group-hover:border-violet-accent group-hover:text-violet-accent"
        >
          <ArrowIcon />
        </span>
      </div>
      <p className="mt-3 text-xs text-ink-muted">
        {countLabel(academy.categoryCount, 'active category', 'active categories')} ·{' '}
        {countLabel(academy.courseCount, 'published course', 'published courses')}
      </p>
    </Link>
  );
}

export default async function AcademiesPage() {
  if (!(await academiesEnabled())) notFound();

  const academies = await read(listAcademies);

  return (
    <main>
      <section className="relative overflow-hidden border-b border-white/5 bg-[radial-gradient(120%_120%_at_85%_0%,rgba(124,58,237,0.22)_0%,rgba(10,10,15,0)_55%)]">
        <div className="mx-auto max-w-page px-5 pb-10 pt-8 sm:px-8 lg:pb-12">
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm text-ink-secondary">
            <Link href="/" className="hover:text-ink-primary">
              Home
            </Link>
            <span aria-hidden="true" className="text-ink-muted">
              ›
            </span>
            <span className="text-ink-primary">Academies</span>
          </nav>

          <h1 className="mt-4 max-w-3xl text-[2.5rem] font-extrabold leading-[1.03] tracking-[-0.03em] sm:text-6xl lg:text-[4rem]">
            Explore Our{' '}
            <span className="bg-headline-accent bg-clip-text text-transparent">Academies</span>
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-ink-secondary sm:text-lg">
            Pick a field of study, then browse its categories and published courses. Counts show what
            is live in the catalogue today.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link
              href="/courses"
              className="inline-flex items-center gap-2 rounded-full bg-ember-gradient px-6 py-3 text-sm font-bold text-surface-base shadow-lg shadow-black/20 transition-transform hover:-translate-y-0.5"
            >
              Browse All Courses
              <ArrowIcon />
            </Link>
            <Link href="/categories" className="btn-ghost text-sm">
              Course categories
            </Link>
          </div>
        </div>
      </section>

      <section aria-labelledby="all-academies" className="mx-auto max-w-page px-5 py-9 sm:px-8">
        <h2 id="all-academies" className="flex items-center gap-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
          <span aria-hidden="true" className="inline-block h-1 w-8 rounded bg-ember-from" />
          Fields of Study
        </h2>

        {academies.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-white/10 bg-surface-raised p-10 text-center">
            <p className="text-lg font-semibold">No academies are open yet</p>
            <p className="mt-2 text-sm text-ink-secondary">
              An academy appears here once it is active. Browse all courses in the meantime.
            </p>
            <Link className="btn-ghost mt-5" href="/courses">
              Browse all courses
            </Link>
          </div>
        ) : (
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {academies.map((academy) => (
              <li key={academy.id}>
                <AcademyCard academy={academy} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
