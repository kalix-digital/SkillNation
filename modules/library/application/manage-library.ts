import { randomUUID } from 'node:crypto';
import { postgresLibraryRepository } from '../adapters/postgres-library-repository';
import { supabaseLibraryStorage } from '../adapters/supabase-library-storage';
import type {
  AdminResource,
  LibraryCategory,
  LibraryResult,
  LibraryTag,
} from '../domain/library';
import {
  validateCoverFile,
  validateLibraryFile,
  validateMetadataFields,
  type UploadFileInput,
} from '../domain/rules';
import type { CreateResourceRecord, UpdateResourceRecord } from '../ports/library-repository';
import type { LibraryStorage } from '../ports/library-storage';

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

type ErrorWithCode = { code?: string; message?: string };

function errorCode(error: unknown): string | undefined {
  return (error as ErrorWithCode | null)?.code;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : '';
}

function fromError<T>(error: unknown): LibraryResult<T> {
  const code = errorCode(error);
  const message = errorMessage(error);
  if (code === 'P0002' || message.includes('not_found')) return { ok: false, code: 'not_found' };
  if (code === '23505' || message.includes('duplicate key')) {
    return { ok: false, code: 'conflict', message: 'A record with that slug or name already exists.' };
  }
  if (code === '42501') return { ok: false, code: 'forbidden', message: 'Staff access only.' };
  if (code === '55000') {
    return { ok: false, code: 'invalid_state', message: message || 'That action is not allowed in this state.' };
  }
  if (code === '22023') {
    return { ok: false, code: 'validation_failed', message: message || 'Please correct the request.' };
  }
  if (code === '23514' || code === '23503' || code === '23502' || code === '22P02') {
    return { ok: false, code: 'validation_failed', message: 'Please correct the resource details.' };
  }
  throw error;
}

function firstField(fields: Record<string, string>): string | undefined {
  return Object.values(fields)[0];
}

export async function listAdminResources(actorId: string): Promise<AdminResource[]> {
  return postgresLibraryRepository.listAdminResources(actorId);
}

export async function listAdminCategories(actorId: string): Promise<LibraryCategory[]> {
  return postgresLibraryRepository.listAdminCategories(actorId);
}

export async function listAdminTags(actorId: string): Promise<LibraryTag[]> {
  return postgresLibraryRepository.listAdminTags(actorId);
}

export async function createLibraryCategory(
  actorId: string,
  body: unknown,
): Promise<LibraryResult<{ id: string }>> {
  const input = (body ?? {}) as Record<string, unknown>;
  const slug = typeof input.slug === 'string' ? input.slug.trim().toLowerCase() : '';
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  const description = typeof input.description === 'string' ? input.description.trim() || null : null;
  if (!SLUG.test(slug) || slug.length < 2 || slug.length > 60) {
    return { ok: false, code: 'validation_failed', message: 'Slug must be 2–60 lowercase words joined by hyphens.' };
  }
  if (name.length < 2 || name.length > 80) {
    return { ok: false, code: 'validation_failed', message: 'Name must be 2–80 characters.' };
  }
  if (description && description.length > 500) {
    return { ok: false, code: 'validation_failed', message: 'Description must be at most 500 characters.' };
  }
  try {
    return { ok: true, value: await postgresLibraryRepository.createCategory(actorId, { slug, name, description }) };
  } catch (error) {
    return fromError(error);
  }
}

export async function updateLibraryCategory(
  actorId: string,
  id: string,
  body: unknown,
): Promise<LibraryResult<{ id: string }>> {
  const input = (body ?? {}) as Record<string, unknown>;
  const current = (await postgresLibraryRepository.listAdminCategories(actorId)).find((item) => item.id === id);
  if (!current) return { ok: false, code: 'not_found' };

  const name = input.name === undefined ? current.name : typeof input.name === 'string' ? input.name.trim() : '';
  const description =
    input.description === undefined
      ? current.description
      : typeof input.description === 'string'
        ? input.description.trim() || null
        : null;
  const position = input.position === undefined ? current.position : Number(input.position);
  const isActive =
    input.isActive === undefined
      ? current.isActive
      : typeof input.isActive === 'boolean'
        ? input.isActive
        : input.isActive === 'true';

  if (name.length < 2 || name.length > 80) {
    return { ok: false, code: 'validation_failed', message: 'Name must be 2–80 characters.' };
  }
  if (description && description.length > 500) {
    return { ok: false, code: 'validation_failed', message: 'Description must be at most 500 characters.' };
  }
  if (!Number.isInteger(position) || position < 0) {
    return { ok: false, code: 'validation_failed', message: 'Position must be a whole number of zero or more.' };
  }
  try {
    await postgresLibraryRepository.updateCategory(actorId, id, { name, description, position, isActive });
    return { ok: true, value: { id } };
  } catch (error) {
    return fromError(error);
  }
}

