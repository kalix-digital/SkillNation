import type { AccountExport } from '../domain/account-export';
import {
  collectExport,
  exportCooldownSeconds,
  recordExportRequest,
} from '../adapters/postgres-account-export';

/**
 * Data export request (SN-FS-SM-F13).
 *
 * One export per 24 hours: an early repeat is answered with the remaining seconds rather than
 * generating a second file. The request is recorded after the file is built, so a failure does not
 * consume the learner's daily allowance.
 */
export type ExportOutcome =
  | { ok: true; data: AccountExport }
  | { ok: false; retryAfterSeconds: number };

export async function exportAccountData(accountId: string, email: string): Promise<ExportOutcome> {
  const cooldown = await exportCooldownSeconds(accountId);
  if (cooldown !== null) return { ok: false, retryAfterSeconds: cooldown };

  const data = await collectExport(accountId, email);
  await recordExportRequest(accountId);
  return { ok: true, data };
}
