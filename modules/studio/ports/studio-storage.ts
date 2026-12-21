export type StudioSignedUrl = { url: string; expiresAt: string };

export interface StudioStorage {
  upload(path: string, bytes: Uint8Array, contentType: string): Promise<boolean>;
  remove(path: string): Promise<void>;
  signedUrl(path: string, ttlSeconds: number): Promise<StudioSignedUrl | null>;
}
