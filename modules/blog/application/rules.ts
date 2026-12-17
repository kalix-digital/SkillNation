import type { BlogSection, BlogStatus, BlogTag } from '../domain/blog';
import type { BlogFields, UploadFileInput } from '../domain/blog-rules';

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const MAX_COVER_BYTES = 2 * 1024 * 1024;
export const COVER_TTL_SECONDS = 5 * 60;
export const MAX_SECTIONS = 40;
export const MAX_PARAGRAPHS = 12;
export const MAX_BULLETS = 12;
export const MAX_TAGS = 8;

const COVER_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const EXTENSION_TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

function text(value: unknown): string {
  if (Array.isArray(value)) return text(value[0]);
  return typeof value === 'string' ? value.trim() : '';
}

function optional(value: unknown): string | null {
  const result = text(value);
  return result === '' ? null : result;
}

export function parseTagList(value: unknown): string[] {
  const raw = Array.isArray(value) ? value.join(',') : text(value);
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw.split(',')) {
    const slug = part.trim().toLowerCase();
    if (slug === '' || seen.has(slug)) continue;
    seen.add(slug);
    result.push(slug);
  }
  return result;
}

export function validateCoverFile(file: UploadFileInput): { ok: true; mimeType: string; extension: string } | { ok: false; message: string } {
  const name = file.name.toLowerCase();
  const ext = name.includes('.') ? (name.split('.').pop() ?? '') : '';
  const type = file.type.toLowerCase().split(';')[0]?.trim() ?? '';
  const mimeType = COVER_TYPES[type] ? type : EXTENSION_TYPES[ext];
  if (!mimeType || !COVER_TYPES[mimeType]) {
    return { ok: false, message: 'Cover image must be JPEG, PNG or WebP.' };
  }
  if (file.size < 1 || file.size > MAX_COVER_BYTES) {
    return { ok: false, message: 'Cover image must be 2 MB or smaller.' };
  }
  return { ok: true, mimeType, extension: COVER_TYPES[mimeType]! };
}

/** Validates the structured body sent by the form or JSON API; mirrors content.check_blog_sections. */
export function validateSections(
  input: unknown,
): { ok: true; sections: BlogSection[] } | { ok: false; message: string } {
  if (!Array.isArray(input) || input.length < 1 || input.length > MAX_SECTIONS) {
    return { ok: false, message: 'Body must have 1–40 sections.' };
  }
  const sections: BlogSection[] = [];
  for (const item of input) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      return { ok: false, message: 'Each body section must be an object.' };
    }
    const raw = item as Record<string, unknown>;
    const heading = text(raw.heading);
    if (heading.length > 140) return { ok: false, message: 'Section heading must be at most 140 characters.' };
    if (/[<>]/.test(heading)) return { ok: false, message: 'Raw HTML is not accepted.' };

    const paragraphsRaw = Array.isArray(raw.paragraphs) ? raw.paragraphs : [];
    const bulletsRaw = Array.isArray(raw.bullets) ? raw.bullets : [];
    if (paragraphsRaw.length > MAX_PARAGRAPHS || bulletsRaw.length > MAX_BULLETS) {
      return { ok: false, message: 'Each section can carry at most 12 paragraphs and 12 bullets.' };
    }
    const paragraphs: string[] = [];
    for (const value of paragraphsRaw) {
      const paragraph = text(value);
      if (paragraph === '' || paragraph.length > 2000) {
        return { ok: false, message: 'Paragraphs must be 1–2,000 characters.' };
      }
      if (/[<>]/.test(paragraph)) return { ok: false, message: 'Raw HTML is not accepted.' };
      paragraphs.push(paragraph);
    }
    const bullets: string[] = [];
    for (const value of bulletsRaw) {
      const bullet = text(value);
      if (bullet === '' || bullet.length > 300) {
        return { ok: false, message: 'Bullets must be 1–300 characters.' };
      }
      if (/[<>]/.test(bullet)) return { ok: false, message: 'Raw HTML is not accepted.' };
      bullets.push(bullet);
    }
    if (paragraphs.length === 0 && bullets.length === 0) {
      return { ok: false, message: 'Each section needs at least one paragraph or bullet.' };
    }
    sections.push({
      ...(heading === '' ? {} : { heading }),
      ...(paragraphs.length === 0 ? {} : { paragraphs }),
      ...(bullets.length === 0 ? {} : { bullets }),
    });
  }
  return { ok: true, sections };
}

