import { describe, expect, it } from 'vitest';
import { decodeCursor, encodeCursor } from '@/lib/pagination/cursor';
import { formatDuration, formatMoney } from '@/lib/money';

describe('opaque cursors (SN-ADR-020)', () => {
  it('round-trips a cursor', () => {
    const cursor = { key: '2026-11-17T10:00:00.000Z', id: 'course-1' };
    expect(decodeCursor(encodeCursor(cursor))).toEqual(cursor);
  });

  it('encodes base64url without padding characters', () => {
    expect(encodeCursor({ key: 'k', id: 'i' })).not.toMatch(/[+/=]/);
  });

  it('treats a missing cursor as the first page', () => {
    expect(decodeCursor(null)).toBeNull();
    expect(decodeCursor(undefined)).toBeNull();
    expect(decodeCursor('')).toBeNull();
  });

  it('rejects cursor values that are not JSON', () => {
    expect(decodeCursor('not-a-cursor')).toBeNull();
  });

  it('rejects JSON that is not a cursor shape', () => {
    expect(decodeCursor(Buffer.from('{"key":"k"}').toString('base64url'))).toBeNull();
    expect(decodeCursor(Buffer.from('[1,2,3]').toString('base64url'))).toBeNull();
    expect(decodeCursor(Buffer.from('null').toString('base64url'))).toBeNull();
    expect(
      decodeCursor(Buffer.from('{"key":"k","id":"i","extra":true}').toString('base64url')),
    ).toEqual({ key: 'k', id: 'i', extra: true });
  });
});

describe('money and duration display (SN-UIS-001 s9.3, SN-ADR-016)', () => {
  it('formats minor units as whole naira', () => {
    expect(formatMoney({ amount: 1_000_000, currency: 'NGN' })).toContain('10,000');
  });

  it('formats zero without decimals', () => {
    const formatted = formatMoney({ amount: 0, currency: 'NGN' });
    expect(formatted).toContain('0');
    expect(formatted).not.toContain('.');
  });

  it('formats durations under an hour in minutes', () => {
    expect(formatDuration(0)).toBe('0m');
    expect(formatDuration(45)).toBe('45m');
  });

  it('formats whole hours without a minute part', () => {
    expect(formatDuration(60)).toBe('1h');
    expect(formatDuration(120)).toBe('2h');
  });

  it('formats mixed hours and minutes', () => {
    expect(formatDuration(90)).toBe('1h 30m');
    expect(formatDuration(185)).toBe('3h 5m');
  });
});
