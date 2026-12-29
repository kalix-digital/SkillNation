import type { Metadata } from 'next';
import Link from 'next/link';
import { getPageActor } from '@/lib/auth/page-actor';
import { formatDuration, formatMoney } from '@/lib/money';
import { paymentsEnabled } from '@/lib/settings';
import { getPrivateCourseByToken } from '@/modules/private-courses';
import { joinPrivateCourseAction, startPrivatePurchaseAction } from './actions';

export const dynamic = 'force-dynamic';

/**
 * Private course join page (P21-1). Only a live share link reaches this page, so it sets noindex
 * and shows no catalogue links that would expose the course. Sign in or sign up comes first; the
 * link then leads to the free enrol button or the normal paid checkout.
 */

export const metadata: Metadata = {
  title: 'Private course',
  robots: { index: false, follow: false },
};

const ERROR_TEXT: Record<string, string> = {
  link_not_active: 'This link is no longer active. Ask the instructor for a new one.',
  course_not_published: 'This course is not open yet. Try again later.',
  not_on_list:
    'This course is only for students on the instructor’s list. Check that you signed in with the email the instructor added, or send them your student ID.',
  payment_required: 'Complete payment first, then come back to this link to finish joining.',
  entitlement_required: 'This course needs to be unlocked before you can join.',
  email_unverified: 'Verify your email address first, then open this link again.',
  account_inactive: 'This account cannot join a course. Contact support.',
  already_entitled: 'You already have access to this course.',
  self_purchase: 'You cannot buy your own course.',
  course_is_free: 'This course is free. Reload this page to join.',
  payments_disabled: 'Paid enrolment is not open yet.',
};

