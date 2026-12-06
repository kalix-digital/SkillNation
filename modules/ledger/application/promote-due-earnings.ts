import type { LedgerRepository } from '../ports/ledger-repository';
import { postgresLedgerRepository } from '../adapters/postgres-ledger-repository';

/**
 * The settlement job (SN-FS-PAY-F26, P11-4 §4.2–§4.4).
 *
 * Promotes every earning whose holding period elapsed — `settlement_days` (7, D2) after the order's
 * `paid_at` — from `pending` to `available`, and answers how many it promoted. The database owns the
 * window, the lock and the audit/notice writes; this use case only refuses a limit the function would
 * reject with `22023` (the migration's 1–500, D11) before anything is run, so a mistyped query cannot
 * become a database error the route reports as a fault.
 *
 * The default is 100 rather than the email worker's 25, because one hourly run settles a day's sales
 * and a small page would leave a backlog the schedule only halves each hour.
 */
export type PromotionQuery = { limit?: number | null };

export type PromotionOutcome =
  | { ok: true; value: { promoted: number } }
  | { ok: false; code: 'validation_failed'; field: string; message: string };

const DEFAULT_LIMIT = 100;
const MAX_LIMIT = 500;

export async function promoteDueEarnings(
  query: PromotionQuery = {},
  repository: LedgerRepository = postgresLedgerRepository,
): Promise<PromotionOutcome> {
  const limit = query.limit ?? DEFAULT_LIMIT;
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LIMIT) {
    return {
      ok: false,
      code: 'validation_failed',
      field: 'limit',
      message: `Use 1–${MAX_LIMIT}.`,
    };
  }

  const promoted = await repository.promoteDueEarnings(limit);
  return { ok: true, value: { promoted } };
}
