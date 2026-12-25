'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { canManageOpportunities, canModerateOpportunities } from '@/lib/admin/guard';
import { getPageActor } from '@/lib/auth/page-actor';
import {
  archiveOpportunity,
  archiveOpportunityCategory,
  moderateOpportunityReport,
  publishOpportunity,
  saveOpportunityCategory,
  saveOpportunityListing,
  saveOpportunityVerification,
  unpublishOpportunity,
} from '@/modules/opportunity';

/**
 * Server actions for `/admin/opportunities` (P17-4, SN-FS-OPP-001 §2, §3, §9). Every action
 * re-checks the staff role and then calls the guarded, audited database function: role rules,
 * verification, expiry, auto-hide and audit are decided in the database, not here.
 */

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === 'string' ? value.trim() : '';
}

function back(result: { ok: boolean; code?: string; message?: string }, okMessage: string): never {
  revalidatePath('/admin/opportunities');
  revalidatePath('/opportunities');
  redirect(
    result.ok
      ? `/admin/opportunities?ok=${encodeURIComponent(okMessage)}`
      : `/admin/opportunities?error=${encodeURIComponent(result.message ?? result.code ?? 'Request failed')}`,
  );
}

export async function moderateReportAction(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canModerateOpportunities(actor)) redirect('/admin/opportunities?error=' + encodeURIComponent('Moderator access only.'));
  const result = await moderateOpportunityReport(actor.id, text(formData, 'reportId'), {
    action: text(formData, 'action'),
    note: text(formData, 'note'),
  });
  back(result, 'Report action recorded');
}

export async function saveListingAction(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canManageOpportunities(actor)) redirect('/admin/opportunities?error=' + encodeURIComponent('Administrator access only.'));
  const rawId = text(formData, 'id');
  const expiresRaw = text(formData, 'expiresAt');
  const expires = expiresRaw === '' ? '' : new Date(expiresRaw).toISOString();
  const result = await saveOpportunityListing(actor.id, {
    id: rawId === '' ? null : rawId,
    slug: text(formData, 'slug'),
    title: text(formData, 'title'),
    organisation: text(formData, 'organisation'),
    categorySlug: text(formData, 'categorySlug'),
    type: text(formData, 'type'),
    description: text(formData, 'description'),
    location: text(formData, 'location'),
    remote: formData.get('remote') === 'on' || formData.get('remote') === 'true',
    eligibility: text(formData, 'eligibility'),
    rewardText: text(formData, 'rewardText'),
    expiresAt: expires,
    applyUrl: text(formData, 'applyUrl'),
  });
  back(result, rawId === '' ? 'Listing created as draft' : 'Listing saved');
}

export async function verifyListingAction(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canManageOpportunities(actor)) redirect('/admin/opportunities?error=' + encodeURIComponent('Administrator access only.'));
  const result = await saveOpportunityVerification(actor.id, text(formData, 'listingId'), {
    method: text(formData, 'method'),
    evidence: text(formData, 'evidence'),
  });
  back(result, 'Verification saved');
}

export async function publishListingAction(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canManageOpportunities(actor)) redirect('/admin/opportunities?error=' + encodeURIComponent('Administrator access only.'));
  const result = await publishOpportunity(actor.id, text(formData, 'listingId'));
  back(result, 'Listing published');
}

export async function unpublishListingAction(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canManageOpportunities(actor)) redirect('/admin/opportunities?error=' + encodeURIComponent('Administrator access only.'));
  const result = await unpublishOpportunity(actor.id, text(formData, 'listingId'), { reason: text(formData, 'reason') });
  back(result, 'Listing unpublished');
}

export async function archiveListingAction(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canManageOpportunities(actor)) redirect('/admin/opportunities?error=' + encodeURIComponent('Administrator access only.'));
  const result = await archiveOpportunity(actor.id, text(formData, 'listingId'));
  back(result, 'Listing archived');
}

export async function saveCategoryAction(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canManageOpportunities(actor)) redirect('/admin/opportunities?error=' + encodeURIComponent('Administrator access only.'));
  const rawId = text(formData, 'id');
  const result = await saveOpportunityCategory(actor.id, {
    id: rawId === '' ? null : rawId,
    name: text(formData, 'name'),
    slug: text(formData, 'slug'),
    sortOrder: Number(text(formData, 'sortOrder') || '0'),
  });
  back(result, 'Category saved');
}

export async function archiveCategoryAction(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canManageOpportunities(actor)) redirect('/admin/opportunities?error=' + encodeURIComponent('Administrator access only.'));
  const result = await archiveOpportunityCategory(actor.id, text(formData, 'categoryId'));
  back(result, 'Category archived');
}
