import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BookmarkToggle } from '@/components/bookmarks/bookmark-toggle';
import { EnrolButton } from '@/components/catalogue/enrol-button';
import { CategoryIcon, categoryTileClass } from '@/components/catalogue/category-icon';
import { ReferralCapture } from '@/components/learner/referral-capture';
import { StarRating } from '@/components/reviews/star-rating';
import { getPageActor } from '@/lib/auth/page-actor';
import { courseImage } from '@/lib/catalogue/course-image';
import { getSiteUrl } from '@/lib/site-url';
import {
  getCourseBySlug,
  getReferralRequirement,
  listCourses,
  type CourseDetail,
  type CourseSummary,
  type CurriculumChapter,
} from '@/modules/catalogue';
import { getMyEnrolment, hasEntitlement } from '@/modules/enrolment';
import { hasBookmark } from '@/modules/bookmarks';
import { getCourseReviews } from '@/modules/reviews';
import { toggleHelpfulAction } from '@/app/(learner)/my-reviews/actions';
import { formatDuration, formatMoney } from '@/lib/money';
import { orderMessage } from '@/lib/orders/messages';
import { paymentsEnabled } from '@/lib/settings';
import { startPurchase } from './actions';

/**
 * Course detail (SN-UIS-001 s3.3, SN-WF-001 s4), drawn to the Product Owner's mock of 13 December
 * 2026. Lesson content is gated server-side.
 *
 * The rating and review count come from `reviews.reviews` (P8-48), and the Reviews section shows
 * the aggregate, the star distribution and the published reviews. The mock's student count, the
 * compare-at price with its "60% OFF" pill and the countdown are not drawn: the public page has no
 * student count to read, and the site sells no course at a reduced price. The tabs are links to
 * the sections this page really has, so there is no FAQs tab. The bookmark button saves the
 * course for the signed-in learner.
 */
export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const siteUrl = getSiteUrl();

  try {
    const course = await getCourseBySlug(slug);
    if (!course) {
      return { title: 'Course not found', robots: { index: false, follow: false } };
    }

    const url = `${siteUrl}/courses/${course.slug}`;
    const description =
      course.subtitle?.trim() || course.description?.trim() || `Learn ${course.title} on ednori.`;

    return {
      title: course.title,
      description,
      alternates: { canonical: url },
      openGraph: {
        title: course.title,
        description,
        url,
        type: 'article',
      },
      robots: { index: true, follow: true },
    };
  } catch {
    return { title: 'Course', robots: { index: false, follow: false } };
  }
}

function ArrowIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
    </svg>
  );
}

function Check() {
  return (
    <span
      aria-hidden="true"
      className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-violet-accent/25 text-violet-accent"
    >
      <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="3">
        <path strokeLinecap="round" strokeLinejoin="round" d="m5 13 4 4L19 7" />
      </svg>
    </span>
  );
}

