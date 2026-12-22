'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { canManageStudio } from '@/lib/admin/guard';
import { getPageActor } from '@/lib/auth/page-actor';
import {
  saveAdminStudioTemplate,
  saveStudioPricing,
  setStudioFeatureFlag,
  setStudioFontEnabled,
} from '@/modules/studio';

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === 'string' ? value.trim() : '';
}

function back(result: { ok: boolean; code?: string; message?: string }, okMessage: string): never {
  revalidatePath('/admin/studio');
  revalidatePath('/studio/templates');
  redirect(
    result.ok
      ? `/admin/studio?ok=${encodeURIComponent(okMessage)}`
      : `/admin/studio?error=${encodeURIComponent(result.message ?? result.code ?? 'Request failed')}`,
  );
}

export async function setStudioFeatureAction(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canManageStudio(actor)) redirect('/admin/studio?error=forbidden');
  const result = await setStudioFeatureFlag(actor.id, {
    featureStudio: formData.get('enabled') === 'true',
  });
  back(result, 'Studio feature setting saved');
}

export async function saveTemplateAction(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canManageStudio(actor)) redirect('/admin/studio?error=forbidden');
  const rawDocument = text(formData, 'document');
  let document: unknown = undefined;
  if (rawDocument !== '') {
    try {
      document = JSON.parse(rawDocument);
    } catch {
      redirect('/admin/studio?error=' + encodeURIComponent('The template document is not valid JSON.'));
    }
  }
  const rawPosition = text(formData, 'position');
  const result = await saveAdminStudioTemplate(actor.id, {
    id: text(formData, 'id') || undefined,
    title: text(formData, 'title'),
    slug: text(formData, 'slug'),
    category: text(formData, 'category'),
    status: text(formData, 'status') || 'draft',
    position: rawPosition === '' ? 0 : Number(rawPosition),
    document,
  });
  back(result, 'Template saved');
}

export async function setTemplateStatusAction(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canManageStudio(actor)) redirect('/admin/studio?error=forbidden');
  const result = await saveAdminStudioTemplate(actor.id, {
    id: text(formData, 'id'),
    status: text(formData, 'status'),
  });
  back(result, 'Template status saved');
}

export async function moveTemplateAction(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canManageStudio(actor)) redirect('/admin/studio?error=forbidden');
  const result = await saveAdminStudioTemplate(actor.id, {
    id: text(formData, 'id'),
    position: Number(text(formData, 'position')),
  });
  back(result, 'Template order saved');
}

export async function setFontEnabledAction(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canManageStudio(actor)) redirect('/admin/studio?error=forbidden');
  const result = await setStudioFontEnabled(actor.id, {
    fontId: text(formData, 'fontId'),
    enabled: formData.get('enabled') === 'true',
  });
  back(result, 'Font setting saved');
}

export async function savePriceAction(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canManageStudio(actor)) redirect('/admin/studio?error=forbidden');
  const result = await saveStudioPricing(actor.id, {
    operation: text(formData, 'operation'),
    creditCost: Number(text(formData, 'creditCost')),
    isActive: formData.get('isActive') === 'true',
  });
  back(result, 'Studio price saved');
}
