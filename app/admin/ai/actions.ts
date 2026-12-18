'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { canManageAi, canReviewAiReports } from '@/lib/admin/guard';
import { getPageActor } from '@/lib/auth/page-actor';
import {
  archiveAiPromptVersion,
  createAiPrompt,
  issueAiPromotionalCredits,
  adjustAiCredits,
  publishAiPromptVersion,
  reviewAiReport,
  rollbackAiPrompt,
  saveAiCreditPackage,
  saveAiModel,
  saveAiPreset,
  saveAiPromptDraft,
  setAiControl,
  setAiFxRate,
  setAiModelEnabled,
  setAiRateCard,
} from '@/modules/ai';

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === 'string' ? value.trim() : '';
}

function number(formData: FormData, key: string): number | null {
  const raw = text(formData, key);
  if (raw === '') return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : null;
}

function back(result: { ok: boolean; code?: string; message?: string }, okMessage: string): never {
  redirect(
    result.ok
      ? `/admin/ai?ok=${encodeURIComponent(okMessage)}`
      : `/admin/ai?error=${encodeURIComponent(result.message ?? result.code ?? 'Request failed')}`,
  );
}

export async function setAiFeature(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canManageAi(actor)) redirect('/admin/ai?error=forbidden');
  const result = await setAiControl(actor.id, {
    key: 'featureAi',
    value: formData.get('enabled') === 'true',
  });
  revalidatePath('/admin/ai');
  revalidatePath('/');
  back(result, result.ok ? 'AI platform setting saved' : 'Saved');
}

export async function saveControlAction(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canManageAi(actor)) redirect('/admin/ai?error=forbidden');
  const key = text(formData, 'key');
  const raw = text(formData, 'value');
  const value = key === 'featureAi' ? raw === 'true' : Number(raw);
  const result = await setAiControl(actor.id, { key, value });
  revalidatePath('/admin/ai');
  back(result, 'Control saved');
}

export async function saveModelAction(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canManageAi(actor)) redirect('/admin/ai?error=forbidden');
  const result = await saveAiModel(actor.id, {
    role: text(formData, 'role'),
    provider: text(formData, 'provider'),
    modelId: text(formData, 'modelId'),
    displayName: text(formData, 'displayName'),
    contextWindow: number(formData, 'contextWindow'),
    maxOutputTokens: number(formData, 'maxOutputTokens'),
    inputUsdPerMillion: number(formData, 'inputUsdPerMillion'),
    outputUsdPerMillion: number(formData, 'outputUsdPerMillion'),
    imageUsdPerUnit: number(formData, 'imageUsdPerUnit'),
    isEnabled: formData.get('isEnabled') === 'true',
  });
  revalidatePath('/admin/ai');
  back(result, 'Model role saved');
}

export async function toggleModelAction(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canManageAi(actor)) redirect('/admin/ai?error=forbidden');
  const result = await setAiModelEnabled(actor.id, text(formData, 'id'), formData.get('enabled') === 'true');
  revalidatePath('/admin/ai');
  back(result, 'Model switch saved');
}

export async function savePresetAction(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canManageAi(actor)) redirect('/admin/ai?error=forbidden');
  const result = await saveAiPreset(actor.id, {
    key: text(formData, 'key'),
    name: text(formData, 'name'),
    description: text(formData, 'description'),
    iconKey: text(formData, 'iconKey'),
    defaultModelRole: text(formData, 'defaultModelRole'),
    maxInputTokens: number(formData, 'maxInputTokens'),
    maxOutputTokens: number(formData, 'maxOutputTokens'),
    allowedAttachmentTypes: text(formData, 'allowedAttachmentTypes')
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean),
    minAge: number(formData, 'minAge') ?? 13,
    isEnabled: formData.get('isEnabled') === 'true',
    position: number(formData, 'position') ?? 0,
  });
  revalidatePath('/admin/ai');
  back(result, 'Preset saved');
}

export async function createPromptAction(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canManageAi(actor)) redirect('/admin/ai?error=forbidden');
  const result = await createAiPrompt(actor.id, {
    presetKey: text(formData, 'presetKey'),
    name: text(formData, 'name'),
  });
  revalidatePath('/admin/ai');
  back(result, 'Prompt created');
}

