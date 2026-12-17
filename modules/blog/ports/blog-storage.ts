export type BlogSignedUrl = { url: string; expiresAt: string };

export interface BlogStorage {
  upload(path: string, bytes: Uint8Array, contentType: string): Promise<boolean>;
  remove(path: string): Promise<void>;
  signedUrl(path: string, ttlSeconds: number): Promise<BlogSignedUrl | null>;
}