export function validateBlogFields(
  raw: Record<string, unknown>,
  options: { requireSlug: boolean },
): { ok: true; value: BlogFields } | { ok: false; message: string; field: string } {
  const slug = text(raw.slug).toLowerCase();
  if (options.requireSlug || slug !== '') {
    if (!SLUG_PATTERN.test(slug) || slug.length < 3 || slug.length > 100) {
      return { ok: false, field: 'slug', message: 'Slug must be 3–100 lowercase letters, numbers or single hyphens.' };
    }
  }
  const title = text(raw.title);
  if (title.length < 5 || title.length > 140) {
    return { ok: false, field: 'title', message: 'Title must be 5–140 characters.' };
  }
  if (/[<>]/.test(title)) return { ok: false, field: 'title', message: 'Raw HTML is not accepted.' };
  const excerpt = text(raw.excerpt);
  if (excerpt.length < 20 || excerpt.length > 320) {
    return { ok: false, field: 'excerpt', message: 'Excerpt must be 20–320 characters.' };
  }
  if (/[<>]/.test(excerpt)) return { ok: false, field: 'excerpt', message: 'Raw HTML is not accepted.' };

  const coverAlt = optional(raw.coverImageAlt);
  if (coverAlt !== null && (coverAlt.length > 300 || /[<>]/.test(coverAlt))) {
    return { ok: false, field: 'coverImageAlt', message: 'Cover alt text must be at most 300 characters and plain text.' };
  }
  const authorDisplayName = optional(raw.authorDisplayName);
  if (authorDisplayName !== null && (authorDisplayName.length < 2 || authorDisplayName.length > 80 || /[<>]/.test(authorDisplayName))) {
    return { ok: false, field: 'authorDisplayName', message: 'Author display name must be 2–80 plain-text characters.' };
  }
  const seoTitle = optional(raw.seoTitle);
  if (seoTitle !== null && (seoTitle.length > 160 || /[<>]/.test(seoTitle))) {
    return { ok: false, field: 'seoTitle', message: 'SEO title must be at most 160 characters and plain text.' };
  }
  const seoDescription = optional(raw.seoDescription);
  if (seoDescription !== null && (seoDescription.length > 160 || /[<>]/.test(seoDescription))) {
    return { ok: false, field: 'seoDescription', message: 'SEO description must be at most 160 characters and plain text.' };
  }
  const tags = Array.isArray(raw.tags) ? raw.tags.map((tag) => text(tag).toLowerCase()).filter(Boolean) : parseTagList(raw.tags);
  if (tags.length > MAX_TAGS) {
    return { ok: false, field: 'tags', message: 'Choose at most 8 tags.' };
  }
  const sections = validateSections(raw.bodySections);
  if (!sections.ok) return { ok: false, field: 'bodySections', message: sections.message };

  const categoryId = optional(raw.categoryId);
  const coverImagePath = optional(raw.coverImagePath);
  if (coverImagePath !== null && !/^(\/images\/[A-Za-z0-9._/-]+|blog\/covers\/[A-Za-z0-9._/-]+)$/.test(coverImagePath)) {
    return { ok: false, field: 'coverImagePath', message: 'Choose a valid cover image path.' };
  }

  return {
    ok: true,
    value: {
      slug,
      title,
      excerpt,
      categoryId,
      coverImagePath,
      coverImageAlt: coverAlt,
      authorDisplayName,
      seoTitle,
      seoDescription,
      bodySections: sections.sections,
      tags,
    },
  };
}

export function missingPublishFields(post: {
  categoryId?: string | null;
  coverImagePath: string | null;
  coverImageAlt: string | null;
  authorDisplayName: string | null;
  bodySections?: unknown[];
}): string[] {
  const missing: string[] = [];
  if (!post.coverImagePath) missing.push('cover image');
  if (!post.coverImageAlt) missing.push('cover alt text');
  if (!post.authorDisplayName) missing.push('author');
  if (!Array.isArray(post.bodySections) || post.bodySections.length === 0) missing.push('body sections');
  return missing;
}

export function blogStatusLabel(status: BlogStatus): string {
  if (status === 'published') return 'Published';
  if (status === 'archived') return 'Archived';
  return 'Draft';
}

export function readingMinutes(sections: BlogSection[]): number {
  const words = sections.reduce((total, section) => {
    const textParts = [...(section.paragraphs ?? []), ...(section.bullets ?? [])].join(' ');
    return total + textParts.split(/\s+/).filter(Boolean).length;
  }, 0);
  return Math.max(1, Math.round(words / 200));
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Fixed format ("Dec 10, 2026"), so the server and browser render the same text. */
export function formatBlogDate(value: string | null | undefined): string {
  if (!value) return '';
  const date = new Date(value.length <= 10 ? `${value}T00:00:00Z` : value);
  if (Number.isNaN(date.getTime())) return '';
  return `${MONTHS[date.getUTCMonth()]} ${date.getUTCDate()}, ${date.getUTCFullYear()}`;
}

export function tagNames(tags: BlogTag[]): string {
  return tags.map((tag) => tag.name).join(', ');
}
