import type { BookmarkItem, BookmarkKind, ToggleBookmarkResult } from '../domain/bookmark';

export interface BookmarkRepository {
  listForAccount(accountId: string): Promise<BookmarkItem[]>;
  has(accountId: string, kind: BookmarkKind, targetId: string): Promise<boolean>;
  toggle(accountId: string, kind: BookmarkKind, targetId: string): Promise<ToggleBookmarkResult>;
}
