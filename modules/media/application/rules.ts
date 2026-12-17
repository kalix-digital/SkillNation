/**
 * The upload rules of SN-FS-CM-001 §7 and the delivery windows of SN-SDD-001 §10.
 *
 * They live beside the use cases rather than in `domain/` because the domain modules are checked to
 * be declarations only (tests/unit/domain/domain-is-declarative.test.ts). `media.request_asset`
 * repeats the type and size checks in SQL, so neither layer can be bypassed by calling the other.
 */

export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const IMAGE_LIMIT_BYTES = 5 * 1024 * 1024;
/**
 * The audio types a browser can play in an `<audio>` element (P8-45): MP3, M4A/AAC, Ogg/Vorbis
 * and Opus, and WAV. The extension the file arrives with is kept by `media.request_asset`, and
 * the lesson page reads the file kind from that extension, so every type here must keep an
 * audio extension or its lesson would open in the video player.
 */
export const AUDIO_TYPES = [
  'audio/mpeg',
  'audio/mp3',
  'audio/mp4',
  'audio/x-m4a',
  'audio/aac',
  'audio/ogg',
  'audio/opus',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
];
/** The storage plan caps one object at 50 MiB, and that cap is the audio limit too (D13). */
export const AUDIO_LIMIT_BYTES = 50 * 1024 * 1024;
export const AUDIO_LIMIT_MB = Math.round(AUDIO_LIMIT_BYTES / (1024 * 1024));
/** SN-FS-CM-001 §7's product rule for a resource. */
export const RESOURCE_SPEC_LIMIT_BYTES = 200 * 1024 * 1024;
/**
 * The largest object the storage plan accepts (`fileSizeLimit: 52428800` on the hosted project).
 * A bigger object is refused by the provider with `413` at the PUT, after the intent has already
 * been issued, so the intent must refuse it first (SN-UPL-001 D13).
 */
export const STORAGE_OBJECT_LIMIT_BYTES = 50 * 1024 * 1024;
/** The effective resource ceiling: whichever of the product rule and the storage plan is lower. */
export const RESOURCE_LIMIT_BYTES = Math.min(RESOURCE_SPEC_LIMIT_BYTES, STORAGE_OBJECT_LIMIT_BYTES);
export const MAX_NAME_CHARS = 120;

/** Rounded for the user-facing message; the byte comparison above is exact. */
export const RESOURCE_LIMIT_MB = Math.round(RESOURCE_LIMIT_BYTES / (1024 * 1024));

/**
 * P14-6 / SN-FS-CM-001 v1.2 F06: lesson resources are limited to PDF, DOC, DOCX, PPT, PPTX, XLS,
 * XLSX or ZIP. `media.request_asset`/`confirm_asset` repeat the same allow-list in SQL.
 */
export const RESOURCE_ALLOWED_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/zip',
  'application/x-zip-compressed',
];
export const RESOURCE_TTL_SECONDS = 5 * 60;

/** Downloads and protected playback are ≤ 15 minutes (SN-SDD-001 §10, SN-SEC-001 §8). */
export const DOWNLOAD_TTL_SECONDS = 15 * 60;
/** Images are re-signed on every lesson read, so their window is the download window too. */
export const IMAGE_TTL_SECONDS = 15 * 60;
/** A protected audio file is handed out on the same gated lesson read as a protected video. */
export const PLAYBACK_TTL_SECONDS = 15 * 60;

export function isHttpsUrl(value: string): boolean {
  return /^https:\/\/\S+$/i.test(value);
}
