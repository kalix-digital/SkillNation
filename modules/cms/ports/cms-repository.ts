import type { CmsPage, PageBody, PageSlug, PageVersion, PublicPage } from '../domain/page';

/**
 * Persistence port for the static page CMS (SN-SDD-001 s4). Every write goes through a guarded
 * `content` function that takes its actor from `auth.uid()`, so a refusal is a named case here
 * rather than an empty result the caller could mistake for a save (SN-SPC-001 s5.3, S4–S6).
 */
export type CmsRefusal =
  /** The function refused the body and named the field in its DETAIL (s5.4, S9). */
  | { code: 'validation_failed'; field: string }
  | { code: 'not_found' }
  /** `invalid_state`: the slug is outside the six, or the transition does not admit the row. */
  | { code: 'invalid_state' }
  | { code: 'forbidden' }
  | { code: 'unauthenticated' };

export type CmsReply<T> = { ok: true; value: T } | ({ ok: false } & CmsRefusal);

export interface CmsRepository {
  /** SN-API-115: the six pages with their status, current version and last-updated date. */
  listPages(actorId: string): Promise<CmsReply<CmsPage[]>>;
  /** SN-API-116's read: the page as stored, draft body included. */
  getPage(actorId: string, slug: PageSlug): Promise<CmsReply<CmsPage>>;
  /** One save = one new version; `publish` also makes it live and moves `last_updated` (s5.3). */
  savePage(
    actorId: string,
    slug: PageSlug,
    body: PageBody,
    publish: boolean,
  ): Promise<CmsReply<CmsPage>>;
  /** Moves a draft to published, or reschedules one; `null` publishes now (D3). */
  publishPage(actorId: string, slug: PageSlug, publishAt: string | null): Promise<CmsReply<CmsPage>>;
  /** Republishing an old version as a new one (D4). */
  revertPage(actorId: string, slug: PageSlug, version: number): Promise<CmsReply<CmsPage>>;
  pageHistory(actorId: string, slug: PageSlug): Promise<CmsReply<PageVersion[]>>;
  /** The only grant `anon` holds; `null` for a draft, a future schedule and an unknown slug (S1–S3). */
  publicPage(slug: string): Promise<PublicPage | null>;
}
