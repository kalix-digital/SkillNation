import { postgresMediaRepository } from '../adapters/postgres-media-repository';
import { supabaseMediaStorage } from '../adapters/supabase-storage';
import type { MediaKind, MediaResult, UploadIntent } from '../domain/media';
import {
  AUDIO_LIMIT_BYTES,
  AUDIO_LIMIT_MB,
  AUDIO_TYPES,
  RESOURCE_ALLOWED_TYPES,
  DOWNLOAD_TTL_SECONDS,
  IMAGE_LIMIT_BYTES,
  IMAGE_TYPES,
  MAX_NAME_CHARS,
  RESOURCE_LIMIT_BYTES,
  RESOURCE_LIMIT_MB,
} from './rules';
import type { MediaRepository } from '../ports/media-repository';
import type { MediaStorage, SignedUrl } from '../ports/media-storage';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const failed = (message: string, code: 'validation_failed' | 'not_found' | 'rejected' | 'unavailable') =>
  ({ ok: false as const, code, message });

function trimmed(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function id(value: unknown): string | null {
  const text = trimmed(value);
  return UUID.test(text) ? text : null;
}

function sizeOf(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) return null;
  return value;
}

/**
 * POST /api/v1/uploads/intent (SN-API-050, SN-FS-CM-F05/F06).
 *
 * The declaration is validated here so the caller is told which field is wrong, and again in
 * `media.request_asset` so the rule cannot be skipped by calling the database directly. The
 * confirmed object is checked a third time at attach (SN-UPL-001 §4.3).
 */
export async function createUploadIntent(
  actorId: string,
  body: unknown,
  repository: MediaRepository = postgresMediaRepository,
  storage: MediaStorage = supabaseMediaStorage,
): Promise<MediaResult<UploadIntent>> {
  const input = (body ?? {}) as Record<string, unknown>;

  const kind = trimmed(input.kind) as MediaKind;
  if (kind !== 'image' && kind !== 'resource' && kind !== 'audio') {
    return failed('Choose an image, a resource or an audio file.', 'validation_failed');
  }

  const name = trimmed(input.name);
  if (name.length < 1 || name.length > MAX_NAME_CHARS) {
    return failed(`File name must be 1–${MAX_NAME_CHARS} characters.`, 'validation_failed');
  }
  if (name.includes('/') || name.includes('\\') || name.includes('..')) {
    return failed('Use the plain file name, without a path.', 'validation_failed');
  }

  const contentType = trimmed(input.contentType).toLowerCase();
  if (!contentType.includes('/')) {
    return failed('The file type could not be read.', 'validation_failed');
  }

  const sizeBytes = sizeOf(input.sizeBytes);
  if (!sizeBytes) {
    return failed('The file size could not be read.', 'validation_failed');
  }

  if (kind === 'image') {
    if (!IMAGE_TYPES.includes(contentType)) {
      return failed('Images must be JPEG, PNG or WebP.', 'validation_failed');
    }
    if (sizeBytes > IMAGE_LIMIT_BYTES) {
      return failed('Images are limited to 5 MB.', 'validation_failed');
    }
  } else if (kind === 'audio') {
    if (!AUDIO_TYPES.includes(contentType)) {
      return failed('Audio files must be MP3, M4A, AAC, Ogg or WAV.', 'validation_failed');
    }
    if (sizeBytes > AUDIO_LIMIT_BYTES) {
      return failed(`Audio files are limited to ${AUDIO_LIMIT_MB} MB.`, 'validation_failed');
    }
  } else {
    if (!RESOURCE_ALLOWED_TYPES.includes(contentType)) {
      return failed('That file type cannot be shared as a resource.', 'validation_failed');
    }
    if (sizeBytes > RESOURCE_LIMIT_BYTES) {
      return failed(`Resources are limited to ${RESOURCE_LIMIT_MB} MB.`, 'validation_failed');
    }
  }

  const asset = await repository.requestAsset(actorId, { kind, name, contentType, sizeBytes });

  const signed = await storage.uploadUrl(asset.path);
  if (!signed) {
    // The row stays pending and unreachable: nothing can be attached until it is confirmed.
    return failed('Uploads are not available right now.', 'unavailable');
  }

  return {
    ok: true,
    value: {
      assetId: asset.id,
      path: asset.path,
      uploadUrl: signed.url,
      expiresAt: signed.expiresAt,
    },
  };
}

/**
 * Confirmation at attach (SN-UPL-001 §4.3): the object is stat-ed, the provider's own size and type
 * are what the database records, and only a `ready` asset hands back a path. Called from the
 * authoring lesson path, which then writes that path onto the lesson.
 */
export async function confirmMediaAsset(
  actorId: string,
  assetId: string,
  expectedKind: MediaKind,
  repository: MediaRepository = postgresMediaRepository,
  storage: MediaStorage = supabaseMediaStorage,
): Promise<MediaResult<{ path: string; sizeBytes: number }>> {
  const asset = await repository.asset(actorId, assetId);
  if (!asset) return failed('That upload does not exist.', 'not_found');
  if (asset.kind !== expectedKind) {
    return failed(
      expectedKind === 'image'
        ? 'That upload is not an image.'
        : expectedKind === 'audio'
          ? 'That upload is not an audio file.'
          : 'That upload is not a resource.',
      'validation_failed',
    );
  }

  if (asset.status === 'rejected') {
    return failed(asset.rejectionReason ?? 'That upload was rejected.', 'rejected');
  }
  if (asset.status === 'ready') {
    return {
      ok: true,
      value: { path: asset.path, sizeBytes: asset.confirmedSizeBytes ?? asset.declaredSizeBytes },
    };
  }

  const stored = await storage.stat(asset.path);
  if (!stored) {
    // Mark it decided rather than leaving a pending row the author cannot act on (SN-UPL-001 D10).
    await repository.confirmAsset(actorId, assetId, 0, asset.contentType);
    return failed('The upload did not arrive. Try again.', 'rejected');
  }

  const outcome = await repository.confirmAsset(actorId, assetId, stored.sizeBytes, stored.contentType);
  if (!outcome) return failed('That upload does not exist.', 'not_found');
  if (outcome.status === 'rejected') return failed(outcome.reason, 'rejected');

  return { ok: true, value: { path: outcome.path, sizeBytes: outcome.sizeBytes } };
}

/** A ≤15-minute signed download URL, or null when storage is not configured or the object is gone. */
export async function signedDownload(
  path: string,
  ttlSeconds: number = DOWNLOAD_TTL_SECONDS,
  storage: MediaStorage = supabaseMediaStorage,
): Promise<SignedUrl | null> {
  return storage.downloadUrl(path, ttlSeconds);
}

/** Exported for the routes' id checks so an invalid id never reaches the database. */
export function isMediaAssetId(value: string): boolean {
  return id(value) !== null;
}
