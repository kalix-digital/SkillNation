import { randomUUID } from 'node:crypto';
import { postgresBlogRepository } from '../adapters/postgres-blog-repository';
import { supabaseBlogStorage } from '../adapters/supabase-blog-storage';
import type { AdminBlogPost, BlogResult, BlogVersion } from '../domain/blog';
import type { UploadFileInput } from '../domain/blog-rules';
import type { BlogStorage } from '../ports/blog-storage';
import { parseTagList, validateBlogFields, validateCoverFile } from './rules';

type ErrorWithCode = { code?: string; message?: string };

function fieldFromCode(error: unknown): { code?: string; message?: string } {
  const err = (error ?? {}) as ErrorWithCode;
  return { code: err.code, message: error instanceof Error ? error.message : '' };
}

function fromError<T>(error: unknown): BlogResult<T> {
  const { code, message } = fieldFromCode(error);
  if (code === 'P0002' || (message ?? '').includes('not_found')) return { ok: false, code: 'not_found' };
  if (code === '23505' || (message ?? '').includes('duplicate key')) {
    return { ok: false, code: 'conflict', message: 'A post with that slug already exists.' };
  }
  if (code === '42501') return { ok: false, code: 'forbidden', message: 'Staff access only.' };
  if (code === '55000') return { ok: false, code: 'invalid_state', message: message || 'That action is not allowed in this state.' };
  if (code === '22023') return { ok: false, code: 'validation_failed', message: message || 'Please correct the request.' };
  if (code === '23514' || code === '23503' || code === '23502' || code === '22P02') {
    return { ok: false, code: 'validation_failed', message: message || 'Please correct the post details.' };
  }
  throw error;
}

export async function listAdminBlogPosts(actorId: string): Promise<AdminBlogPost[]> {
  return postgresBlogRepository.listAdminPosts(actorId);
}

export async function getAdminBlogPost(actorId: string, id: string): Promise<AdminBlogPost | null> {
  return postgresBlogRepository.getAdminPost(actorId, id);
}

export async function listBlogVersions(actorId: string, id: string): Promise<BlogVersion[]> {
  return postgresBlogRepository.listVersions(actorId, id);
}

function normalizeInput(body: Record<string, unknown>): Record<string, unknown> {
  const selection = typeof body.tags === 'string' ? parseTagList(body.tags) : body.tags;
  if (Array.isArray(selection)) {
    return { ...body, tags: selection.map((tag) => String(tag).trim().toLowerCase()).filter(Boolean) };
  }
  return { ...body, tags: selection };
}

async function storeCover(
  storage: BlogStorage,
  file: UploadFileInput,
): Promise<BlogResult<string>> {
  const checked = validateCoverFile(file);
  if (!checked.ok) {
    return { ok: false, code: 'validation_failed', fields: { coverImage: checked.message }, message: checked.message };
  }
  const path = `blog/covers/${randomUUID()}.${checked.extension}`;
  const uploaded = await storage.upload(path, file.bytes, checked.mimeType);
  if (!uploaded) {
    return { ok: false, code: 'unavailable', message: 'The cover image could not be uploaded. Please try again.' };
  }
  return { ok: true, value: path };
}

export async function createBlogPost(
  actorId: string,
  body: unknown,
  uploads: { cover?: UploadFileInput } = {},
  storage: BlogStorage = supabaseBlogStorage,
): Promise<BlogResult<{ id: string }>> {
  const raw = normalizeInput((body ?? {}) as Record<string, unknown>);
  const validated = validateBlogFields(raw, { requireSlug: true });
  if (!validated.ok) {
    return { ok: false, code: 'validation_failed', message: validated.message, fields: { [validated.field]: validated.message } };
  }
  if (uploads.cover) {
    const stored = await storeCover(storage, uploads.cover);
    if (!stored.ok) return stored;
    validated.value.coverImagePath = stored.value;
  }

  try {
    const value = await postgresBlogRepository.createPost(actorId, validated.value);
    return { ok: true, value };
  } catch (error) {
    const mapped = fromError<{ id: string }>(error);
    if (uploads.cover && validated.value.coverImagePath && mapped.ok === false) {
      await storage.remove(validated.value.coverImagePath);
    }
    return mapped;
  }
}

