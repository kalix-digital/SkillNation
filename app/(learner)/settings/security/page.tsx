import { redirect } from 'next/navigation';
import { PasswordForm } from '@/components/profile/password-form';
import { getPageActor } from '@/lib/auth/page-actor';

export const metadata = { title: 'Security settings' };
export const dynamic = 'force-dynamic';

/** Security settings: sign-in email and password. */
export default async function SettingsSecurityPage() {
  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/settings/security');

  return (
    <>
      <section className="rounded-card border border-surface-line bg-surface-raised p-6">
        <h2 className="text-lg font-semibold tracking-tight">Sign-in email</h2>
        <p className="mt-2 text-sm text-ink-primary">{actor.email}</p>
        <p className="mt-1 text-xs text-ink-muted">
          {actor.emailVerified ? 'Email verified' : 'Email not verified'}
        </p>
      </section>

      <PasswordForm />
    </>
  );
}
