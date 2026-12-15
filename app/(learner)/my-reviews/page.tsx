import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { DeleteReviewButton } from '@/components/reviews/delete-review-button';
import { StarRating } from '@/components/reviews/star-rating';
import { SortSelect } from '@/components/learner/sort-select';
import { getPageActor } from '@/lib/auth/page-actor';
import { courseImage } from '@/lib/catalogue/course-image';
import { listMyReviews, type MyReviewStats } from '@/modules/reviews';

export const metadata = { title: 'My Reviews' };

/**
 * My Reviews (Product Owner's sample `My_review_page.png`, 18 December 2026; P8-48).
 *
 * The page follows the sample: the purple banner with the Write a Review button, the four
 * counters (Total Reviews, Average Rating, Helpful Reviews, Total Likes), the review list with
 * Edit and Delete, and the right column with the Review Summary distribution, Quick Actions and
 * the Keep Reviewing card. Every figure is computed from the learner's own rows in
 * `reviews.reviews`; "Helpful Reviews" counts their reviews with at least one vote and "Total
 * Likes" is the sum of votes other learners gave them.
 */
export const dynamic = 'force-dynamic';

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest First' },
  { value: 'oldest', label: 'Oldest First' },
  { value: 'highest', label: 'Highest Rated' },
  { value: 'lowest', label: 'Lowest Rated' },
];

