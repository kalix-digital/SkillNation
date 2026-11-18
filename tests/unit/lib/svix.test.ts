import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { DEFAULT_TOLERANCE_SECONDS, verifySvixSignature, type SvixHeaders } from '@/lib/webhooks/svix';

const SECRET = `whsec_${Buffer.from('a-test-signing-key').toString('base64')}`;
const NOW = 1_700_000_000;
const ID = 'msg_2abc';
const BODY = JSON.stringify({
  type: 'email.bounced',
  data: { email_id: 'em_1', to: ['learner@example.com'], bounce: { type: 'Permanent' } },
});

/** Independent of the helper: sign the same way Svix does, with the base64 half of the secret. */
function signed(body = BODY, { id = ID, timestamp = String(NOW), secret = SECRET } = {}): string {
  const key = Buffer.from(secret.replace(/^whsec_/, ''), 'base64');
  const digest = createHmac('sha256', key).update(`${id}.${timestamp}.${body}`).digest('base64');
  return `v1,${digest}`;
}

function headers(overrides: Partial<SvixHeaders> = {}): SvixHeaders {
  return {
    id: ID,
    timestamp: String(NOW),
    signature: signed(),
    ...overrides,
  };
}

describe('Svix webhook signatures (P7-6 live, SN-NFR-015)', () => {
  it('accepts a correctly signed delivery', () => {
    expect(verifySvixSignature({ rawBody: BODY, headers: headers(), secret: SECRET, nowSeconds: NOW })).toEqual({
      ok: true,
    });
  });

  it('uses a five-minute replay window by default', () => {
    expect(DEFAULT_TOLERANCE_SECONDS).toBe(300);
  });

  it('accepts a delivery signed with a rotated secret alongside the old one', () => {
    const rotated = signed(BODY, { secret: `whsec_${Buffer.from('next-key').toString('base64')}` });
    const result = verifySvixSignature({
      rawBody: BODY,
      headers: headers({ signature: `${signed()} ${rotated}` }),
      secret: SECRET,
      nowSeconds: NOW,
    });
    expect(result).toEqual({ ok: true });
  });

  it('rejects a body that changed after signing', () => {
    const tampered = BODY.replace('learner@example.com', 'attacker@example.com');
    const result = verifySvixSignature({ rawBody: tampered, headers: headers(), secret: SECRET, nowSeconds: NOW });
    expect(result).toEqual({ ok: false, reason: 'invalid_signature' });
  });

  it('rejects a signature made with a different secret', () => {
    const other = `whsec_${Buffer.from('somebody-elses-key').toString('base64')}`;
    const result = verifySvixSignature({
      rawBody: BODY,
      headers: headers({ signature: signed(BODY, { secret: other }) }),
      secret: SECRET,
      nowSeconds: NOW,
    });
    expect(result).toEqual({ ok: false, reason: 'invalid_signature' });
  });

  it('rejects a delivery older than the tolerance window', () => {
    const stale = String(NOW - DEFAULT_TOLERANCE_SECONDS - 1);
    const result = verifySvixSignature({
      rawBody: BODY,
      headers: headers({ timestamp: stale, signature: signed(BODY, { timestamp: stale }) }),
      secret: SECRET,
      nowSeconds: NOW,
    });
    expect(result).toEqual({ ok: false, reason: 'stale_timestamp' });
  });

  it('accepts a delivery at the edge of the window and skips the check when tolerance is negative', () => {
    const edge = String(NOW - DEFAULT_TOLERANCE_SECONDS);
    expect(
      verifySvixSignature({
        rawBody: BODY,
        headers: headers({ timestamp: edge, signature: signed(BODY, { timestamp: edge }) }),
        secret: SECRET,
        nowSeconds: NOW,
      }),
    ).toEqual({ ok: true });

    const ancient = '1600000000';
    expect(
      verifySvixSignature({
        rawBody: BODY,
        headers: headers({ timestamp: ancient, signature: signed(BODY, { timestamp: ancient }) }),
        secret: SECRET,
        nowSeconds: NOW,
        toleranceSeconds: -1,
      }),
    ).toEqual({ ok: true });
  });

  it('rejects a delivery with a missing header or an unparseable timestamp', () => {
    expect(
      verifySvixSignature({ rawBody: BODY, headers: headers({ signature: null }), secret: SECRET, nowSeconds: NOW }),
    ).toEqual({ ok: false, reason: 'missing_headers' });
    expect(
      verifySvixSignature({
        rawBody: BODY,
        headers: headers({ timestamp: 'yesterday', signature: signed() }),
        secret: SECRET,
        nowSeconds: NOW,
      }),
    ).toEqual({ ok: false, reason: 'missing_headers' });
  });

  it('ignores signatures that are not v1 entries', () => {
    const value = signed().split(',')[1];
    const result = verifySvixSignature({
      rawBody: BODY,
      headers: headers({ signature: `v2,${value}` }),
      secret: SECRET,
      nowSeconds: NOW,
    });
    expect(result).toEqual({ ok: false, reason: 'invalid_signature' });
  });

  it('falls back to the raw secret when the value carries no base64 payload', () => {
    const bare = 'whsec_';
    const key = Buffer.from(bare);
    const signature = `v1,${createHmac('sha256', key).update(`${ID}.${NOW}.${BODY}`).digest('base64')}`;
    const result = verifySvixSignature({
      rawBody: BODY,
      headers: headers({ signature }),
      secret: bare,
      nowSeconds: NOW,
    });
    expect(result).toEqual({ ok: true });
  });
});
