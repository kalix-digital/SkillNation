import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { getSiteUrl } from '@/lib/site-url';
import { listCategories, listCourses } from '@/modules/catalogue';

/**
 * About (Product Owner redesign, 12 December 2026).
 *
 * The page now follows the supplied mock: hero, the mission/vision/values row, the story with the
 * numbers beside it, and the closing call to action. The mock's four figures (1M+ learners, 10K+
 * courses, 50K+ instructors, 98% satisfaction) are not used: this site has no learner count, no
 * such course or instructor count, and satisfaction is not measured. The same tiles show the counts
 * the catalogue can answer; when the read fails they show "—" rather than a guess.
 *
 * Decision: the page is fixed marketing copy, not the CMS `content.public_page('about')` record.
 * The record still exists (the console lists it), so a later step should either drop `about` from
 * `PageSlug` or add a fields/hero toggle. Recorded in EXECUTION-LOG for 12 December 2026.
 */
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'About SkillNation',
  description:
    'SkillNation makes world-class education accessible to everyone, everywhere, so people can build better futures with practical, career-focused skills.',
  alternates: { canonical: `${getSiteUrl()}/about` },
  openGraph: {
    title: 'About SkillNation',
    description:
      'SkillNation makes world-class education accessible to everyone, everywhere, so people can build better futures.',
    url: `${getSiteUrl()}/about`,
    type: 'website',
  },
};

type Counts = { courses: number | null; categories: number | null; instructors: number | null };

async function loadCounts(): Promise<Counts> {
  try {
    const [categories, courses] = await Promise.all([listCategories(), listCourses({ limit: '50' })]);
    const items = courses.result.items;
    const instructors = new Set(
      items.map((course) => course.instructor?.slug).filter((slug): slug is string => Boolean(slug)),
    );
    return { courses: items.length, categories: categories.length, instructors: instructors.size };
  } catch (error) {
    console.error('[catalogue] about read failed:', error instanceof Error ? error.message : 'unknown error');
    return { courses: null, categories: null, instructors: null };
  }
}

const VALUES = [
  'Excellence in Education',
  'Innovation & Creativity',
  'Inclusivity & Equal Access',
  'Community & Support',
];

function ArrowIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="currentColor">
      <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm4.7 7.7-5.4 5.4a1 1 0 0 1-1.4 0l-2.6-2.6 1.4-1.4 1.9 1.9 4.7-4.7Z" />
    </svg>
  );
}

function RocketIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-7 w-7" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 16.5c-1.5 1.3-2 5-2 5s3.7-.5 5-2c.7-.8.7-2.1-.1-2.9a2.2 2.2 0 0 0-2.9-.1Z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="m12 15-3-3a22 22 0 0 1 2-4 12.9 12.9 0 0 1 11-6c0 2.7-.8 7.5-6 11a22.4 22.4 0 0 1-4 2Z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12H4s.6-3 2-4c1.6-1.1 5 0 5 0M12 15v5s3-.6 4-2c1.1-1.6 0-5 0-5" />
    </svg>
  );
}

function EyeIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-7 w-7" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path strokeLinecap="round" strokeLinejoin="round" d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="3.2" />
    </svg>
  );
}

function DiamondIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-7 w-7" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path strokeLinecap="round" strokeLinejoin="round" d="M7 3h10l4 6-9 12L3 9Z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 9h18M9.5 3 8 9l4 12 4-12-1.5-6" />
    </svg>
  );
}

