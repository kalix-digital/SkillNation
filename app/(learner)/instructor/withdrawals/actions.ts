'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getPageActor } from '@/lib/auth/page-actor';
import { canUseInstructorDashboard } from '@/lib/instructor/guard';
import { addBankAccount, requestWithdrawal, type WithdrawalFailure } from '@/modules/withdrawals';

/**
 * The instructor's two writes (SN-UIS-001 §7, SN-API-061/064 from the page).
 *
 * Both call the same use cases the API routes call, so the amount ceiling, the verified-account
 * rule, the minimum and the encryption rule cannot drift between the two surfaces. The amount is
 * typed in naira and converted to minor units here; the database still re-derives what fits.
 */
const PAGE = '/instructor/withdrawals';

function messageOf(failure: WithdrawalFailure): string {
  if (failure.fields) {
    const [first] = Object.values(failure.fields);
    if (first) return first;
  }
  return failure.message;
}

function back(params: Record<string, string>): never {
  redirect(`${PAGE}?${new URLSearchParams(params).toString()}`);
}

export async function submitWithdrawalRequest(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!actor) redirect(`/login?next=${PAGE}`);
  if (!canUseInstructorDashboard(actor)) redirect('/instructor/apply');

  const naira = String(formData.get('amount') ?? '').trim();
  const amountMinor = Math.round(Number(naira || '0') * 100);

  const outcome = await requestWithdrawal(actor.id, {
    amount: {
      amount: amountMinor,
      currency: String(formData.get('currency') ?? ''),
    },
    bankAccountId: String(formData.get('bankAccountId') ?? ''),
  });

  revalidatePath(PAGE);
  revalidatePath('/instructor/earnings');

  if (!outcome.ok) back({ error: messageOf(outcome) });
  back({ ok: 'Request sent. The amount is reserved until finance decides.' });
}

export async function submitBankAccount(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!actor) redirect(`/login?next=${PAGE}`);
  if (!canUseInstructorDashboard(actor)) redirect('/instructor/apply');

  const outcome = await addBankAccount(actor.id, {
    bankCode: formData.get('bankCode'),
    bankName: formData.get('bankName'),
    accountName: formData.get('accountName'),
    accountNumber: formData.get('accountNumber'),
  });

  revalidatePath(PAGE);

  if (!outcome.ok) back({ error: messageOf(outcome) });
  back({ ok: 'Account saved. Finance verifies it before a payout can use it.' });
}
