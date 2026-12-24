import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ApplyForm } from '@/components/instructor/apply-form';
import { ResendVerification } from '@/components/auth/resend-verification';
import { getPageActor } from '@/lib/auth/page-actor';
import { formatInstant } from '@/lib/time/format';
import { pageTimeZone } from '@/lib/time/server';
import { getMyApplication } from '@/modules/instructor';

export const metadata = { title: 'Apply to teach' };

/** Instructor application (SN-UIS-001 §7, SN-FS-IM-F01/F02/F13). */
export const dynamic = 'force-dynamic';

export default async function ApplyPage() {
  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/instructor/apply');
  const timeZone = await pageTimeZone();

  // An approved instructor has nothing to apply for; the request is answered by their profile.
  if (actor.instructorStatus === 'approved') redirect('/instructor');

  const mine = await getMyApplication(actor.id);
  const status = mine.ok ? mine.value : null;
  const application = status?.application ?? null;
  const open = application?.state === 'submitted' || application?.state === 'changes_requested';

  // A rejected applicant may only apply again once the cooling period has elapsed (F13).
  if (application?.state === 'rejected' && status?.reapplyAfter) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-10">
        <Link className="text-sm text-ink-secondary hover:text-ink-primary" href="/instructor">
          ← Application status
        </Link>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight">You cannot apply yet</h1>
        <p className="mt-3 text-sm text-ink-secondary">
          Your last application was not approved. You can apply again after{' '}
          {formatInstant(status.reapplyAfter, { day: 'numeric', month: 'long', year: 'numeric' }, 'en-GB', timeZone)}
          . Until then, {' '}
          <Link className="text-ember-from hover:underline" href="/courses">
            keep learning
          </Link>
          .
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-10">
      <Link className="text-sm text-ink-secondary hover:text-ink-primary" href="/instructor">
        ← Application status
      </Link>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight">
        {open ? 'Update your application' : 'Apply to teach'}
      </h1>
      <p className="mt-3 text-sm text-ink-secondary">
        {open
          ? `You are revising revision ${application?.revision ?? 1}. Submitting again sends it back to the review team and keeps your earlier revisions.`
          : 'Tell us what you teach and where we can check your work. A moderator or administrator reads every application.'}
      </p>

      {!actor.emailVerified && (
        <div
          role="status"
          className="mt-5 flex flex-wrap items-center gap-3 rounded-card border border-ember-from/40 bg-surface-raised px-4 py-3 text-sm text-ink-secondary"
        >
          <span>Verify your email address before applying — the application is refused until you do.</span>
          <ResendVerification email={actor.email} />
        </div>
      )}

      {open && application ? (
        <ApplyForm
          initial={application.payload}
          reviewerNote={application.decisionReason}
          revision={application.revision}
        />
      ) : (
        <ApplyForm />
      )}
    </div>
  );
}