export async function createLibraryTag(
  actorId: string,
  body: unknown,
): Promise<LibraryResult<{ id: string }>> {
  const input = (body ?? {}) as Record<string, unknown>;
  const slug = typeof input.slug === 'string' ? input.slug.trim().toLowerCase() : '';
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  if (!SLUG.test(slug) || slug.length < 2 || slug.length > 60) {
    return { ok: false, code: 'validation_failed', message: 'Slug must be 2–60 lowercase words joined by hyphens.' };
  }
  if (name.length < 2 || name.length > 40) {
    return { ok: false, code: 'validation_failed', message: 'Name must be 2–40 characters.' };
  }
  try {
    return { ok: true, value: await postgresLibraryRepository.createTag(actorId, { slug, name }) };
  } catch (error) {
    return fromError(error);
  }
}

export async function updateLibraryTag(
  actorId: string,
  id: string,
  body: unknown,
): Promise<LibraryResult<{ id: string }>> {
  const input = (body ?? {}) as Record<string, unknown>;
  const current = (await postgresLibraryRepository.listAdminTags(actorId)).find((item) => item.id === id);
  if (!current) return { ok: false, code: 'not_found' };

  const name = input.name === undefined ? current.name : typeof input.name === 'string' ? input.name.trim() : '';
  const isActive =
    input.isActive === undefined
      ? current.isActive
      : typeof input.isActive === 'boolean'
        ? input.isActive
        : input.isActive === 'true';

  if (name.length < 2 || name.length > 40) {
    return { ok: false, code: 'validation_failed', message: 'Name must be 2–40 characters.' };
  }
  try {
    await postgresLibraryRepository.updateTag(actorId, id, { name, isActive });
    return { ok: true, value: { id } };
  } catch (error) {
    return fromError(error);
  }
}

function validateUploadMetadata(
  metadata: ReturnType<typeof validateMetadataFields>,
  uploads: { file?: UploadFileInput; cover?: UploadFileInput },
  options: { existingHostedFile?: boolean } = {},
): LibraryResult<{
  filePath: string | null;
  fileName: string | null;
  fileSizeBytes: number | null;
  mimeType: string | null;
  coverPath: string | null;
  pendingFile?: { path: string; upload: UploadFileInput };
  pendingCover?: { path: string; upload: UploadFileInput };
}> {
  if (!metadata.ok) {
    return {
      ok: false,
      code: 'validation_failed',
      message: firstField(metadata.fields) ?? 'Please correct the highlighted fields.',
      fields: metadata.fields,
    };
  }

  const value = metadata.value;
  let pendingFile: { path: string; upload: UploadFileInput } | undefined;
  let pendingCover: { path: string; upload: UploadFileInput } | undefined;
  let filePath: string | null = null;
  let fileName: string | null = null;
  let fileSizeBytes: number | null = null;
  let mimeType: string | null = null;

  if (value.resourceType === 'external_link') {
    if (uploads.file) {
      return {
        ok: false,
        code: 'validation_failed',
        message: 'External links do not take a file upload.',
        fields: { file: 'External links do not take a file upload.' },
      };
    }
  } else if (uploads.file) {
    const fileCheck = validateLibraryFile(uploads.file);
    if (!fileCheck.ok) {
      return {
        ok: false,
        code: 'validation_failed',
        message: fileCheck.message,
        fields: { file: fileCheck.message },
      };
    }
    const path = `library/files/${randomUUID()}.${fileCheck.extension}`;
    pendingFile = { path, upload: { ...uploads.file, type: fileCheck.mimeType } };
    filePath = path;
    fileName = (uploads.file.name || `resource.${fileCheck.extension}`).slice(0, 140);
    fileSizeBytes = uploads.file.size;
    mimeType = fileCheck.mimeType;
  } else if (!options.existingHostedFile) {
    return {
      ok: false,
      code: 'validation_failed',
      message: 'Upload a PDF, DOCX, PPTX or XLSX file.',
      fields: { file: 'Upload a PDF, DOCX, PPTX or XLSX file.' },
    };
  }

  if (uploads.cover) {
    const coverCheck = validateCoverFile(uploads.cover);
    if (!coverCheck.ok) {
      return {
        ok: false,
        code: 'validation_failed',
        message: coverCheck.message,
        fields: { cover: coverCheck.message },
      };
    }
    const coverPath = `library/covers/${randomUUID()}.${coverCheck.extension}`;
    pendingCover = { path: coverPath, upload: { ...uploads.cover, type: coverCheck.mimeType } };
  }

  return {
    ok: true,
    value: {
      filePath,
      fileName,
      fileSizeBytes,
      mimeType,
      coverPath: pendingCover?.path ?? null,
      pendingFile,
      pendingCover,
    },
  };
}

