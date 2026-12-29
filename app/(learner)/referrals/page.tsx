import Link from 'next/link';
import { redirect } from 'next/navigation';
import { HubTabs, REWARDS_TABS } from '@/components/learner/hub-tabs';
import { ReferralCode } from '@/components/learner/referral-code';
import { getPageActor } from '@/lib/auth/page-actor';
import { getSiteUrl } from '@/lib/site-url';
import { referralsEnabled } from '@/lib/settings';
import { formatInstant } from '@/lib/time/format';
import { pageTimeZone } from '@/lib/time/server';
import { getMyReferralSummary, listMyReferrals, listMyUnlocks } from '@/modules/referrals';

export const metadata = { title: 'Referrals' };

/**
 * `/referrals` (SN-UIS-001 §5.3, SN-FS-REF-001 F09, SN-API-070/072/073).
 *
 * The code, its link and the four counts, with each course's progress and the referral list. Every
 * figure is the database's guarded read; the page selects no referral table.
 */
export const dynamic = 'force-dynamic';

const STATE_LABEL: Record<string, string> = {
  pending: 'Waiting for verification',
  qualified: 'Qualified',
  disqualified: 'Not counted',
  revoked: 'Not counted',
};

function stamp(iso: string, timeZone: string | null): string {
  return formatInstant(iso, { day: 'numeric', month: 'short', year: 'numeric' }, 'en-GB', timeZone);
}

export default async function ReferralsPage() {
  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/referrals');
  const timeZone = await pageTimeZone();

  if (!(await referralsEnabled())) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10">
        <h1 className="text-2xl font-semibold tracking-tight">Referrals</h1>
        <p className="mt-2 text-sm text-ink-secondary">Referrals are not available yet.</p>
      </div>
    );
  }

  const [summary, unlocks, referrals] = await Promise.all([
    getMyReferralSummary(actor.id),
    listMyUnlocks(actor.id),
    listMyReferrals(actor.id, { limit: 20, cursor: null }),
  ]);

  const unavailable = !summary.ok || !unlocks.ok || !referrals.ok;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
      <HubTabs label="Rewards" tabs={REWARDS_TABS} />
      <h1 className="text-3xl font-semibold tracking-tight">Referrals</h1>
      <p className="mt-1 text-sm text-ink-secondary">
        Share your code. When a friend creates an account through it and confirms their address, the
        referral counts toward the course you chose.
      </p>

      {unavailable ? (
        <p className="mt-4 rounded-card border border-amber-400/40 bg-amber-400/10 px-4 py-3 text-sm text-amber-200">
          Your referral figures could not be read. Reload the page.
        </p>
      ) : (
        <>
          <section className="mt-6 rounded-card border border-surface-line bg-surface-raised p-6">
            <ReferralCode
              code={summary.value.code}
              // F02 builds `/?ref=CODE`; the public layout records the click from that link.
              link={`${getSiteUrl()}/?ref=${summary.value.code}`}
            />
            <dl className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
              {[
                ['Clicks', summary.value.clickCount],
                ['Sign-ups', summary.value.registrationCount],
                ['Qualified', summary.value.qualifiedCount],
                ['Unlocked', summary.value.unlockCount],
              ].map(([label, value]) => (
                <div key={String(label)} className="rounded-xl border border-surface-line p-4">
                  <dt className="text-xs uppercase tracking-wide text-ink-muted">{label}</dt>
                  <dd className="mt-1 text-2xl font-semibold">{value}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="mt-10">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-2xl font-semibold tracking-tight">Courses</h2>
              <Link className="btn-ghost !py-2 text-sm" href="/unlocks">
                Unlocked courses
              </Link>
            </div>
            {unlocks.value.length === 0 ? (
              <p className="mt-4 text-sm text-ink-secondary">
                No course uses referral gating right now.
              </p>
            ) : (
              <ul className="mt-4 space-y-3">
                {unlocks.value.map((course) => (
                  <li
                    key={course.courseId}
                    className="rounded-card border border-surface-line bg-surface-raised p-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Link
                        className="font-semibold hover:text-ember-from"
                        href={`/courses/${course.courseSlug}`}
                      >
                        {course.courseTitle}
                      </Link>
                      <span className="text-sm text-ink-secondary">
                        {course.unlocked
                          ? 'Unlocked'
                          : `${course.qualifiedCount} of ${course.threshold} · ${course.remaining} to go`}
                      </span>
                    </div>
                    <div
                      className="mt-3 h-2 overflow-hidden rounded-full bg-surface-line"
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={course.threshold}
                      aria-valuenow={Math.min(course.qualifiedCount, course.threshold)}
                      aria-label={`Progress toward unlocking ${course.courseTitle}`}
                    >
                      <div
                        className="h-full rounded-full bg-ember-gradient"
                        style={{
                          width: `${Math.min(100, (course.qualifiedCount / course.threshold) * 100)}%`,
                        }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="mt-10">
            <h2 className="text-2xl font-semibold tracking-tight">Your referrals</h2>
            {referrals.value.referrals.length === 0 ? (
              <p className="mt-4 text-sm text-ink-secondary">
                Nobody has joined through your code yet. Share the link above to start.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-surface-line rounded-card border border-surface-line">
                {referrals.value.referrals.map((referral) => (
                  <li
                    key={referral.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
                  >
                    <span>
                      {referral.courseTitle ?? 'Any course'}{' '}
                      <span className="text-ink-muted">· {stamp(referral.createdAt, timeZone)}</span>
                    </span>
                    <span className="text-ink-secondary">
                      {STATE_LABEL[referral.state] ?? referral.state}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