export async function savePromptDraftAction(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canManageAi(actor)) redirect('/admin/ai?error=forbidden');
  const testRaw = text(formData, 'testRecord');
  let testRecord: unknown = null;
  if (testRaw) {
    try {
      testRecord = JSON.parse(testRaw);
    } catch {
      redirect('/admin/ai?error=' + encodeURIComponent('Test record must be valid JSON.'));
    }
  }
  const result = await saveAiPromptDraft(actor.id, text(formData, 'promptId'), {
    content: text(formData, 'content'),
    changeNote: text(formData, 'changeNote'),
    testRecord,
  });
  revalidatePath('/admin/ai');
  back(result, 'Prompt draft saved');
}

export async function publishPromptAction(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canManageAi(actor)) redirect('/admin/ai?error=forbidden');
  const result = await publishAiPromptVersion(actor.id, text(formData, 'versionId'));
  revalidatePath('/admin/ai');
  back(result, 'Prompt version published');
}

export async function archivePromptAction(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canManageAi(actor)) redirect('/admin/ai?error=forbidden');
  const result = await archiveAiPromptVersion(actor.id, text(formData, 'versionId'));
  revalidatePath('/admin/ai');
  back(result, 'Prompt version archived');
}

export async function rollbackPromptAction(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canManageAi(actor)) redirect('/admin/ai?error=forbidden');
  const testRaw = text(formData, 'testRecord');
  let testRecord: unknown = null;
  if (testRaw) {
    try {
      testRecord = JSON.parse(testRaw);
    } catch {
      redirect('/admin/ai?error=' + encodeURIComponent('Test record must be valid JSON.'));
    }
  }
  const result = await rollbackAiPrompt(actor.id, {
    promptId: text(formData, 'promptId'),
    toVersionId: text(formData, 'toVersionId'),
    testRecord,
  });
  revalidatePath('/admin/ai');
  back(result, 'Prompt rolled back as a new version');
}

export async function savePackageAction(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canManageAi(actor)) redirect('/admin/ai?error=forbidden');
  const result = await saveAiCreditPackage(actor.id, {
    id: text(formData, 'id') || null,
    name: text(formData, 'name'),
    credits: number(formData, 'credits'),
    priceMinor: number(formData, 'priceMinor'),
    isActive: formData.get('isActive') === 'true',
    position: number(formData, 'position') ?? 0,
  });
  revalidatePath('/admin/ai');
  back(result, 'Credit package saved');
}

export async function setRateCardAction(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canManageAi(actor)) redirect('/admin/ai?error=forbidden');
  const result = await setAiRateCard(actor.id, {
    modelId: text(formData, 'modelId'),
    effectiveFrom: text(formData, 'effectiveFrom') || new Date().toISOString(),
    inputCreditsPer1k: number(formData, 'inputCreditsPer1k'),
    outputCreditsPer1k: number(formData, 'outputCreditsPer1k'),
    imageCreditsPerUnit: number(formData, 'imageCreditsPerUnit'),
    marginPct: number(formData, 'marginPct'),
    fxNgnPerUsd: number(formData, 'fxNgnPerUsd'),
  });
  revalidatePath('/admin/ai');
  back(result, 'Rate card saved');
}

export async function setFxRateAction(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canManageAi(actor)) redirect('/admin/ai?error=forbidden');
  const result = await setAiFxRate(actor.id, {
    ngnPerUsd: number(formData, 'ngnPerUsd'),
    effectiveFrom: text(formData, 'effectiveFrom') || new Date().toISOString(),
  });
  revalidatePath('/admin/ai');
  back(result, 'FX rate saved');
}

export async function grantCreditsAction(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canManageAi(actor)) redirect('/admin/ai?error=forbidden');
  const mode = text(formData, 'mode') === 'adjustment' ? 'adjustment' : 'promotional';
  const input = {
    accountId: text(formData, 'accountId'),
    credits: number(formData, 'credits'),
    reason: text(formData, 'reason'),
    idempotencyKey: text(formData, 'idempotencyKey'),
  };
  const result =
    mode === 'adjustment'
      ? await adjustAiCredits(actor.id, input)
      : await issueAiPromotionalCredits(actor.id, input);
  revalidatePath('/admin/ai');
  back(result, mode === 'adjustment' ? 'Credit adjustment recorded' : 'Promotional credits issued');
}

export async function reviewReportAction(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canReviewAiReports(actor)) redirect('/admin/ai?error=forbidden');
  const result = await reviewAiReport(actor.id, text(formData, 'reportId'), {
    status: text(formData, 'status'),
    note: text(formData, 'note'),
  });
  revalidatePath('/admin/ai');
  back(result, 'Report updated');
}
