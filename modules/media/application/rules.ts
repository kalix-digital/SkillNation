/**
 * The upload rules of SN-FS-CM-001 §7 and the delivery windows of SN-SDD-001 §10.
 *
 * They live beside the use cases rather than in `domain/` because the domain modules are checked to
 * be declarations only (tests/unit/domain/domain-is-declarative.test.ts). `media.request_asset`
 * repeats the type and size checks in SQL, so neither layer can be bypassed by calling the other.
 */

export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const IMAGE_LIMIT_BYTES = 5 * 1024 * 1024;
/** SN-FS-CM-001 §7's product rule for a resource. */
export const RESOURCE_SPEC_LIMIT_BYTES = 200 * 1024 * 1024;
/**
 * The largest object the storage plan accepts (`fileSizeLimit: 52428800` on the hosted project).
 * A bigger object is refused by the provider with `413` at the PUT, after the intent has already
 * been issued, so the intent must refuse it first (SN-UPL-001 D13).
 */
export const STORAGE_OBJECT_LIMIT_BYTES = 50 * 1024 * 1024;
/** The effective resource ceiling: whichever of the product rule and the storage plan is lower. */
export const RESOURCE_LIMIT_BYTES = Math.min(RESOURCE_SPEC_LIMIT_BYTES, STORAGE_OBJECT_LIMIT_BYTES);
export const MAX_NAME_CHARS = 120;

/** Rounded for the user-facing message; the byte comparison above is exact. */
export const RESOURCE_LIMIT_MB = Math.round(RESOURCE_LIMIT_BYTES / (1024 * 1024));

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
