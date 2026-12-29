import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

/** Old profile route: profile forms now live in the settings hub. */
export default function ProfilePage() {
  redirect('/settings/profile');
}
