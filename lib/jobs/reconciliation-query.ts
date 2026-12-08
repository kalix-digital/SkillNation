/**
 * The reconciliation job's query (P11-7 §4.4, D6): a day and an optional currency, refused rather than
 * clamped.
 *
 * The job is invoked by the scheduler with `day=YYYY-MM-DD&currency=NGN`, both optional — a missing day
 * means yesterday in UTC, because a day's totals are only final after it ends. A value that is present
 * but wrong is a refusal (`422`), not a quiet fallback: a scheduler asking for the wrong day should hear
 * about it rather than receive a snapshot of a different one.
 */

export type ReconciliationQuery =
  | { ok: true; day: string | null; currency: string | null }
  | { ok: false; field: 'day' | 'currency'; message: string };

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const CURRENCY = /^[A-Z]{3}$/;

export function parseReconciliationQuery(params: URLSearchParams): ReconciliationQuery {
  const rawDay = params.get('day');
  const rawCurrency = params.get('currency');

  if (rawDay !== null) {
    const parsed = DAY.test(rawDay) ? new Date(`${rawDay}T00:00:00.000Z`) : null;
    // A real calendar date, not just a shape: `2025-02-30` is refused, and a value that survives
    // `Date` but not the round trip (a shifted day) is refused too.
    if (!parsed || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== rawDay) {
      return { ok: false, field: 'day', message: 'day must be a calendar date, YYYY-MM-DD' };
    }
  }

  if (rawCurrency !== null && !CURRENCY.test(rawCurrency)) {
    return { ok: false, field: 'currency', message: 'currency must be three upper-case letters' };
  }

  return { ok: true, day: rawDay, currency: rawCurrency };
}
