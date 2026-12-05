import type { EarningsPage } from '../domain/ledger';
import type { LedgerRepository } from '../ports/ledger-repository';
import { isFailure, postgresLedgerRepository } from '../adapters/postgres-ledger-repository';
import type { LedgerOutcome } from './get-balance';

/**
 * GET /api/v1/instructor/earnings (SN-API-052, SN-FS-PAY-001 F24).
 *
 * The statement is the sales themselves, ordered and paged by the credit entry's `sequence`: two
 * entries written in one transaction share an instant, so a page boundary on `created_at` would drop
 * or repeat a row. The database owns the order, the page key and the limit (§4.3), and this use case
 * refuses what the route's `422` names before anything is read.
 */
export type EarningsQuery = { limit?: number | null; cursor?: string | null };

const CURSOR = /^[1-9][0-9]*$/;

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

export async function listMyEarnings(
  actorId: string,
  query: EarningsQuery = {},
  repository: LedgerRepository = postgresLedgerRepository,
): Promise<LedgerOutcome<EarningsPage>> {
  const limit = query.limit ?? DEFAULT_LIMIT;
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LIMIT) {
    return { ok: false, code: 'validation_failed', field: 'limit', message: `Use 1–${MAX_LIMIT}.` };
  }

  const rawCursor = typeof query.cursor === 'string' ? query.cursor.trim() : '';
  if (rawCursor.length > 0 && !CURSOR.test(rawCursor)) {
    return {
      ok: false,
      code: 'validation_failed',
      field: 'cursor',
      message: 'Use the cursor from the previous page.',
    };
  }

  const result = await repository.myEarnings(actorId, {
    limit,
    beforeSequence: rawCursor.length > 0 ? rawCursor : null,
  });
  if (isFailure(result)) return { ok: false, code: 'unauthenticated' };

  // A full page may have another behind it; the cursor is the last row's sequence, which the next
  // page reads "before" so the boundary is never the shared instant.
  const nextCursor = result.length === limit ? (result[result.length - 1]?.sequence ?? null) : null;
  return { ok: true, value: { lines: result, nextCursor } };
}
