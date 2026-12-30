import Image from 'next/image';
import Link from 'next/link';

/**
 * Home hero (home redesign, 29 December 2026).
 *
 * Left: headline, short copy, two actions and real catalogue counts. Right: the hero photo, shown
 * from the `md` breakpoint up (tablet and desktop) and hidden on phones. No search bar sits on the
 * home page; search lives in the header and on the catalogue pages. Every count is a real row count
 * passed from the page; no rating, testimonial or placeholder number is drawn.
 */
function StatIcon({ name }: { name: 'book' | 'grid' | 'star' }) {
  const common = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, 'aria-hidden': true } as const;
  if (name === 'grid') {
    return (
      <svg {...common} className="h-6 w-6">
        <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
        <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
        <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
        <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
      </svg>
    );
  }
  if (name === 'star') {
    return (
      <svg {...common} className="h-6 w-6">
        <path strokeLinecap="round" strokeLinejoin="round" d="m12 4 2.4 5 5.6.7-4 3.9 1 5.4-5-2.7-5 2.7 1-5.4-4-3.9 5.6-.7Z" />
      </svg>
    );
  }
  return (
    <svg {...common} className="h-6 w-6">
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v16.5H6.5A2.5 2.5 0 0 0 4 22Z" />
      <path strokeLinecap="round" d="M4 5.5v14" />
    </svg>
  );
}

export function HomeHero({
  courseCount,
  academyCount,
  freeCount,
}: {
  courseCount: number;
  academyCount: number;
  freeCount: number;
}) {
  const stats = [
    ...(courseCount > 0 ? [{ value: `${courseCount}`, label: 'Published courses', icon: 'book' as const }] : []),
    ...(academyCount > 0 ? [{ value: `${academyCount}`, label: 'Academics', icon: 'grid' as const }] : []),
    ...(freeCount > 0 ? [{ value: `${freeCount}`, label: 'Free courses', icon: 'star' as const }] : []),
  ];
  const academicsHref = academyCount > 0 ? '/academies' : '/courses';

  return (
    <section className="relative overflow-hidden border-b border-white/5">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-32 h-[640px] w-[640px] rounded-full bg-[radial-gradient(circle,rgba(124,58,237,0.32)_0%,rgba(10,10,15,0)_68%)]"
      />
      <div className="relative mx-auto grid max-w-page items-center gap-8 px-5 pb-12 pt-12 sm:px-8 md:grid-cols-[1.1fr_0.9fr] lg:gap-6 lg:pb-16 lg:pt-16">
        <div className="relative z-10">
          <h1 className="text-[2.5rem] font-extrabold leading-[1.04] tracking-[-0.03em] sm:text-6xl lg:text-[4.2rem]">
            Learn Practical Skills and{' '}
            <span className="bg-headline-accent bg-clip-text text-transparent">Grow Your Career</span>
          </h1>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-ink-secondary sm:text-lg">
            Explore academies, take expert-led courses, use free tools and read practical articles.
            Learn at your own pace from anywhere in the world, and earn a certificate when you
            finish.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link href="/courses" className="btn-primary inline-flex gap-2 px-7 py-3.5">
              <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="currentColor">
                <path d="M7 5.5v13a1 1 0 0 0 1.5.9l10-6.5a1 1 0 0 0 0-1.8l-10-6.5A1 1 0 0 0 7 5.5Z" />
              </svg>
              Start Learning Now
            </Link>
            <Link
              href={academicsHref}
              className="inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold text-ink-primary transition-colors hover:text-ember-from"
            >
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/20">
                <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="currentColor">
                  <path d="M7 5.5v13a1 1 0 0 0 1.5.9l10-6.5a1 1 0 0 0 0-1.8l-10-6.5A1 1 0 0 0 7 5.5Z" />
                </svg>
              </span>
              Explore Academics
            </Link>
          </div>

          {stats.length > 0 && (
            <dl className="mt-10 grid max-w-xl grid-cols-3 divide-x divide-white/10">
              {stats.map((stat) => (
                <div key={stat.label} className="flex items-center gap-3 px-3 first:pl-0">
                  <span className="text-violet-accent">
                    <StatIcon name={stat.icon} />
                  </span>
                  <div>
                    <dt className="sr-only">{stat.label}</dt>
                    <dd className="text-lg font-extrabold leading-none text-ink-primary">{stat.value}</dd>
                    <dd className="mt-1 text-xs text-ink-muted">{stat.label}</dd>
                  </div>
                </div>
              ))}
            </dl>
          )}
        </div>

        {/* Hero image: shown on tablet and desktop, hidden on phones. */}
        <div className="relative hidden md:block">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-1/2 h-[92%] w-[92%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/10"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-1/2 h-[78%] w-[78%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(255,138,30,0.38)_0%,rgba(124,58,237,0.18)_55%,rgba(10,10,15,0)_75%)]"
          />
          <Image
            src="/images/home-hero-student.png"
            alt="A smiling learner in headphones with a laptop"
            width={1100}
            height={816}
            priority
            sizes="(min-width: 1024px) 42vw, 46vw"
            className="relative z-10 h-auto w-full drop-shadow-[0_20px_50px_rgba(10,10,15,0.55)]"
          />

          {courseCount > 0 && (
            <div className="absolute left-0 top-6 z-20 flex items-center gap-3 rounded-2xl border border-white/10 bg-surface-raised/95 px-4 py-3 shadow-xl shadow-black/40 backdrop-blur sm:top-8">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-ember-gradient text-surface-base">
                <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v16.5H6.5A2.5 2.5 0 0 0 4 22Z" />
                  <path strokeLinecap="round" d="M4 5.5v14" />
                </svg>
              </span>
              <span>
                <span className="block text-lg font-extrabold leading-none text-ink-primary">{courseCount}</span>
                <span className="mt-1 block text-xs text-ink-secondary">Published courses</span>
              </span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
