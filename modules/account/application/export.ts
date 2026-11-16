import type { AccountExport } from '../domain/account-export';
import { collectExport, reserveExport } from '../adapters/postgres-account-export';

/**
 * Data export request (SN-FS-SM-F13).
 *
 * One export per 24 hours. The window is reserved atomically so concurrent requests cannot both pass,
 * and the reservation is recorded before the file is built (a collection failure therefore consumes the
 * window rather than allowing a double export).
 */
export type ExportOutcome =
  | { ok: true; data: AccountExport }
  | { ok: false; retryAfterSeconds: number };

export async function exportAccountData(accountId: string, email: string): Promise<ExportOutcome> {
  const reservation = await reserveExport(accountId);
  if (!reservation.ok) return { ok: false, retryAfterSeconds: reservation.retryAfterSeconds };

  const data = await collectExport(accountId, email);
  return { ok: true, data };
}
