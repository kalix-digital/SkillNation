import { PLAYBACK_TTL_SECONDS, isHttpsUrl, signedDownload } from '@/modules/media';
import type { LessonMedia } from '../domain/lesson';

/**
 * SN-BR-308 for protected media (P8-45): a protected file's stored path never reaches a page.
 * The gated lesson read replaces it with a signed URL (the same short window image uploads use)
 * before anything is drawn, so a playback link expires and cannot be shared as a permanent one.
 *
 * An https link is the R1 audio form (an author pasted a link instead of uploading), so it is
 * passed through unchanged, exactly as an https image link is.
 */
export async function signedProtectedMedia(
  media: LessonMedia | null,
): Promise<LessonMedia | null> {
  if (!media || media.provider !== 'protected') return media;
  if (isHttpsUrl(media.playbackUrl)) return media;

  const signed = await signedDownload(media.playbackUrl, PLAYBACK_TTL_SECONDS);
  if (!signed) return null;

  return { ...media, playbackUrl: signed.url, expiresAt: signed.expiresAt };
}
