import {
  postgresReconciliationRepository,
} from '../adapters/postgres-reconciliation-repository';
import type { LedgerSummary, ReconciliationWindow } from '../domain/reconciliation';
import {
  isReconciliationRefusal,
  type ReconciliationRefusalCode,
  type ReconciliationRepository,
} from '../ports/reconciliation-repository';

/**
 * SN-API-109 / F27's read (P11-7 §4.5, §4.7).
 *
 * The window rules are D4's and are checked here as well as in the database: a reversed period, a span
 * over 366 days or a malformed currency is a `422` the caller can fix, and checking it in the use case
 * means a bad range never becomes a query.
 */

export type ReconciliationFailure = {
  ok: false;
  code: ReconciliationRefusalCode | 'validation_failed';
  message: string;
  fields?: Record<string, string>;
};

export type ReconciliationOutcome =
  | { ok: true; value: LedgerSummary }
  | ReconciliationFailure;

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const CURRENCY = /^[A-Z]{3}$/;
/** D4's bound, in days between the two ends. */
const MAX_SPAN_DAYS = 365;

function calendarDay(value: string): Date | null {
  if (!DAY.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) return null;
  return date;
}

export function readReconciliationWindow(input: {
  from?: unknown;
  to?: unknown;
  currency?: unknown;
}): { ok: true; value: ReconciliationWindow } | ReconciliationFailure {
  const from = typeof input.from === 'string' ? input.from : null;
  const to = typeof input.to === 'string' ? input.to : null;

  if (!from || !to) {
    return {
      ok: false,
      code: 'validation_failed',
      message: 'A period needs a start and an end day.',
      fields: { from: from ? '' : 'Required.', to: to ? '' : 'Required.' },
    };
  }

  const start = calendarDay(from);
  const end = calendarDay(to);
  if (!start || !end) {
    return {
      ok: false,
      code: 'validation_failed',
      message: 'Use calendar dates, YYYY-MM-DD.',
      fields: { ...(start ? {} : { from: 'Not a calendar date.' }), ...(end ? {} : { to: 'Not a calendar date.' }) },
    };
  }

  if (end.getTime() < start.getTime()) {
    return { ok: false, code: 'invalid_period', message: 'The period ends before it starts.' };
  }

  if ((end.getTime() - start.getTime()) / 86_400_000 > MAX_SPAN_DAYS) {
    return {
      ok: false,
      code: 'invalid_period',
      message: `A period is at most ${MAX_SPAN_DAYS + 1} days.`,
    };
  }

  let currency: string | null = null;
  if (input.currency !== undefined && input.currency !== null) {
    if (typeof input.currency !== 'string' || !CURRENCY.test(input.currency)) {
      return {
        ok: false,
        code: 'invalid_currency',
        message: 'A currency is three upper-case letters.',
        fields: { currency: 'Not a currency code.' },
      };
    }
    currency = input.currency;
  }

  return { ok: true, value: { from, to, currency } };
}

export async function getLedgerSummary(
  actorId: string,
  input: { from?: unknown; to?: unknown; currency?: unknown },
  repository: ReconciliationRepository = postgresReconciliationRepository,
): Promise<ReconciliationOutcome> {
  const window = readReconciliationWindow(input);
  if (!window.ok) return window;

  try {
    const totals = await repository.summary(actorId, window.value);
    if (isReconciliationRefusal(totals)) {
      return { ok: false, code: totals.refused, message: refusalMessage(totals.refused) };
    }

    const references = await repository.references(actorId, window.value);
    if (isReconciliationRefusal(references)) {
      return { ok: false, code: references.refused, message: refusalMessage(references.refused) };
    }

    const snapshots = await repository.snapshots(actorId, window.value);
    if (isReconciliationRefusal(snapshots)) {
      return { ok: false, code: snapshots.refused, message: refusalMessage(snapshots.refused) };
    }

    return {
      ok: true,
      value: {
        window: window.value,
        totals,
        references,
        snapshots,
        balanced: totals.every((row) => row.varianceMinor === 0),
      },
    };
  } catch {
    return { ok: false, code: 'forbidden', message: refusalMessage('forbidden') };
  }
}

function refusalMessage(code: ReconciliationRefusalCode): string {
  switch (code) {
    case 'unauthenticated':
      return 'Sign in to continue.';
    case 'invalid_period':
      return 'The period is not one the report can read.';
    case 'invalid_currency':
      return 'A currency is three upper-case letters.';
    case 'forbidden':
    default:
      return 'This report is for finance only.';
  }
}
