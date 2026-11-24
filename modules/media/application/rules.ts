/**
 * The upload rules of SN-FS-CM-001 §7 and the delivery windows of SN-SDD-001 §10.
 *
 * They live beside the use cases rather than in `domain/` because the domain modules are checked to
 * be declarations only (tests/unit/domain/domain-is-declarative.test.ts). `media.request_asset`
 * repeats the type and size checks in SQL, so neither layer can be bypassed by calling the other.
 */

export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const IMAGE_LIMIT_BYTES = 5 * 1024 * 1024;
export const RESOURCE_LIMIT_BYTES = 200 * 1024 * 1024;
export const MAX_NAME_CHARS = 120;

/**
 * SN-UPL-001 D7: §7 allows "PDF/ZIP/Figma/other", so the resource list stays open except for the
 * types a browser can execute on this origin.
 */
export const BLOCKED_RESOURCE_TYPES = [
  'text/html',
  'application/xhtml+xml',
  'image/svg+xml',
  'text/javascript',
  'application/javascript',
  'application/ecmascript',
  'text/ecmascript',
];

/** Downloads are ≤ 15 minutes (SN-SDD-001 §10, SN-SEC-001 §8). */
export const DOWNLOAD_TTL_SECONDS = 15 * 60;
/** Images are re-signed on every lesson read, so their window is the download window too. */
export const IMAGE_TTL_SECONDS = 15 * 60;

export function isHttpsUrl(value: string): boolean {
  return /^https:\/\/\S+$/i.test(value);
}
