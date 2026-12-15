import Image from 'next/image';
import Link from 'next/link';
import { courseImage } from '@/lib/catalogue/course-image';
import { formatDuration, formatMoney } from '@/lib/money';
import type { CourseSummary } from '@/modules/catalogue';

/**
 * Course card (SN-UIS-001 s9.1), drawn to the Product Owner's catalogue mock of 12 December 2026.
 *
 * The mock shows a star rating with a review count, a struck-through compare-at price and a
 * wishlist heart. Course reviews now exist (P8-48) and show on the course page; this card still
 * carries only what the catalogue read answers — the price pill, the lesson meta, the price, the
 * instructor and the enrol link — because the catalogue projection has no rating field.
 */
function initials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

function badgeOf(course: CourseSummary): { label: string; tone: string } {
  if (course.accessType === 'free_referral') {
    return { label: 'Referrals', tone: 'bg-tile-orange' };
  }
  if (course.accessType === 'free') {
    return { label: 'Free', tone: 'bg-tile-green' };
  }
  // A course is "New" for its first month. Nothing else on the mock's badge list can be derived
  // from the catalogue today (no reviews, no curated "bestseller" flag), so a plain paid course
  // wears its category instead of an invented label.
  const published = course.publishedAt ? new Date(course.publishedAt).getTime() : 0;
  const month = 30 * 24 * 60 * 60 * 1000;
  if (published && Date.now() - published < month) {
    return { label: 'New', tone: 'bg-tile-blue' };
  }
  return { label: course.category.name, tone: 'bg-tile-violet' };
}

export function CourseCard({ course, layout = 'grid' }: { course: CourseSummary; layout?: 'grid' | 'list' }) {
  const { src, remote } = courseImage(course);
  const badge = badgeOf(course);
  const free = course.accessType !== 'paid';
  const instructor = course.instructor ? course.instructor.displayName : 'SkillNation';
  const priceLabel = free
    ? course.accessType === 'free_referral'
      ? 'Referrals'
      : 'Free'
    : formatMoney(course.price);

  const image = (
    <div
      className={`relative overflow-hidden rounded-xl bg-category-practical/25 ${
        layout === 'list' ? 'aspect-video sm:w-64 sm:shrink-0' : 'aspect-video'
      }`}
    >
      <Image
        src={src}
        alt=""
        width={remote ? 640 : 1392}
        height={remote ? 360 : 752}
        sizes={layout === 'list' ? '(min-width: 640px) 16rem, 92vw' : '(min-width: 1280px) 22rem, (min-width: 480px) 45vw, 92vw'}
        className="h-full w-full object-cover"
        unoptimized={remote}
      />
      <span
        className={`absolute left-3 top-3 whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-bold text-white shadow ${badge.tone}`}
      >
        {badge.label}
      </span>
    </div>
  );

  const body = (
    <div className="flex min-w-0 flex-1 flex-col">
      <h3 className="line-clamp-2 text-lg font-bold leading-snug tracking-tight text-ink-primary">
        <Link href={`/courses/${course.slug}`} className="hover:underline">
          {course.title}
        </Link>
      </h3>

      <p className="mt-2 text-xs text-ink-secondary">
        {course.lessonCount} {course.lessonCount === 1 ? 'lesson' : 'lessons'} ·{' '}
        {formatDuration(course.durationMinutes)} · {course.category.name}
      </p>

      <div className="mt-3 flex items-center justify-between gap-3">
        <span className={`text-lg font-extrabold ${free ? 'text-[#34D399]' : 'text-[#F5B920]'}`}>
          {priceLabel}
        </span>
        <span className="text-[11px] uppercase tracking-wide text-ink-muted">{course.level}</span>
      </div>

      <div className="mt-auto flex items-center justify-between gap-2 border-t border-white/5 pt-3">
        <span className="flex min-w-0 items-center gap-2">
          <span
            aria-hidden="true"
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-violet-accent/25 text-[10px] font-bold text-violet-accent"
          >
            {initials(instructor)}
          </span>
          <span className="truncate text-[11px] text-ink-secondary">{instructor}</span>
        </span>
        <Link
          href={`/courses/${course.slug}`}
          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-violet-accent px-3 py-1.5 text-[11px] font-bold text-white transition-colors hover:bg-violet-accent/85"
        >
          Enroll Now
          <svg viewBox="0 0 24 24" className="h-3 w-3" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4">
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
          </svg>
        </Link>
      </div>
    </div>
  );

  return (
    <article
      className={`group flex h-full overflow-hidden rounded-2xl border border-white/10 bg-surface-raised/80 p-3 transition-transform duration-200 hover:-translate-y-0.5 hover:border-white/25 ${
        layout === 'list' ? 'flex-col gap-3 sm:flex-row' : 'flex-col gap-3'
      }`}
    >
      {image}
      <div className="flex flex-1 flex-col px-1 pb-1">{body}</div>
    </article>
  );
}