function PlayBadge({ className = 'h-14 w-14' }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-center justify-center rounded-full bg-violet-accent/90 text-white shadow-xl shadow-black/40 ${className}`}
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
        <path d="M8 5.5v13l11-6.5Z" />
      </svg>
    </span>
  );
}

const BENEFIT_ICONS = ['lifetime', 'certificate', 'refund'] as const;

function BenefitIcon({ name }: { name: (typeof BENEFIT_ICONS)[number] }) {
  const common = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, 'aria-hidden': true } as const;
  if (name === 'certificate') {
    return (
      <svg {...common} className="h-5 w-5">
        <circle cx="12" cy="9.5" r="5.5" />
        <path strokeLinecap="round" strokeLinejoin="round" d="m8.5 14-1.2 6.5L12 18l4.7 2.5L15.5 14" />
      </svg>
    );
  }
  if (name === 'refund') {
    return (
      <svg {...common} className="h-5 w-5">
        <path strokeLinecap="round" strokeLinejoin="round" d="M4 12a8 8 0 1 0 3-6.2V3" />
        <path strokeLinecap="round" d="M4 3v3.5h3.5" />
        <path strokeLinecap="round" d="M12 8.5V12l2.5 1.5" />
      </svg>
    );
  }
  return (
    <svg {...common} className="h-5 w-5">
      <path strokeLinecap="round" d="M8.5 12a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm7 0a3 3 0 1 0 0-6" />
      <path strokeLinecap="round" d="M2.5 20a6 6 0 0 1 12 0M15 14.5a5.2 5.2 0 0 1 6.5 5" />
    </svg>
  );
}

function Curriculum({ chapters }: { chapters: CurriculumChapter[] }) {
  return (
    <div className="mt-4 space-y-3">
      {chapters.map((chapter) => {
        const minutes = chapter.lessons.reduce(
          (total, lesson) => total + (lesson.durationSeconds ?? 0) / 60,
          0,
        );
        return (
          <details
            key={chapter.id}
            open={chapter.position === 1}
            className="rounded-2xl border border-white/10 bg-surface-raised/60 p-4"
          >
            <summary className="flex cursor-pointer flex-wrap items-center gap-3 text-sm font-semibold text-ink-primary">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-violet-accent text-xs font-bold text-white">
                {chapter.position}
              </span>
              <span className="min-w-0 flex-1">{chapter.title}</span>
              <span className="text-xs font-normal text-ink-muted">
                {chapter.lessons.length} {chapter.lessons.length === 1 ? 'Lesson' : 'Lessons'}
                {minutes > 0 ? ` · ${formatDuration(Math.round(minutes))}` : ''}
              </span>
              <svg viewBox="0 0 24 24" className="h-4 w-4 text-ink-secondary" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="m6 9 6 6 6-6" />
              </svg>
            </summary>
            <ul className="mt-3 space-y-2 border-t border-white/5 pt-3">
              {chapter.lessons.map((lesson) => (
                <li key={lesson.id} className="flex items-center justify-between gap-3 text-sm">
                  <span className="flex min-w-0 items-center gap-2 text-ink-secondary">
                    {lesson.locked && (
                      <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4 shrink-0 text-ink-muted" fill="currentColor">
                        <path d="M10 1a4 4 0 0 0-4 4v2H5a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-1V5a4 4 0 0 0-4-4Zm-2 6V5a2 2 0 1 1 4 0v2H8Z" />
                      </svg>
                    )}
                    <span className={`truncate ${lesson.locked ? 'text-ink-muted' : 'text-ink-primary'}`}>
                      {lesson.title}
                    </span>
                    {lesson.isPreview && (
                      <span className="shrink-0 rounded-full bg-ember-from/15 px-2 py-0.5 text-[11px] uppercase tracking-wide text-ember-from">
                        Preview
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 text-xs text-ink-muted">
                    {lesson.durationSeconds ? formatDuration(Math.round(lesson.durationSeconds / 60)) : '—'}
                  </span>
                </li>
              ))}
            </ul>
          </details>
        );
      })}
    </div>
  );
}

function RelatedCard({ course }: { course: CourseSummary }) {
  const { src, remote } = courseImage(course);
  const free = course.accessType !== 'paid';
  return (
    <Link
      href={`/courses/${course.slug}`}
      className="group flex items-center gap-3 rounded-xl border border-white/10 bg-surface-raised/60 p-2.5 transition-colors hover:border-white/25"
    >
      <span className="relative block h-14 w-20 shrink-0 overflow-hidden rounded-lg bg-category-practical/25">
        <Image src={src} alt="" width={remote ? 640 : 1392} height={remote ? 360 : 752} sizes="5rem" className="h-full w-full object-cover" unoptimized={remote} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 block text-sm font-semibold leading-snug text-ink-primary">{course.title}</span>
        <span className={`mt-1 block text-sm font-bold ${free ? 'text-[#34D399]' : 'text-[#F5B920]'}`}>
          {free ? 'Free' : formatMoney(course.price)}
        </span>
      </span>
      <span
        aria-hidden="true"
        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-violet-accent text-white transition-transform group-hover:translate-x-0.5"
      >
        <ArrowIcon className="h-3.5 w-3.5" />
      </span>
    </Link>
  );
}

export default async function CourseDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  const query = await searchParams;

  // A failed read must not be reported as 404: that tells the visitor the course does not exist
  // when the catalogue is merely unreachable (SN-API-012 distinguishes absent from unavailable).
  // Rethrowing hands it to this route's error boundary, which answers with a server error.
  let course: CourseDetail | null;
  try {
    course = await getCourseBySlug(slug);
  } catch (error) {
    console.error('[catalogue] course read failed:', error instanceof Error ? error.message : 'unknown error');
    throw error;
  }

  if (!course) notFound();

  const isPaid = course.accessType === 'paid';
  const totalLessons = course.lessonCount;
  const lessons = course.chapters.flatMap((chapter) => chapter.lessons);
  const previewLesson = lessons.find((lesson) => lesson.isPreview) ?? null;

  // Related courses come from the same category. A failed read only loses the rail card.
  const related = await listCourses({ category: course.category.slug, limit: '6' })
    .then((output) => output.result.items.filter((item) => item.id !== course.id).slice(0, 2))
    .catch(() => [] as CourseSummary[]);

  // SN-UIS-001 s3.3: free → enrol, entitled → "Continue learning". Both decisions are server-side.
  const actor = await getPageActor();
  const enrolment = actor ? await getMyEnrolment(actor.id, course.id) : null;
  // Reviews and the learner's bookmark state. A failed read only drops these blocks.
  const [reviewPage, bookmarkSaved] = await Promise.all([
    getCourseReviews(course.id, actor?.id ?? null).catch(() => null),
    actor ? hasBookmark(actor.id, 'course', course.id).catch(() => false) : Promise.resolve(false),
  ]);
  const reviews = reviewPage?.reviews ?? [];
  const reviewSummary = reviewPage?.summary ?? {
    average: 0,
    reviewCount: 0,
    stars: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
  };
  const myReview = reviews.find((review) => review.isMine) ?? null;
  const firstLesson = lessons[0] ?? null;
  // Slice E: a learner who already holds the purchase entitlement is not offered the Buy control.
  const entitled = actor && !enrolment ? await hasEntitlement(actor.id, course.id) : false;
  // SN-ORD-001 §4.7/D7: the Buy control is rendered only while the payments flag is on, and the
  // paid price stays a read-only figure with it off.
  const canBuy = isPaid && !enrolment && !entitled && (await paymentsEnabled());
  // SN-FS-REF-001 F08: a `free_referral` course is not free to enrol on. The card shows the
  // threshold and the caller's own progress; the counts are theirs, never another learner's.
  const referral =
    course.accessType === 'free_referral'
      ? await getReferralRequirement(course.id, actor?.id ?? null)
      : null;
  const paymentError = orderMessage(query.error);
  // F02/F03: a referral link records its click once and keeps the code for registration. Only a
  // well-shaped code reaches the capture; the server validates it again.
  const rawRef = typeof query.ref === 'string' ? query.ref.trim().toUpperCase() : null;
  const referralCode =
    rawRef && /^[2-9A-HJKMNP-TV-Z]{8}$/.test(rawRef) && course.accessType === 'free_referral'
      ? rawRef
      : null;

  const image = courseImage(course);
  const accessLabel = isPaid ? 'Paid course' : referral ? 'Referral unlock' : 'Free course';
  const priceLabel = isPaid ? formatMoney(course.price) : referral ? 'Free with referrals' : 'Free';
  const priceNote = isPaid
    ? 'One-time payment · lifetime access'
    : referral
      ? `Free after ${referral.threshold} qualified referrals`
      : 'No payment required · lifetime access';
  const lastUpdated = course.publishedAt
    ? new Date(course.publishedAt).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })
    : null;
  const instructor = course.instructor;
  const instructorInitials = instructor
    ? instructor.displayName
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? '')
        .join('')
    : '';

  const tabs = [
    { href: '#overview', label: 'Course Overview' },
    { href: '#curriculum', label: 'Curriculum' },
    ...(instructor ? [{ href: '#instructor', label: 'Instructor' }] : []),
    { href: '#reviews', label: `Reviews (${reviewSummary.reviewCount})` },
  ];

  const nextLessonHref = enrolment
    ? `/learn/${course.id}/${enrolment.chapters.flatMap((c) => c.lessons).find((l) => !l.completed)?.id ?? firstLesson?.id ?? ''}`
    : firstLesson
      ? `/learn/${course.id}/${firstLesson.id}`
      : null;

  return (
    <main className="mx-auto max-w-page px-5 py-7 sm:px-8">
      {referralCode && <ReferralCapture code={referralCode} courseId={course.id} />}

      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-sm text-ink-secondary">
        <Link href={actor ? '/dashboard' : '/'} className="hover:text-ink-primary">
          {actor ? 'Dashboard' : 'Home'}
        </Link>
        <span aria-hidden="true" className="text-ink-muted">
          ›
        </span>
        <Link href="/courses" className="hover:text-ink-primary">
          All Courses
        </Link>
        <span aria-hidden="true" className="text-ink-muted">
          ›
        </span>
        <Link href={`/categories/${course.category.slug}`} className="hover:text-ink-primary">
          {course.category.name}
        </Link>
        <span aria-hidden="true" className="text-ink-muted">
          ›
        </span>
        <span className="text-ink-primary">{course.title}</span>
      </nav>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_22rem] lg:items-start">
        <div className="min-w-0 lg:col-start-1 lg:row-start-1">
          {/* Hero */}
          <div className="grid gap-5 sm:grid-cols-[minmax(0,20rem)_1fr] sm:items-start">
            <div className="relative aspect-video overflow-hidden rounded-2xl bg-category-practical/25 ring-1 ring-white/10">
              <Image
                src={image.src}
                alt=""
                width={image.remote ? 640 : 1392}
                height={image.remote ? 360 : 752}
                priority
                sizes="(min-width: 640px) 20rem, 92vw"
                className="h-full w-full object-cover"
                unoptimized={image.remote}
              />
              <span className="absolute left-3 top-3 rounded-full bg-violet-accent px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-white shadow">
                {accessLabel}
              </span>
              {previewLesson && (
                <a
                  href={`/learn/${course.id}/${previewLesson.id}`}
                  className="absolute inset-0 flex items-center justify-center bg-surface-base/25 transition-colors hover:bg-surface-base/10"
                  aria-label="Preview this course"
                >
                  <PlayBadge />
                </a>
              )}
              <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-surface-base/85 px-3 py-1 text-xs font-semibold text-ink-primary">
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="8.5" />
                  <path strokeLinecap="round" d="M12 7.5V12l3 1.6" />
                </svg>
                {formatDuration(course.durationMinutes)}
              </span>
            </div>

            <div className="min-w-0">
              <Link
                href={`/categories/${course.category.slug}`}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold text-white ${categoryTileClass(course.category.slug)}`}
              >
                <CategoryIcon slug={course.category.slug} className="h-3.5 w-3.5" />
                {course.category.name}
              </Link>
              <h1 className="mt-2 text-2xl font-extrabold leading-tight tracking-[-0.02em] sm:text-3xl lg:text-[2.35rem]">
                {course.title}
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-ink-secondary sm:text-base">
                {course.subtitle?.trim() || course.description?.trim() || `Learn ${course.title} on ednori.`}
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-3">
                {reviewSummary.reviewCount > 0 ? (
                  <a
                    href="#reviews"
                    className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-surface-raised/60 px-3 py-1.5 text-xs transition-colors hover:border-white/25"
                  >
                    <StarRating value={reviewSummary.average} size="h-3.5 w-3.5" />
                    <span className="font-bold text-ink-primary">{reviewSummary.average.toFixed(1)}</span>
                    <span className="text-ink-secondary">
                      ({reviewSummary.reviewCount} {reviewSummary.reviewCount === 1 ? 'review' : 'reviews'})
                    </span>
                  </a>
                ) : (
                  <span className="text-xs text-ink-muted">No reviews yet</span>
                )}
                <BookmarkToggle
                  kind="course"
                  targetId={course.id}
                  initialActive={bookmarkSaved}
                  nextPath={`/courses/${course.slug}`}
                />
              </div>

              <dl className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-ink-secondary">
                <div className="flex items-center gap-2">
                  <span aria-hidden="true" className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-tile-violet text-white">
                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v18H6.5A2.5 2.5 0 0 0 4 23Z" />
                      <path strokeLinecap="round" d="M4 5.5v15" />
                    </svg>
                  </span>
                  <div>
                    <dt className="sr-only">Lessons</dt>
                    <dd>
                      <span className="font-bold text-ink-primary">{totalLessons}</span> lessons
                    </dd>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span aria-hidden="true" className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-tile-orange text-white">
                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M4 19h16M7 16V9m5 7V5m5 11v-4" />
                    </svg>
                  </span>
                  <div>
                    <dt className="sr-only">Level</dt>
                    <dd className="capitalize">{course.level}</dd>
                  </div>
                </div>
              </dl>

              <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-white/5 pt-4">
                {instructor && (
                  <div className="flex items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-violet-accent/25 text-xs font-bold text-violet-accent"
                    >
                      {instructorInitials}
                    </span>
                    <span>
                      <span className="block text-[11px] text-ink-muted">Created by</span>
                      <Link href={`/instructors/${instructor.slug}`} className="text-sm font-semibold text-ink-primary hover:underline">
                        {instructor.displayName}
                      </Link>
                    </span>
                  </div>
                )}
                {lastUpdated && (
                  <div className="flex items-center gap-2.5">
                    <span aria-hidden="true" className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-tile-blue text-white">
                      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M20 12a8 8 0 1 1-2.6-5.9" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M20 4v4h-4" />
                      </svg>
                    </span>
                    <span>
                      <span className="block text-[11px] text-ink-muted">Last updated</span>
                      <span className="text-sm font-semibold text-ink-primary">{lastUpdated}</span>
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

        </div>

        {/* Price and enrol, first on a phone so the button is never far below the title. */}
        <aside className="lg:col-start-2 lg:row-start-1">
          <div className="rounded-2xl border border-white/10 bg-surface-raised/80 p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-full bg-violet-accent px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-white">
                {accessLabel}
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="8.5" />
                  <path strokeLinecap="round" d="M12 7.5V12l3 1.6" />
                </svg>
                {formatDuration(course.durationMinutes)}
              </span>
            </div>

            <p className={`mt-3 text-3xl font-extrabold tracking-tight ${isPaid ? 'text-[#F5B920]' : 'text-[#34D399]'}`}>
              {priceLabel}
            </p>
            <p className="mt-1 text-xs text-ink-muted">{priceNote}</p>

            {canBuy ? (
              <form action={startPurchase} className="mt-4">
                <input type="hidden" name="slug" value={course.slug} />
                <input type="hidden" name="courseId" value={course.id} />
                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-ember-gradient px-6 py-3 text-sm font-bold text-surface-base"
                >
                  Buy for {formatMoney(course.price)}
                  <ArrowIcon />
                </button>
              </form>
            ) : referral && !entitled ? (
              <div className="mt-4 rounded-xl border border-white/10 bg-surface p-4">
                <p className="text-sm font-semibold text-ink-primary">Unlock this course</p>
                <p className="mt-1 text-sm text-ink-secondary">
                  Share your referral code. When {referral.threshold} friends join and confirm their
                  address, this course unlocks for you at no cost.
                </p>
                {actor ? (
                  <p className="mt-2 text-sm text-ink-secondary">
                    {referral.unlocked
                      ? 'Unlocked. Enrol from your unlocks page.'
                      : `${referral.qualifiedCount} of ${referral.threshold} qualified · ${referral.remaining} to go`}
                  </p>
                ) : (
                  <div className="mt-2 text-sm text-ink-secondary">
                    <p>Sign in to see your own progress toward this course.</p>
                    <Link
                      className="mt-2 inline-block text-ember-from"
                      href={`/register${referralCode ? `?ref=${referralCode}&course=${course.id}` : ''}`}
                    >
                      Create a free account
                    </Link>
                  </div>
                )}
                <p className="mt-2 text-sm text-ink-secondary">The chapters marked Preview are open to read now.</p>
              </div>
            ) : isPaid && !entitled ? (
              // D7: with payments off, a paid course is a read-only price — it must never offer
              // the free enrol control as if the course were free.
              <p className="mt-4 rounded-xl border border-white/10 bg-surface p-4 text-sm text-ink-secondary">
                Paid enrolment is not open yet. This course is not on sale.
              </p>
            ) : (
              <EnrolButton
                slug={course.slug}
                enrolled={enrolment !== null}
                eligible={actor !== null}
                email={actor?.email ?? null}
                entitled={entitled}
                nextLessonHref={nextLessonHref}
              />
            )}

            {previewLesson && (
              <a
                href={`/learn/${course.id}/${previewLesson.id}`}
                className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-full border border-white/25 px-6 py-3 text-sm font-semibold text-ink-primary transition-colors hover:border-white/50"
              >
                <PlayBadge className="h-5 w-5" />
                Preview Course
              </a>
            )}

            {paymentError && (
              <p role="alert" className="mt-3 text-sm text-ink-secondary">
                {paymentError}
              </p>
            )}

            <ul className="mt-5 space-y-2.5 border-t border-white/10 pt-4 text-sm text-ink-secondary">
              {BENEFIT_ICONS.map((icon) => (
                <li key={icon} className="flex items-center gap-2.5">
                  <span aria-hidden="true" className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-violet-accent/20 text-violet-accent">
                    <BenefitIcon name={icon} />
                  </span>
                  {icon === 'lifetime' ? 'Lifetime access' : icon === 'certificate' ? 'Certificate of completion' : '7-day refund policy'}
                </li>
              ))}
            </ul>
          </div>
        </aside>

        <div className="min-w-0 lg:col-start-1 lg:row-start-2">
          {/* Tabs */}
          <nav aria-label="Course sections" className="mt-7 overflow-x-auto rounded-xl border border-white/10 bg-surface-raised/50 p-1">
            <ul className="flex min-w-max items-center gap-1">
              {tabs.map((tab, index) => (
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

          {/* Overview */}
          <section id="overview" aria-labelledby="about-this-course" className="mt-6 scroll-mt-24 rounded-2xl border border-white/10 bg-surface-raised/50 p-5 sm:p-6">
            <h2 id="about-this-course" className="flex items-center gap-3 text-xl font-extrabold tracking-tight text-ink-primary sm:text-2xl">
              <span aria-hidden="true" className="inline-block h-1 w-7 rounded bg-ember-from" />
              About This Course
            </h2>

            <div className="mt-4 grid gap-6 lg:grid-cols-[1.15fr_1fr]">
              <div>
                <p className="text-sm leading-relaxed text-ink-secondary">
                  {course.description?.trim() ||
                    `${course.title} is part of the ${course.category.name} category on ednori. It has ${totalLessons} ${
                      totalLessons === 1 ? 'lesson' : 'lessons'
                    } and takes about ${formatDuration(course.durationMinutes)}.`}
                </p>

                {course.requirements.length > 0 && (
                  <div className="mt-4">
                    <h3 className="text-sm font-bold text-ink-primary">Requirements</h3>
                    <ul className="mt-2 space-y-1.5 text-sm text-ink-secondary">
                      {course.requirements.map((requirement) => (
                        <li key={requirement} className="flex gap-2">
                          <Check />
                          {requirement}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <dl className="grid grid-cols-2 gap-3 self-start rounded-xl border border-white/10 bg-surface-overlay/40 p-4 text-sm">
                {[
                  { label: 'Lessons', value: `${totalLessons}` },
                  { label: 'Chapters', value: `${course.chapters.length}` },
                  { label: 'Duration', value: formatDuration(course.durationMinutes) },
                  { label: 'Level', value: course.level },
                ].map((item) => (
                  <div key={item.label}>
                    <dt className="text-[11px] uppercase tracking-wide text-ink-muted">{item.label}</dt>
                    <dd className="mt-0.5 font-semibold capitalize text-ink-primary">{item.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </section>

          {/* Curriculum */}
          <section id="curriculum" aria-labelledby="course-curriculum" className="mt-6 scroll-mt-24 rounded-2xl border border-white/10 bg-surface-raised/50 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="course-curriculum" className="flex items-center gap-3 text-xl font-extrabold tracking-tight text-ink-primary sm:text-2xl">
                <span aria-hidden="true" className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-tile-orange text-white">
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9">
                    <path strokeLinecap="round" strokeLinejoin="round" d="m12 3 9 5-9 5-9-5Z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="m3 13 9 5 9-5" />
                  </svg>
                </span>
                Course Curriculum
              </h2>
              <p className="text-sm text-ink-secondary">
                {totalLessons} {totalLessons === 1 ? 'Lesson' : 'Lessons'} · {formatDuration(course.durationMinutes)}
              </p>
            </div>

            {course.chapters.length === 0 ? (
              <p className="mt-4 text-sm text-ink-secondary">Lessons appear here once the curriculum is published.</p>
            ) : (
              <Curriculum chapters={course.chapters} />
            )}
          </section>

          {/* Instructor */}
          {instructor && (
            <section id="instructor" aria-labelledby="course-instructor" className="mt-6 scroll-mt-24 rounded-2xl border border-white/10 bg-surface-raised/50 p-5 sm:p-6">
              <h2 id="course-instructor" className="flex items-center gap-3 text-xl font-extrabold tracking-tight text-ink-primary sm:text-2xl">
                <span aria-hidden="true" className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-tile-violet text-white">
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9">
                    <circle cx="12" cy="8" r="3.5" />
                    <path strokeLinecap="round" d="M4.5 20a7.5 7.5 0 0 1 15 0" />
                  </svg>
                </span>
                Instructor
              </h2>
              <div className="mt-4 flex items-center gap-3">
                <span aria-hidden="true" className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-violet-accent/25 text-sm font-bold text-violet-accent">
                  {instructorInitials}
                </span>
                <div>
                  <Link href={`/instructors/${instructor.slug}`} className="text-base font-bold text-ink-primary hover:underline">
                    {instructor.displayName}
                  </Link>
                  <p className="text-sm text-ink-secondary">Teaches {course.category.name}</p>
                </div>
              </div>
            </section>
          )}

          {/* Reviews */}
          <section
            id="reviews"
            aria-labelledby="course-reviews"
            className="mt-6 scroll-mt-24 rounded-2xl border border-white/10 bg-surface-raised/50 p-5 sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2
                id="course-reviews"
                className="flex items-center gap-3 text-xl font-extrabold tracking-tight text-ink-primary sm:text-2xl"
              >
                <span aria-hidden="true" className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-tile-yellow text-white">
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 5.5h16v11H9l-4 3.5V16.5" />
                    <path strokeLinecap="round" d="M8.5 9.5h7m-7 3h4" />
                  </svg>
                </span>
                Learner Reviews
              </h2>
              {actor && enrolment && !myReview && (
                <Link
                  href={`/my-reviews/write?course=${course.id}`}
                  className="inline-flex items-center gap-2 rounded-full border border-violet-accent/70 bg-violet-accent/20 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-violet-accent/30"
                >
                  Write a review
                </Link>
              )}
              {myReview && (
                <Link
                  href={`/my-reviews/write?course=${course.id}`}
                  className="inline-flex items-center gap-2 rounded-full border border-violet-accent/70 bg-violet-accent/20 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-violet-accent/30"
                >
                  Edit your review
                </Link>
              )}
            </div>

            {reviewSummary.reviewCount === 0 ? (
              <p className="mt-4 text-sm text-ink-secondary">
                No reviews yet.{' '}
                {actor && enrolment
                  ? 'Share your experience so other learners know what to expect.'
                  : 'Learners who are enrolled in this course can write a review.'}
              </p>
            ) : (
              <div className="mt-5 grid gap-6 lg:grid-cols-[15rem_1fr]">
                <div className="self-start rounded-xl border border-white/10 bg-surface-overlay/40 p-4 sm:text-center">
                  <p className="text-4xl font-extrabold leading-none tracking-tight">{reviewSummary.average.toFixed(1)}</p>
                  <div className="mt-2 flex sm:justify-center">
                    <StarRating value={reviewSummary.average} size="h-4 w-4" />
                  </div>
                  <p className="mt-1 text-xs text-ink-secondary">
                    Based on {reviewSummary.reviewCount} {reviewSummary.reviewCount === 1 ? 'review' : 'reviews'}
                  </p>
                  <ul className="mt-4 space-y-1.5">
                    {[5, 4, 3, 2, 1].map((star) => {
                      const count = reviewSummary.stars[star as 1 | 2 | 3 | 4 | 5];
                      const percent =
                        reviewSummary.reviewCount > 0
                          ? Math.round((count / reviewSummary.reviewCount) * 100)
                          : 0;
                      return (
                        <li key={star} className="flex items-center gap-2 text-[11px]">
                          <span className="w-11 shrink-0 text-ink-secondary">{star} {star === 1 ? 'star' : 'stars'}</span>
                          <span className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-surface-line">
                            <span
                              className="block h-full rounded-full bg-[#FBBF24]"
                              style={{ width: `${percent}%` }}
                            />
                          </span>
                          <span className="w-8 shrink-0 text-right text-ink-muted">{percent}%</span>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                <ul className="space-y-4">
                  {reviews.map((review) => {
                    const reviewDate = new Date(review.createdAt).toLocaleDateString('en-GB', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    });
                    const authorInitials = review.authorName
                      .trim()
                      .split(/\s+/)
                      .filter(Boolean)
                      .slice(0, 2)
                      .map((part) => part[0]?.toUpperCase() ?? '')
                      .join('');
                    return (
                      <li key={review.id} className="rounded-xl border border-white/10 bg-surface-raised/60 p-4">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <span
                              aria-hidden="true"
                              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-violet-accent/25 text-xs font-bold text-violet-accent"
                            >
                              {authorInitials || 'L'}
                            </span>
                            <span>
                              <span className="block text-sm font-semibold text-ink-primary">
                                {review.authorName}
                                {review.isMine && <span className="text-ink-muted"> (you)</span>}
                              </span>
                              <span className="mt-0.5 flex flex-wrap items-center gap-2">
                                <StarRating value={review.rating} size="h-3.5 w-3.5" />
                                <span className="text-[11px] text-ink-muted">{reviewDate}</span>
                              </span>
                            </span>
                          </div>
                          {actor && !review.isMine ? (
                            <form action={toggleHelpfulAction}>
                              <input type="hidden" name="reviewId" value={review.id} />
                              <input type="hidden" name="next" value={`/courses/${course.slug}#reviews`} />
                              <button
                                type="submit"
                                aria-pressed={review.helpfulByMe}
                                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                                  review.helpfulByMe
                                    ? 'border-violet-accent/70 bg-violet-accent/20 text-white'
                                    : 'border-white/20 text-ink-secondary hover:border-white/40 hover:text-ink-primary'
                                }`}
                              >
                                <svg viewBox="0 0 24 24" aria-hidden="true" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.8">
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M7 11v9H4v-9h3Zm0 0 4-7.5a2 2 0 0 1 3.6 1.6L13.5 10H19a2 2 0 0 1 2 2.4l-1.4 6.1A2 2 0 0 1 17.6 20H7" />
                                </svg>
                                {review.helpfulByMe ? 'Helpful' : 'Mark helpful'} ({review.helpfulCount})
                              </button>
                            </form>
                          ) : (
                            review.helpfulCount > 0 && (
                              <span className="text-[11px] text-ink-muted">
                                {review.helpfulCount} found this helpful
                              </span>
                            )
                          )}
                        </div>
                        {review.body && (
                          <p className="mt-3 whitespace-pre-line break-words text-sm leading-relaxed text-ink-secondary">
                            {review.body}
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </section>
        </div>

        {/* Rail */}
        <aside className="space-y-4 lg:col-start-2 lg:row-start-2">
          {course.outcomes.length > 0 && (
            <section aria-labelledby="what-you-will-learn" className="rounded-2xl border border-white/10 bg-surface-raised/80 p-5">
              <h2 id="what-you-will-learn" className="flex items-center gap-2 text-lg font-extrabold text-ink-primary">
                <span aria-hidden="true" className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-tile-orange text-white">
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9">
                    <circle cx="12" cy="12" r="8" />
                    <circle cx="12" cy="12" r="3.5" />
                  </svg>
                </span>
                What You&rsquo;ll Learn
              </h2>
              <ul className="mt-3 space-y-2 text-sm text-ink-secondary">
                {course.outcomes.map((outcome) => (
                  <li key={outcome} className="flex gap-2">
                    <Check />
                    {outcome}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby="related-courses" className="rounded-2xl border border-white/10 bg-surface-raised/80 p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 id="related-courses" className="flex items-center gap-2 text-lg font-extrabold text-ink-primary">
                <span aria-hidden="true" className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-tile-yellow text-white">
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9">
                    <path strokeLinecap="round" strokeLinejoin="round" d="m12 3 2.5 5.5L20 9l-4 4 1 6-5-2.8L7 19l1-6-4-4 5.5-.5Z" />
                  </svg>
                </span>
                Related Courses
              </h2>
              <Link
                href={`/categories/${course.category.slug}`}
                className="inline-flex items-center gap-1 rounded-full border border-white/20 px-3 py-1.5 text-xs font-semibold text-ink-secondary hover:border-white/40 hover:text-ink-primary"
              >
                View All
                <ArrowIcon className="h-3 w-3" />
              </Link>
            </div>

            {related.length === 0 ? (
              <p className="mt-3 text-sm text-ink-muted">No other course in this category yet.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {related.map((item) => (
                  <li key={item.id}>
                    <RelatedCard course={item} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </main>
  );
}
