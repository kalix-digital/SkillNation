import Link from 'next/link';
import { redirect } from 'next/navigation';
import { DeactivateForm } from '@/components/profile/deactivate-form';
import { ExportPanel } from '@/components/profile/export-panel';
import { PasswordForm } from '@/components/profile/password-form';
import { getPageActor } from '@/lib/auth/page-actor';

export const metadata = { title: 'Account Security' };
export const dynamic = 'force-dynamic';

/**
 * `/account-security` (learner sidebar route): sign-in details, password change, data export and
 * account deactivation, using the existing account endpoints and forms.
 */
export default async function AccountSecurityPage() {
  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/account-security');

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-10">
      <Link className="text-sm text-ink-secondary hover:text-ink-primary" href="/dashboard">
        ← Back to dashboard
      </Link>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight">Account Security</h1>
      <p className="mt-2 text-sm text-ink-secondary">
        Manage your sign-in details, download your data or deactivate your account. You can also
        update your profile on the{' '}
        <Link href="/profile" className="font-semibold text-violet-accent hover:underline">
          profile settings page
        </Link>
        .
      </p>

      <section className="mt-6 rounded-2xl border border-white/10 bg-surface-raised/70 p-6">
        <h2 className="text-lg font-semibold tracking-tight">Account</h2>
        <p className="mt-2 text-sm text-ink-primary">{actor.email}</p>
        <p className="mt-1 text-xs text-ink-muted">
          {actor.emailVerified ? 'Email verified' : 'Email not verified'}
        </p>
      </section>

      <PasswordForm />
      <ExportPanel />
      <DeactivateForm />
    </div>
  );
}
