import { publicBlogSlugExists } from '@/modules/blog';
import { postgresBookmarkRepository } from '../adapters/postgres-bookmark-repository';
import type { BookmarkItem, BookmarkKind, ToggleBookmarkResult } from '../domain/bookmark';

const KINDS: BookmarkKind[] = ['course', 'instructor', 'article'];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Every bookmark the account owns, newest first, with each target resolved for display. */
export async function listMyBookmarks(accountId: string): Promise<BookmarkItem[]> {
  return postgresBookmarkRepository.listForAccount(accountId);
}

export async function hasBookmark(accountId: string, kind: string, targetId: string): Promise<boolean> {
  const valid = KINDS.find((value) => value === kind);
  if (!valid || !targetId) return false;
  return postgresBookmarkRepository.has(accountId, valid, targetId);
}

/** Adds the bookmark when it is absent and removes it when it is present. */
export async function toggleMyBookmark(
  accountId: string,
  kindInput: unknown,
  targetInput: unknown,
): Promise<ToggleBookmarkResult> {
  const kind = typeof kindInput === 'string' ? KINDS.find((value) => value === kindInput) : undefined;
  if (!kind) {
    return { ok: false, code: 'validation_failed', message: 'Choose a course, an instructor or an article.' };
  }
  const targetId = typeof targetInput === 'string' ? targetInput.trim() : '';
  if (!targetId || targetId.length > 200) {
    return { ok: false, code: 'validation_failed', message: 'Choose something to bookmark.' };
  }
  if (kind === 'course' && !UUID.test(targetId)) {
    return { ok: false, code: 'not_found', message: 'That course does not exist.' };
  }
  if (kind === 'article' && !(await publicBlogSlugExists(targetId))) {
    return { ok: false, code: 'not_found', message: 'That article does not exist.' };
  }
  return postgresBookmarkRepository.toggle(accountId, kind, targetId);
}
