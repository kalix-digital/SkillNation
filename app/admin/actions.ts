'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { canWrite } from '@/lib/admin/guard';
import { getPageActor } from '@/lib/auth/page-actor';
import {
  createCategory,
  setCourseLifecycle,
  setUserStatus,
  updateCategory,
} from '@/modules/admin';

/**
 * Console mutations (SN-FS-ADM). Server actions keep the auditor in one place: each call goes
 * through a use case that validates, writes and records its audit entry in one transaction.
 */
export async function changeUserStatus(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canWrite(actor, 'users')) redirect('/admin/users?error=forbidden');

  const result = await setUserStatus(actor.id, String(formData.get('userId') ?? ''), {
    status: formData.get('status'),
    reason: formData.get('reason'),
  });

  revalidatePath('/admin/users');
  redirect(
    result.ok
      ? '/admin/users?ok=Status%20updated'
      : `/admin/users?error=${encodeURIComponent(result.message ?? result.code)}`,
  );
}

export async function changeCourseLifecycle(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canWrite(actor, 'courses')) redirect('/admin/courses?error=forbidden');

  const result = await setCourseLifecycle(actor.id, String(formData.get('courseId') ?? ''), {
    action: formData.get('action'),
    reason: formData.get('reason'),
  });

  revalidatePath('/admin/courses');
  revalidatePath('/courses');
  redirect(
    result.ok
      ? '/admin/courses?ok=Course%20updated'
      : `/admin/courses?error=${encodeURIComponent(result.message ?? result.code)}`,
  );
}

export async function addCategory(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canWrite(actor, 'categories')) redirect('/admin/categories?error=forbidden');

  const result = await createCategory(actor.id, {
    slug: formData.get('slug'),
    name: formData.get('name'),
    description: formData.get('description'),
  });

  revalidatePath('/admin/categories');
  redirect(
    result.ok
      ? '/admin/categories?ok=Category%20created'
      : `/admin/categories?error=${encodeURIComponent(result.message ?? result.code)}`,
  );
}

export async function toggleCategory(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canWrite(actor, 'categories')) redirect('/admin/categories?error=forbidden');

  const result = await updateCategory(actor.id, String(formData.get('categoryId') ?? ''), {
    isActive: formData.get('isActive') === 'true',
  });

  revalidatePath('/admin/categories');
  redirect(
    result.ok
      ? '/admin/categories?ok=Category%20updated'
      : `/admin/categories?error=${encodeURIComponent(result.message ?? result.code)}`,
  );
}
