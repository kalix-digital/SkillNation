import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BookmarkToggle } from '@/components/bookmarks/bookmark-toggle';
import { getPageActor } from '@/lib/auth/page-actor';
import { getSiteUrl } from '@/lib/site-url';
import { hasBookmark } from '@/modules/bookmarks';
import { getPublicProfile } from '@/modules/instructor';

/**
 * Public instructor profile (SN-FS-IM-F07, SN-UIS-001 §7), drawn to the Product Owner's mock of
 * 13 December 2026.
 *
 * The mock's rating and review count, its student total, its completion rate, the email address,
 * the location, the join date, the Follow, Message and Share buttons and the Reviews, Stats and
 * Achievements tabs are not drawn here: course reviews live on each course page, the public
 * projection carries no contact details and no profile history, and the product has no follow,
 * message or share feature. The page shows what the projection really answers — the name,
 * headline, biography, expertise, published courses and distinct learner count — and the courses
 * link to their own pages. The bookmark button (P8-48) saves the instructor for the signed-in
 * learner.
 */
export const dynamic = 'force-dynamic';

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  try {
    const result = await getPublicProfile(slug);
    if (!result.ok) return { title: 'Instructor not found', robots: { index: false, follow: false } };
    const profile = result.profile;
    const description =
      profile.headline?.trim() || `Courses by ${profile.displayName} on ednori.`;
    const url = `${getSiteUrl()}/instructors/${slug}`;
    return {
      title: profile.displayName,
      description,
      alternates: { canonical: url },
      openGraph: { title: profile.displayName, description, url, type: 'profile' },
    };
  } catch {
    return { title: 'Instructor', robots: { index: false, follow: false } };
  }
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
    <span title="Approved instructor" className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-violet-accent text-white">
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="3.4">
        <path strokeLinecap="round" strokeLinejoin="round" d="m5 13 4 4L19 7" />
      </svg>
      <span className="sr-only">Approved instructor</span>
    </span>
  );
}

function InfoIcon({ name }: { name: 'user' | 'book' | 'people' | 'spark' }) {
  const common = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.9, 'aria-hidden': true } as const;
  if (name === 'book') {
    return (
      <svg {...common} className="h-4 w-4">
        <path strokeLinecap="round" strokeLinejoin="round" d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v18H6.5A2.5 2.5 0 0 0 4 23Z" />
        <path strokeLinecap="round" d="M4 5.5v15" />
      </svg>
    );
  }
  if (name === 'people') {
    return (
      <svg {...common} className="h-4 w-4">
        <circle cx="9" cy="8.5" r="3" />
        <path strokeLinecap="round" d="M3.5 19a5.5 5.5 0 0 1 11 0M16 5.8a3 3 0 0 1 0 5.4M17.5 19a5 5 0 0 0-3-4.6" />
      </svg>
    );
  }
  if (name === 'spark') {
    return (
      <svg {...common} className="h-4 w-4">
        <path strokeLinecap="round" strokeLinejoin="round" d="m12 3 2.5 5.5L20 9l-4 4 1 6-5-2.8L7 19l1-6-4-4 5.5-.5Z" />
      </svg>
    );
  }
  return (
    <svg {...common} className="h-4 w-4">
      <circle cx="12" cy="8" r="3.5" />
      <path strokeLinecap="round" d="M4.5 20a7.5 7.5 0 0 1 15 0" />
    </svg>
  );
}

