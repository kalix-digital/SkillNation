import { describe, expect, it } from 'vitest';
import { parseReconciliationQuery } from '@/lib/jobs/reconciliation-query';

function parse(query: string) {
  return parseReconciliationQuery(new URLSearchParams(query));
}

describe('reconciliation job query (P11-7 §4.4, D6)', () => {
  it('keeps both values absent when the query names neither', () => {
    expect(parse('')).toEqual({ ok: true, day: null, currency: null });
  });

  it('passes a calendar day and an upper-case currency through', () => {
    expect(parse('day=2025-03-10&currency=NGN')).toEqual({
      ok: true,
      day: '2025-03-10',
      currency: 'NGN',
    });
  });

  it('accepts a currency on its own', () => {
    expect(parse('currency=NGN')).toEqual({ ok: true, day: null, currency: 'NGN' });
  });

  it('refuses a day that is not a date shape', () => {
    expect(parse('day=10-03-2025')).toEqual({
      ok: false,
      field: 'day',
      message: 'day must be a calendar date, YYYY-MM-DD',
    });
  });

  it('refuses a day that does not exist', () => {
    expect(parse('day=2025-02-30')).toMatchObject({ ok: false, field: 'day' });
  });

  it('refuses a lower-case currency', () => {
    expect(parse('currency=ngn')).toEqual({
      ok: false,
      field: 'currency',
      message: 'currency must be three upper-case letters',
    });
  });

  it('refuses a currency of the wrong length', () => {
    expect(parse('currency=NG')).toMatchObject({ ok: false, field: 'currency' });
  });
});
