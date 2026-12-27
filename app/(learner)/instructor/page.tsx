import Link from 'next/link';
import { redirect } from 'next/navigation';
import { InstructorOverview } from '@/components/instructor/overview';
import { getPageActor } from '@/lib/auth/page-actor';
import { formatInstant } from '@/lib/time/format';
import { pageTimeZone } from '@/lib/time/server';
import {
  getMyAnalytics,
  getMyApplication,
  getOwnedCourses,
  type ApplicationState,
} from '@/modules/instructor';
import { getMyBalance } from '@/modules/ledger';

export const metadata = { title: 'Teaching on SkillNation' };

/**
 * Application status (SN-FS-IM-F03) for an applicant, and the instructor overview (SN-FS-IM-F09,
 * P10-2) for an approved account. The status page stays as it was, so an applicant or a revoked
 * instructor keeps the answer P10-1 gave them.
 */
export const dynamic = 'force-dynamic';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const STATE_LABEL: Record<ApplicationState, string> = {
  submitted: 'With the review team',
  changes_requested: 'Changes requested',
  approved: 'Approved',
  rejected: 'Not approved',
};

const STATE_BADGE: Record<ApplicationState, string> = {
  submitted: 'bg-[#38C6F4]/20 text-[#7DD3FC]',
  changes_requested: 'bg-[#FBBF24]/20 text-[#FCD34D]',
  approved: 'bg-[#34D399]/20 text-[#6EE7B7]',
  rejected: 'bg-red-500/20 text-red-300',
};

function day(iso: string, timeZone: string | null): string {
  return formatInstant(iso, { day: 'numeric', month: 'long', year: 'numeric' }, 'en-GB', timeZone);
}

