import type { AiModelRole } from '../domain/ai';

/**
 * Pure credit arithmetic and age rules (SN-FS-AIC-001 §5.3, §6.2, SN-FS-AI-001 §7.4).
 *
 * 1 credit = ₦1.00 of prepaid AI usage value. Provider cost is recorded in USD micros. The
 * database re-computes the charge inside `ai.complete_run`; these helpers build the hold estimate
 * and the provider-cost record, and they are unit-tested so the rounding and FEFO rules are
 * covered without a live provider call.
 */

export type ModelPrice = {
  inputUsdPerMillion: number;
  outputUsdPerMillion: number;
  imageUsdPerUnit: number | null;
};

export type RateCard = {
  inputCreditsPer1k: number;
  outputCreditsPer1k: number;
  imageCreditsPerUnit: number | null;
};

export type TokenUsage = {
  inputTokens: number;
  outputTokens: number;
  imageUnits: number;
};

/** Rounded up to a whole credit, with a minimum of 1 credit for a positive charge. */
export function ceilCredits(rawCredits: number): number {
  if (!Number.isFinite(rawCredits) || rawCredits <= 0) return 0;
  return Math.max(1, Math.ceil(rawCredits));
}

/** Provider cost in USD micros: tokens × price per million = micros; image price per unit × 1e6. */
export function providerCostUsdMicros(model: ModelPrice, usage: TokenUsage): number {
  const input = usage.inputTokens * model.inputUsdPerMillion;
  const output = usage.outputTokens * model.outputUsdPerMillion;
  const images = usage.imageUnits * (model.imageUsdPerUnit ?? 0) * 1_000_000;
  return Math.max(0, Math.round(input + output + images));
}

/** Daily spend cap in micros (USD × 1,000,000). */
export function spendCapMicros(dailySpendCapUsd: number): number {
  return Math.round(dailySpendCapUsd * 1_000_000);
}

/** Actual credit charge from a published rate card, rounded up, minimum 1. */
export function creditsFromRateCard(usage: TokenUsage, rate: RateCard): number {
  const input = (usage.inputTokens / 1000) * rate.inputCreditsPer1k;
  const output = (usage.outputTokens / 1000) * rate.outputCreditsPer1k;
  const images = usage.imageUnits * (rate.imageCreditsPerUnit ?? 0);
  return ceilCredits(input + output + images);
}

/**
 * Credit charge from provider prices when no rate card row exists yet:
 * ceil(provider_cost_usd × fx × (1 + margin_pct / 100)).
 */
export function creditsFromProviderCost(
  model: ModelPrice,
  usage: TokenUsage,
  fxNgnPerUsd: number,
  marginPct: number,
): number {
  const providerUsd = providerCostUsdMicros(model, usage) / 1_000_000;
  return ceilCredits(providerUsd * fxNgnPerUsd * (1 + marginPct / 100));
}

/**
 * Hold estimate: maximum credits for the prompt plus the preset's maximum output. Minimum 1.
 * The estimate uses the worst case (full output) so the hold can cover the completed run.
 */
export function estimateHoldCredits(
  model: ModelPrice,
  inputTokens: number,
  maxOutputTokens: number,
  fxNgnPerUsd: number,
  marginPct: number,
  rate?: RateCard | null,
): number {
  const usage: TokenUsage = { inputTokens, outputTokens: maxOutputTokens, imageUnits: 0 };
  return rate
    ? creditsFromRateCard(usage, rate)
    : creditsFromProviderCost(model, usage, fxNgnPerUsd, marginPct);
}

export type LotSlice = { id: string; remainingCredits: number; expiresAt: string };

/**
 * First-expiry-first-out allocation (SN-BR-447). Returns the slices to debit; the caller must
 * refuse when the lots cannot cover the amount, so no negative balance is possible.
 */
export function allocateFefo(
  lots: LotSlice[],
  amount: number,
): { ok: true; slices: { lotId: string; amount: number }[] } | { ok: false } {
  if (!Number.isInteger(amount) || amount <= 0) return { ok: false };
  const ordered = [...lots]
    .filter((lot) => lot.remainingCredits > 0)
    .sort((a, b) => Date.parse(a.expiresAt) - Date.parse(b.expiresAt) || a.id.localeCompare(b.id));
  const slices: { lotId: string; amount: number }[] = [];
  let left = amount;
  for (const lot of ordered) {
    if (left <= 0) break;
    const take = Math.min(lot.remainingCredits, left);
    if (take > 0) {
      slices.push({ lotId: lot.id, amount: take });
      left -= take;
    }
  }
  return left === 0 ? { ok: true, slices } : { ok: false };
}

export type AgeCategory = 'under_13' | 'minor' | 'adult';

/** Age category on a date (UTC), from a YYYY-MM-DD date of birth (SN-FS-AI-001 §7.4). */
export function ageCategory(dateOfBirth: string, today: Date): AgeCategory {
  const [year, month, day] = dateOfBirth.split('-').map(Number);
  if (!year || !month || !day) return 'under_13';
  const cutoff = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  const thirteen = new Date(Date.UTC(year + 13, month - 1, day));
  const eighteen = new Date(Date.UTC(year + 18, month - 1, day));
  if (cutoff < thirteen) return 'under_13';
  if (cutoff < eighteen) return 'minor';
  return 'adult';
}

/** Text-only presets allowed for under-18 accounts (SN-BR-431). */
export function isTextPreset(role: AiModelRole, key: string): boolean {
  if (role === 'image' || role === 'vision') return false;
  return key !== 'image' && key !== 'document' && key !== 'design';
}

export const ESTIMATED_OUTPUT_CREDITS_FLOOR = 1;
