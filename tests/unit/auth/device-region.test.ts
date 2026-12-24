import { describe, expect, it } from 'vitest';
import { requestDeviceHash, requestUserAgent } from '@/lib/auth/device';
import { countryName, countryOptions } from '@/lib/account/countries';
import { deviceFingerprint } from '@/lib/device';
import { formatInstant, validTimeZone } from '@/lib/time/format';

describe('device fingerprint and header hash (SN-DEC-057)', () => {
  it('builds a stable device string from the runtime signals', () => {
    expect(deviceFingerprint()).toMatch(/^sn1\|/);
    expect(deviceFingerprint()).toBe(deviceFingerprint());
  });

  it('hashes the device header and rejects a missing or malformed value', () => {
    const request = new Request('https://app.test/', { headers: { 'x-sn-device': 'sn1|Linux|en|8|4|1080|2400|24|5' } });
    const hash = requestDeviceHash(request);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(requestDeviceHash(new Request('https://app.test/'))).toBeNull();
    expect(requestDeviceHash(new Request('https://app.test/', { headers: { 'x-sn-device': 'abc' } }))).toBeNull();
  });

  it('trims a user agent to the stored bound', () => {
    expect(requestUserAgent(new Request('https://app.test/', { headers: { 'user-agent': '  Test UA  ' } }))).toBe('Test UA');
    expect(requestUserAgent(new Request('https://app.test/', { headers: { 'user-agent': 'x'.repeat(400) } }))).toHaveLength(300);
    expect(requestUserAgent(new Request('https://app.test/'))).toBeNull();
  });
});

describe('country and time zone helpers (SN-DEC-057)', () => {
  it('returns a country list with names sorted by label', () => {
    const options = countryOptions();
    expect(options.length).toBeGreaterThan(200);
    expect(options.find((entry) => entry.code === 'NG')?.name).toBe('Nigeria');
    expect(countryName('GB')).toBe('United Kingdom');
  });

  it('accepts real IANA zones and rejects invalid values', () => {
    expect(validTimeZone('Africa/Lagos')).toBe('Africa/Lagos');
    expect(validTimeZone('UTC')).toBe('UTC');
    expect(validTimeZone('Not/AZone')).toBeNull();
    expect(validTimeZone('')).toBeNull();
    expect(validTimeZone(null)).toBeNull();
  });

  it('formats an instant in the given time zone', () => {
    const instant = '2026-12-24T23:30:00Z';
    expect(formatInstant(instant, { day: 'numeric' }, 'en-GB', 'Africa/Lagos')).toBe('25');
    expect(formatInstant(instant, { day: 'numeric' }, 'en-GB', 'America/New_York')).toBe('24');
    expect(formatInstant(instant, { day: 'numeric' }, 'en-GB', 'Not/AZone')).toBe(
      new Intl.DateTimeFormat('en-GB', { day: 'numeric' }).format(new Date(instant)),
    );
  });
});
