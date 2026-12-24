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
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
      <Link className="text-sm text-ink-secondary hover:text-ink-primary" href="/dashboard">
        ← Back to dashboard
      </Link>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight">Teaching on SkillNation</h1>

      {ok && <p className="mt-3 text-sm text-ember-from">{ok}</p>}

      {!application && (
        <section className="mt-6 rounded-card border border-surface-line bg-surface-raised p-6">
          <h2 className="text-xl font-semibold tracking-tight">You have not applied yet</h2>
          <p className="mt-2 text-sm text-ink-secondary">
            Instructor applications ask for your areas of expertise, a biography, optional portfolio
            links and an identity reference. A moderator or administrator reads every application.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link className="btn-primary !py-2.5" href="/instructor/apply">
              Apply to teach
            </Link>
            <Link className="btn-ghost !py-2.5" href="/teach">
              What teaching involves
            </Link>
          </div>
        </section>
      )}

      {application && (
        <>
          <section className="mt-6 rounded-card border border-surface-line bg-surface-raised p-6">
            <p className="text-xs uppercase tracking-wide text-ink-muted">Application status</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight">{STATE_LABEL[application.state]}</p>
            <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-ink-muted">Submitted</dt>
                <dd>{day(application.submittedAt, timeZone)}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">Revision</dt>
                <dd>{application.revision}</dd>
              </div>
              {(application.state === 'submitted' || application.state === 'changes_requested') && status && (
                <div>
                  <dt className="text-xs text-ink-muted">Expected response</dt>
                  <dd>Within {status.expectedResponseDays} days</dd>
                </div>
              )}
              {application.decidedAt && (
                <div>
                  <dt className="text-xs text-ink-muted">Decided</dt>
                  <dd>{day(application.decidedAt, timeZone)}</dd>
                </div>
              )}
            </dl>

            {application.decisionReason && (
              <div className="mt-5 rounded-xl border border-surface-line bg-surface-base p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Reviewer note</p>
                <p className="mt-1 whitespace-pre-line text-sm text-ink-secondary">
                  {application.decisionReason}
                </p>
              </div>
            )}

            <div className="mt-5 flex flex-wrap gap-3">
              {application.state === 'changes_requested' && (
                <Link className="btn-primary !py-2.5" href="/instructor/apply">
                  Update your application
                </Link>
              )}
              {application.state === 'approved' && status?.profileSlug && (
                <Link className="btn-primary !py-2.5" href={`/instructors/${status.profileSlug}`}>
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
            <section className="mt-10">
              <h2 className="text-xl font-semibold tracking-tight">Your revisions</h2>
              <div
                role="region"
                aria-label="Application revisions"
                tabIndex={0}
                className="mt-4 overflow-x-auto rounded-card border border-surface-line"
              >
                <table className="w-full text-left text-sm">
                  <caption className="sr-only">Every revision of your instructor application</caption>
                  <thead className="bg-surface-raised text-xs uppercase tracking-wide text-ink-muted">
                    <tr>
                      <th scope="col" className="px-4 py-3">Revision</th>
                      <th scope="col" className="px-4 py-3">State</th>
                      <th scope="col" className="px-4 py-3">Submitted</th>
                      <th scope="col" className="px-4 py-3">Decided</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-line">
                    {status.history.map((revision) => (
                      <tr key={revision.id}>
                        <td className="px-4 py-3">{revision.revision}</td>
                        <td className="px-4 py-3">{STATE_LABEL[revision.state]}</td>
                        <td className="px-4 py-3">{day(revision.submittedAt, timeZone)}</td>
                        <td className="px-4 py-3">{revision.decidedAt ? day(revision.decidedAt, timeZone) : '—'}</td>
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