function first(value: string | string[] | undefined): string {
  return typeof value === 'string' ? value : Array.isArray(value) ? value[0] ?? '' : '';
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function StatCard({
  label,
  value,
  tone,
  icon,
  extra,
  foot,
}: {
  label: string;
  value: string;
  tone: string;
  icon: React.ReactNode;
  extra?: React.ReactNode;
  foot?: string;
}) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-white/10 bg-surface-raised/80 p-4">
      <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-white ${tone}`}>{icon}</span>
      <span className="min-w-0">
        <span className="block truncate text-xs text-ink-secondary">{label}</span>
        <span className="flex flex-wrap items-center gap-2">
          <span className="block text-2xl font-extrabold tracking-tight">{value}</span>
          {extra}
        </span>
        {foot && <span className="mt-0.5 block text-[11px] text-ink-muted">{foot}</span>}
      </span>
    </div>
  );
}

function SummaryBars({ stats, counts }: { stats: MyReviewStats; counts: Record<number, number> }) {
  return (
    <ul className="mt-5 space-y-2.5">
      {[5, 4, 3, 2, 1].map((star) => {
        const count = counts[star] ?? 0;
        const percent = stats.total > 0 ? Math.round((count / stats.total) * 100) : 0;
        return (
          <li key={star} className="flex items-center gap-3 text-xs">
            <span className="w-12 shrink-0 text-ink-secondary">
              {star} {star === 1 ? 'Star' : 'Stars'}
            </span>
            <span className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-surface-line">
              <span
                className="block h-full rounded-full"
                style={{
                  width: `${percent}%`,
                  background: star >= 4 ? 'linear-gradient(90deg,#FBBF24,#F59E0B)' : '#A855F7',
                }}
              />
            </span>
            <span className="w-9 shrink-0 text-right text-ink-secondary">{percent}%</span>
          </li>
        );
      })}
    </ul>
  );
}

export default async function MyReviewsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/my-reviews');

  const query = await searchParams;
  const rawSort = first(query.sort);
  const sort = SORT_OPTIONS.some((option) => option.value === rawSort) ? rawSort : 'newest';
  const okMessage = first(query.ok);
  const errorMessage = first(query.error);

  const { reviews, stats } = await listMyReviews(actor.id);

  const sorted = [...reviews];
  if (sort === 'oldest') sorted.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  else if (sort === 'highest') sorted.sort((a, b) => b.rating - a.rating || b.createdAt.localeCompare(a.createdAt));
  else if (sort === 'lowest') sorted.sort((a, b) => a.rating - b.rating || b.createdAt.localeCompare(a.createdAt));
  else sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const counts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const review of reviews) counts[review.rating] = (counts[review.rating] ?? 0) + 1;

  const chatIcon = (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7A2.5 2.5 0 0 1 17.5 16H10l-4 3.5V16H6.5A2.5 2.5 0 0 1 4 13.5v-7Z" />
      <circle cx="9" cy="10" r="1" fill="currentColor" stroke="none" />
      <circle cx="12" cy="10" r="1" fill="currentColor" stroke="none" />
      <circle cx="15" cy="10" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
  const starIcon = (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-6 w-6" fill="currentColor">
      <path d="m12 3 2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 16.9 6.6 19.8l1.1-6.1L3.2 9.4l6.1-.8L12 3Z" />
    </svg>
  );
  const thumbIcon = (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path strokeLinecap="round" strokeLinejoin="round" d="M7 11v9H4v-9h3Zm0 0 4-7.5a2 2 0 0 1 3.6 1.6L13.5 10H19a2 2 0 0 1 2 2.4l-1.4 6.1A2 2 0 0 1 17.6 20H7" />
    </svg>
  );
  const heartIcon = (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-6 w-6" fill="currentColor">
      <path d="M12 20.5s-7.5-4.5-7.5-9.8A4.2 4.2 0 0 1 12 8a4.2 4.2 0 0 1 7.5 2.7c0 5.3-7.5 9.8-7.5 9.8Z" />
    </svg>
  );
  const pencilIcon = (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2">
      <path strokeLinecap="round" strokeLinejoin="round" d="m5 19 1-4L17.5 3.5a1.4 1.4 0 0 1 2 0l1 1a1.4 1.4 0 0 1 0 2L9 18l-4 1Z" />
    </svg>
  );
  const calendarIcon = (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="4" y="5.5" width="16" height="14" rx="2.5" />
      <path strokeLinecap="round" d="M4 10h16M8.5 3.5v4M15.5 3.5v4" />
    </svg>
  );
  const boltIcon = (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4" fill="currentColor">
      <path d="M13 2 5 13.5h5.5L10 22l8-11.5h-5.5L13 2Z" />
    </svg>
  );

  return (
    <div className="mx-auto max-w-[1180px] px-4 py-6 sm:px-6 sm:py-8">
      <section
        aria-label="My reviews"
        className="relative overflow-hidden rounded-3xl border border-white/10 bg-[linear-gradient(115deg,#0D0F1D_0%,#1C1038_45%,#3B1D7A_100%)]"
      >
        <div className="pointer-events-none absolute inset-y-0 left-0 hidden w-[32%] sm:block">
          <Image
            src="/images/reviews-hero.jpg"
            alt=""
            fill
            priority
            sizes="(min-width: 640px) 32vw, 92vw"
            className="object-cover object-left opacity-95 [mask-image:linear-gradient(to_right,black_55%,transparent_100%)]"
          />
        </div>
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-5 p-6 sm:p-8 sm:pl-[34%]">
          <div className="min-w-0">
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              My <span className="text-[#FBBF24]">Reviews</span>
            </h1>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-white/80">
              View and manage your course reviews.
            </p>
          </div>
          <Link
            href="/my-reviews/write"
            className="inline-flex items-center gap-2 rounded-full bg-[linear-gradient(120deg,#A855F7_0%,#6D28D9_100%)] px-5 py-3 text-sm font-bold text-white shadow-lg shadow-black/25 transition-transform duration-200 hover:-translate-y-0.5"
          >
            {pencilIcon}
            Write a Review
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      </section>

      {okMessage && (
        <p role="status" className="mt-4 rounded-xl border border-[#34D399]/40 bg-[#34D399]/10 px-4 py-3 text-sm text-[#A7F3D0]">
          {okMessage}
        </p>
      )}
      {errorMessage && (
        <p role="alert" className="mt-4 rounded-xl border border-red-400/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {errorMessage}
        </p>
      )}

      <div className="mt-6 grid gap-4 min-[520px]:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Reviews"
          value={String(stats.total)}
          tone="bg-[linear-gradient(140deg,#A855F7_0%,#6D28D9_100%)]"
          icon={chatIcon}
          foot="Reviews you published"
        />
        <StatCard
          label="Average Rating"
          value={stats.total > 0 ? stats.average.toFixed(1) : '—'}
          tone="bg-[linear-gradient(140deg,#FBBF24_0%,#F59E0B_100%)]"
          icon={starIcon}
          extra={stats.total > 0 ? <StarRating value={stats.average} size="h-3.5 w-3.5" /> : null}
          foot={`Based on ${stats.total} ${stats.total === 1 ? 'review' : 'reviews'}`}
        />
        <StatCard
          label="Helpful Reviews"
          value={String(stats.helpfulReviews)}
          tone="bg-[linear-gradient(140deg,#818CF8_0%,#4F46E5_100%)]"
          icon={thumbIcon}
          foot={`${stats.fiveStar} five-star ${stats.fiveStar === 1 ? 'review' : 'reviews'}`}
        />
        <StatCard
          label="Total Likes"
          value={String(stats.totalLikes)}
          tone="bg-[linear-gradient(140deg,#C084FC_0%,#7C3AED_100%)]"
          icon={heartIcon}
          foot="Helpful votes from learners"
        />
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <section aria-labelledby="my-reviews-heading" className="rounded-2xl border border-white/10 bg-surface-raised/80 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="my-reviews-heading" className="flex items-center gap-2 text-lg font-extrabold tracking-tight">
              <span aria-hidden="true" className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-tile-violet text-white">
                {starIcon}
              </span>
              My Reviews ({stats.total})
            </h2>
            {reviews.length > 0 && (
              <SortSelect
                key={sort}
                value={sort}
                options={SORT_OPTIONS}
                basePath="/my-reviews"
                label="reviews-sort"
              />
            )}
          </div>

          {reviews.length === 0 ? (
            <div className="mt-5 rounded-xl border border-dashed border-surface-line p-8 text-center">
              <p className="text-sm font-semibold">No reviews yet</p>
              <p className="mx-auto mt-2 max-w-sm text-sm text-ink-secondary">
                Enrol in a course, then share what you learned. Your reviews help other learners
                choose.
              </p>
              <Link
                href="/my-reviews/write"
                className="mt-5 inline-flex items-center gap-2 rounded-full bg-[linear-gradient(120deg,#A855F7_0%,#6D28D9_100%)] px-5 py-2.5 text-xs font-bold text-white transition-opacity hover:opacity-90"
              >
                {pencilIcon}
                Write a Review
              </Link>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-white/5">
              {sorted.map((review) => {
                const image = courseImage({
                  thumbnailUrl: review.thumbnailPath,
                  category: { slug: review.categorySlug },
                });
                return (
                  <li key={review.id} className="py-4 first:pt-0 last:pb-0">
                    <div className="flex flex-col gap-3 sm:flex-row">
                      <div className="relative h-20 w-28 shrink-0 overflow-hidden rounded-xl bg-category-practical/25">
                        <Image
                          src={image.src}
                          alt=""
                          fill
                          sizes="112px"
                          className="object-cover"
                          unoptimized={image.remote}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <h3 className="text-sm font-bold leading-snug text-ink-primary">
                            <Link href={`/courses/${review.courseSlug}`} className="hover:underline">
                              {review.courseTitle}
                            </Link>
                          </h3>
                          <span className="inline-flex shrink-0 items-center gap-1.5 text-[11px] text-ink-muted">
                            {calendarIcon}
                            {formatDate(review.createdAt)}
                          </span>
                        </div>
                        <div className="mt-1.5 flex items-center gap-2">
                          <StarRating value={review.rating} size="h-3.5 w-3.5" />
                          <span className="text-xs font-bold">{review.rating.toFixed(1)}</span>
                        </div>
                        {review.body ? (
                          <p className="mt-2 whitespace-pre-line break-words text-sm leading-relaxed text-ink-secondary">
                            {review.body}
                          </p>
                        ) : (
                          <p className="mt-2 text-sm italic text-ink-muted">No written comment.</p>
                        )}
                        <p className="mt-2 text-[11px] text-ink-muted">
                          {review.helpfulCount > 0
                            ? `${review.helpfulCount} ${review.helpfulCount === 1 ? 'learner found' : 'learners found'} this helpful`
                            : 'No helpful votes yet'}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-wrap items-start gap-2 sm:flex-col">
                        <Link
                          href={`/my-reviews/write?course=${review.courseId}`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-violet-accent/60 px-3 py-2 text-[11px] font-semibold text-white transition-colors hover:bg-violet-accent/15"
                        >
                          {pencilIcon}
                          Edit
                        </Link>
                        <DeleteReviewButton reviewId={review.id} courseTitle={review.courseTitle} />
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <aside className="space-y-4">
          <section aria-labelledby="review-summary-heading" className="rounded-2xl border border-white/10 bg-surface-raised/80 p-5">
            <h2 id="review-summary-heading" className="flex items-center gap-2 text-base font-bold">
              <span aria-hidden="true" className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-tile-violet text-white">
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" d="M5 20V10m7 10V4m7 16v-7" />
                </svg>
              </span>
              Review Summary
            </h2>
            <div className="mt-4 flex items-end gap-4">
              <span className="text-4xl font-extrabold leading-none tracking-tight">
                {stats.total > 0 ? stats.average.toFixed(1) : '—'}
              </span>
              <span>
                <StarRating value={stats.total > 0 ? stats.average : 0} size="h-4 w-4" />
                <span className="mt-1 block text-[11px] text-ink-secondary">
                  Based on {stats.total} {stats.total === 1 ? 'review' : 'reviews'}
                </span>
              </span>
            </div>
            <SummaryBars stats={stats} counts={counts} />
          </section>

          <section aria-labelledby="quick-actions-heading" className="rounded-2xl border border-white/10 bg-surface-raised/80 p-5">
            <h2 id="quick-actions-heading" className="flex items-center gap-2 text-base font-bold">
              <span className="text-[#F97316]">{boltIcon}</span>
              Quick Actions
            </h2>
            <div className="mt-4 space-y-2.5">
              <Link
                href="/my-reviews/write"
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[linear-gradient(120deg,#A855F7_0%,#6D28D9_100%)] px-4 py-2.5 text-xs font-bold text-white transition-opacity hover:opacity-90"
              >
                {pencilIcon}
                Write a Review
              </Link>
              <Link
                href="/courses"
                className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-white/20 px-4 py-2.5 text-xs font-semibold text-ink-primary transition-colors hover:border-white/40"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.9">
                  <path strokeLinecap="round" strokeLinejoin="round" d="m12 4 9 5-9 5-9-5 9-5ZM3 13l9 5 9-5" />
                </svg>
                View All Courses
                <span aria-hidden="true">→</span>
              </Link>
            </div>
          </section>

          <section
            aria-label="Keep reviewing"
            className="relative overflow-hidden rounded-2xl bg-[linear-gradient(135deg,#3B1D7A_0%,#1C1038_100%)] p-5 text-center"
          >
            <span aria-hidden="true" className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-[#FBBF24]">
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path strokeLinecap="round" strokeLinejoin="round" d="M8 21h8m-4-4v4m-5-17h10v5a5 5 0 0 1-10 0V4Zm10 1h3a1 1 0 0 1 1 1 4 4 0 0 1-4 4M7 5H4a1 1 0 0 0-1 1 4 4 0 0 0 4 4" />
              </svg>
            </span>
            <h2 className="mt-2 text-base font-extrabold text-[#FBBF24]">Keep Reviewing!</h2>
            <p className="mt-1 text-xs leading-relaxed text-white/80">
              Your reviews help other learners make better choices.
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
