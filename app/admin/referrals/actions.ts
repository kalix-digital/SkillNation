'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { canConfigureReferrals } from '@/lib/admin/guard';
import { getPageActor } from '@/lib/auth/page-actor';
import {
  disableReferralGating,
  disqualifyAttribution,
  grantReferralEntitlement,
  revokeReferralUnlock,
  setCourseThreshold,
  type ReferralFailure,
  type ReferralOutcome,
} from '@/modules/referrals';

/**
 * The referral console's five writes (F10, F11, F13, F14, SN-API-114). Each one is the same use case
 * the API calls, so the database's guards, the reason rules and the refusals cannot drift between
 * the two. The page is guarded too, but the action checks the role again: a server action is a URL.
 */

function back(outcome: ReferralOutcome<unknown>, done: string): never {
  if (!outcome.ok) {
    const failure: ReferralFailure = outcome.failure;
    redirect(`/admin/referrals?error=${encodeURIComponent(failure.message)}`);
  }
  revalidatePath('/admin/referrals');
  revalidatePath('/referrals');
  redirect(`/admin/referrals?ok=${encodeURIComponent(done)}`);
}

export async function saveReferralThreshold(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canConfigureReferrals(actor)) redirect('/admin?error=forbidden');

  const outcome = await setCourseThreshold(
    actor.id,
    String(formData.get('courseId') ?? ''),
    formData.get('threshold') === null ? null : String(formData.get('threshold')),
  );

  back(outcome, 'Threshold saved');
}

export async function turnOffReferralGating(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canConfigureReferrals(actor)) redirect('/admin?error=forbidden');

  const outcome = await disableReferralGating(actor.id, String(formData.get('courseId') ?? ''));

  back(
    outcome.ok
      ? {
          ok: true,
          value: `Gating off — ${outcome.value.entitlementsGranted} learner(s) converted`,
        }
      : outcome,
    'Gating off',
  );
}

export async function disqualifyReferralAttribution(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canConfigureReferrals(actor)) redirect('/admin?error=forbidden');

  const outcome = await disqualifyAttribution(
    actor.id,
    String(formData.get('attributionId') ?? ''),
    formData.get('reason') === null ? null : String(formData.get('reason')),
  );

  back(outcome, 'Attribution disqualified');
}

export async function revokeReferralUnlockAction(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canConfigureReferrals(actor)) redirect('/admin?error=forbidden');

  const outcome = await revokeReferralUnlock(
    actor.id,
    String(formData.get('unlockId') ?? ''),
    formData.get('reason') === null ? null : String(formData.get('reason')),
  );

  back(outcome, 'Unlock revoked');
}

export async function grantReferralAccess(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canConfigureReferrals(actor)) redirect('/admin?error=forbidden');

  const outcome = await grantReferralEntitlement(
    actor.id,
    String(formData.get('accountId') ?? ''),
    String(formData.get('courseId') ?? ''),
    formData.get('reason') === null ? null : String(formData.get('reason')),
  );

  back(outcome, 'Access granted');
}
