import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ReviewForm } from '@/components/reviews/review-form';
import { StarRating } from '@/components/reviews/star-rating';
import { getPageActor } from '@/lib/auth/page-actor';
import { courseImage } from '@/lib/catalogue/course-image';
import { listReviewableCourses } from '@/modules/reviews';

export const metadata = { title: 'Write a Review' };

/**
 * Write a review (P8-48; SN-MOD-016, SN-FR-112).
 *
 * Without `?course=` the page lists the courses the learner may review — an active enrolment with
 * a live entitlement, and not a course they author. With `?course=<id>` it opens the rating and
 * comment form, prefilled when the learner already has a review for that course. The server
 * action validates the same rules again, and the database enforces them with row-level security.
 */
export const dynamic = 'force-dynamic';

function first(value: string | string[] | undefined): string {
  return typeof value === 'string' ? value : Array.isArray(value) ? value[0] ?? '' : '';
}

export default async function WriteReviewPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/my-reviews/write');

  const query = await searchParams;
  const courseParam = first(query.course);
  const errorMessage = first(query.error);
  const courses = await listReviewableCourses(actor.id);
  const selected = courseParam ? courses.find((course) => course.courseId === courseParam) ?? null : null;

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-8">
      <Link href="/my-reviews" className="inline-flex items-center gap-2 text-xs font-semibold text-ink-secondary hover:text-ink-primary">
        <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 12H5m6 6-6-6 6-6" />
        </svg>
        My Reviews
      </Link>

      <div className="mt-4 rounded-2xl border border-white/10 bg-surface-raised/80 p-5 sm:p-6">
        <h1 className="flex items-center gap-3 text-2xl font-extrabold tracking-tight">
          <span aria-hidden="true" className="inline-block h-1 w-7 rounded bg-ember-from" />
          Write a Review
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
          Share your experience to help other learners choose the right course.
        </p>

        {errorMessage && (
          <p role="alert" className="mt-4 rounded-xl border border-red-400/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">
            {errorMessage}
          </p>
        )}

        {courseParam && !selected ? (
          <div className="mt-5 rounded-xl border border-dashed border-surface-line p-6 text-center">
            <p className="text-sm font-semibold">This course is not open for your review</p>
            <p className="mx-auto mt-2 max-w-md text-sm text-ink-secondary">
              You can review a course while you are enrolled and have access to it. Courses you
              author cannot be reviewed.
            </p>
            <Link href="/my-reviews/write" className="btn-primary mt-5">
              Choose a course
            </Link>
          </div>
        ) : selected ? (
          <>
            <div className="mt-5 flex items-center gap-4 rounded-xl border border-white/10 bg-surface-overlay/40 p-4">
              {(() => {
                const image = courseImage({
                  thumbnailUrl: selected.thumbnailPath,
                  category: { slug: selected.categorySlug },
                });
                return (
                  <div className="relative h-16 w-24 shrink-0 overflow-hidden rounded-lg bg-category-practical/25">
                    <Image
                      src={image.src}
                      alt=""
                      fill
                      sizes="96px"
                      className="object-cover"
                      unoptimized={image.remote}
                    />
                  </div>
                );
              })()}
              <div className="min-w-0">
                <h2 className="text-base font-bold leading-snug">{selected.courseTitle}</h2>
                <p className="mt-1 text-xs text-ink-secondary">
                  {selected.reviewId
                    ? 'You already reviewed this course. Your changes update that review.'
                    : 'Your review is public with your display name.'}
                </p>
              </div>
            </div>

            {selected.reviewId && selected.rating !== null && (
              <p className="mt-3 flex items-center gap-2 text-xs text-ink-muted">
                Current rating:
                <StarRating value={selected.rating} size="h-3.5 w-3.5" />
                {selected.rating.toFixed(1)}
              </p>
            )}

            <ReviewForm
              courseId={selected.courseId}
              initialRating={selected.rating ?? 0}
              initialBody={selected.body ?? ''}
              submitLabel={selected.reviewId ? 'Update Review' : 'Publish Review'}
            />
          </>
        ) : courses.length === 0 ? (
          <div className="mt-5 rounded-xl border border-dashed border-surface-line p-6 text-center">
            <p className="text-sm font-semibold">No courses to review yet</p>
            <p className="mx-auto mt-2 max-w-md text-sm text-ink-secondary">
              Enrol in a course to write a review. You can review a course while you have access
              to it.
            </p>
            <Link href="/courses" className="btn-primary mt-5">
              Browse Courses
            </Link>
          </div>
        ) : (
          <section aria-labelledby="choose-course" className="mt-6">
            <h2 id="choose-course" className="text-sm font-bold text-ink-primary">
              Choose a course
            </h2>
            <ul className="mt-3 space-y-3">
              {courses.map((course) => {
                const image = courseImage({
                  thumbnailUrl: course.thumbnailPath,
                  category: { slug: course.categorySlug },
                });
                return (
                  <li key={course.courseId}>
                    <div className="flex flex-wrap items-center gap-4 rounded-xl border border-white/10 bg-surface-overlay/40 p-3.5">
                      <div className="relative h-16 w-24 shrink-0 overflow-hidden rounded-lg bg-category-practical/25">
                        <Image
                          src={image.src}
                          alt=""
                          fill
                          sizes="96px"
                          className="object-cover"
                          unoptimized={image.remote}
                        />
                      </div>
                      <div className="min-w-0 flex-1 basis-[180px]">
                        <h3 className="text-sm font-bold leading-snug">{course.courseTitle}</h3>
                        {course.reviewId && course.rating !== null ? (
                          <p className="mt-1.5 flex items-center gap-2 text-[11px] text-ink-secondary">
                            <StarRating value={course.rating} size="h-3.5 w-3.5" />
                            You rated this {course.rating.toFixed(1)}
                          </p>
                        ) : (
                          <p className="mt-1 text-[11px] text-ink-muted">Not reviewed yet</p>
                        )}
                      </div>
                      <Link
                        href={`/my-reviews/write?course=${course.courseId}`}
                        className="inline-flex items-center gap-1.5 rounded-full border border-violet-accent/60 px-4 py-2 text-[11px] font-bold text-white transition-colors hover:bg-violet-accent/15"
                      >
                        {course.reviewId ? 'Edit Review' : 'Write Review'}
                        <span aria-hidden="true">→</span>
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
