'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { canEditCommunityGroups, canManageCommunity, canModerateCommunity } from '@/lib/admin/guard';
import { getPageActor } from '@/lib/auth/page-actor';
import {
  archiveCommunityCategory,
  decideCommunityAppeal,
  endCommunityRestriction,
  moderateCommunityReport,
  saveCommunityCategory,
  saveCommunityGroup,
  saveCommunityGuidelines,
  setCommunityGroupState,
} from '@/modules/community';

/**
 * Server actions for `/admin/community` (P17-3, SN-FS-COM-001 §3, §7). Every action re-checks the
 * staff role and then calls the guarded, audited database function: role rules, self-moderation,
 * second review and audit are decided in the database, not here.
 */

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === 'string' ? value.trim() : '';
}

function back(result: { ok: boolean; code?: string; message?: string }, okMessage: string): never {
  revalidatePath('/admin/community');
  revalidatePath('/communities');
  redirect(
    result.ok
      ? `/admin/community?ok=${encodeURIComponent(okMessage)}`
      : `/admin/community?error=${encodeURIComponent(result.message ?? result.code ?? 'Request failed')}`,
  );
}

export async function moderateReportAction(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canModerateCommunity(actor)) redirect('/admin/community?error=' + encodeURIComponent('Moderator access only.'));
  const rawMute = text(formData, 'muteHours');
  const result = await moderateCommunityReport(actor.id, text(formData, 'reportId'), {
    action: text(formData, 'action'),
    reasonCategory: text(formData, 'reasonCategory'),
    note: text(formData, 'note'),
    muteHours: rawMute === '' ? undefined : Number(rawMute),
    outcome: text(formData, 'outcome') || undefined,
    confirmed: formData.get('confirmed') === 'on' || formData.get('confirmed') === 'true',
  });
  back(result, 'Moderation action recorded');
}

export async function decideAppealAction(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canManageCommunity(actor)) redirect('/admin/community?error=' + encodeURIComponent('Administrator access only.'));
  const result = await decideCommunityAppeal(actor.id, text(formData, 'appealId'), {
    outcome: text(formData, 'outcome'),
    note: text(formData, 'note'),
  });
  back(result, 'Appeal decided');
}

export async function saveGroupAction(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canEditCommunityGroups(actor)) {
    redirect('/admin/community?error=' + encodeURIComponent('Administrator or Content Manager access only.'));
  }
  const rawId = text(formData, 'id');
  const result = await saveCommunityGroup(actor.id, {
    id: rawId === '' ? undefined : rawId,
    slug: text(formData, 'slug'),
    title: text(formData, 'title'),
    categoryId: text(formData, 'categoryId'),
    description: text(formData, 'description'),
    purpose: text(formData, 'purpose'),
    rules: text(formData, 'rules') || undefined,
  });
  back(result, 'Group saved');
}

export async function setGroupStateAction(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canManageCommunity(actor)) redirect('/admin/community?error=' + encodeURIComponent('Administrator access only.'));
  const state = text(formData, 'state') === 'archived' ? 'archived' : 'published';
  const result = await setCommunityGroupState(actor.id, text(formData, 'id'), state);
  back(result, state === 'published' ? 'Group published' : 'Group archived');
}

export async function saveCategoryAction(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canEditCommunityGroups(actor)) {
    redirect('/admin/community?error=' + encodeURIComponent('Administrator or Content Manager access only.'));
  }
  const rawId = text(formData, 'id');
  const rawOrder = text(formData, 'sortOrder');
  const result = await saveCommunityCategory(actor.id, {
    id: rawId === '' ? undefined : rawId,
    name: text(formData, 'name'),
    slug: text(formData, 'slug'),
    sortOrder: rawOrder === '' ? 0 : Number(rawOrder),
  });
  back(result, 'Category saved');
}

export async function archiveCategoryAction(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canEditCommunityGroups(actor)) {
    redirect('/admin/community?error=' + encodeURIComponent('Administrator or Content Manager access only.'));
  }
  const result = await archiveCommunityCategory(actor.id, text(formData, 'id'));
  back(result, 'Category archived');
}

export async function publishGuidelinesAction(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canManageCommunity(actor)) redirect('/admin/community?error=' + encodeURIComponent('Administrator access only.'));
  const result = await saveCommunityGuidelines(actor.id, {
    version: text(formData, 'version'),
    title: text(formData, 'title'),
    bodyMd: text(formData, 'bodyMd'),
  });
  back(result, 'Guidelines version published');
}

export async function endRestrictionAction(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canManageCommunity(actor)) redirect('/admin/community?error=' + encodeURIComponent('Administrator access only.'));
  const result = await endCommunityRestriction(actor.id, text(formData, 'id'), {
    note: text(formData, 'note'),
  });
  back(result, 'Restriction ended');
}
