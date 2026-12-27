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
      <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-8">
        <Link
          className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-surface-raised/70 px-4 py-2 text-xs font-semibold text-ink-secondary transition-colors hover:text-ink-primary"
          href="/instructor"
        >
          ← Application status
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
        href="/instructor"
      >
        ← Application status
      </Link>

      <section className="relative mt-4 overflow-hidden rounded-3xl border border-white/10 bg-[linear-gradient(115deg,#0D0F1D_0%,#1C1038_52%,#2E1A5E_100%)] p-6 sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-[radial-gradient(circle,rgba(255,122,24,0.4)_0%,rgba(10,10,15,0)_70%)]"
        />
        <div className="relative z-10">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-accent">Instructor</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
            {open ? 'Update your application' : 'Apply to teach'}
          </h1>
          <p className="mt-2 max-w-lg text-sm leading-relaxed text-white/75">
            {open
              ? `You are revising revision ${application?.revision ?? 1}. Submitting again sends it back to the review team and keeps your earlier revisions.`
              : 'Tell us what you teach and where we can check your work. A moderator or administrator reads every application.'}
          </p>
        </div>
      </section>

      {!actor.emailVerified && (
        <div
          role="status"
          className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-ember-from/40 bg-ember-from/10 px-4 py-3 text-sm text-ink-secondary"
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
