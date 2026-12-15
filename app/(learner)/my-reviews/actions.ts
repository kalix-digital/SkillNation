'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getPageActor } from '@/lib/auth/page-actor';
import { deleteMyReview, saveMyReview, toggleReviewHelpful } from '@/modules/reviews';

function safeNext(value: FormDataEntryValue | null, fallback: string): string {
  const raw = typeof value === 'string' ? value : '';
  return raw.startsWith('/') && !raw.startsWith('//') ? raw : fallback;
}

/** Publish or update the learner's review for one course (SN-FR-112). */
export async function saveReviewAction(formData: FormData): Promise<void> {
  const courseId = String(formData.get('courseId') ?? '').trim();
  const actor = await getPageActor();
  if (!actor) {
    redirect(`/login?next=${encodeURIComponent(`/my-reviews/write?course=${courseId}`)}`);
  }

  const result = await saveMyReview(actor.id, {
    courseId,
    rating: formData.get('rating'),
    body: formData.get('body'),
  });

  if (!result.ok) {
    redirect(`/my-reviews/write?course=${encodeURIComponent(courseId)}&error=${encodeURIComponent(result.message)}`);
  }

  revalidatePath('/my-reviews');
  revalidatePath('/my-reviews/write');
  revalidatePath('/dashboard');
  redirect(`/my-reviews?ok=${encodeURIComponent('Review saved.')}`);
}

/** Remove the learner's own review. */
export async function deleteReviewAction(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/my-reviews');

  const result = await deleteMyReview(actor.id, formData.get('reviewId'));
  revalidatePath('/my-reviews');
  revalidatePath('/dashboard');
  if (!result.ok) {
    redirect(`/my-reviews?error=${encodeURIComponent(result.message)}`);
  }
  redirect(`/my-reviews?ok=${encodeURIComponent('Review deleted.')}`);
}

/** Mark another learner's review helpful, or take the vote back. */
export async function toggleHelpfulAction(formData: FormData): Promise<void> {
  const reviewId = String(formData.get('reviewId') ?? '').trim();
  const next = safeNext(formData.get('next'), '/');
  const actor = await getPageActor();
  if (!actor) {
    redirect(`/login?next=${encodeURIComponent(next)}`);
  }

  await toggleReviewHelpful(actor.id, reviewId);
  const [path, hash] = next.split('#');
  if (path) revalidatePath(path);
  redirect(hash ? `${path}#${hash}` : path || '/');
}
