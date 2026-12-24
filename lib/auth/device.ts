import { createHash } from 'node:crypto';

/** Request header that carries the browser device fingerprint (SN-DEC-057). */
export const DEVICE_HEADER = 'x-sn-device';

/**
 * Hashes the device fingerprint a client sent, or returns null when it is missing or malformed.
 * Only the SHA-256 digest is stored in `identity.device_bindings`.
 */
export function requestDeviceHash(request: Request): string | null {
  const raw = request.headers.get(DEVICE_HEADER)?.trim();
  if (!raw || raw.length < 4 || raw.length > 512) return null;
  return createHash('sha256').update(raw).digest('hex');
}

export function requestUserAgent(request: Request): string | null {
  const ua = request.headers.get('user-agent')?.trim();
  return ua ? ua.slice(0, 300) : null;
}
