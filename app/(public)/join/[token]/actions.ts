'use server';

import { randomUUID } from 'node:crypto';
import { redirect } from 'next/navigation';
import { getPageActor } from '@/lib/auth/page-actor';
import { createOrder } from '@/modules/orders';
import { getPrivateCourseByToken, joinPrivateCourse } from '@/modules/private-courses';

function backToJoin(token: string, error?: string): string {
  const base = `/join/${encodeURIComponent(token)}`;
  return error ? `${base}?error=${encodeURIComponent(error)}` : base;
}

/** The join button on a private course link page (free course, or paid with an entitlement). */
export async function joinPrivateCourseAction(formData: FormData): Promise<void> {
  const token = String(formData.get('token') ?? '');
  const actor = await getPageActor();
  if (!actor) redirect(`/login?next=${encodeURIComponent(backToJoin(token))}`);

  const result = await joinPrivateCourse(actor.id, token);
  if (!result.ok) redirect(backToJoin(token, result.code));
  redirect(`/learn/${result.courseId}`);
}

/** The Buy button on a private paid course link page. Uses the same order path as any purchase. */
export async function startPrivatePurchaseAction(formData: FormData): Promise<void> {
  const token = String(formData.get('token') ?? '');
  const courseId = String(formData.get('courseId') ?? '');
  const actor = await getPageActor();
  if (!actor) redirect(`/login?next=${encodeURIComponent(backToJoin(token))}`);

  const info = await getPrivateCourseByToken(token, actor.id);
  if (!info || info.courseId !== courseId) redirect(backToJoin(token, 'link_not_active'));

  const outcome = await createOrder(actor.id, { courseId, idempotencyKey: randomUUID() });
  if (!outcome.ok) redirect(backToJoin(token, outcome.code));
  redirect(`/checkout/${outcome.order.reference}`);
}
