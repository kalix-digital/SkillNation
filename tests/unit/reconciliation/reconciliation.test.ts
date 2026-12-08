import { describe, expect, it, vi } from 'vitest';
import { getLedgerSummary, readReconciliationWindow } from '@/modules/reconciliation';

const totals = {
  currency: 'NGN',
  providerPaidMinor: 1250000,
  providerRefundedMinor: 0,
  ledgerSaleMinor: 1250000,
  commissionMinor: 250000,
  earningMinor: 1000000,
  ledgerReversalMinor: 0,
  payoutMinor: 0,
  payoutLedgerMinor: 0,
  adjustmentMinor: 0,
  varianceMinor: 0,
};

function repository(overrides: Record<string, unknown> = {}) {
  return {
    summary: vi.fn().mockResolvedValue([totals]),
    references: vi.fn().mockResolvedValue([]),
    snapshots: vi.fn().mockResolvedValue([]),
    ...overrides,
  };
}

describe('reconciliation window (SN-REC-001 §4.5, D4)', () => {
  it('accepts an inclusive period without a currency', () => {
    expect(readReconciliationWindow({ from: '2025-03-01', to: '2025-03-31' })).toEqual({
      ok: true,
      value: { from: '2025-03-01', to: '2025-03-31', currency: null },
    });
  });

  it('accepts a currency code', () => {
    expect(readReconciliationWindow({ from: '2025-03-01', to: '2025-03-31', currency: 'NGN' })).toMatchObject({
      ok: true,
      value: { currency: 'NGN' },
    });
  });

  it('refuses a period with no start or end', () => {
    expect(readReconciliationWindow({ to: '2025-03-31' })).toMatchObject({
      ok: false,
      code: 'validation_failed',
    });
  });

  it('refuses a day that is not a calendar date', () => {
    expect(readReconciliationWindow({ from: '2025-02-30', to: '2025-03-31' })).toMatchObject({
      ok: false,
      code: 'validation_failed',
    });
  });

  it('refuses a reversed period', () => {
    expect(readReconciliationWindow({ from: '2025-03-31', to: '2025-03-01' })).toEqual({
      ok: false,
      code: 'invalid_period',
      message: 'The period ends before it starts.',
    });
  });

  it('refuses a period longer than 366 days', () => {
    expect(readReconciliationWindow({ from: '2024-01-01', to: '2025-06-01' })).toMatchObject({
      ok: false,
      code: 'invalid_period',
    });
  });

  it('accepts the full 366-day span', () => {
    expect(readReconciliationWindow({ from: '2024-01-01', to: '2024-12-31' })).toMatchObject({ ok: true });
  });

  it('refuses a lower-case currency', () => {
    expect(
      readReconciliationWindow({ from: '2025-03-01', to: '2025-03-31', currency: 'ngn' }),
    ).toMatchObject({ ok: false, code: 'invalid_currency' });
  });
});

describe('ledger summary (SN-API-109, SN-FS-PAY-001 F27)', () => {
  it('answers the totals, the references and the snapshots with a balanced verdict', async () => {
    const repo = repository();
    const outcome = await getLedgerSummary(
      '00000000-0000-0000-0000-000000000011',
      { from: '2025-03-01', to: '2025-03-31' },
      repo,
    );

    expect(outcome).toMatchObject({ ok: true });
    if (!outcome.ok) return;
    expect(outcome.value.totals).toEqual([totals]);
    expect(outcome.value.balanced).toBe(true);
    expect(repo.summary).toHaveBeenCalledWith('00000000-0000-0000-0000-000000000011', {
      from: '2025-03-01',
      to: '2025-03-31',
      currency: null,
    });
  });

  it('is not balanced when a currency carries a variance', async () => {
    const outcome = await getLedgerSummary(
      'actor',
      { from: '2025-03-01', to: '2025-03-31' },
      repository({ summary: vi.fn().mockResolvedValue([{ ...totals, varianceMinor: -1250000 }]) }),
    );

    expect(outcome).toMatchObject({ ok: true, value: { balanced: false } });
  });

  it('translates the finance guard into a forbidden failure', async () => {
    const outcome = await getLedgerSummary(
      'actor',
      { from: '2025-03-01', to: '2025-03-31' },
      repository({ summary: vi.fn().mockResolvedValue({ refused: 'forbidden' }) }),
    );

    expect(outcome).toEqual({ ok: false, code: 'forbidden', message: 'This report is for finance only.' });
  });

  it('refuses a bad window before it reaches the repository', async () => {
    const repo = repository();
    const outcome = await getLedgerSummary('actor', { from: '2025-04-01', to: '2025-03-01' }, repo);

    expect(outcome).toMatchObject({ ok: false, code: 'invalid_period' });
    expect(repo.summary).not.toHaveBeenCalled();
  });
});
