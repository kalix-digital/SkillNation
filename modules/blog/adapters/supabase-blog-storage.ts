import type { BlogSignedUrl, BlogStorage } from '../ports/blog-storage';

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

export const supabaseBlogStorage: BlogStorage = {
  async upload(path, bytes, contentType): Promise<boolean> {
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

  async remove(path): Promise<void> {
    const settings = config();
    if (!settings) return;
    try {
      await fetch(`${settings.url}/storage/v1/object/${settings.bucket}/${encodePath(path)}`, {
        method: 'DELETE',
        headers: { apikey: settings.key, Authorization: `Bearer ${settings.key}` },
        cache: 'no-store',
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch {
      // Cleanup is best-effort.
    }
  },

  async signedUrl(path, ttlSeconds): Promise<BlogSignedUrl | null> {
    const settings = config();
    if (!settings) return null;
    try {
      const response = await fetch(
        `${settings.url}/storage/v1/object/sign/${settings.bucket}/${encodePath(path)}`,
        {
          method: 'POST',
          headers: {
            apikey: settings.key,
            Authorization: `Bearer ${settings.key}`,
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
      return { url: `${settings.url}/storage/v1${payload.signedURL}`, expiresAt: expiresAt(ttlSeconds) };
    } catch {
      return null;
    }
  },
};
