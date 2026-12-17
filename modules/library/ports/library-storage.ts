export type LibrarySignedUrl = { url: string; expiresAt: string };

export interface LibraryStorage {
  /** Uploads one object with the service role. The path is always generated on the server. */
  upload(path: string, bytes: Uint8Array, contentType: string): Promise<boolean>;
  /** Removes an object when a database write fails after upload, so no orphan is left. */
  remove(path: string): Promise<void>;
  /** A short-lived signed URL, or null when storage is not configured or the object is absent. */
  signedUrl(path: string, ttlSeconds: number): Promise<LibrarySignedUrl | null>;
}
