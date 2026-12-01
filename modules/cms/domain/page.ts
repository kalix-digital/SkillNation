/**
 * Static page CMS (P10-6, SN-SPC-001 s5; SN-FR-150, SN-MOD-018, SN-MOD-001 s2).
 *
 * Declarations only. The stored model is the structured text the R1 records already carried —
 * no HTML ever enters the database (SN-SPC-001 D1) — and the rules that guard a body, its limits,
 * the draft/publish transition and the version history live in the `content` functions, so the
 * console and the endpoints cannot diverge from them.
 */

/** The six pages the application has a route for; a new page is a new route, not a new row. */
export type PageSlug = 'about' | 'contact' | 'help' | 'terms' | 'privacy' | 'refunds';

/** `draft` is invisible to the public; `published` is only due once `publishAt` has passed (D3). */
export type PageStatus = 'draft' | 'published';

/** One section of a page: a heading, its paragraphs and any bullets, in the order drawn. */
export type PageSection = {
  heading?: string;
  paragraphs?: string[];
  bullets?: string[];
};

export type PageFaqItem = {
  question: string;
  answer: string;
};

/** One FAQ group, rendered as a `<details>` set by the same component the pages use. */
export type PageFaqGroup = {
  group: string;
  items: PageFaqItem[];
};

/** The editable body, which is also what a version records (`page_versions`). */
export type PageBody = {
  title: string;
  description: string;
  intro: string | null;
  sections: PageSection[];
  faqs: PageFaqGroup[] | null;
};

/** A page as the console reads it — the body plus where it sits in its history. */
export type CmsPage = PageBody & {
  slug: PageSlug;
  status: PageStatus;
  version: number;
  publishAt: string;
  /** Written by the transition from `now()::date`, never by a client (D10). */
  lastUpdated: string;
  updatedBy: string | null;
  updatedAt: string;
};

/** A row of `/admin/pages`: enough to list a page without carrying its body. */
export type PageSummary = Pick<
  CmsPage,
  'slug' | 'title' | 'status' | 'version' | 'publishAt' | 'lastUpdated' | 'updatedBy' | 'updatedAt'
>;

/** One save, newest first in the versions panel. `savedBy` is null only on the seeded version 1 (D11). */
export type PageVersion = PageBody & {
  id: string;
  slug: PageSlug;
  version: number;
  lastUpdated: string;
  savedBy: string | null;
  savedAt: string;
  publishedAt: string | null;
};

/**
 * What a renderer draws: the body plus the date it promises. `StaticPage` takes this and nothing
 * else, so the public page and the console preview draw the same shape (SN-SPC-001 s5.7, G6).
 */
export type PageView = PageBody & { lastUpdated: string };

/** What `content.public_page` returns: a published, due page and nothing else. */
export type PublicPage = PageView & {
  slug: PageSlug;
  version: number;
};

export type CmsFailureCode =
  | 'validation_failed'
  | 'not_found'
  /** A transition the row's status does not admit (SN-SPC-001 s5.6). */
  | 'invalid_state'
  | 'forbidden'
  | 'unauthenticated';

export type CmsResult<T> =
  | { ok: true; value: T }
  | {
      ok: false;
      code: CmsFailureCode;
      message: string;
      /** The refused field, for the envelope's `fields` map (SN-API-001 s2.1). */
      field?: string;
    };
