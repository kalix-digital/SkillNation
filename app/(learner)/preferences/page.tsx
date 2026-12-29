import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

/** Old preferences route: preferences now live in the settings hub. */
export default function PreferencesPage() {
  redirect('/settings/preferences');
}