async function cleanupUploads(
  storage: LibraryStorage,
  pending: { pendingFile?: { path: string }; pendingCover?: { path: string } },
): Promise<void> {
  if (pending.pendingFile) await storage.remove(pending.pendingFile.path);
  if (pending.pendingCover) await storage.remove(pending.pendingCover.path);
}

export async function createLibraryResource(
  actorId: string,
  body: unknown,
  uploads: { file?: UploadFileInput; cover?: UploadFileInput } = {},
  storage: LibraryStorage = supabaseLibraryStorage,
): Promise<LibraryResult<{ id: string }>> {
  const raw = (body ?? {}) as Record<string, unknown>;
  const metadata = validateMetadataFields(raw, { requireSlug: true });
  const checked = validateUploadMetadata(metadata, uploads);
  if (!checked.ok) return checked;
  if (!metadata.ok) return { ok: false, code: 'validation_failed' };

  const value = metadata.value;
  const prepared = checked.value;

  if (prepared.pendingFile) {
    const ok = await storage.upload(
      prepared.pendingFile.path,
      prepared.pendingFile.upload.bytes,
      prepared.pendingFile.upload.type,
    );
    if (!ok) {
      return { ok: false, code: 'unavailable', message: 'Uploads are not available right now.' };
    }
  }
  if (prepared.pendingCover) {
    const ok = await storage.upload(
      prepared.pendingCover.path,
      prepared.pendingCover.upload.bytes,
      prepared.pendingCover.upload.type,
    );
    if (!ok) {
      await cleanupUploads(storage, prepared);
      return { ok: false, code: 'unavailable', message: 'Uploads are not available right now.' };
    }
  }

  const record: CreateResourceRecord = {
    slug: value.slug,
    title: value.title,
    summary: value.summary,
    description: value.description,
    categoryId: value.categoryId,
    academyId: value.academyId,
    resourceType: value.resourceType,
    filePath: prepared.filePath,
    fileName: prepared.fileName,
    fileSizeBytes: prepared.fileSizeBytes,
    mimeType: prepared.mimeType,
    externalUrl: value.externalUrl,
    coverImagePath: prepared.coverPath,
    authorName: value.authorName,
    sourceName: value.sourceName,
    licenceName: value.licenceName,
    licenceUrl: value.licenceUrl,
    rightsBasis: value.rightsBasis,
    rightsNote: value.rightsNote,
    tags: value.tags,
  };

  try {
    const created = await postgresLibraryRepository.createResource(actorId, record);
    return { ok: true, value: created };
  } catch (error) {
    await cleanupUploads(storage, prepared);
    return fromError(error);
  }
}

function keep(raw: Record<string, unknown>, key: string, fallback: unknown): unknown {
  return Object.prototype.hasOwnProperty.call(raw, key) ? raw[key] : fallback;
}

