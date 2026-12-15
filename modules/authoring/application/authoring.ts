import { confirmMediaAsset } from '@/modules/media';
import { postgresAuthoringRepository } from '../adapters/postgres-authoring-repository';
import type { AuthoringCourse, AuthoringResult, CourseLevel, CourseOwner, LessonKind } from '../domain/authoring';
import type { CoursePatch, LessonInput, WriteOutcome } from '../ports/authoring-repository';

/** Content rules from SN-FS-CM s7. Values the schema also enforces are still checked here so the
 *  console can name the field instead of surfacing a database error. */
const LEVELS: CourseLevel[] = ['beginner', 'intermediate', 'advanced'];
const KINDS: LessonKind[] = ['video', 'text', 'image', 'resource', 'audio'];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LANGUAGE = /^[a-z]{2}(?:-[A-Z]{2})?$/;
const HTTPS = /^https:\/\/\S+$/i;
const IMAGE = /\.(jpe?g|png|webp)(\?.*)?$/i;
/** P8-45: an https link to an audio file is accepted beside an upload, like image and resource. */
const AUDIO = /\.(mp3|m4a|aac|ogg|opus|wav)(\?.*)?$/i;

const MAX_OUTCOMES = 12;
const MAX_OUTCOME_CHARS = 120;
const MAX_DESCRIPTION = 5_000;
const MAX_SUBTITLE = 160;
const MAX_BODY = 20_000;
const MAX_VIDEO_SECONDS = 3 * 60 * 60;
const MAX_PATH = 500;

const failed = (message: string, code: 'validation_failed' | 'not_found' = 'validation_failed') =>
  ({ ok: false as const, code, message });

function trimmed(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function optional(value: unknown): string | null {
  const text = trimmed(value);
  return text === '' ? null : text;
}

function id(value: unknown): string | null {
  const text = trimmed(value);
  return UUID.test(text) ? text : null;
}

function list(value: unknown): string[] | null {
  if (!Array.isArray(value) || !value.every((item) => typeof item === 'string')) return null;
  return (value as string[]).map((item) => item.trim()).filter(Boolean);
}

/** Accepts a full YouTube link (watch, share, embed, shorts) or the bare 11-character id. */
function youtubeId(value: string): string | null {
  if (/^[A-Za-z0-9_-]{11}$/.test(value)) return value;
  const match = value.match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/)([A-Za-z0-9_-]{11})/);
  return match?.[1] ?? null;
}

/** The optional length of a video or audio lesson. `value` is null when the field is blank. */
function readDurationSeconds(input: Record<string, unknown>):
  | { ok: true; value: number | null }
  | { ok: false; message: string } {
  const raw = input.durationSeconds;
  if (raw === undefined || raw === null || raw === '') return { ok: true, value: null };
  const seconds = Number(raw);
  return Number.isInteger(seconds) && seconds >= 1 && seconds <= MAX_VIDEO_SECONDS
    ? { ok: true, value: seconds }
    : { ok: false, message: 'Duration must be whole seconds, up to 3 hours.' };
}

function map<T>(
  outcome: WriteOutcome<T>,
  messages: { missing: string; locked: string },
): AuthoringResult<T> {
  if (outcome.ok) return { ok: true, value: outcome.value };
  return outcome.code === 'not_found'
    ? failed(messages.missing, 'not_found')
    : { ok: false, code: 'not_editable', message: messages.locked };
}

/** F12's checklist, so a page and a future submit route read the same answer. */
export { courseReadiness } from './readiness';
export type { CourseReadiness, ReadinessId, ReadinessItem } from './readiness';

/** GET the editor payload (SN-FS-ADM-F34: full authoring rights over platform courses). */
export async function getAuthoringCourse(actorId: string, courseId: string): Promise<AuthoringCourse | null> {
  return postgresAuthoringRepository.getCourse(actorId, courseId);
}

/** POST /api/v1/admin/courses, console "New course" (SN-FS-CM-F01). */
export async function createCourse(
  actorId: string,
  body: unknown,
): Promise<AuthoringResult<{ id: string; slug: string }>> {
  return createCourseFor(actorId, body, 'platform');
}

