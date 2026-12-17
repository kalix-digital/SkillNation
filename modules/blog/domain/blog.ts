/** Blog domain declarations (P14-6, SN-FS-CH-001, SN-DBD-001 §12.6). No runtime code here. */

export type BlogStatus = 'draft' | 'published' | 'archived';
export type BlogAction = 'publish' | 'schedule' | 'unpublish' | 'archive' | 'restore' | 'delete_draft';

/** Structured body section: headings, paragraphs and bullets only. No HTML is stored or rendered. */
export type BlogSection = {
  heading?: string;
  paragraphs?: string[];
  bullets?: string[];
};

export type BlogTag = { slug: string; name: string };

export type BlogCategory = { id: string; slug: string; name: string };

export type BlogSummary = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  coverImagePath: string | null;
  coverImageAlt: string | null;
  category: BlogCategory | null;
  tags: BlogTag[];
  authorDisplayName: string | null;
  publishedAt: string | null;
};

export type BlogPost = BlogSummary & {
  bodySections: BlogSection[];
  seoTitle: string | null;
  seoDescription: string | null;
};

export type AdminBlogPost = BlogPost & {
  status: BlogStatus;
  publishAt: string | null;
  version: number;
  createdBy: string | null;
  updatedBy: string | null;
  createdAt: string;
  updatedAt: string;
};

export type BlogVersion = {
  id: string;
  postId: string;
  version: number;
  title: string;
  excerpt: string;
  coverImagePath: string | null;
  coverImageAlt: string | null;
  categoryId: string | null;
  bodySections: BlogSection[];
  authorDisplayName: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  savedBy: string | null;
  savedAt: string;
  publishedAt: string | null;
};

export type BlogResult<T> =
  | { ok: true; value: T }
  | {
      ok: false;
      code: 'validation_failed' | 'not_found' | 'conflict' | 'invalid_state' | 'forbidden' | 'unavailable';
      message?: string;
      fields?: Record<string, string>;
    };