export default async function InstructorStatusPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const ok = Array.isArray(params.ok) ? params.ok[0] : params.ok;

  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/instructor');
  const timeZone = await pageTimeZone();

  if (actor.instructorStatus === 'approved') {
    const [analytics, courses, earnings] = await Promise.all([
      getMyAnalytics(actor.id),
      getOwnedCourses(actor.id),
      getMyBalance(actor.id),
    ]);

    return (
      <InstructorOverview
        displayName={actor.displayName}
        analytics={
          analytics.ok
            ? analytics.value
            : { courses: 0, published: 0, learners: 0, completions: 0, averagePercent: 0 }
        }
        courses={courses.ok ? courses.value : []}
        earnings={earnings.ok ? (earnings.value[0] ?? null) : null}
        unavailable={!analytics.ok || !courses.ok}
      />
    );
  }

  const mine = await getMyApplication(actor.id);
  const status = mine.ok ? mine.value : null;
  const application = status?.application ?? null;

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-surface-raised/70 px-4 py-2 text-xs font-semibold text-ink-secondary transition-colors hover:text-ink-primary"
      >
        ← Back to dashboard
      </Link>

      <section className="relative mt-4 overflow-hidden rounded-3xl border border-white/10 bg-[linear-gradient(115deg,#0D0F1D_0%,#1C1038_52%,#2E1A5E_100%)] p-6 sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-[radial-gradient(circle,rgba(255,122,24,0.4)_0%,rgba(10,10,15,0)_70%)]"
        />
        <div className="relative z-10">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-accent">Instructor</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Teaching on SkillNation</h1>
          <p className="mt-2 max-w-lg text-sm leading-relaxed text-white/75">
            Share your skills, build courses and earn from your work. Your application status appears
            here.
          </p>
        </div>
      </section>

      {ok && (
        <p role="status" className="mt-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
          {ok}
        </p>
      )}

      {!application && (
        <section className="mt-6 rounded-2xl border border-white/10 bg-surface-raised/80 p-6 sm:p-8">
          <span
            aria-hidden="true"
            className="flex h-12 w-12 items-center justify-center rounded-full bg-violet-accent/15 text-violet-accent"
          >
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 3 4.5 7v10L12 21l7.5-4V7L12 3Z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v8m-3-4 3-3 3 3" />
            </svg>
          </span>
          <h2 className="mt-4 text-xl font-extrabold tracking-tight">You have not applied yet</h2>
          <p className="mt-2 max-w-lg text-sm leading-relaxed text-ink-secondary">
            Instructor applications ask for your areas of expertise, a biography, optional portfolio
            links and an identity reference. A moderator or administrator reads every application.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link
              className="inline-flex items-center gap-2 rounded-full bg-[linear-gradient(120deg,#FFA53D_0%,#F05A0B_100%)] px-6 py-3 text-sm font-bold text-white shadow-lg shadow-black/25 transition-transform duration-200 hover:-translate-y-0.5"
              href="/instructor/apply"
            >
              Apply to teach <span aria-hidden="true">→</span>
            </Link>
            <Link
              className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-surface-raised px-6 py-3 text-sm font-semibold text-ink-primary transition-colors hover:bg-surface-overlay"
              href="/teach"
            >
              What teaching involves
            </Link>
          </div>
        </section>
      )}

      {application && (
        <>
          <section className="mt-6 rounded-2xl border border-white/10 bg-surface-raised/80 p-6 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-wide text-ink-muted">Application status</p>
                <p className="mt-1 text-2xl font-extrabold tracking-tight">{STATE_LABEL[application.state]}</p>
              </div>
              <span className={`rounded-full px-3 py-1 text-xs font-bold ${STATE_BADGE[application.state]}`}>
                Revision {application.revision}
              </span>
            </div>

            <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-3">
              <div className="rounded-xl border border-white/10 bg-surface-base/50 p-4">
                <dt className="text-xs uppercase tracking-wide text-ink-muted">Submitted</dt>
                <dd className="mt-1 font-semibold">{day(application.submittedAt, timeZone)}</dd>
              </div>
              <div className="rounded-xl border border-white/10 bg-surface-base/50 p-4">
                <dt className="text-xs uppercase tracking-wide text-ink-muted">Revision</dt>
                <dd className="mt-1 font-semibold">{application.revision}</dd>
              </div>
              {(application.state === 'submitted' || application.state === 'changes_requested') && status && (
                <div className="rounded-xl border border-white/10 bg-surface-base/50 p-4">
                  <dt className="text-xs uppercase tracking-wide text-ink-muted">Expected response</dt>
                  <dd className="mt-1 font-semibold">Within {status.expectedResponseDays} days</dd>
                </div>
              )}
              {application.decidedAt && (
                <div className="rounded-xl border border-white/10 bg-surface-base/50 p-4">
                  <dt className="text-xs uppercase tracking-wide text-ink-muted">Decided</dt>
                  <dd className="mt-1 font-semibold">{day(application.decidedAt, timeZone)}</dd>
                </div>
              )}
            </dl>

            {application.decisionReason && (
              <div className="mt-5 rounded-xl border border-ember-from/30 bg-ember-from/5 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-ember-from">Reviewer note</p>
                <p className="mt-1 whitespace-pre-line text-sm text-ink-secondary">
                  {application.decisionReason}
                </p>
              </div>
            )}

            <div className="mt-5 flex flex-wrap items-center gap-3">
              {application.state === 'changes_requested' && (
                <Link
                  className="inline-flex items-center gap-2 rounded-full bg-[linear-gradient(120deg,#FFA53D_0%,#F05A0B_100%)] px-6 py-3 text-sm font-bold text-white shadow-lg shadow-black/25 transition-transform duration-200 hover:-translate-y-0.5"
                  href="/instructor/apply"
                >
                  Update your application
                </Link>
              )}
              {application.state === 'approved' && status?.profileSlug && (
                <Link
                  className="inline-flex items-center gap-2 rounded-full bg-[linear-gradient(120deg,#FFA53D_0%,#F05A0B_100%)] px-6 py-3 text-sm font-bold text-white shadow-lg shadow-black/25 transition-transform duration-200 hover:-translate-y-0.5"
                  href={`/instructors/${status.profileSlug}`}
                >
                  View your public profile
                </Link>
              )}
              {application.state === 'rejected' && status?.reapplyAfter && (
                <p className="text-sm text-ink-secondary">
                  You can apply again after {day(status.reapplyAfter, timeZone)}.
                </p>
              )}
            </div>
          </section>

          {status && status.history.length > 1 && (
            <section className="mt-8">
              <h2 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight">
                <span aria-hidden="true" className="h-1.5 w-8 rounded-full bg-ember-gradient" />
                Your revisions
              </h2>
              <div
                role="region"
                aria-label="Application revisions"
                tabIndex={0}
                className="mt-4 overflow-x-auto rounded-2xl border border-white/10 bg-surface-raised/80"
              >
                <table className="w-full text-left text-sm">
                  <caption className="sr-only">Every revision of your instructor application</caption>
                  <thead className="border-b border-white/10 text-xs uppercase tracking-wide text-ink-muted">
                    <tr>
                      <th scope="col" className="px-4 py-3">Revision</th>
                      <th scope="col" className="px-4 py-3">State</th>
                      <th scope="col" className="px-4 py-3">Submitted</th>
                      <th scope="col" className="px-4 py-3">Decided</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {status.history.map((revision) => (
                      <tr key={revision.id}>
                        <td className="px-4 py-3 font-semibold">{revision.revision}</td>
                        <td className="px-4 py-3">
                          <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${STATE_BADGE[revision.state]}`}>
                            {STATE_LABEL[revision.state]}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-ink-secondary">{day(revision.submittedAt, timeZone)}</td>
                        <td className="px-4 py-3 text-ink-secondary">
                          {revision.decidedAt ? day(revision.decidedAt, timeZone) : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
