'use server';

import { randomUUID } from 'node:crypto';
import { redirect } from 'next/navigation';
import { getPageActor } from '@/lib/auth/page-actor';
import { createOrder } from '@/modules/orders';

/**
 * The course page's **Buy for ₦X** control (SN-ORD-001 §4.7, SN-FS-PAY-001 F01).
 *
 * It posts through a server action rather than a fetch so the page works without JavaScript, and it
 * calls the same use case SN-API-030 calls: the course id is the only thing the form names, and the
 * price, the currency and the commission stay server-side (SN-BR-602).
 */
export async function startPurchase(formData: FormData): Promise<void> {
  const slug = String(formData.get('slug') ?? '');
  const courseId = String(formData.get('courseId') ?? '');
  const next = `/courses/${encodeURIComponent(slug)}`;

  const actor = await getPageActor();
  if (!actor) redirect(`/login?next=${encodeURIComponent(next)}`);

  // A new key per submission: the idempotency window covers a double click, and a second order
  // after an expiry is exactly what F09's retry asks for.
  const outcome = await createOrder(actor.id, { courseId, idempotencyKey: randomUUID() });
  if (!outcome.ok) redirect(`${next}?error=${encodeURIComponent(outcome.code)}`);

  redirect(`/checkout/${outcome.order.reference}`);
}
