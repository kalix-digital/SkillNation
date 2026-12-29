import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ApplyForm } from '@/components/instructor/apply-form';
import { ResendVerification } from '@/components/auth/resend-verification';
import { getPageActor } from '@/lib/auth/page-actor';
import { formatInstant } from '@/lib/time/format';
import { pageTimeZone } from '@/lib/time/server';
import { getMyApplication, type ApplicationState } from '@/modules/instructor';

export const metadata = { title: 'Apply to teach' };

/**
 * Instructor onboarding (SN-UIS-001 §7, SN-FS-IM-F01/F02/F03/F13). Aspirants land here, not in the
 * instructor dashboard: the page shows the application status for an existing application and the
 * application form for a new or open application. The dashboard stays closed until approval.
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

export default async function ApplyPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const ok = Array.isArray(params.ok) ? params.ok[0] : params.ok;

  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/instructor/apply');

  // An approved instructor has nothing to apply for; the request is answered by their profile.
  if (actor.instructorStatus === 'approved') redirect('/instructor');

  const timeZone = await pageTimeZone();
  const mine = await getMyApplication(actor.id);
  const status = mine.ok ? mine.value : null;
  const application = status?.application ?? null;
  const open = application?.state === 'submitted' || application?.state === 'changes_requested';

  // A rejected applicant may only apply again once the cooling period has elapsed (F13).
  if (application?.state === 'rejected' && status?.reapplyAfter) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-8">
        <Link
          className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-surface-raised/70 px-4 py-2 text-xs font-semibold text-ink-secondary transition-colors hover:text-ink-primary"
          href="/dashboard"
        >
          ← Back to dashboard
        </Link>
        <div className="mt-4 rounded-2xl border border-white/10 bg-surface-raised/80 p-6 sm:p-8">
          <h1 className="text-3xl font-extrabold tracking-tight">You cannot apply yet</h1>
          <p className="mt-3 text-sm text-ink-secondary">
            Your last application was not approved. You can apply again after{' '}
            {formatInstant(status.reapplyAfter, { day: 'numeric', month: 'long', year: 'numeric' }, 'en-GB', timeZone)}
            . Until then,{' '}
            <Link className="font-semibold text-ember-from hover:underline" href="/courses">
              keep learning
            </Link>
            .
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-8">
      <Link
        className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-surface-raised/70 px-4 py-2 text-xs font-semibold text-ink-secondary transition-colors hover:text-ink-primary"
        href="/dashboard"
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
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
            {application ? 'Application status' : 'Apply to teach'}
          </h1>
          <p className="mt-2 max-w-lg text-sm leading-relaxed text-white/75">
            {application
              ? 'Your instructor dashboard opens only after an administrator approves your application.'
              : 'Tell us what you teach and where we can check your work. A moderator or administrator reads every application.'}
          </p>
        </div>
      </section>

      {ok && (
        <p role="status" className="mt-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
          {ok}
        </p>
      )}

      {!actor.emailVerified && (
        <div
          role="status"
          className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-ember-from/40 bg-ember-from/10 px-4 py-3 text-sm text-ink-secondary"
        >
          <span>Verify your email address before applying — the application is refused until you do.</span>
          <ResendVerification email={actor.email} />
        </div>
      )}

      {application && (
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

          {application.state === 'rejected' && status?.reapplyAfter && (
            <p className="mt-5 text-sm text-ink-secondary">
              You can apply again after {day(status.reapplyAfter, timeZone)}.
            </p>
          )}
        </section>
      )}

      {application && status && status.history.length > 1 && (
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

      {application?.state === 'changes_requested' && (
        <section className="mt-8">
          <h2 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight">
            <span aria-hidden="true" className="h-1.5 w-8 rounded-full bg-ember-gradient" />
            Update your application
          </h2>
          <p className="mt-2 text-sm text-ink-secondary">
            You are revising revision {application.revision}. Submitting again sends it back to the review
            team and keeps your earlier revisions.
          </p>
        </section>
      )}

      {open && application ? (
        <ApplyForm
          initial={application.payload}
          reviewerNote={application.decisionReason}
          revision={application.revision}
        />
      ) : application?.state === 'changes_requested' ? null : (
        <ApplyForm />
      )}
    </div>
  );
}
