import { postgresAiRepository } from '../adapters/postgres-ai-repository';
import type { AiResult } from '../domain/ai';

/**
 * Daily AI jobs (SN-FS-AIC-F08, SN-FS-AI-F08/F15, SN-DBD-001 §13.2).
 * `expireDueLots` appends expiry entries for lots at 12 months; `refreshUsageDaily` rebuilds the
 * day aggregate from real runs. Both run behind JOBS_SECRET and are idempotent.
 */

export async function expireDueLots(): Promise<{ expired: number }> {
  return { expired: await postgresAiRepository.expireDueLots() };
}

export async function refreshUsageDaily(day: string): Promise<{ day: string; rows: number }> {
  return { day, rows: await postgresAiRepository.refreshUsageDaily(day) };
}

export function parseJobDay(raw: string | null, today = new Date()): AiResult<string> {
  if (raw === null || raw === '') {
    return { ok: true, value: today.toISOString().slice(0, 10) };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw) || Number.isNaN(Date.parse(`${raw}T00:00:00Z`))) {
    return { ok: false, code: 'validation_failed', message: 'day must be a date (YYYY-MM-DD).' };
  }
  return { ok: true, value: raw };
}

export async function runDailyAiJobs(day: string): Promise<{
  expiredLots: number;
  usageRows: number;
  day: string;
}> {
  const expired = await expireDueLots();
  const usage = await refreshUsageDaily(day);
  return { expiredLots: expired.expired, usageRows: usage.rows, day };
}
