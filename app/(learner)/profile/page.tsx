import Link from 'next/link';
import { redirect } from 'next/navigation';
import { DeactivateForm } from '@/components/profile/deactivate-form';
import { ExportPanel } from '@/components/profile/export-panel';
import { PasswordForm } from '@/components/profile/password-form';
import { ProfileForm } from '@/components/profile/profile-form';
import { DateOfBirthForm } from '@/components/profile/date-of-birth-form';
import { RegionForm } from '@/components/profile/region-form';
import { getPageActor } from '@/lib/auth/page-actor';
import { getMyStudentId } from '@/modules/private-courses';

export const metadata = { title: 'Profile and settings' };

/** Profile and settings (SN-UIS-001 s5: display name, bio, avatar, password change). */
export const dynamic = 'force-dynamic';

export default async function ProfilePage() {
  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/profile');
  const studentId = await getMyStudentId(actor.id).catch(() => null);

  const initials = (actor.displayName || actor.email)
    .split(/\s+/)
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-10">
      <Link className="text-sm text-ink-secondary hover:text-ink-primary" href="/dashboard">
        ← Back to dashboard
      </Link>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight">Profile and settings</h1>

      <section className="mt-6 flex items-center gap-4 rounded-card border border-surface-line bg-surface-raised p-6">
        <div
          aria-hidden="true"
          className="flex h-14 w-14 items-center justify-center rounded-full bg-ember-from text-lg font-semibold text-white"
        >
          {initials || 'SN'}
        </div>
        <div>
          <p className="text-sm font-medium">{actor.email}</p>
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
          {/* Avatar uploads need object storage, which arrives with the media increment. */}
        </div>
      </section>

      {studentId && (
        <section className="mt-4 rounded-card border border-surface-line bg-surface-raised p-5">
          <h2 className="text-sm font-semibold">Your student ID</h2>
          <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
            Share this ID with your instructor so they can add you to a private course. It names
            you; it is not a password. Your ID stays the same for every course.
          </p>
        </section>
      )}

      <ProfileForm initialDisplayName={actor.displayName} initialBio={actor.bio ?? ''} initialLocale={actor.locale} />

      <DateOfBirthForm initialDateOfBirth={actor.dateOfBirth} />

      <RegionForm initialCountryCode={actor.countryCode} initialTimezone={actor.timezone} />

      <PasswordForm />

      <ExportPanel />

      <DeactivateForm />
    </div>
  );
}