function StatIcon({ name }: { name: 'people' | 'play' | 'cap' | 'trophy' }) {
  const common = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, 'aria-hidden': true } as const;
  if (name === 'play') {
    return (
      <svg {...common} className="h-6 w-6">
        <circle cx="12" cy="12" r="9" />
        <path d="M10 8.5v7l6-3.5z" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (name === 'cap') {
    return (
      <svg {...common} className="h-6 w-6">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 9.5 12 5l9 4.5-9 4.5Z" />
        <path strokeLinecap="round" d="M7 11.6V16c0 1.7 2.2 3 5 3s5-1.3 5-3v-4.4" />
        <path strokeLinecap="round" d="M21 9.5V15" />
      </svg>
    );
  }
  if (name === 'trophy') {
    return (
      <svg {...common} className="h-6 w-6">
        <path strokeLinecap="round" strokeLinejoin="round" d="M8 4h8v4.5a4 4 0 0 1-8 0Z" />
        <path strokeLinecap="round" d="M8 5.5H5.5V7A3.5 3.5 0 0 0 8 10.4M16 5.5h2.5V7A3.5 3.5 0 0 1 16 10.4M12 12.5V17M9 20h6" />
      </svg>
    );
  }
  return (
    <svg {...common} className="h-6 w-6">
      <circle cx="9" cy="8.5" r="3" />
      <path strokeLinecap="round" d="M3.5 19a5.5 5.5 0 0 1 11 0M16 5.8a3 3 0 0 1 0 5.4M17.5 19a5 5 0 0 0-3-4.6" />
    </svg>
  );
}

export default async function AboutPage() {
  const counts = await loadCounts();
  const value = (count: number | null) => (count === null ? '—' : `${count}`);

  const stats = [
    { icon: 'people' as const, value: value(counts.categories), label: 'Learning Categories' },
    { icon: 'play' as const, value: value(counts.courses), label: 'Courses' },
    { icon: 'cap' as const, value: value(counts.instructors), label: 'Expert Instructors' },
    { icon: 'trophy' as const, value: 'Free', label: 'To start learning' },
  ];

  return (
    <main>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-40 -top-40 h-[620px] w-[620px] rounded-full bg-[radial-gradient(circle,rgba(124,58,237,0.34)_0%,rgba(10,10,15,0)_68%)]"
        />
        <div className="relative mx-auto grid max-w-page items-center gap-10 px-5 pb-10 pt-10 sm:px-8 lg:grid-cols-[1.02fr_1fr] lg:gap-6 lg:pb-14 lg:pt-14">
          <div className="relative z-10">
            <p className="inline-flex items-center gap-2 rounded-full border border-violet-accent/30 bg-violet-accent/10 px-4 py-1.5 text-xs font-semibold text-violet-accent">
              <span aria-hidden="true" className="inline-block h-1.5 w-1.5 rounded-full bg-violet-accent" />
              About SkillNation
            </p>
            <h1 className="mt-5 text-[2.6rem] font-extrabold leading-[1.03] tracking-[-0.03em] sm:text-6xl lg:text-[4rem]">
              About{' '}
              <span className="bg-headline-accent bg-clip-text text-transparent">SkillNation</span>
            </h1>
            <p className="mt-5 max-w-lg text-base leading-relaxed text-ink-secondary sm:text-lg">
              We are on a mission to make world-class education accessible to everyone, everywhere, and
              empower individuals to build better futures.
            </p>
            <Link
              href="/courses"
              className="mt-8 inline-flex items-center justify-center gap-2 rounded-full bg-ember-gradient px-7 py-3.5 text-sm font-bold text-surface-base shadow-lg shadow-ember-to/20 transition-transform hover:-translate-y-0.5"
            >
              Start Learning Today
              <ArrowIcon />
            </Link>
          </div>

          <div className="relative">
            <div className="relative overflow-hidden rounded-[2.2rem] border border-white/10">
              <Image
                src="/images/about-hero.png"
                alt="A learner in headphones writing notes beside a laptop"
                width={1392}
                height={752}
                priority
                sizes="(min-width: 1024px) 48vw, 96vw"
                className="h-auto w-full"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-surface-base/70 to-transparent"
              />
              <p
                aria-hidden="true"
                className="pointer-events-none absolute left-6 top-5 -rotate-6 font-script text-[1.9rem] font-bold leading-[0.95] text-[#FF9A3D] drop-shadow-[0_2px_10px_rgba(10,10,15,0.85)] lg:text-[2.2rem]"
              >
                Learn
                <br />
                Grow
                <br />
                Achieve
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Mission, vision, values */}
      <section aria-label="Our mission, vision and values" className="mx-auto max-w-page px-5 pb-4 sm:px-8">
        <div className="grid gap-5 lg:grid-cols-3">
          <article className="rounded-2xl border border-white/10 bg-surface-raised/80 p-6">
            <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-tile-violet text-white">
              <RocketIcon />
            </span>
            <h2 className="mt-5 text-lg font-bold tracking-tight text-ink-primary">Our Mission</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
              To provide high-quality, accessible and affordable learning opportunities that help people
              acquire in-demand skills and achieve their goals.
            </p>
          </article>

          <article className="rounded-2xl border border-white/10 bg-surface-raised/80 p-6">
            <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-tile-orange text-white">
              <EyeIcon />
            </span>
            <h2 className="mt-5 text-lg font-bold tracking-tight text-ink-primary">Our Vision</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
              To become the world&apos;s most trusted online learning platform, empowering millions through
              education and skills.
            </p>
          </article>

          <article className="rounded-2xl border border-white/10 bg-surface-raised/80 p-6">
            <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-tile-blue text-white">
              <DiamondIcon />
            </span>
            <h2 className="mt-5 text-lg font-bold tracking-tight text-ink-primary">Our Values</h2>
            <ul className="mt-2 space-y-1.5 text-sm text-ink-secondary">
              {VALUES.map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <span className="text-violet-accent">
                    <CheckIcon />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </article>
        </div>
      </section>

      {/* Story */}
      <section aria-labelledby="our-story" className="mx-auto max-w-page px-5 py-12 sm:px-8">
        <div className="grid gap-8 lg:grid-cols-[1.15fr_1fr_0.62fr] lg:items-center lg:gap-7">
          <div className="relative overflow-hidden rounded-[2rem] border border-white/10">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -left-10 -top-10 h-40 w-40 rounded-full bg-[radial-gradient(circle,rgba(255,138,61,0.5)_0%,rgba(10,10,15,0)_70%)]"
            />
            <Image
              src="/images/about-story.png"
              alt="Four students studying together around a laptop in a library"
              width={1184}
              height={880}
              sizes="(min-width: 1024px) 52vw, 96vw"
              className="h-auto w-full"
            />
          </div>

          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-violet-accent/30 bg-violet-accent/10 px-3.5 py-1.5 text-xs font-semibold text-violet-accent">
              <span aria-hidden="true" className="inline-block h-1.5 w-1.5 rounded-full bg-violet-accent" />
              Our Story
            </p>
            <h2
              id="our-story"
              className="mt-4 text-[2rem] font-extrabold leading-[1.08] tracking-[-0.03em] sm:text-[2.6rem]"
            >
              Empowering Learners,
              <br />
              Building Dreams
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-ink-secondary">
              SkillNation was founded with a simple yet powerful idea — education should be accessible,
              flexible, and affordable for everyone. We believe that skills create opportunities, and
              knowledge builds a better future.
            </p>
            <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
              Today, SkillNation connects learners with expert instructors across technology, business,
              health, design and more. Every course is reviewed before it goes live, and every lesson
              feeds your progress.
            </p>
            <Link
              href="/courses"
              className="mt-6 inline-flex items-center justify-center gap-2 rounded-full bg-ember-gradient px-6 py-3 text-sm font-bold text-surface-base shadow-lg shadow-ember-to/20 transition-transform hover:-translate-y-0.5"
            >
              Learn More About Us
              <ArrowIcon />
            </Link>
          </div>

          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
            {stats.map((stat) => (
              <li
                key={stat.label}
                className="flex items-center gap-4 rounded-xl border border-white/10 bg-surface-raised/80 px-5 py-3.5"
              >
                <span className="text-violet-accent">
                  <StatIcon name={stat.icon} />
                </span>
                <div>
                  <p className="text-2xl font-extrabold leading-none tracking-tight text-ink-primary">
                    {stat.value}
                  </p>
                  <p className="mt-1 text-xs text-ink-muted">{stat.label}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Closing call to action */}
      <section aria-labelledby="join-today" className="mx-auto max-w-page px-5 pb-6 sm:px-8">
        <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-surface-raised/70 p-6 sm:p-8">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-16 bottom-0 h-48 w-48 rounded-full bg-[radial-gradient(circle,rgba(124,58,237,0.45)_0%,rgba(10,10,15,0)_70%)]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 top-0 h-56 w-56 rounded-full bg-[radial-gradient(circle,rgba(255,138,61,0.28)_0%,rgba(10,10,15,0)_70%)]"
          />
          <div className="relative grid items-center gap-6 lg:grid-cols-[1.25fr_auto_1fr]">
            <div>
              <h2 id="join-today" className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                Join <span className="bg-headline-accent bg-clip-text text-transparent">SkillNation</span>{' '}
                Today
              </h2>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-ink-secondary">
                Be part of a growing community of learners and educators building a smarter, more skilled
                tomorrow.
              </p>
            </div>

            <Link
              href="/register"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-ember-gradient px-6 py-3 text-sm font-bold text-surface-base shadow-lg shadow-ember-to/20 transition-transform hover:-translate-y-0.5"
            >
              Create Free Account
              <ArrowIcon />
            </Link>

            <div className="flex items-center gap-4 border-white/10 lg:border-l lg:pl-8">
              <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-violet-accent/15 text-violet-accent">
                <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 14v-2a8 8 0 0 1 16 0v2" />
                  <rect x="3" y="13" width="4" height="6" rx="2" />
                  <rect x="17" y="13" width="4" height="6" rx="2" />
                </svg>
              </span>
              <div>
                <p className="text-sm font-semibold text-ink-primary">Have any questions?</p>
                <p className="text-sm text-ink-secondary">Contact us anytime.</p>
                <Link
                  href="/contact"
                  className="mt-1 inline-flex items-center gap-1.5 text-sm font-bold text-[#FF9A3D] hover:underline"
                >
                  Get Support
                  <ArrowIcon />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