export async function updateBlogPost(
  actorId: string,
  id: string,
  body: unknown,
  uploads: { cover?: UploadFileInput } = {},
  storage: BlogStorage = supabaseBlogStorage,
): Promise<BlogResult<{ id: string }>> {
  const current = await postgresBlogRepository.getAdminPost(actorId, id);
  if (!current) return { ok: false, code: 'not_found' };

  const rawInput = normalizeInput((body ?? {}) as Record<string, unknown>);
  const raw: Record<string, unknown> = {
    slug: rawInput.slug === undefined ? current.slug : rawInput.slug,
    title: rawInput.title === undefined ? current.title : rawInput.title,
    excerpt: rawInput.excerpt === undefined ? current.excerpt : rawInput.excerpt,
    categoryId: rawInput.categoryId === undefined ? current.category?.id ?? '' : rawInput.categoryId,
    coverImagePath:
      rawInput.coverImagePath === undefined ? current.coverImagePath ?? '' : rawInput.coverImagePath,
    coverImageAlt:
      rawInput.coverImageAlt === undefined ? current.coverImageAlt ?? '' : rawInput.coverImageAlt,
    authorDisplayName:
      rawInput.authorDisplayName === undefined ? current.authorDisplayName ?? '' : rawInput.authorDisplayName,
    seoTitle: rawInput.seoTitle === undefined ? current.seoTitle ?? '' : rawInput.seoTitle,
    seoDescription:
      rawInput.seoDescription === undefined ? current.seoDescription ?? '' : rawInput.seoDescription,
    tags: rawInput.tags === undefined ? current.tags.map((tag) => tag.slug) : rawInput.tags,
    bodySections: rawInput.bodySections === undefined ? current.bodySections : rawInput.bodySections,
  };

  const validated = validateBlogFields(raw, { requireSlug: true });
  if (!validated.ok) {
    return { ok: false, code: 'validation_failed', message: validated.message, fields: { [validated.field]: validated.message } };
  }
  if (current.publishedAt && validated.value.slug !== current.slug) {
    return { ok: false, code: 'invalid_state', message: 'The slug cannot change after the first publish.' };
  }
  if (rawInput.coverImagePath === '' && !uploads.cover) {
    validated.value.coverImagePath = null;
  }

  let newCoverPath: string | null = null;
  if (uploads.cover) {
    const stored = await storeCover(storage, uploads.cover);
    if (!stored.ok) return stored;
    newCoverPath = stored.value;
    validated.value.coverImagePath = stored.value;
  }

  try {
    await postgresBlogRepository.updatePost(actorId, id, validated.value);
  } catch (error) {
    if (newCoverPath) await storage.remove(newCoverPath);
    return fromError<{ id: string }>(error);
  }

  const oldCover = current.coverImagePath;
  if (oldCover && oldCover.startsWith('blog/covers/') && oldCover !== validated.value.coverImagePath) {
    await storage.remove(oldCover);
  }
  return { ok: true, value: { id } };
}

export async function setBlogPostStatus(
  actorId: string,
  id: string,
  body: unknown,
): Promise<BlogResult<{ id: string }>> {
  const input = (body ?? {}) as Record<string, unknown>;
  const action = typeof input.action === 'string' ? input.action.trim() : '';
  const allowed = ['publish', 'schedule', 'unpublish', 'archive', 'restore', 'delete_draft'];
  if (!allowed.includes(action)) {
    return { ok: false, code: 'validation_failed', message: 'Choose a valid action.' };
  }
  let publishAt: string | null = null;
  if (action === 'schedule') {
    const raw = typeof input.publishAt === 'string' ? input.publishAt.trim() : '';
    const date = new Date(raw);
    if (raw === '' || Number.isNaN(date.getTime())) {
      return { ok: false, code: 'validation_failed', message: 'Choose a valid date and time to schedule.' };
    }
    if (date.getTime() <= Date.now()) {
      return { ok: false, code: 'validation_failed', message: 'A scheduled time must be in the future.' };
    }
    publishAt = date.toISOString();
  }
  if (action === 'publish' && typeof input.publishAt === 'string' && input.publishAt.trim() !== '') {
    const date = new Date(input.publishAt);
    if (Number.isNaN(date.getTime())) {
      return { ok: false, code: 'validation_failed', message: 'Choose a valid publication date.' };
    }
    publishAt = date.toISOString();
  }

  try {
    await postgresBlogRepository.setStatus(actorId, id, action, publishAt);
    return { ok: true, value: { id } };
  } catch (error) {
    return fromError(error);
  }
}

export async function rollbackBlogPost(
  actorId: string,
  id: string,
  body: unknown,
): Promise<BlogResult<{ id: string }>> {
  const input = (body ?? {}) as Record<string, unknown>;
  const version = Number(input.version);
  if (!Number.isInteger(version) || version < 1) {
    return { ok: false, code: 'validation_failed', message: 'Choose a version to restore.' };
  }
  try {
    await postgresBlogRepository.rollback(actorId, id, version);
    return { ok: true, value: { id } };
  } catch (error) {
    return fromError(error);
  }
}
