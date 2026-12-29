import { redirect } from 'next/navigation';
import { DeactivateForm } from '@/components/profile/deactivate-form';
import { ExportPanel } from '@/components/profile/export-panel';
import { RegionForm } from '@/components/profile/region-form';
import { getPageActor } from '@/lib/auth/page-actor';
import { getMyStudentId } from '@/modules/private-courses';

export const metadata = { title: 'General settings' };
export const dynamic = 'force-dynamic';

/** General settings: account overview, country and time zone, data export and deactivation. */
export default async function SettingsGeneralPage() {
  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/settings');
  const studentId = await getMyStudentId(actor.id).catch(() => null);

  const initials = (actor.displayName || actor.email)
    .split(/\s+/)
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <>
      <section className="rounded-card border border-surface-line bg-surface-raised p-6">
        <div className="flex items-center gap-4">
          <div
            aria-hidden="true"
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-ember-from text-lg font-semibold text-white"
          >
            {initials || 'E'}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-ink-primary">{actor.displayName || 'Learner'}</p>
            <p className="truncate text-sm text-ink-secondary">{actor.email}</p>
            <p className="mt-1 text-xs text-ink-muted">
              {actor.emailVerified ? 'Email verified' : 'Email not verified'}
            </p>
            {studentId && (
              <p className="mt-2 text-xs text-ink-secondary">
                Student ID:{' '}
                <span className="rounded-md bg-surface-base px-2 py-0.5 font-mono font-semibold tracking-wide text-ink-primary">
                  {studentId}
                </span>
              </p>
            )}
          </div>
        </div>
      </section>

      <RegionForm initialCountryCode={actor.countryCode} initialTimezone={actor.timezone} />

      <ExportPanel />

      <DeactivateForm />
    </>
  );
}
