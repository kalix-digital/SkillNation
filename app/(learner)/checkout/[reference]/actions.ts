'use server';

import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import type { Actor } from '@/lib/auth/actor';
import { getPageActor } from '@/lib/auth/page-actor';
import { getSiteUrl } from '@/lib/site-url';
import { createCreditOrder, createOrder, initialisePayment, verifyPayment } from '@/modules/orders';

/**
 * The checkout page's controls (SN-ORD-001 §4.7). Each one calls the same use case its API route
 * calls, so the handoff, the re-check and the state rules cannot drift between the two surfaces.
 */

function checkoutHref(reference: string, params: Record<string, string> = {}): string {
  const query = new URLSearchParams(params).toString();
  return `/checkout/${encodeURIComponent(reference)}${query ? `?${query}` : ''}`;
}

async function signedIn(next: string): Promise<Actor> {
  const actor = await getPageActor();
  if (!actor) redirect(`/login?next=${encodeURIComponent(next)}`);
  return actor;
}

/** **Pay now** and **Continue to payment** (SN-API-031, F02/F03). */
export async function payOrder(formData: FormData): Promise<void> {
  const reference = String(formData.get('reference') ?? '');
  const actor = await signedIn(checkoutHref(reference));

  // §4.5: the app hands the learner to the provider's own page; nothing about the charge is
  // reproduced here.
  const outcome = await initialisePayment(actor.id, reference, {
    email: actor.email,
    siteUrl: getSiteUrl(),
  });
  if (!outcome.ok) redirect(checkoutHref(reference, { error: outcome.code }));

  redirect(outcome.checkoutUrl);
}

/** **Check again** — SN-API-034 asks the provider server-side (F07, SN-FR-072). */
export async function verifyOrder(formData: FormData): Promise<void> {
  const reference = String(formData.get('reference') ?? '');
  const actor = await signedIn(checkoutHref(reference));

  const outcome = await verifyPayment(actor.id, reference);
  if (!outcome.ok) redirect(checkoutHref(reference, { error: outcome.code }));

  // The history's status moves with the answer, so its page must not serve a cached list.
  revalidatePath('/dashboard/purchases');
  // The answer is on the order now (slice E), so the page reads it rather than a query flag.
  redirect(checkoutHref(reference));
}

/** **Start a new order** for an expired checkout (F09: retry until expiry). */
export async function startNewOrder(formData: FormData): Promise<void> {
  const reference = String(formData.get('reference') ?? '');
  const courseId = String(formData.get('courseId') ?? '');
  const creditPackageId = String(formData.get('creditPackageId') ?? '');
  const actor = await signedIn(checkoutHref(reference));

  const outcome = creditPackageId
    ? await createCreditOrder(actor.id, { packageId: creditPackageId, idempotencyKey: randomUUID() })
    : await createOrder(actor.id, { courseId, idempotencyKey: randomUUID() });
  if (!outcome.ok) redirect(checkoutHref(reference, { error: outcome.code }));

  revalidatePath('/dashboard/purchases');
  redirect(`/checkout/${outcome.order.reference}`);
}
