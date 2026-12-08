'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getPageActor } from '@/lib/auth/page-actor';
import { requestRefund, type RefundFailure } from '@/modules/refunds';

/**
 * The learner's refund request from the receipt (SN-REF-001 §4.8, SN-API-036's use case).
 *
 * The form is a server action over the same use case the API route calls, so the policy, the
 * order's own amount and the refusal wording cannot drift between the two surfaces. Only the
 * reason crosses from the form (SN-BR-602: no amount is accepted from the caller).
 */
function receiptPath(reference: string): string {
  return `/dashboard/purchases/${encodeURIComponent(reference)}`;
}

function messageOf(failure: RefundFailure): string {
  if (failure.fields) {
    const [first] = Object.values(failure.fields);
    if (first) return first;
  }
  return failure.message;
}

export async function requestOrderRefund(formData: FormData): Promise<void> {
  const reference = String(formData.get('reference') ?? '').trim();
  const actor = await getPageActor();
  if (!actor) redirect(`/login?next=${encodeURIComponent(receiptPath(reference))}`);

  const outcome = await requestRefund(actor.id, reference, { reason: formData.get('reason') });

  if (reference !== '') {
    revalidatePath(receiptPath(reference));
    revalidatePath('/dashboard/purchases');
    revalidatePath(`/admin/orders/${reference}`);
  }

  if (!outcome.ok) {
    redirect(`${receiptPath(reference)}?error=${encodeURIComponent(messageOf(outcome))}`);
  }

  redirect(
    `${receiptPath(reference)}?ok=${encodeURIComponent(
      'Refund requested. Finance will review it and tell you the decision.',
    )}`,
  );
}