/**
 * POST /api/v1/instructor/courses (SN-API-043, SN-FS-CM-F01's R2 half).
 *
 * The capability check runs before validation so an applicant or a revoked instructor is refused as
 * `not_approved` rather than learning which field is wrong; the INSERT policy repeats the same test
 * against the profile row, so the answer does not depend on this check alone.
 */
export async function createInstructorCourse(
  actorId: string,
  body: unknown,
): Promise<AuthoringResult<{ id: string; slug: string }>> {
  if (!(await postgresAuthoringRepository.isApprovedInstructor(actorId))) {
    return { ok: false, code: 'not_approved', message: 'Instructor access is not active for this account.' };
  }
  return createCourseFor(actorId, body, 'instructor');
}

async function createCourseFor(
  actorId: string,
  body: unknown,
  owner: CourseOwner,
): Promise<AuthoringResult<{ id: string; slug: string }>> {
  const input = (body ?? {}) as Record<string, unknown>;

  const title = trimmed(input.title);
  if (title.length < 5 || title.length > 120) return failed('Title must be 5–120 characters.');

  const categoryId = id(input.categoryId);
  if (!categoryId) return failed('Choose a category.');

  const level = LEVELS.find((value) => value === input.level);
  if (!level) return failed('Choose beginner, intermediate or advanced.');

  const language = trimmed(input.language) || 'en';
  if (!LANGUAGE.test(language)) return failed('Use a language code such as en or en-NG.');

  const flags = readCourseFlags(input, { quizEnabled: false, certificateEnabled: false, certificateRequiresQuiz: false });
  if (!flags.ok) return failed(flags.message);

  if (!(await postgresAuthoringRepository.categoryExists(actorId, categoryId))) {
    return failed('That category does not exist.', 'not_found');
  }

  const created = await postgresAuthoringRepository.createCourse(actorId, {
    title,
    categoryId,
    level,
    language,
    owner,
    ...flags.value,
  });
  return { ok: true, value: created };
}

/**
 * P8-47: the optional quiz and certificate choice. A certificate cannot require a quiz that is off,
 * so a missing prerequisite is turned off here instead of reaching the table's check constraint.
 */
function readCourseFlags(
  input: Record<string, unknown>,
  current: { quizEnabled: boolean; certificateEnabled: boolean; certificateRequiresQuiz: boolean },
): { ok: true; value: { quizEnabled: boolean; certificateEnabled: boolean; certificateRequiresQuiz: boolean } }
  | { ok: false; message: string } {
  const boolean = (key: 'quizEnabled' | 'certificateEnabled' | 'certificateRequiresQuiz', fallback: boolean) => {
    if (input[key] === undefined) return { ok: true as const, value: fallback };
    if (typeof input[key] !== 'boolean') return { ok: false as const, message: 'Choose on or off for the quiz and certificate.' };
    return { ok: true as const, value: input[key] as boolean };
  };

  const quiz = boolean('quizEnabled', current.quizEnabled);
  if (!quiz.ok) return quiz;
  const certificate = boolean('certificateEnabled', current.certificateEnabled);
  if (!certificate.ok) return certificate;
  const requires = boolean('certificateRequiresQuiz', current.certificateRequiresQuiz);
  if (!requires.ok) return requires;

  return {
    ok: true,
    value: {
      quizEnabled: quiz.value,
      certificateEnabled: certificate.value,
      certificateRequiresQuiz: quiz.value && certificate.value ? requires.value : false,
    },
  };
}