export async function updateLibraryResource(
  actorId: string,
  id: string,
  body: unknown,
  uploads: { file?: UploadFileInput; cover?: UploadFileInput } = {},
  storage: LibraryStorage = supabaseLibraryStorage,
): Promise<LibraryResult<{ id: string }>> {
  const current = await postgresLibraryRepository.getAdminResource(actorId, id);
  if (!current) return { ok: false, code: 'not_found' };

  const raw = (body ?? {}) as Record<string, unknown>;
  const merged: Record<string, unknown> = {
    slug: current.slug,
    title: keep(raw, 'title', current.title),
    summary: keep(raw, 'summary', current.summary),
    description: keep(raw, 'description', current.description),
    categoryId: keep(raw, 'categoryId', current.categoryId),
    academyId: keep(raw, 'academyId', current.academyId),
    resourceType: keep(raw, 'resourceType', current.resourceType),
    externalUrl: keep(raw, 'externalUrl', current.externalUrl),
    licenceUrl: keep(raw, 'licenceUrl', current.licenceUrl),
    authorName: keep(raw, 'authorName', current.authorName),
    sourceName: keep(raw, 'sourceName', current.sourceName),
    licenceName: keep(raw, 'licenceName', current.licenceName),
    rightsBasis: keep(raw, 'rightsBasis', current.rightsBasis),
    rightsNote: keep(raw, 'rightsNote', current.rightsNote),
    tags: keep(
      raw,
      'tags',
      current.tags.map((tag) => tag.slug),
    ),
  };

  const metadata = validateMetadataFields(merged, { requireSlug: false });
  const checked = validateUploadMetadata(metadata, uploads, {
    existingHostedFile: current.resourceType !== 'external_link' && Boolean(current.filePath),
  });
  if (!checked.ok) return checked;
  if (!metadata.ok) return { ok: false, code: 'validation_failed' };

  const value = metadata.value;
  const prepared = checked.value;

  const useNewFile = Boolean(prepared.pendingFile);
  if (prepared.pendingFile) {
    const ok = await storage.upload(
      prepared.pendingFile.path,
      prepared.pendingFile.upload.bytes,
      prepared.pendingFile.upload.type,
    );
    if (!ok) return { ok: false, code: 'unavailable', message: 'Uploads are not available right now.' };
  }
  if (prepared.pendingCover) {
    const ok = await storage.upload(
      prepared.pendingCover.path,
      prepared.pendingCover.upload.bytes,
      prepared.pendingCover.upload.type,
    );
    if (!ok) {
      await cleanupUploads(storage, prepared);
      return { ok: false, code: 'unavailable', message: 'Uploads are not available right now.' };
    }
  }

  const record: UpdateResourceRecord = {
    title: value.title,
    summary: value.summary,
    description: value.description,
    categoryId: value.categoryId,
    academyId: value.academyId,
    resourceType: value.resourceType,
    filePath: useNewFile ? prepared.filePath : value.resourceType === 'external_link' ? null : current.filePath,
    fileName: useNewFile ? prepared.fileName : value.resourceType === 'external_link' ? null : current.fileName,
    fileSizeBytes: useNewFile
      ? prepared.fileSizeBytes
      : value.resourceType === 'external_link'
        ? null
        : current.fileSizeBytes,
    mimeType: useNewFile ? prepared.mimeType : value.resourceType === 'external_link' ? null : current.mimeType,
    externalUrl: value.externalUrl,
    coverImagePath: prepared.coverPath ?? current.coverImagePath,
    authorName: value.authorName,
    sourceName: value.sourceName,
    licenceName: value.licenceName,
    licenceUrl: value.licenceUrl,
    rightsBasis: value.rightsBasis,
    rightsNote: value.rightsNote,
    tags: value.tags,
    confirmRights: raw.confirmRights === true || raw.confirmRights === 'true' || raw.confirmRights === 'on',
  };

  try {
    const updated = await postgresLibraryRepository.updateResource(actorId, id, record);
    if (!updated) {
      await cleanupUploads(storage, prepared);
      return { ok: false, code: 'not_found' };
    }
    return { ok: true, value: updated };
  } catch (error) {
    await cleanupUploads(storage, prepared);
    return fromError(error);
  }
}

export async function setLibraryResourceStatus(
  actorId: string,
  id: string,
  body: unknown,
): Promise<LibraryResult<{ id: string; action: string }>> {
  const input = (body ?? {}) as Record<string, unknown>;
  const action = typeof input.action === 'string' ? input.action.trim().toLowerCase() : '';
  if (!['publish', 'archive', 'restore', 'takedown'].includes(action)) {
    return { ok: false, code: 'validation_failed', message: 'Choose publish, archive, restore or takedown.' };
  }
  const reason = typeof input.reason === 'string' ? input.reason.trim() : '';
  const confirmRights = input.confirmRights === true || input.confirmRights === 'true' || input.confirmRights === 'on';

  if (action === 'publish' && !confirmRights) {
    return {
      ok: false,
      code: 'validation_failed',
      message: 'Confirm the rights attestation before publishing.',
      fields: { confirmRights: 'Confirm the rights attestation before publishing.' },
    };
  }
  if ((action === 'archive' || action === 'takedown') && reason.length < 3) {
    return {
      ok: false,
      code: 'validation_failed',
      message: 'A reason of at least 3 characters is required.',
      fields: { reason: 'A reason of at least 3 characters is required.' },
    };
  }

  try {
    await postgresLibraryRepository.setResourceStatus(
      actorId,
      id,
      action as 'publish' | 'archive' | 'restore' | 'takedown',
      reason || null,
      action === 'publish' ? confirmRights : false,
    );
    return { ok: true, value: { id, action } };
  } catch (error) {
    return fromError(error);
  }
}

export async function setLibraryVisibility(
  actorId: string,
  body: unknown,
): Promise<LibraryResult<{ enabled: boolean }>> {
  const input = (body ?? {}) as Record<string, unknown>;
  if (typeof input.enabled !== 'boolean') {
    return { ok: false, code: 'validation_failed', message: 'enabled must be true or false.' };
  }
  try {
    await postgresLibraryRepository.setVisibility(actorId, input.enabled);
    return { ok: true, value: { enabled: input.enabled } };
  } catch (error) {
    return fromError(error);
  }
}
