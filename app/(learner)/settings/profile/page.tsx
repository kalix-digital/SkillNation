import { redirect } from 'next/navigation';
import { DateOfBirthForm } from '@/components/profile/date-of-birth-form';
import { ProfileForm } from '@/components/profile/profile-form';
import { StudentIdForm } from '@/components/profile/student-id-form';
import { getPageActor } from '@/lib/auth/page-actor';
import { getMyStudentId } from '@/modules/private-courses';

export const metadata = { title: 'Profile settings' };
export const dynamic = 'force-dynamic';

/** Profile settings: student handle, display name, bio, language and date of birth. */
export default async function SettingsProfilePage() {
  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/settings/profile');
  const studentId = await getMyStudentId(actor.id).catch(() => null);

  return (
    <>
      <StudentIdForm initialHandle={studentId} />
      <ProfileForm initialDisplayName={actor.displayName} initialBio={actor.bio ?? ''} initialLocale={actor.locale} />
      <DateOfBirthForm initialDateOfBirth={actor.dateOfBirth} />
    </>
  );
}
