'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { canWrite } from '@/lib/admin/guard';
import { getPageActor } from '@/lib/auth/page-actor';
import { setQuizRetention } from '@/modules/quiz';

/** Saves the quiz proctoring retention days (SN-QZ-001 Phase 4 s9). Admin write only. */
export async function saveQuizRetentionAction(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canWrite(actor, 'quiz_retention')) {
    redirect('/admin/quiz-retention?error=' + encodeURIComponent('Administrator access only.'));
  }
  const raw = formData.get('retentionDays');
  const days = typeof raw === 'string' ? Number(raw) : Number.NaN;
  const result = await setQuizRetention(actor.id, days);
  revalidatePath('/admin/quiz-retention');
  if (!result.ok) {
    redirect('/admin/quiz-retention?error=' + encodeURIComponent(result.message));
  }
  redirect('/admin/quiz-retention?saved=1');
}
