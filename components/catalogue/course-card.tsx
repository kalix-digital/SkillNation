import Link from 'next/link';
import type { CourseSummary } from '@/modules/catalogue';
import { formatDuration, formatMoney } from '@/lib/money';

/** Course card (SN-UIS-001 s9.1): one link, price or Free pill, category, title, meta, instructor. */
export function CourseCard({ course }: { course: CourseSummary }) {
  // A referral-gated course is not free to enrol on, so it must not wear the Free pill
  // (SN-FS-REF-001 F08).
  const priceLabel =
    course.accessType === 'paid'
      ? formatMoney(course.price)
      : course.accessType === 'free_referral'
        ? 'Referrals'
        : 'Free';

  return (
    <article className="group relative rounded-card border border-surface-line bg-surface-raised transition-transform duration-200 hover:-translate-y-0.5 hover:border-ink-muted">
      <Link href={`/courses/${course.slug}`} className="block p-4">
        <div className="relative mb-4 aspect-video rounded-xl bg-category-practical/25">
          <span className="absolute left-3 top-3 rounded-full bg-surface-base/85 px-3 py-1 text-xs font-semibold text-ink-primary">
            {priceLabel}
          </span>
        </div>

        <p className="text-xs uppercase tracking-wide text-ink-muted">{course.category.name}</p>
        <h3 className="mt-1 line-clamp-2 text-base font-semibold leading-snug text-ink-primary">
          {course.title}
        </h3>

        <p className="mt-2 text-sm text-ink-secondary">
          {course.lessonCount} lessons · {formatDuration(course.durationMinutes)}
        </p>

        <p className="mt-3 text-sm text-ink-muted">
          {course.instructor ? course.instructor.displayName : 'SkillNation'}
        </p>
      </Link>
    </article>
  );
}
