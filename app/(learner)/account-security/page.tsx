import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

/** Old account security route: security now lives in the settings hub. */
export default function AccountSecurityPage() {
  redirect('/settings/security');
}