/** PATCH /api/v1/admin/courses/{courseId} (SN-FS-CM-F02). */
export async function updateCourse(
  actorId: string,
  courseId: string,
  body: unknown,
): Promise<AuthoringResult<{ id: string }>> {
  const input = (body ?? {}) as Record<string, unknown>;
  const patch: CoursePatch = {};

  if (input.title !== undefined) {
    const title = trimmed(input.title);
    if (title.length < 5 || title.length > 120) return failed('Title must be 5–120 characters.');
    patch.title = title;
  }

  if (input.subtitle !== undefined) {
    const subtitle = optional(input.subtitle);
    if (subtitle && subtitle.length > MAX_SUBTITLE) {
      return failed(`Subtitle must be ${MAX_SUBTITLE} characters or fewer.`);
    }
    patch.subtitle = subtitle;
  }

  if (input.description !== undefined) {
    const description = optional(input.description);
    if (description && description.length > MAX_DESCRIPTION) {
      return failed('Description is limited to 5,000 characters.');
    }
    patch.description = description;
  }

  for (const key of ['outcomes', 'requirements'] as const) {
    if (input[key] === undefined) continue;
    const items = list(input[key]);
    if (!items) return failed(`${key === 'outcomes' ? 'Outcomes' : 'Requirements'} must be a list of lines.`);
    if (items.length > MAX_OUTCOMES) return failed(`Use at most ${MAX_OUTCOMES} items.`);
    if (items.some((item) => item.length > MAX_OUTCOME_CHARS)) {
      return failed(`Each item must be ${MAX_OUTCOME_CHARS} characters or fewer.`);
    }
    patch[key] = items;
  }

  if (input.categoryId !== undefined) {
    const categoryId = id(input.categoryId);
    if (!categoryId) return failed('Choose a category.');
    if (!(await postgresAuthoringRepository.categoryExists(actorId, categoryId))) {
      return failed('That category does not exist.', 'not_found');
    }
    patch.categoryId = categoryId;
  }

  if (input.level !== undefined) {
    const level = LEVELS.find((value) => value === input.level);
    if (!level) return failed('Choose beginner, intermediate or advanced.');
    patch.level = level;
  }

  if (input.language !== undefined) {
    const language = trimmed(input.language);
    if (!LANGUAGE.test(language)) return failed('Use a language code such as en or en-NG.');
    patch.language = language;
  }

  for (const key of ['thumbnailUrl', 'promoMediaUrl'] as const) {
    if (input[key] === undefined) continue;
    const value = optional(input[key]);
    if (!value) {
      patch[key] = null;
      continue;
    }
    if (value.length > MAX_PATH || !HTTPS.test(value)) {
      return failed('Use an https link, or leave the field empty.');
    }
    patch[key] = value;
  }

  if (
    input.quizEnabled !== undefined ||
    input.certificateEnabled !== undefined ||
    input.certificateRequiresQuiz !== undefined
  ) {
    const current = await getAuthoringCourse(actorId, courseId);
    if (!current) return failed('That course does not exist.', 'not_found');
    const flags = readCourseFlags(input, current);
    if (!flags.ok) return failed(flags.message);
    patch.quizEnabled = flags.value.quizEnabled;
    patch.certificateEnabled = flags.value.certificateEnabled;
    patch.certificateRequiresQuiz = flags.value.certificateRequiresQuiz;
  }

  return map(
    await postgresAuthoringRepository.updateCourse(actorId, courseId, patch),
    { missing: 'That course does not exist.', locked: 'This course can no longer be edited.' },
  );
}

/** POST …/chapters (SN-FS-CM-F03). */
export async function addChapter(
  actorId: string,
  courseId: string,
  body: unknown,
): Promise<AuthoringResult<{ id: string }>> {
  const title = trimmed((body as Record<string, unknown> | null)?.title);
  if (title.length < 2 || title.length > 120) return failed('Chapter title must be 2–120 characters.');

  return map(await postgresAuthoringRepository.addChapter(actorId, courseId, title), {
    missing: 'That course does not exist.',
    locked: 'An archived course cannot be edited.',
  });
}

