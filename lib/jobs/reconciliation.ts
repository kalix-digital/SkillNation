import { getPool } from '@/lib/db';

/**
 * The reconciliation job (P11-7 §4.4, D6).
 *
 * The ledger tables are forced-RLS and `ledger.run_reconciliation` has no browser grant at all, so this
 * is the one path that does not run through `readAs`: the job connects as the owner, exactly as the
 * settlement worker calls `ledger.promote_earnings`. The function writes the day's snapshot, the variance
 * alert and its notices in its own transaction, so a crash rolls the whole run back (S7).
 */

export type ReconciliationSnapshot = {
  day: string;
  currency: string;
  varianceMinor: number;
  referenceCount: number;
};

export type ReconciliationRun =
  | { ok: true; day: string | null; snapshots: ReconciliationSnapshot[] }
  | { ok: false; code: 'invalid_query' | 'invalid_day' | 'invalid_period'; message: string };

type SnapshotRow = {
  day: Date;
  currency: string;
  variance_minor: string;
  reference_count: number;
};

/** 22023 is the SQLSTATE the function raises for a future day, a bad currency or a bad period (S9). */
function refusalCode(detail: string | undefined): 'invalid_day' | 'invalid_period' | 'invalid_query' {
  if (detail && detail.startsWith('20')) return 'invalid_day';
  if (detail && detail.includes('..')) return 'invalid_period';
  return 'invalid_query';
}

export async function runReconciliation(query: {
  day: string | null;
  currency: string | null;
}): Promise<ReconciliationRun> {
  try {
    const result = await getPool().query<SnapshotRow>(
      `select day, rtrim(currency) as currency, variance_minor, reference_count
         from ledger.run_reconciliation($1::date, $2::char(3))`,
      [query.day, query.currency],
    );

    const snapshots = result.rows.map((row) => ({
      day: row.day.toISOString().slice(0, 10),
      currency: row.currency,
      varianceMinor: Number(row.variance_minor),
      referenceCount: Number(row.reference_count),
    }));

    return { ok: true, day: query.day ?? (snapshots[0]?.day ?? null), snapshots };
  } catch (error) {
    const code = (error as { code?: string }).code;
    const detail = (error as { detail?: string }).detail;
    if (code === '22023') {
      return { ok: false, code: refusalCode(detail), message: detail ?? 'refused' };
    }
    throw error;
  }
}
