import type { LessonPayload } from '../domain/lesson';

/**
 * Shared shaping of a lesson row into the API payload.
 *
 * Both read paths select the same columns, so the media and resource rules live here rather than
 * being written twice: the YouTube privacy-enhanced host is required by SN-SEC-001 s8 and the
 * consent rules in SN-ADR-009, and a second copy would be a second place to get it wrong.
 */
export type LessonRow = {
  id: string;
  title: string;
  lesson_type: string;
  duration_seconds: number | null;
  body_markdown: string | null;
  media_asset_id: string | null;
  media_source: string | null;
  image_path: string | null;
  resource_name: string | null;
  /** F06: the size of an uploaded resource; null for an https link the platform does not host. */
  resource_size_bytes: number | null;
  position: number;
  chapter_position: number;
};

export type LessonNavigation = { previousLessonId: string | null; nextLessonId: string | null };
export type LessonProgress = { completed: boolean; positionSeconds: number };

/** YouTube unlisted embeds are how free and preview lessons are delivered (SN-ADR-009). */
export function youtubeUrl(assetId: string): string {
  const params = new URLSearchParams({ rel: '0', modestbranding: '1', enablejsapi: '1' });
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(assetId)}?${params.toString()}`;
}

/** P8-45: the audio file name the lesson page tests for its audio view (see `isAudioUrl`). */
const AUDIO_FILE = /\.(mp3|m4a|aac|ogg|opus|wav)$/i;

export function isAudioFile(value: string): boolean {
  return AUDIO_FILE.test(value);
}

export function toLessonPayload(
  row: LessonRow,
  navigation: LessonNavigation,
  progress: LessonProgress,
): LessonPayload {
  const media =
    row.media_asset_id && row.media_source === 'youtube'
      ? {
          provider: 'youtube' as const,
          playbackUrl: youtubeUrl(row.media_asset_id),
          expiresAt: null,
        }
      : row.media_asset_id && row.media_source === 'protected'
        ? {
            // P8-45: a stored object path reaches the page unsigned here, and only here. The gated
            // read signs it before anything is drawn (see `getLesson`), so the path itself is never
            // a playable link and an expired link cannot be reused.
            provider: 'protected' as const,
            playbackUrl: row.media_asset_id,
            expiresAt: null,
          }
        : null;

  return {
    lesson: {
      id: row.id,
      title: row.title,
      type: row.lesson_type,
      durationSeconds: row.duration_seconds,
      body: row.body_markdown,
      imageUrl: row.image_path,
      media,
      resources: row.resource_name
        ? [{ id: row.id, name: row.resource_name, sizeBytes: row.resource_size_bytes }]
        : [],
    },
    navigation,
    progress,
  };
}