/** PATCH …/chapters/{chapterId} (SN-FS-CM-F03: rename). */
export async function renameChapter(
  actorId: string,
  courseId: string,
  chapterId: string,
  body: unknown,
): Promise<AuthoringResult<{ id: string }>> {
  const title = trimmed((body as Record<string, unknown> | null)?.title);
  if (title.length < 2 || title.length > 120) return failed('Chapter title must be 2–120 characters.');

  return map(await postgresAuthoringRepository.renameChapter(actorId, courseId, chapterId, title), {
    missing: 'That chapter does not exist.',
    locked: 'An archived course cannot be edited.',
  });
}

/** PATCH …/chapters/{chapterId} with a direction (SN-FS-CM-F03: reorder). */
export async function moveChapter(
  actorId: string,
  courseId: string,
  chapterId: string,
  body: unknown,
): Promise<AuthoringResult<{ id: string }>> {
  const direction = (body as Record<string, unknown> | null)?.direction;
  if (direction !== 'up' && direction !== 'down') return failed('Choose up or down.');

  return map(await postgresAuthoringRepository.moveChapter(actorId, courseId, chapterId, direction), {
    missing: 'That chapter does not exist.',
    locked: 'An archived course cannot be edited.',
  });
}

/** DELETE …/chapters/{chapterId} (SN-FS-CM-F03: draft-only structural deletion). */
export async function deleteChapter(
  actorId: string,
  courseId: string,
  chapterId: string,
): Promise<AuthoringResult<{ id: string }>> {
  return map(await postgresAuthoringRepository.deleteChapter(actorId, courseId, chapterId), {
    missing: 'That chapter does not exist.',
    locked: 'This course cannot lose a chapter right now.',
  });
}

/**
 * F05/F06 arrive as an upload reference rather than a URL. The asset is confirmed (stat, type and
 * size re-check) and only a `ready` asset hands back a storage path; the pending object itself is
 * never trusted (SN-UPL-001 §4.3). A plain https link keeps working, so existing lessons and the
 * admin console are unchanged.
 */
