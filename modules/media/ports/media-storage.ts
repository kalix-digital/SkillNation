export type SignedUrl = { url: string; expiresAt: string };

export type StoredObject = { sizeBytes: number; contentType: string };

/**
 * Object storage port (SN-SDD-001 §10). The application never proxies bytes: it hands the browser
 * a signed upload URL and hands a learner a signed download URL, each doing its own time-limited
 * check inside the provider (SN-UPL-001 D1/D2).
 */
export interface MediaStorage {
  /** A signed URL the client may PUT one object to, or null when storage is not configured. */
  uploadUrl(path: string): Promise<SignedUrl | null>;
  /** The size and type the provider reports for an object, or null when nothing is there. */
  stat(path: string): Promise<StoredObject | null>;
  /** A short-lived download URL, or null when storage is not configured or the object is absent. */
  downloadUrl(path: string, ttlSeconds: number): Promise<SignedUrl | null>;
}
