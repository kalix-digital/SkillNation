import Image from 'next/image';
import Link from 'next/link';
import { formatDuration, formatMoney } from '@/lib/money';
import type { CourseSummary } from '@/modules/catalogue';

/**
 * "Top Courses to Get You Started" (Product Owner redesign, 12 December 2026).
 *
 * Every value on the card is real catalogue data: the price pill and the price line come from the
 * course row, the instructor from the course, the meta line from its lessons. The supplied mock
 * shows star ratings and strike-through prices; reviews arrive in R4 and no compare-at price exists,
 * so neither is drawn.
 */
const FALLBACK_IMAGES: Record<string, string> = {
  'ui-ux-design': '/images/course-ui-ux.jpg',
  'web-development': '/images/course-web-development.jpg',
  'digital-marketing': '/images/course-digital-marketing.jpg',
  'practical-learning': '/images/course-data-science.jpg',
};

function initials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

function priceLabel(course: CourseSummary): string {
  if (course.accessType === 'paid') return formatMoney(course.price);
  if (course.accessType === 'free_referral') return 'Referrals';
  return 'Free';
}

export function HomeFeaturedCourses({ courses }: { courses: CourseSummary[] }) {
  if (courses.length === 0) return null;

  return (
    <section id="featured" className="mx-auto max-w-page scroll-mt-24 px-5 py-14 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-ember-from">
            <span aria-hidden="true" className="inline-block h-0.5 w-6 rounded bg-ember-from" />
            Featured Courses
          </p>
          <h2 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
            Top Courses to Get You Started
          </h2>
        </div>
        <Link
          href="/courses"
          className="inline-flex items-center gap-2 rounded-full border border-white/20 px-5 py-2 text-sm font-medium text-ink-primary transition-colors hover:border-white/40"
        >
          View All Courses
          <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
          </svg>
        </Link>
      </div>

      <h3 className="sr-only">Featured course list</h3>
      <ul className="mt-7 grid gap-5 min-[480px]:grid-cols-2 xl:grid-cols-4">
        {courses.slice(0, 4).map((course) => {
          const image = course.thumbnailUrl ?? FALLBACK_IMAGES[course.category.slug] ?? '/images/course-data-science.jpg';
          const remote = image.startsWith('http');
          const instructor = course.instructor ? course.instructor.displayName : 'SkillNation';
          return (
            <li key={course.id}>
              <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-white/10 bg-surface-raised transition-transform duration-200 hover:-translate-y-1">
                <div className="relative">
                  <Image
                    src={image}
                    alt=""
                    width={remote ? 640 : 1392}
                    height={remote ? 360 : 752}
                    sizes="(min-width: 1280px) 20rem, (min-width: 480px) 46vw, 92vw"
                    className="h-44 w-full object-cover"
                    unoptimized={remote}
                  />
                  <span className="absolute left-3 top-3 whitespace-nowrap rounded-md bg-violet-accent px-2.5 py-1 text-[11px] font-semibold text-white shadow">
                    {course.accessType === 'paid' ? 'Paid' : priceLabel(course)}
                  </span>
                  <span
                    aria-hidden="true"
                    className="absolute right-3 top-3 inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur"
                  >
                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 20s-7-4.4-7-9.2A4 4 0 0 1 12 8a4 4 0 0 1 7 2.8C19 15.6 12 20 12 20Z" />
                    </svg>
                  </span>
                </div>

                <div className="flex flex-1 flex-col p-4">
                  <p className="text-[11px] uppercase tracking-wide text-ink-muted">{course.category.name}</p>
                  <h3 className="mt-1 line-clamp-2 text-lg font-bold leading-snug tracking-tight text-ink-primary">
                    <Link href={`/courses/${course.slug}`} className="hover:underline">
                      {course.title}
                    </Link>
                  </h3>
                  <p className="mt-2 text-xs text-ink-secondary">
                    {course.lessonCount} lessons · {formatDuration(course.durationMinutes)}
                  </p>

                  <p className="mt-3 text-lg font-extrabold text-ink-primary">
                    {course.accessType === 'paid' ? formatMoney(course.price) : priceLabel(course)}
                  </p>

                  <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-violet-accent/25 text-[11px] font-bold text-violet-accent"
                      >
                        {initials(instructor)}
                      </span>
                      <span className="truncate text-xs text-ink-secondary">{instructor}</span>
                    </span>
                    <Link
                      href={`/courses/${course.slug}`}
                      className="shrink-0 rounded-full bg-violet-accent/15 px-3 py-1.5 text-xs font-semibold text-violet-accent transition-colors hover:bg-violet-accent/25"
                    >
                      Enroll Now
                    </Link>
                  </div>
                </div>
              </article>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
