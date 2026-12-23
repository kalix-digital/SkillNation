import type { AiModelRole } from '../domain/ai';

/**
 * Pure credit arithmetic and age rules (SN-FS-AIC-001 §5.3, §6.2, SN-FS-AI-001 §7.4).
 *
 * 1 credit = 1 second of AI answer time and ₦1.00 of prepaid AI usage value (SN-DEC-055).
 * The database computes the charge inside `ai.complete_run` from the answer latency; these
 * helpers cover the time charge, the provider-cost record and the FEFO rules without a live
 * provider call.
 */

export type ModelPrice = {
  inputUsdPerMillion: number;
  outputUsdPerMillion: number;
  imageUsdPerUnit: number | null;
};

export type TokenUsage = {
  inputTokens: number;
  outputTokens: number;
  imageUnits: number;
};

/** Time-based charge: 1 credit = 1 second of answer time, rounded up, minimum 1 (SN-DEC-055). */
export function creditsForLatencyMs(latencyMs: number): number {
  if (!Number.isFinite(latencyMs) || latencyMs <= 0) return 1;
  return Math.max(1, Math.ceil(latencyMs / 1000));
}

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
