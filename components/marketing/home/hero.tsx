import Image from 'next/image';
import Link from 'next/link';

/**
 * Home hero (Product Owner redesign, 12 December 2026).
 *
 * The three figures in the supplied mock are 500K+ students, 10K+ courses and a 4.8/5 rating.
 * This site has no student count, no 10K courses and reviews arrive in R4, so the strip shows the
 * two counts the catalogue can answer, plus the fact that a course can be started for free. The
 * layout is the mocked one; only the numbers are real.
 */
export function HomeHero({ courseCount, categoryCount }: { courseCount: number; categoryCount: number }) {
  return (
    <section className="relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-40 -top-40 h-[520px] w-[520px] rounded-full bg-[radial-gradient(circle,rgba(124,58,237,0.35)_0%,rgba(10,10,15,0)_70%)]"
      />
      <div className="relative mx-auto grid max-w-page items-center gap-10 px-5 pb-14 pt-10 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:gap-6 lg:pb-20 lg:pt-14">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-violet-accent/30 bg-violet-accent/10 px-4 py-1.5 text-xs font-medium text-violet-accent">
            <span aria-hidden="true" className="inline-block h-1.5 w-1.5 rounded-full bg-violet-accent" />
            Learn · Practice · Grow
          </p>

          <h1 className="mt-6 text-[2.6rem] font-extrabold leading-[1.05] tracking-tight sm:text-6xl">
            Investing in Knowledge and{' '}
            <span className="bg-headline-accent bg-clip-text text-transparent">Your Future</span>
          </h1>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-ink-secondary sm:text-lg">
            Join SkillNation today and unlock practical, career-focused courses, learn from industry
            experts, and achieve your goals.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Link
              href="/courses"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-ember-gradient px-7 py-3.5 text-sm font-semibold text-surface-base transition-transform hover:-translate-y-0.5"
            >
              Start Learning Now
              <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
              </svg>
            </Link>
            <Link
              href="/#featured"
              className="inline-flex items-center justify-center gap-3 text-sm font-semibold text-ink-primary"
            >
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/20">
                <svg viewBox="0 0 24 24" className="ml-0.5 h-4 w-4" aria-hidden="true" fill="currentColor">
                  <path d="M8 5.5v13l11-6.5z" />
                </svg>
              </span>
              Watch Video
            </Link>
          </div>

          <dl className="mt-10 grid max-w-lg grid-cols-3 gap-4 border-t border-white/10 pt-6">
            {[
              { value: `${courseCount}`, label: 'Courses' },
              { value: `${categoryCount}`, label: 'Categories' },
              { value: 'Free', label: 'To start' },
            ].map((stat) => (
              <div key={stat.label}>
                <dt className="sr-only">{stat.label}</dt>
                <dd>
                  <span className="block text-2xl font-extrabold text-ink-primary">{stat.value}</span>
                  <span className="mt-1 block text-xs text-ink-muted">{stat.label}</span>
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="relative">
          <div className="relative overflow-hidden rounded-[2rem] bg-surface-raised">
            <p
              aria-hidden="true"
              className="pointer-events-none absolute right-5 top-5 z-10 hidden -rotate-6 font-serif text-2xl italic leading-tight text-ink-primary sm:block sm:text-3xl"
            >
              Learn
              <br />
              Without
              <br />
              <span className="bg-headline-accent bg-clip-text text-transparent">Limits</span>
            </p>
            <Image
              src="/images/home-hero-student.jpg"
              alt="A student in headphones celebrating at a laptop"
              width={1184}
              height={880}
              priority
              sizes="(min-width: 1024px) 46vw, 92vw"
              className="h-auto w-full"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
