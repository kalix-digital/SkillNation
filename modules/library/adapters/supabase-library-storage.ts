import type { LibrarySignedUrl, LibraryStorage } from '../ports/library-storage';

/**
 * Private Library object storage.
 *
 * Objects live under `library/` in the existing private media bucket (`MEDIA_BUCKET`, default
 * `course-media`) unless `LIBRARY_STORAGE_BUCKET` is set. The service-role key stays server-side;
 * public pages and downloads receive only a short-lived signed URL. The bucket has no public
 * grants, so a direct bucket URL is refused (SN-BR-424, SN-FS-LIB-F10).
 */

const REQUEST_TIMEOUT_MS = 15_000;

function config(): { url: string; key: string; bucket: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return {
    url: url.replace(/\/$/, ''),
    key,
    bucket: process.env.LIBRARY_STORAGE_BUCKET || process.env.MEDIA_BUCKET || 'course-media',
  };
}

function encodePath(path: string): string {
  return path
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

function expiresAt(seconds: number): string {
  return new Date(Date.now() + seconds * 1000).toISOString();
}

async function sign(path: string, key: string, url: string, bucket: string, ttlSeconds: number): Promise<LibrarySignedUrl | null> {
  try {
    const response = await fetch(
      `${url}/storage/v1/object/sign/${bucket}/${encodePath(path)}`,
      {
        method: 'POST',
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ expiresIn: ttlSeconds }),
        cache: 'no-store',
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      },
    );
    if (!response.ok) return null;
    const payload = (await response.json().catch(() => ({}))) as { signedURL?: unknown };
    if (typeof payload.signedURL !== 'string') return null;
    return { url: `${url}/storage/v1${payload.signedURL}`, expiresAt: expiresAt(ttlSeconds) };
  } catch {
    return null;
  }
}

export const supabaseLibraryStorage: LibraryStorage = {
  async upload(path: string, bytes: Uint8Array, contentType: string): Promise<boolean> {
    const settings = config();
    if (!settings) return false;

    try {
      const response = await fetch(
        `${settings.url}/storage/v1/object/${settings.bucket}/${encodePath(path)}`,
        {
          method: 'POST',
          headers: {
            apikey: settings.key,
            Authorization: `Bearer ${settings.key}`,
            'Content-Type': contentType,
            'x-upsert': 'false',
          },
          body: bytes as unknown as BodyInit,
          cache: 'no-store',
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        },
      );
      return response.ok;
    } catch {
      return false;
    }
  },

  async remove(path: string): Promise<void> {
    const settings = config();
    if (!settings) return;
    try {
      await fetch(`${settings.url}/storage/v1/object/${settings.bucket}/${encodePath(path)}`, {
        method: 'DELETE',
        headers: {
          apikey: settings.key,
          Authorization: `Bearer ${settings.key}`,
        },
        cache: 'no-store',
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch {
      // Cleanup is best-effort; the database row was never written.
    }
  },

  async signedUrl(path: string, ttlSeconds: number): Promise<LibrarySignedUrl | null> {
    const settings = config();
    if (!settings) return null;
    return sign(path, settings.key, settings.url, settings.bucket, ttlSeconds);
  },
};