export default async function InstructorProfilePage({ params }: { params: Params }) {
  const { slug } = await params;
  const result = await getPublicProfile(slug);
  if (!result.ok) notFound();

  const actor = await getPageActor();
  const bookmarked = actor ? await hasBookmark(actor.id, 'instructor', slug).catch(() => false) : false;

  const profile = result.profile;
  const paragraphs = (profile.biography ?? '').split(/\n{2,}/).filter(Boolean);
  const firstName = profile.displayName.split(' ')[0] ?? profile.displayName;
  const lessonTotal = profile.courses.reduce((total, course) => total + course.lessonCount, 0);

  const stats = [
    { value: profile.courses.length, label: profile.courses.length === 1 ? 'Course' : 'Courses' },
    { value: profile.learners, label: profile.learners === 1 ? 'Learner' : 'Learners' },
    { value: lessonTotal, label: lessonTotal === 1 ? 'Lesson' : 'Lessons' },
  ];

  return (
    <main>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-white/5 bg-[radial-gradient(120%_120%_at_80%_0%,rgba(124,58,237,0.24)_0%,rgba(10,10,15,0)_55%)]">
        <div className="relative mx-auto max-w-page px-5 pb-8 pt-8 sm:px-8">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-sm text-ink-secondary">
            <Link href="/" className="hover:text-ink-primary">
              Home
            </Link>
            <span aria-hidden="true" className="text-ink-muted">
              ›
            </span>
            <Link href="/instructors" className="hover:text-ink-primary">
              Instructors
            </Link>
            <span aria-hidden="true" className="text-ink-muted">
              ›
            </span>
            <span className="text-ink-primary">{profile.displayName}</span>
          </nav>

          <div className="relative mt-6 grid items-center gap-6 lg:grid-cols-[15rem_1fr_20rem]">
            {/* Portrait: no photograph is stored, so the initials keep the space without pretending */}
            <div className="relative mx-auto aspect-square w-44 overflow-hidden rounded-2xl bg-tile-violet ring-1 ring-white/10 sm:w-52 lg:mx-0 lg:w-full">
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-[radial-gradient(120%_120%_at_20%_10%,rgba(255,122,24,0.55)_0%,rgba(124,58,237,0)_60%)]"
              />
              <span
                aria-hidden="true"
                className="absolute inset-0 flex items-center justify-center text-5xl font-extrabold text-white/95"
              >
                {initials(profile.displayName)}
              </span>
              <span className="absolute left-2.5 top-2.5 rounded-full bg-surface-base/80 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-white">
                Approved
              </span>
            </div>

            <div className="min-w-0">
              <h1 className="flex flex-wrap items-center gap-2 text-[2.1rem] font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-5xl">
                {profile.displayName}
                <VerifiedBadge />
              </h1>
              {profile.headline && (
                <p className="mt-1.5 text-base font-semibold text-ink-primary sm:text-lg">{profile.headline}</p>
              )}
              {paragraphs[0] && (
                <p className="mt-3 max-w-xl text-sm leading-relaxed text-ink-secondary sm:text-base">
                  {paragraphs[0]}
                </p>
              )}

              <dl className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
                {stats.map((item, index) => (
                  <div
                    key={item.label}
                    className={`flex items-center gap-2 ${index > 0 ? 'border-l border-white/10 pl-5' : ''}`}
                  >
                    <dd className="text-lg font-extrabold leading-none text-ink-primary">{item.value}</dd>
                    <dt className="text-xs text-ink-secondary">{item.label}</dt>
                  </div>
                ))}
              </dl>

              <div className="mt-5 flex flex-wrap items-center gap-2.5">
                <a
                  href="#courses"
                  className="inline-flex items-center gap-2 rounded-full bg-ember-gradient px-5 py-2.5 text-sm font-bold text-surface-base transition-transform hover:-translate-y-0.5"
                >
                  See {firstName}&rsquo;s courses
                  <ArrowIcon />
                </a>
                <Link
                  href="/instructors"
                  className="inline-flex items-center gap-2 rounded-full border border-white/25 px-5 py-2.5 text-sm font-semibold text-ink-primary transition-colors hover:border-white/50"
                >
                  All instructors
                </Link>
                <BookmarkToggle
                  kind="instructor"
                  targetId={slug}
                  initialActive={bookmarked}
                  nextPath={`/instructors/${slug}`}
                  label="Save instructor"
                />
              </div>
            </div>

            {/* Hero image: shown on tablet and desktop, hidden on phones. */}
            <div className="relative hidden md:block md:mx-auto md:max-w-md lg:mx-0 lg:max-w-none">
              <Image
                src="/images/category-hero.png"
                alt=""
                width={861}
                height={627}
                sizes="20rem"
                className="h-auto w-full"
                style={{
                  maskImage: 'linear-gradient(to bottom, #000 90%, transparent 100%)',
                  WebkitMaskImage: 'linear-gradient(to bottom, #000 90%, transparent 100%)',
                }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Tabs */}
      <div className="mx-auto max-w-page px-5 pt-6 sm:px-8">
        <nav aria-label="Profile sections" className="overflow-x-auto rounded-xl border border-white/10 bg-surface-raised/50 p-1">
          <ul className="flex min-w-max items-center gap-1">
            {[
              { href: '#about', label: 'About' },
              { href: '#courses', label: `Courses (${profile.courses.length})` },
            ].map((tab, index) => (
              <li key={tab.href}>
                <a
                  href={tab.href}
                  aria-current={index === 0 ? 'true' : undefined}
                  className={`inline-flex items-center rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors ${
                    index === 0 ? 'bg-violet-accent text-white' : 'text-ink-secondary hover:bg-surface-overlay hover:text-ink-primary'
                  }`}
                >
                  {tab.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className="mx-auto grid max-w-page gap-5 px-5 py-6 sm:px-8 lg:grid-cols-[17rem_1fr_20rem] lg:items-start">
        {/* Left column */}
        <div className="space-y-4">
          <section aria-labelledby="instructor-info" className="rounded-2xl border border-white/10 bg-surface-raised/70 p-5">
            <h2 id="instructor-info" className="flex items-center gap-2 text-base font-extrabold text-ink-primary">
              <span aria-hidden="true" className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-tile-orange text-white">
                <InfoIcon name="user" />
              </span>
              Instructor Info
            </h2>
            <dl className="mt-4 space-y-3 text-sm">
              {[
                { label: 'Full name', value: profile.displayName },
                { label: 'Courses', value: `${profile.courses.length}` },
                { label: 'Total learners', value: `${profile.learners}` },
                { label: 'Expertise', value: profile.expertise.length > 0 ? profile.expertise.join(', ') : 'Not listed' },
              ].map((item) => (
                <div key={item.label}>
                  <dt className="text-[11px] uppercase tracking-wide text-ink-muted">{item.label}</dt>
                  <dd className="mt-0.5 text-ink-primary">{item.value}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="relative overflow-hidden rounded-2xl bg-newsletter p-5">
            <div aria-hidden="true" className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full bg-white/15" />
            <h2 className="relative text-lg font-extrabold leading-tight text-white">
              Learn from
              <br />
              the Best!
            </h2>
            <p className="relative mt-2 text-sm text-white/85">
              Join {firstName}&rsquo;s courses and take your skills to the next level.
            </p>
            <a
              href="#courses"
              className="relative mt-4 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-bold text-surface-base transition-transform hover:-translate-y-0.5"
            >
              Explore Courses
              <ArrowIcon />
            </a>
          </section>
        </div>

        {/* About */}
        <div className="min-w-0 space-y-4">
          <section id="about" aria-labelledby="about-me" className="scroll-mt-24 rounded-2xl border border-white/10 bg-surface-raised/70 p-5 sm:p-6">
            <h2 id="about-me" className="flex items-center gap-2 text-xl font-extrabold tracking-tight text-ink-primary">
              <span aria-hidden="true" className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-tile-violet text-white">
                <InfoIcon name="user" />
              </span>
              About Me
            </h2>

            {paragraphs.length === 0 ? (
              <p className="mt-3 text-sm text-ink-secondary">
                {profile.displayName} has not written a biography yet.
              </p>
            ) : (
              <div className="mt-3 space-y-3 text-sm leading-relaxed text-ink-secondary">
                {paragraphs.map((paragraph) => (
                  <p key={paragraph.slice(0, 40)} className="whitespace-pre-line">
                    {paragraph}
                  </p>
                ))}
              </div>
            )}

            <div className="mt-6 border-t border-white/10 pt-5">
              <h3 className="flex items-center gap-2 text-base font-extrabold text-ink-primary">
                <span aria-hidden="true" className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-tile-orange text-white">
                  <InfoIcon name="spark" />
                </span>
                Skills &amp; Expertise
              </h3>
              {profile.expertise.length === 0 ? (
                <p className="mt-3 text-sm text-ink-secondary">No expertise tags yet.</p>
              ) : (
                <ul className="mt-3 flex flex-wrap gap-2">
                  {profile.expertise.map((area) => (
                    <li
                      key={area}
                      className="rounded-full border border-violet-accent/40 bg-violet-accent/10 px-3 py-1.5 text-sm text-ink-primary"
                    >
                      {area}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          <section id="courses" aria-labelledby="instructor-courses" className="scroll-mt-24 rounded-2xl border border-white/10 bg-surface-raised/70 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="instructor-courses" className="flex items-center gap-2 text-xl font-extrabold tracking-tight text-ink-primary">
                <span aria-hidden="true" className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-tile-blue text-white">
                  <InfoIcon name="book" />
                </span>
                Courses
              </h2>
              <p className="text-sm text-ink-secondary">
                {profile.courses.length} published {profile.courses.length === 1 ? 'course' : 'courses'}
              </p>
            </div>

            {profile.courses.length === 0 ? (
              <p className="mt-3 text-sm text-ink-secondary">
                {firstName} has no published course yet. Courses appear here after they pass review.
              </p>
            ) : (
              <ul className="mt-4 space-y-2.5">
                {profile.courses.map((course) => (
                  <li key={course.slug}>
                    <Link
                      href={`/courses/${course.slug}`}
                      className="group flex items-center gap-3 rounded-xl border border-white/10 bg-surface-overlay/40 p-3.5 transition-colors hover:border-white/25"
                    >
                      <span
                        aria-hidden="true"
                        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-violet-accent/20 text-violet-accent"
                      >
                        <InfoIcon name="book" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold leading-snug text-ink-primary">{course.title}</span>
                        <span className="mt-0.5 block text-xs text-ink-muted">
                          {course.lessonCount} {course.lessonCount === 1 ? 'lesson' : 'lessons'}
                        </span>
                      </span>
                      <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-violet-accent text-white transition-transform group-hover:translate-x-0.5">
                        <ArrowIcon className="h-3.5 w-3.5" />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Right column */}
        <div className="space-y-4">
          <section aria-labelledby="trust" className="rounded-2xl border border-white/10 bg-surface-raised/70 p-5">
            <h2 id="trust" className="flex items-center gap-2 text-base font-extrabold text-ink-primary">
              <span aria-hidden="true" className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-tile-blue text-white">
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 3 5 6v6c0 4.2 3 7.6 7 9 4-1.4 7-4.8 7-9V6Z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="m9 12 2 2 4-4" />
                </svg>
              </span>
              Trust &amp; Credibility
            </h2>
            <ul className="mt-4 space-y-3 text-sm">
              {[
                { icon: 'shield' as const, title: 'Approved instructor', note: 'Profile reviewed by ednori' },
                { icon: 'people' as const, title: `${profile.learners} ${profile.learners === 1 ? 'learner' : 'learners'}`, note: 'Enrolled in these courses' },
                { icon: 'book' as const, title: `${profile.courses.length} ${profile.courses.length === 1 ? 'course' : 'courses'}`, note: 'Published and reviewed' },
              ].map((item) => (
                <li key={item.title} className="flex items-start gap-2.5">
                  <span aria-hidden="true" className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ember-from/15 text-ember-from">
                    {item.icon === 'shield' ? (
                      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 3 5 6v6c0 4.2 3 7.6 7 9 4-1.4 7-4.8 7-9V6Z" />
                      </svg>
                    ) : item.icon === 'people' ? (
                      <InfoIcon name="people" />
                    ) : (
                      <InfoIcon name="book" />
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className="block font-semibold text-ink-primary">{item.title}</span>
                    <span className="block text-xs text-ink-muted">{item.note}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="popular-courses" className="rounded-2xl border border-white/10 bg-surface-raised/70 p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 id="popular-courses" className="flex items-center gap-2 text-base font-extrabold text-ink-primary">
                <span aria-hidden="true" className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-tile-orange text-white">
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 3c2 4 5 5.5 5 9a5 5 0 0 1-10 0c0-1.6.8-2.8 1.8-3.8.4 1.2 1 1.8 2 2.3C10.4 8 11 5.5 12 3Z" />
                  </svg>
                </span>
                Latest Courses
              </h2>
              <a href="#courses" className="inline-flex items-center gap-1 rounded-full border border-white/20 px-3 py-1.5 text-xs font-semibold text-ink-secondary hover:border-white/40 hover:text-ink-primary">
                View All
                <ArrowIcon className="h-3 w-3" />
              </a>
            </div>

            {profile.courses.length === 0 ? (
              <p className="mt-3 text-sm text-ink-muted">No course yet.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {profile.courses.slice(0, 2).map((course) => (
                  <li key={course.slug}>
                    <Link
                      href={`/courses/${course.slug}`}
                      className="block rounded-xl border border-white/10 bg-surface-overlay/40 p-3 transition-colors hover:border-white/25"
                    >
                      <span className="line-clamp-2 block text-sm font-semibold leading-snug text-ink-primary">{course.title}</span>
                      <span className="mt-1 block text-xs text-ink-muted">
                        {course.lessonCount} {course.lessonCount === 1 ? 'lesson' : 'lessons'}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
