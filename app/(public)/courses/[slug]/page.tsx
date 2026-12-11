import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { EnrolButton } from '@/components/catalogue/enrol-button';
import { ReferralCapture } from '@/components/learner/referral-capture';
import { getPageActor } from '@/lib/auth/page-actor';
import { getSiteUrl } from '@/lib/site-url';
import {
  getCourseBySlug,
  getReferralRequirement,
  type CourseDetail,
  type CurriculumChapter,
} from '@/modules/catalogue';
import { getMyEnrolment, hasEntitlement } from '@/modules/enrolment';
import { formatDuration, formatMoney } from '@/lib/money';
import { orderMessage } from '@/lib/orders/messages';
import { paymentsEnabled } from '@/lib/settings';
import { startPurchase } from './actions';

/** Course detail (SN-UIS-001 s3.3, SN-WF-001 s4). Lesson content is gated server-side. */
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
      course.subtitle?.trim() || course.description?.trim() || `Learn ${course.title} on SkillNation.`;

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

function LockIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4 text-ink-muted" fill="currentColor">
      <path d="M10 1a4 4 0 0 0-4 4v2H5a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-1V5a4 4 0 0 0-4-4Zm-2 6V5a2 2 0 1 1 4 0v2H8Z" />
    </svg>
  );
}

function Curriculum({ chapters }: { chapters: CurriculumChapter[] }) {
  return (
    <div className="mt-4 space-y-3">
      {chapters.map((chapter) => (
        <details
          key={chapter.id}
          open={chapter.position === 1}
          className="rounded-card border border-surface-line bg-surface-raised p-4"
        >
          <summary className="cursor-pointer text-sm font-semibold text-ink-primary">
            Chapter {chapter.position} · {chapter.title}
            <span className="ml-2 font-normal text-ink-muted">({chapter.lessons.length})</span>
          </summary>
          <ul className="mt-3 space-y-2">
            {chapter.lessons.map((lesson) => (
              <li key={lesson.id} className="flex items-center justify-between gap-3 text-sm">
                <span className="flex items-center gap-2 text-ink-secondary">
                  {lesson.locked ? <LockIcon /> : null}
                  <span className={lesson.locked ? 'text-ink-muted' : 'text-ink-primary'}>
                    {lesson.title}
                  </span>
                  {lesson.isPreview && (
                    <span className="rounded-full bg-ember-from/15 px-2 py-0.5 text-[11px] uppercase tracking-wide text-ember-from">
                      Preview
                    </span>
                  )}
                </span>
                <span className="text-xs text-ink-muted">
                  {lesson.durationSeconds ? formatDuration(Math.round(lesson.durationSeconds / 60)) : '—'}
                </span>
              </li>
            ))}
          </ul>
        </details>
      ))}
    </div>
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

  // SN-UIS-001 s3.3: free → enrol, entitled → "Continue learning". Both decisions are server-side.
  const actor = await getPageActor();
  const enrolment = actor ? await getMyEnrolment(actor.id, course.id) : null;
  const firstLesson = course.chapters.flatMap((chapter) => chapter.lessons)[0] ?? null;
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

  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      {referralCode && <ReferralCapture code={referralCode} courseId={course.id} />}
      <div className="grid gap-10 lg:grid-cols-[1fr_360px]">
        <div>
          <p className="text-sm text-ink-secondary">
            {course.category.name} · <span className="capitalize">{course.level}</span>
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">{course.title}</h1>
          {course.subtitle && <p className="mt-2 text-lg text-ink-secondary">{course.subtitle}</p>}

          <p className="mt-4 text-sm text-ink-secondary">
            {totalLessons} lessons · {formatDuration(course.durationMinutes)}
            {course.instructor && (
              <>
                {' · '}
                <Link className="hover:text-ink-primary" href={`/instructors/${course.instructor.slug}`}>
                  {course.instructor.displayName}
                </Link>
              </>
            )}
          </p>

          {course.description && (
            <p className="mt-6 leading-relaxed text-ink-secondary">{course.description}</p>
          )}

          {course.outcomes.length > 0 && (
            <section className="mt-8">
              <h2 className="text-lg font-semibold">What you will learn</h2>
              <ul className="mt-3 grid gap-2 min-[480px]:grid-cols-2">
                {course.outcomes.map((outcome) => (
                  <li key={outcome} className="flex gap-2 text-sm text-ink-secondary">
                    <span aria-hidden="true" className="text-ember-from">✓</span>
                    {outcome}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="mt-8">
            <h2 className="text-lg font-semibold">Curriculum</h2>
            <Curriculum chapters={course.chapters} />
          </section>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-card border border-surface-line bg-surface-raised p-6">
            <p className="text-2xl font-semibold">
              {isPaid ? formatMoney(course.price) : referral ? 'Free with referrals' : 'Free'}
            </p>
            <p className="mt-1 text-sm text-ink-muted">
              {course.accessType === 'paid'
                ? 'One-time payment · lifetime access'
                : referral
                  ? `Free after ${referral.threshold} qualified referrals`
                  : 'Free course · lifetime access'}
            </p>

            {canBuy ? (
              <form action={startPurchase} className="mt-5">
                <input type="hidden" name="slug" value={course.slug} />
                <input type="hidden" name="courseId" value={course.id} />
                <button type="submit" className="btn-primary w-full">
                  Buy for {formatMoney(course.price)}
                </button>
              </form>
            ) : referral && !entitled ? (
              <div className="mt-5 rounded-card border border-surface-line bg-surface p-4">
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
                <p className="mt-2 text-sm text-ink-secondary">
                  The chapters marked Preview are open to read now.
                </p>
              </div>
            ) : isPaid && !entitled ? (
              // D7: with payments off, a paid course is a read-only price — it must never offer
              // the free enrol control as if the course were free.
              <p className="mt-5 rounded-card border border-surface-line bg-surface p-4 text-sm text-ink-secondary">
                Paid enrolment is not open yet. This course is not on sale.
              </p>
            ) : (
              <EnrolButton
                slug={course.slug}
                enrolled={enrolment !== null}
                eligible={actor !== null}
                email={actor?.email ?? null}
                entitled={entitled}
                nextLessonHref={
                  enrolment
                    ? `/learn/${course.id}/${enrolment.chapters.flatMap((c) => c.lessons).find((l) => !l.completed)?.id ?? firstLesson?.id ?? ''}`
                    : firstLesson
                      ? `/learn/${course.id}/${firstLesson.id}`
                      : null
                }
              />
            )}

            {paymentError && (
              <p role="alert" className="mt-3 text-sm text-ink-secondary">
                {paymentError}
              </p>
            )}

            <ul className="mt-5 space-y-2 text-sm text-ink-secondary">
              {[
                `${totalLessons} lessons`,
                formatDuration(course.durationMinutes),
                'Downloadable resources',
                'Certificate on completion',
                'Lifetime access',
              ].map((item) => (
                <li key={item}>
                  <span aria-hidden="true" className="mr-2 text-ember-from">
                    ✓
                  </span>
                  {item}
                </li>
              ))}
            </ul>

            <p className="mt-5 text-xs text-ink-muted">
              {isPaid ? '7-day refund policy applies.' : 'No payment required.'}
            </p>
          </div>
        </aside>
      </div>
    </main>
  );
}
