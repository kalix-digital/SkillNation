import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Svix webhook signature verification (P7-6 live, SN-NFR-015).
 *
 * The email provider signs every delivery with Svix: `svix-id`, `svix-timestamp` and `svix-signature`
 * headers, where the signature is a base64 HMAC-SHA256 of `${id}.${timestamp}.${rawBody}` keyed by the
 * base64 part of the `whsec_…` signing secret. A `webhook-` header prefix is accepted too, because Svix
 * whitelabels the prefix for some plans.
 *
 * The signature covers the raw body, so a caller must verify before (or while) parsing JSON — a
 * re-serialised body will never match. The timestamp check bounds replay: a delivery dated outside the
 * tolerance window is refused even when the HMAC is correct.
 */

export const DEFAULT_TOLERANCE_SECONDS = 5 * 60;

export type SvixHeaders = {
  id: string | null;
  timestamp: string | null;
  signature: string | null;
};

export type SvixFailure = 'missing_headers' | 'stale_timestamp' | 'invalid_signature';

export type SvixResult = { ok: true } | { ok: false; reason: SvixFailure };

export type SvixInput = {
  rawBody: string;
  headers: SvixHeaders;
  secret: string;
  /** Defaults to five minutes. Pass a negative number to skip the replay check. */
  toleranceSeconds?: number;
  /** Overridable for tests. */
  nowSeconds?: number;
};

/** Svix secrets are `whsec_` + base64; a plain string is used as its own key rather than rejected. */
function signingKey(secret: string): Buffer {
  const trimmed = secret.trim();
  const encoded = trimmed.startsWith('whsec_') ? trimmed.slice('whsec_'.length) : trimmed;
  const decoded = Buffer.from(encoded, 'base64');
  return decoded.length > 0 ? decoded : Buffer.from(trimmed, 'utf8');
}

export function verifySvixSignature(input: SvixInput): SvixResult {
  const { id, timestamp, signature } = input.headers;
  if (!id || !timestamp || !signature) return { ok: false, reason: 'missing_headers' };

  const sentAt = Number.parseInt(timestamp, 10);
  if (!Number.isFinite(sentAt)) return { ok: false, reason: 'missing_headers' };

  const tolerance = input.toleranceSeconds ?? DEFAULT_TOLERANCE_SECONDS;
  const now = input.nowSeconds ?? Math.floor(Date.now() / 1000);
  if (tolerance >= 0 && Math.abs(now - sentAt) > tolerance) {
    return { ok: false, reason: 'stale_timestamp' };
  }

  const expected = createHmac('sha256', signingKey(input.secret))
    .update(`${id}.${timestamp}.${input.rawBody}`)
    .digest();

  // The header is a space-delimited list of `v1,<base64>` entries: more than one while a secret is rotated.
  for (const entry of signature.split(' ')) {
    const [version, value] = entry.split(',', 2);
    if (version !== 'v1' || !value) continue;
    const provided = Buffer.from(value, 'base64');
    if (provided.length === expected.length && timingSafeEqual(provided, expected)) {
      return { ok: true };
    }
  }

  return { ok: false, reason: 'invalid_signature' };
}