async function readLesson(
  actorId: string,
  body: unknown,
): Promise<{ ok: true; value: LessonInput } | { ok: false; message: string }> {
  const input = (body ?? {}) as Record<string, unknown>;

  const title = trimmed(input.title);
  if (title.length < 2 || title.length > 120) return { ok: false, message: 'Lesson title must be 2–120 characters.' };

  const type = KINDS.find((value) => value === input.type);
  if (!type) return { ok: false, message: 'Choose video, text, image, resource or audio.' };

  const lesson: LessonInput = {
    title,
    type,
    body: null,
    youtubeId: null,
    imageUrl: null,
    imageAssetId: null,
    resourceUrl: null,
    resourceName: null,
    resourceAssetId: null,
    resourceSizeBytes: null,
    durationSeconds: null,
    audioAssetId: null,
  };

  if (type === 'video') {
    const video = youtubeId(trimmed(input.mediaUrl));
    if (!video) return { ok: false, message: 'Paste a YouTube link or the 11-character video id.' };

    const duration = readDurationSeconds(input);
    if (!duration.ok) return { ok: false, message: duration.message };
    lesson.durationSeconds = duration.value;
    lesson.youtubeId = video;
    return { ok: true, value: lesson };
  }

  if (type === 'audio') {
    const audioAssetId = id(input.audioAssetId);
    if (audioAssetId) {
      const confirmed = await confirmMediaAsset(actorId, audioAssetId, 'audio');
      if (!confirmed.ok) return { ok: false, message: confirmed.message };
      const duration = readDurationSeconds(input);
      if (!duration.ok) return { ok: false, message: duration.message };
      lesson.durationSeconds = duration.value;
      // The stored object path rides in the same field a YouTube id does; the repository files it
      // under media_source 'protected' for an audio lesson (P8-45).
      lesson.youtubeId = confirmed.value.path;
      lesson.audioAssetId = audioAssetId;
      return { ok: true, value: lesson };
    }

    const url = trimmed(input.audioUrl);
    if (!HTTPS.test(url) || url.length > MAX_PATH || !AUDIO.test(url)) {
      return { ok: false, message: 'Upload an audio file, or use an https link to an MP3, M4A, AAC, Ogg or WAV file.' };
    }
    const duration = readDurationSeconds(input);
    if (!duration.ok) return { ok: false, message: duration.message };
    lesson.durationSeconds = duration.value;
    lesson.youtubeId = url;
    return { ok: true, value: lesson };
  }

  if (type === 'text') {
    const content = typeof input.body === 'string' ? input.body.trim() : '';
    if (content.length === 0) return { ok: false, message: 'Write the lesson text.' };
    if (content.length > MAX_BODY) return { ok: false, message: 'Lesson text is limited to 20,000 characters.' };
    lesson.body = content;
    return { ok: true, value: lesson };
  }

  if (type === 'image') {
    const imageAssetId = id(input.imageAssetId);
    if (imageAssetId) {
      const confirmed = await confirmMediaAsset(actorId, imageAssetId, 'image');
      if (!confirmed.ok) return { ok: false, message: confirmed.message };
      lesson.imageUrl = confirmed.value.path;
      lesson.imageAssetId = imageAssetId;
      return { ok: true, value: lesson };
    }

    const url = trimmed(input.imageUrl);
    if (!HTTPS.test(url) || url.length > MAX_PATH || !IMAGE.test(url)) {
      return { ok: false, message: 'Use an https link to a JPEG, PNG or WebP image, or upload one.' };
    }
    lesson.imageUrl = url;
    return { ok: true, value: lesson };
  }

  const name = trimmed(input.resourceName);
  if (name.length < 2 || name.length > 120) {
    return { ok: false, message: 'Resource name must be 2–120 characters.' };
  }

  const resourceAssetId = id(input.resourceAssetId);
  if (resourceAssetId) {
    const confirmed = await confirmMediaAsset(actorId, resourceAssetId, 'resource');
    if (!confirmed.ok) return { ok: false, message: confirmed.message };
    lesson.resourceUrl = confirmed.value.path;
    lesson.resourceName = name;
    lesson.resourceSizeBytes = confirmed.value.sizeBytes;
    lesson.resourceAssetId = resourceAssetId;
    return { ok: true, value: lesson };
  }

  const url = trimmed(input.resourceUrl);
  if (!HTTPS.test(url) || url.length > MAX_PATH) {
    return { ok: false, message: 'Upload the resource file, or use an https link to it.' };
  }
  lesson.resourceUrl = url;
  lesson.resourceName = name;
  return { ok: true, value: lesson };
}

/** POST …/chapters/{chapterId}/lessons (SN-FS-CM-F04, media rules in F05). */
export async function addLesson(
  actorId: string,
  courseId: string,
  chapterId: string,
  body: unknown,
): Promise<AuthoringResult<{ id: string }>> {
  const lesson = await readLesson(actorId, body);
  if (!lesson.ok) return failed(lesson.message);

  return map(await postgresAuthoringRepository.addLesson(actorId, courseId, chapterId, lesson.value), {
    missing: 'That chapter does not exist.',
    locked: 'An archived course cannot be edited.',
  });
}

/** PATCH …/lessons/{lessonId} (SN-FS-CM-F04). Content is replaced for the submitted type. */
export async function updateLesson(
  actorId: string,
  courseId: string,
  lessonId: string,
  body: unknown,
): Promise<AuthoringResult<{ id: string }>> {
  const lesson = await readLesson(actorId, body);
  if (!lesson.ok) return failed(lesson.message);

  return map(await postgresAuthoringRepository.updateLesson(actorId, courseId, lessonId, lesson.value), {
    missing: 'That lesson does not exist.',
    locked: 'An archived course cannot be edited.',
  });
}

/** DELETE …/lessons/{lessonId} (draft-only, SN-BR-305 keeps completions out of reach). */
export async function deleteLesson(
  actorId: string,
  courseId: string,
  lessonId: string,
): Promise<AuthoringResult<{ id: string }>> {
  return map(await postgresAuthoringRepository.deleteLesson(actorId, courseId, lessonId), {
    missing: 'That lesson does not exist.',
    locked: 'This course cannot lose a lesson right now.',
  });
}
