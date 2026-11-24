import { IMAGE_TTL_SECONDS, isHttpsUrl, signedDownload } from '@/modules/media';

/**
 * SN-BR-308: gated media is never a permanent public URL. A lesson image may be an https link (the
 * R1 form, still supported) or an object path in the private bucket; the latter only reaches the
 * page as a short-lived signed URL, re-signed on every read so an expired link is never stored.
 */
export async function signedImageUrl(value: string | null): Promise<string | null> {
  if (!value) return null;
  if (isHttpsUrl(value)) return value;

  const signed = await signedDownload(value, IMAGE_TTL_SECONDS);
  return signed?.url ?? null;
}
