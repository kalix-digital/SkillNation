import Link from 'next/link';

/**
 * Home hero (P14-6, SN-FS-CH-001 F16, F28; SN-UIS-001 §3.1).
 *
 * Carries the ecosystem tagline and the unified search box. Every count is a real row count passed
 * from the page; no rating, testimonial or placeholder number is drawn.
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
  categoryCount,
  freeCount,
}: {
  courseCount: number;
  categoryCount: number;
  freeCount: number;
}) {
  const stats = [
    ...(courseCount > 0 ? [{ value: `${courseCount}`, label: 'Published courses', icon: 'book' as const }] : []),
    ...(categoryCount > 0 ? [{ value: `${categoryCount}`, label: 'Categories', icon: 'grid' as const }] : []),
    ...(freeCount > 0 ? [{ value: `${freeCount}`, label: 'Free courses', icon: 'star' as const }] : []),
  ];

  return (
    <section className="relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-32 -top-24 h-[560px] w-[560px] rounded-full bg-[radial-gradient(circle,rgba(124,58,237,0.30)_0%,rgba(10,10,15,0)_68%)]"
      />
      <div className="relative mx-auto max-w-page px-5 pb-12 pt-12 sm:px-8 lg:pb-16 lg:pt-16">
        <p className="inline-flex items-center gap-2 rounded-full border border-violet-accent/30 bg-violet-accent/10 px-4 py-1.5 text-xs font-medium text-violet-accent">
          <span aria-hidden="true" className="inline-block h-1.5 w-1.5 rounded-full bg-violet-accent" />
          Learn. Create. Calculate. Discover. Grow.
        </p>

        <h1 className="mt-6 max-w-4xl text-[2.6rem] font-extrabold leading-[1.04] tracking-[-0.03em] sm:text-6xl lg:text-[4rem]">
          One place to{' '}
          <span className="bg-headline-accent bg-clip-text text-transparent">learn and grow</span>
        </h1>

        <p className="mt-5 max-w-2xl text-base leading-relaxed text-ink-secondary sm:text-lg">
          Courses, free tools, a trusted Knowledge Library and practical articles from Nigerian
          instructors and creators.
        </p>

        <form role="search" action="/search" method="get" className="mt-8 flex max-w-2xl flex-col gap-3 sm:flex-row">
          <label htmlFor="home-search" className="sr-only">
            Search SkillNation
          </label>
          <input
            id="home-search"
            type="search"
            name="q"
            minLength={2}
            maxLength={100}
            placeholder="Search courses, tools, resources and articles"
            className="w-full rounded-full border border-white/15 bg-surface-overlay px-5 py-3.5 text-sm text-ink-primary placeholder:text-ink-muted focus:border-violet-accent focus:outline-none"
          />
          <button type="submit" className="rounded-full bg-ember-gradient px-7 py-3.5 text-sm font-bold text-surface-base">
            Search
          </button>
        </form>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/courses" className="btn-primary inline-flex">Start Learning Now</Link>
          <Link href="/teach" className="btn-ghost inline-flex">Teach on SkillNation</Link>
        </div>

        {stats.length > 0 && (
          <dl className="mt-10 grid max-w-xl grid-cols-3 divide-x divide-white/10">
            {stats.map((stat) => (
              <div key={stat.label} className="flex items-center gap-3 px-3 first:pl-0">
                <span className="text-violet-accent"><StatIcon name={stat.icon} /></span>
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
    </section>
  );
}
