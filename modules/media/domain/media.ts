/**
 * Private media for lessons (SN-FS-CM-001 F05/F06/F24, SN-UPL-001).
 *
 * Free and preview video stays a YouTube id (SN-ADR-009); what lives here is the image and
 * downloadable-resource half of SN-SDD-001 §10: an object in a private bucket, reserved by an
 * upload intent and delivered only through a short-lived signed URL.
 *
 * Declarations only: the rules live in `application/rules.ts`, because the domain modules are
 * checked to carry no runtime code (tests/unit/domain/domain-is-declarative.test.ts).
 */

export type MediaKind = 'image' | 'resource' | 'audio';

/** SN-UPL-001 §4.2. A rejected asset is terminal for that intent. */
export type MediaStatus = 'pending' | 'ready' | 'rejected';

export type MediaAsset = {
  id: string;
  kind: MediaKind;
  status: MediaStatus;
  /** The object key in the private bucket. It is never handed to a browser as-is. */
  path: string;
  contentType: string;
  declaredSizeBytes: number;
  /** What the provider reported when the object was confirmed; null until then. */
  confirmedSizeBytes: number | null;
  rejectionReason: string | null;
};

export type UploadIntent = {
  assetId: string;
  path: string;
  /** A signed, time-limited URL the browser PUTs the file to (SN-UPL-001 D2). */
  uploadUrl: string;
  expiresAt: string;
};

export type MediaFailureCode = 'validation_failed' | 'not_found' | 'rejected' | 'unavailable';

export type MediaResult<T> =
  | { ok: true; value: T }
  | { ok: false; code: MediaFailureCode; message: string };

