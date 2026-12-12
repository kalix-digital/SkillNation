import { redirect } from 'next/navigation';
import { ReferralConsole } from '@/components/admin/referrals';
import { canConfigureReferrals } from '@/lib/admin/guard';
import { getPageActor } from '@/lib/auth/page-actor';
import {
  listReferralAdminCourses,
  listReferralAdminUnlocks,
  listReferralSignals,
} from '@/modules/referrals';

export const metadata = { title: 'Referrals · Admin' };

/**
 * `/admin/referrals` (P12-1 §4.9, D10, F10/F13/F14, SN-API-114).
 *
 * UI-SPEC's admin page list does not name this page, but §9's "one-click disqualify and revoke"
 * needs a review surface, so it is built and the gap is recorded (D10). All three reads are the
 * database's own guarded functions; the page never selects a referral table.
 */
export const dynamic = 'force-dynamic';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminReferralsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const ok = Array.isArray(params.ok) ? params.ok[0] : params.ok;
  const error = Array.isArray(params.error) ? params.error[0] : params.error;

  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/admin/referrals');
  if (!canConfigureReferrals(actor)) redirect('/admin?error=forbidden');

  const [signals, courses, unlocks] = await Promise.all([
    listReferralSignals(actor.id),
    listReferralAdminCourses(actor.id),
    listReferralAdminUnlocks(actor.id),
  ]);

  return (
    <ReferralConsole
      signals={signals.ok ? signals.value : []}
      courses={courses.ok ? courses.value : []}
      unlocks={unlocks.ok ? unlocks.value : []}
      unavailable={!signals.ok || !courses.ok || !unlocks.ok}
      ok={ok}
      error={error}
    />
  );
}
