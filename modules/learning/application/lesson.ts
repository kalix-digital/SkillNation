import type { LessonAccessCode, LessonResult, LessonResourceFile, ProgressUpdate } from '../domain/lesson';
import type { LearningRepository } from '../ports/learning-repository';
import { postgresLearningRepository } from '../adapters/postgres-learning-repository';
import { signedImageUrl } from '../adapters/signed-image';
import { signedProtectedMedia } from '../adapters/signed-media';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_POSITION_SECONDS = 24 * 60 * 60;

export function isUuid(value: string): boolean {
  return UUID.test(value);
}

/** GET /api/v1/learn/{courseId}/lessons/{lessonId} (SN-API-023). */
export async function getLesson(
  accountId: string,
  courseId: string,
  lessonId: string,
  repository: LearningRepository = postgresLearningRepository,
): Promise<LessonResult> {
  if (!isUuid(courseId) || !isUuid(lessonId)) return { ok: false, code: 'lesson_not_found' };

  const access = await repository.checkAccess(accountId, courseId, lessonId);
  if (!access.allowed) return { ok: false, code: access.code };

  const payload = await repository.lesson(accountId, courseId, lessonId);
  if (!payload) return { ok: false, code: 'lesson_not_found' };

  // SN-BR-308: an uploaded image is an object in a private bucket, so it only reaches the page as
  // a signed URL. An https link (the R1 form) is passed through unchanged.
  return {
    ok: true,
    payload: {
      ...payload,
      lesson: {
        ...payload.lesson,
        imageUrl: await signedImageUrl(payload.lesson.imageUrl),
        media: await signedProtectedMedia(payload.lesson.media),
      },
    },
  };
}

/**
 * GET /api/v1/learn/{courseId}/resources/{lessonId} (SN-API-026, SN-FS-CM-F24).
 *
 * A resource is never part of preview access (SN-FS-CM-001 §8), so the answer requires an
 * entitlement even when the lesson itself is a preview one.
 */
export async function getLessonResource(
  accountId: string,
  courseId: string,
  lessonId: string,
  repository: LearningRepository = postgresLearningRepository,
): Promise<
  | { ok: true; file: LessonResourceFile }
  | { ok: false; code: LessonAccessCode | 'resource_not_found' }
> {
  if (!isUuid(courseId) || !isUuid(lessonId)) return { ok: false, code: 'lesson_not_found' };

  const access = await repository.checkAccess(accountId, courseId, lessonId);
  if (!access.allowed) return { ok: false, code: access.code };
  if (!access.entitled) return { ok: false, code: 'entitlement_required' };

  const file = await repository.resourceFile(accountId, courseId, lessonId);
  if (!file) return { ok: false, code: 'lesson_not_found' };
  if (!file.path) return { ok: false, code: 'resource_not_found' };

  return { ok: true, file };
}

/**
 * POST /api/v1/learn/{courseId}/lessons/{lessonId}/complete (SN-API-024).
 * Recording progress on a lesson requires an entitlement: preview access never enrols anyone
 * (SN-SEC-003 s6.3), so there is nowhere to store progress for a preview-only viewer.
 */
export async function completeLesson(
  accountId: string,
  courseId: string,
  lessonId: string,
  repository: LearningRepository = postgresLearningRepository,
): Promise<{ ok: true; update: ProgressUpdate } | { ok: false; code: 'lesson_not_found' | 'entitlement_required' | 'preview_not_available' }> {
  if (!isUuid(courseId) || !isUuid(lessonId)) return { ok: false, code: 'lesson_not_found' };

  const access = await repository.checkAccess(accountId, courseId, lessonId);
  if (!access.allowed) return { ok: false, code: access.code };
  if (!access.entitled) return { ok: false, code: 'entitlement_required' };

  return { ok: true, update: await repository.complete(accountId, courseId, lessonId) };
}

/** POST /api/v1/learn/{courseId}/lessons/{lessonId}/position (SN-API-025). */
export async function saveLessonPosition(
  accountId: string,
  courseId: string,
  lessonId: string,
  body: unknown,
  repository: LearningRepository = postgresLearningRepository,
): Promise<
  | { ok: true; positionSeconds: number }
  | { ok: false; code: 'lesson_not_found' | 'entitlement_required' | 'preview_not_available' }
  | { ok: false; field: 'positionSeconds'; code: 'validation_failed' }
> {
  const raw = (body as Record<string, unknown> | null)?.positionSeconds;
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 0 || raw > MAX_POSITION_SECONDS) {
    return { ok: false, field: 'positionSeconds', code: 'validation_failed' };
  }

  if (!isUuid(courseId) || !isUuid(lessonId)) return { ok: false, code: 'lesson_not_found' };

  const access = await repository.checkAccess(accountId, courseId, lessonId);
  if (!access.allowed) return { ok: false, code: access.code };
  if (!access.entitled) return { ok: false, code: 'entitlement_required' };

  const saved = await repository.savePosition(accountId, courseId, lessonId, Math.floor(raw));
  return { ok: true, positionSeconds: saved.positionSeconds };
}