export default async function JoinPrivateCoursePage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { token } = await params;
  const query = await searchParams;
  const errorCode = Array.isArray(query.error) ? query.error[0] : query.error;
  const errorMessage = errorCode
    ? (ERROR_TEXT[errorCode] ?? 'Something went wrong. Open the link again or ask the instructor.')
    : null;

  const actor = await getPageActor();
  const info = await getPrivateCourseByToken(token, actor?.id ?? null).catch(() => null);
  const joinPath = `/join/${encodeURIComponent(token)}`;

  if (!info) {
    return (
      <main className="mx-auto max-w-xl px-5 py-16 sm:px-8">
        <div className="rounded-3xl border border-white/10 bg-surface-raised/80 p-8 text-center">
          <h1 className="text-2xl font-extrabold tracking-tight">This link is not active</h1>
          <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
            The link may have ended, been replaced by the instructor, or the course is not published.
            Ask the instructor for a current link.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex items-center justify-center rounded-full border border-white/20 px-6 py-3 text-sm font-semibold text-ink-primary hover:border-white/40"
          >
            Go to SkillNation
          </Link>
        </div>
      </main>
    );
  }

  const isPaid = info.accessType === 'paid';
  const canBuy = isPaid && !info.hasEntitlement && (await paymentsEnabled());
  const lessonWord = info.totalLessons === 1 ? 'lesson' : 'lessons';
  const durationLabel = formatDuration(Math.max(1, Math.round(info.durationSeconds / 60)));
  const priceLabel = isPaid ? formatMoney({ amount: info.priceMinor, currency: info.currency }) : 'Free';
  const canJoin =
    info.listedForCaller &&
    (info.accessType === 'free' || info.hasEntitlement) &&
    (info.visibility === 'link' || info.listedForCaller);

  return (
    <main className="mx-auto max-w-2xl px-5 py-10 sm:px-8 sm:py-16">
      <div className="overflow-hidden rounded-3xl border border-white/10 bg-surface-raised/80">
        <div className="bg-[linear-gradient(115deg,#0D0F1D_0%,#1C1038_52%,#2E1A5E_100%)] p-6 sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-accent">
            Private course invitation
          </p>
          <h1 className="mt-2 text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl">
            {info.title}
          </h1>
          {info.subtitle?.trim() && (
            <p className="mt-2 text-sm leading-relaxed text-white/80">{info.subtitle.trim()}</p>
          )}
        </div>

        <div className="p-6 sm:p-8">
          <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            {[
              { label: 'Price', value: priceLabel },
              { label: 'Lessons', value: `${info.totalLessons} ${lessonWord}` },
              { label: 'Length', value: durationLabel },
              { label: 'Level', value: info.level.charAt(0).toUpperCase() + info.level.slice(1) },
            ].map((item) => (
              <div key={item.label} className="rounded-xl border border-white/10 bg-surface-base/50 px-3 py-2.5">
                <dt className="text-[11px] uppercase tracking-wide text-ink-muted">{item.label}</dt>
                <dd className="mt-0.5 font-semibold text-ink-primary">{item.value}</dd>
              </div>
            ))}
          </dl>

          <p className="mt-4 text-sm text-ink-secondary">
            {info.instructorName ? `By ${info.instructorName} · ` : ''}
            {info.categoryName}
            {info.visibility === 'list' ? ' · For students on the instructor’s list' : ''}
          </p>

          {info.description?.trim() && (
            <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-ink-secondary">
              {info.description.trim()}
            </p>
          )}

          {errorMessage && (
            <p
              role="alert"
              className="mt-5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200"
            >
              {errorMessage}
            </p>
          )}

          <div className="mt-6">
            {!actor ? (
              <div>
                <p className="text-sm text-ink-secondary">
                  Sign in or create a free account to continue. Use the email the instructor added to
                  the list, if there is one.
                </p>
                <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                  <Link
                    href={`/login?next=${encodeURIComponent(joinPath)}`}
                    className="inline-flex items-center justify-center rounded-full bg-[linear-gradient(120deg,#FFA53D_0%,#F05A0B_100%)] px-6 py-3 text-sm font-bold text-white"
                  >
                    Sign in to continue
                  </Link>
                  <Link
                    href={`/register?next=${encodeURIComponent(joinPath)}`}
                    className="inline-flex items-center justify-center rounded-full border border-white/20 px-6 py-3 text-sm font-semibold text-ink-primary hover:border-white/40"
                  >
                    Create a free account
                  </Link>
                </div>
              </div>
            ) : info.alreadyEnrolled ? (
              <Link
                href={`/learn/${info.courseId}`}
                className="inline-flex w-full items-center justify-center rounded-full bg-[linear-gradient(120deg,#A855F7_0%,#6D28D9_100%)] px-6 py-3 text-sm font-bold text-white sm:w-auto"
              >
                Continue learning
              </Link>
            ) : info.visibility === 'list' && !info.listedForCaller ? (
              <div className="rounded-xl border border-white/10 bg-surface-base/50 p-4 text-sm text-ink-secondary">
                <p>
                  You are signed in as <span className="font-semibold text-ink-primary">{actor.email}</span>.
                  This course is only for students on the instructor’s list. If you think this is a
                  mistake, send the instructor your student ID or this email address.
                </p>
                <Link href="/my-courses" className="mt-3 inline-block text-sm font-semibold text-violet-accent">
                  Go to My Courses
                </Link>
              </div>
            ) : canBuy ? (
              <form action={startPrivatePurchaseAction}>
                <input type="hidden" name="token" value={token} />
                <input type="hidden" name="courseId" value={info.courseId} />
                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center rounded-full bg-[linear-gradient(120deg,#FFA53D_0%,#F05A0B_100%)] px-6 py-3 text-sm font-bold text-white sm:w-auto"
                >
                  Buy for {priceLabel}
                </button>
                <p className="mt-2 text-xs text-ink-muted">
                  After payment, open this link again to finish joining.
                </p>
              </form>
            ) : isPaid && !info.hasEntitlement ? (
              <p className="rounded-xl border border-white/10 bg-surface-base/50 p-4 text-sm text-ink-secondary">
                Paid enrolment is not open yet. This course is not on sale.
              </p>
            ) : canJoin ? (
              <form action={joinPrivateCourseAction}>
                <input type="hidden" name="token" value={token} />
                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center rounded-full bg-[linear-gradient(120deg,#A855F7_0%,#6D28D9_100%)] px-6 py-3 text-sm font-bold text-white sm:w-auto"
                >
                  {isPaid ? 'Finish joining' : 'Enrol free'}
                </button>
                <p className="mt-2 text-xs text-ink-muted">
                  Signed in as {actor.email}. Joining adds the course to My Courses.
                </p>
              </form>
            ) : (
              <p className="rounded-xl border border-white/10 bg-surface-base/50 p-4 text-sm text-ink-secondary">
                This course cannot be joined from this link right now. Ask the instructor for help.
              </p>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
