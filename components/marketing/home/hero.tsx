import Image from 'next/image';
import Link from 'next/link';

/**
 * Home hero (Product Owner redesign, 12 December 2026).
 *
 * The artwork is a transparent PNG, so the page's own surface shows behind the student — no card
 * and no painted background. The three figures in the supplied mock are 500K+ students, 10K+
 * courses and a 4.8/5 rating; this site has no student count, no 10K courses and reviews arrive in
 * R4, so the strip shows the two counts the catalogue can answer plus the fact that a course can be
 * started for free. The layout is the mocked one; only the numbers are real.
 */
function StatIcon({ name }: { name: 'book' | 'grid' | 'star' }) {
  const common = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, 'aria-hidden': true } as const;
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
  if (name === 'star') {
    return (
      <svg {...common} className="h-7 w-7">
        <path strokeLinecap="round" strokeLinejoin="round" d="m12 4 2.4 5 5.6.7-4 3.9 1 5.4-5-2.7-5 2.7 1-5.4-4-3.9 5.6-.7Z" />
      </svg>
    );
  }
  return (
    <svg {...common} className="h-7 w-7">
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v16.5H6.5A2.5 2.5 0 0 0 4 22Z" />
      <path strokeLinecap="round" d="M4 5.5v14" />
    </svg>
  );
}

export function HomeHero({ courseCount, categoryCount }: { courseCount: number; categoryCount: number }) {
  const stats = [
    { value: `${courseCount}`, label: 'Courses', icon: 'book' as const },
    { value: `${categoryCount}`, label: 'Categories', icon: 'grid' as const },
    { value: 'Free', label: 'To start', icon: 'star' as const },
  ];

  return (
    <section className="relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-32 -top-24 h-[560px] w-[560px] rounded-full bg-[radial-gradient(circle,rgba(124,58,237,0.30)_0%,rgba(10,10,15,0)_68%)]"
      />
      <div className="relative mx-auto grid max-w-page items-center gap-8 px-5 pb-12 pt-10 sm:px-8 lg:grid-cols-[1.02fr_1fr] lg:gap-4 lg:pb-16 lg:pt-14">
        <div className="relative z-10">
          <p className="inline-flex items-center gap-2 rounded-full border border-violet-accent/30 bg-violet-accent/10 px-4 py-1.5 text-xs font-medium text-violet-accent">
            <span aria-hidden="true" className="inline-block h-1.5 w-1.5 rounded-full bg-violet-accent" />
            Learn · Practice · Grow
          </p>

          <h1 className="mt-6 text-[2.7rem] font-extrabold leading-[1.02] tracking-[-0.03em] sm:text-6xl lg:text-[4.1rem]">
            Investing in
            <br className="hidden sm:block" /> Knowledge and{' '}
            <span className="bg-headline-accent bg-clip-text text-transparent">Your Future</span>
          </h1>

          <p className="mt-6 max-w-xl text-base leading-relaxed text-ink-secondary sm:text-lg">
            Join SkillNation today and unlock practical, career-focused courses, learn from industry
            experts, and achieve your goals.
          </p>

          <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center">
            <Link
              href="/courses"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-ember-gradient px-7 py-3.5 text-sm font-bold text-surface-base shadow-lg shadow-ember-to/20 transition-transform hover:-translate-y-0.5"
            >
              Start Learning Now
              <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
              </svg>
            </Link>
            <Link href="/#featured" className="inline-flex items-center justify-center gap-3 text-sm font-semibold text-ink-primary">
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/25">
                <svg viewBox="0 0 24 24" className="ml-0.5 h-4 w-4" aria-hidden="true" fill="currentColor">
                  <path d="M8 5.5v13l11-6.5z" />
                </svg>
              </span>
              Watch Video
            </Link>
          </div>

          <dl className="mt-10 grid max-w-xl grid-cols-3 divide-x divide-white/10">
            {stats.map((stat) => (
              <div key={stat.label} className="flex items-center gap-3 px-3 first:pl-0">
                <span className="text-violet-accent">
                  <StatIcon name={stat.icon} />
                </span>
                <div>
                  <dt className="sr-only">{stat.label}</dt>
                  <dd>
                    <span className="block text-2xl font-extrabold tracking-tight text-ink-primary">{stat.value}</span>
                    <span className="block text-xs text-ink-muted">{stat.label}</span>
                  </dd>
                </div>
              </div>
            ))}
          </dl>
        </div>

        <div className="relative mt-8 sm:mt-10">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-4 bottom-4 top-6 rounded-full bg-[radial-gradient(circle,rgba(255,122,24,0.20)_0%,rgba(10,10,15,0)_70%)]"
          />
          <p
            aria-hidden="true"
            className="pointer-events-none absolute -top-6 right-0 z-20 hidden -rotate-6 text-right font-script text-[2rem] font-bold leading-[0.9] text-ink-primary sm:block lg:text-[2.4rem]"
          >
            Learn
            <br />
            Without
            <br />
            <span className="bg-headline-accent bg-clip-text text-transparent">Limits</span>
          </p>
          <Image
            src="/images/home-hero-student.png"
            alt="A student in headphones celebrating at a laptop"
            width={1100}
            height={818}
            priority
            sizes="(min-width: 1024px) 48vw, 96vw"
            className="relative h-auto w-full"
          />
        </div>
      </div>
    </section>
  );
}
