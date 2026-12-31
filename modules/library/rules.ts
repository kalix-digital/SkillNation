import type { ResourceType, RightsBasis } from './domain/library';

export const MAX_FILE_BYTES = 25 * 1024 * 1024;
export const MAX_COVER_BYTES = 2 * 1024 * 1024;
export const MAX_DESCRIPTION_CHARS = 10_000;
export const DOWNLOAD_TTL_SECONDS = 300;

export const RESOURCE_TYPES: ResourceType[] = ['pdf', 'document', 'worksheet', 'guide', 'external_link'];
export const RIGHTS_BASES: RightsBasis[] = [
  'platform_authored',
  'licensed',
  'public_domain',
  'permission_granted',
];

const MIME_EXTENSIONS: Record<string, string> = {
  'application/pdf': 'pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
};

const COVER_MIME_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type UploadFileInput = {
  name: string;
  type: string;
  size: number;
  bytes: Uint8Array;
};

export type MetadataFields = {
  slug: string;
  title: string;
  summary: string;
  description: string;
  categoryId: string;
  academyId: string | null;
  resourceType: ResourceType;
  externalUrl: string | null;
  licenceUrl: string | null;
  authorName: string;
  sourceName: string;
  licenceName: string;
  rightsBasis: RightsBasis;
  rightsNote: string | null;
  tags: string[];
};

function trimmed(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function optional(value: unknown): string | null {
  const text = trimmed(value);
  return text === '' ? null : text;
}

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID.test(value);
}

export function isHttpsUrl(value: string): boolean {
  return /^https:\/\/[^\s]+$/i.test(value) && value.length <= 2000;
}

export function parseTagList(value: unknown): string[] {
  const raw = Array.isArray(value)
    ? value
    : typeof value === 'string'
      ? value.split(',')
      : [];
  const seen = new Set<string>();
  const tags: string[] = [];
  for (const item of raw) {
    const slug = trimmed(item).toLowerCase();
    if (slug === '' || seen.has(slug)) continue;
    seen.add(slug);
    tags.push(slug);
  }
  return tags;
}

export function validateMetadataFields(
  raw: Record<string, unknown>,
  options: { requireSlug: boolean },
): { ok: true; value: MetadataFields } | { ok: false; fields: Record<string, string> } {
  const fields: Record<string, string> = {};
  const slug = trimmed(raw.slug).toLowerCase();
  const title = trimmed(raw.title);
  const summary = trimmed(raw.summary);
  const description = typeof raw.description === 'string' ? raw.description : '';
  const categoryId = trimmed(raw.categoryId);
  const academyId = optional(raw.academyId);
  const resourceType = trimmed(raw.resourceType).toLowerCase() as ResourceType;
  const externalUrl = optional(raw.externalUrl);
  const licenceUrl = optional(raw.licenceUrl);
  const authorName = trimmed(raw.authorName);
  const sourceName = trimmed(raw.sourceName);
  const licenceName = trimmed(raw.licenceName);
  const rightsBasis = trimmed(raw.rightsBasis).toLowerCase() as RightsBasis;
  const rightsNote = optional(raw.rightsNote);
  const tags = parseTagList(raw.tags ?? raw.tagSlugs);

  if (options.requireSlug) {
    if (!SLUG.test(slug) || slug.length < 3 || slug.length > 100) {
      fields.slug = 'Slug must be 3–100 lowercase letters, numbers or single hyphens.';
    }
  }
  if (title.length < 5 || title.length > 140) {
    fields.title = 'Title must be 5–140 characters.';
  }
  if (summary.length < 20 || summary.length > 320) {
    fields.summary = 'Summary must be 20–320 characters.';
  }
  if (description.length > MAX_DESCRIPTION_CHARS) {
    fields.description = 'Description must be at most 10,000 characters.';
  }
  if (!UUID.test(categoryId)) {
    fields.categoryId = 'Choose a category.';
  }
  if (academyId !== null && !UUID.test(academyId)) {
    fields.academyId = 'Choose a valid academy.';
  }
  if (!RESOURCE_TYPES.includes(resourceType)) {
    fields.resourceType = 'Choose a valid resource type.';
  }
  if (resourceType === 'external_link') {
    if (externalUrl === null || !isHttpsUrl(externalUrl)) {
      fields.externalUrl = 'External link must start with https:// and contain no spaces.';
    }
  }
  if (authorName.length < 2 || authorName.length > 120) {
    fields.authorName = 'Author must be 2–120 characters.';
  }
  if (sourceName.length < 2 || sourceName.length > 160) {
    fields.sourceName = 'Source must be 2–160 characters.';
  }
  if (licenceName.length < 2 || licenceName.length > 80) {
    fields.licenceName = 'Licence name must be 2–80 characters.';
  }
  if (licenceUrl !== null && !isHttpsUrl(licenceUrl)) {
    fields.licenceUrl = 'Licence URL must be an https link.';
  }
  if (!RIGHTS_BASES.includes(rightsBasis)) {
    fields.rightsBasis = 'Choose a valid rights basis.';
  }
  if (rightsNote !== null && rightsNote.length > 2000) {
    fields.rightsNote = 'Rights note must be at most 2,000 characters.';
  }
  for (const tag of tags) {
    if (!SLUG.test(tag) || tag.length > 60) {
      fields.tags = 'Tags must be lowercase words joined by hyphens.';
      break;
    }
  }

  if (Object.keys(fields).length > 0) return { ok: false, fields };

  return {
    ok: true,
    value: {
      slug,
      title,
      summary,
      description,
      categoryId,
      academyId,
      resourceType,
      externalUrl: resourceType === 'external_link' ? externalUrl : null,
      licenceUrl,
      authorName,
      sourceName,
      licenceName,
      rightsBasis,
      rightsNote,
      tags,
    },
  };
}

export function validateLibraryFile(
  file: { name?: string; type?: string; size?: number },
): { ok: true; mimeType: string; extension: string } | { ok: false; message: string } {
  const mimeType = (file.type ?? '').split(';')[0]?.trim().toLowerCase() ?? '';
  const extension = MIME_EXTENSIONS[mimeType];
  if (!extension) {
    return { ok: false, message: 'Files must be PDF, DOCX, PPTX or XLSX.' };
  }
  if (typeof file.size !== 'number' || file.size < 1) {
    return { ok: false, message: 'The file is empty.' };
  }
  if (file.size > MAX_FILE_BYTES) {
    return { ok: false, message: 'Files are limited to 25 MB.' };
  }
  const name = (file.name ?? '').toLowerCase();
  if (name !== '' && !name.endsWith(`.${extension}`)) {
    return { ok: false, message: 'The file extension does not match its type.' };
  }
  return { ok: true, mimeType, extension };
}

export function validateCoverFile(
  file: { name?: string; type?: string; size?: number },
): { ok: true; mimeType: string; extension: string } | { ok: false; message: string } {
  const mimeType = (file.type ?? '').split(';')[0]?.trim().toLowerCase() ?? '';
  const extension = COVER_MIME_EXTENSIONS[mimeType];
  if (!extension) {
    return { ok: false, message: 'Cover images must be JPEG, PNG or WebP.' };
  }
  if (typeof file.size !== 'number' || file.size < 1) {
    return { ok: false, message: 'The cover image is empty.' };
  }
  if (file.size > MAX_COVER_BYTES) {
    return { ok: false, message: 'Cover images are limited to 2 MB.' };
  }
  const name = (file.name ?? '').toLowerCase();
  if (name !== '' && !name.endsWith(`.${extension}`) && !(extension === 'jpg' && name.endsWith('.jpeg'))) {
    return { ok: false, message: 'The cover image extension does not match its type.' };
  }
  return { ok: true, mimeType, extension };
}

export function missingPublishFields(resource: {
  authorName: string;
  sourceName: string;
  licenceName: string;
  rightsBasis: RightsBasis;
  rightsNote: string | null;
  rightsConfirmedAt: Date | string | null;
}): string[] {
  const missing: string[] = [];
  if (resource.authorName.trim().length < 2) missing.push('author');
  if (resource.sourceName.trim().length < 2) missing.push('source');
  if (resource.licenceName.trim().length < 2) missing.push('licence');
  if (!RIGHTS_BASES.includes(resource.rightsBasis)) missing.push('rights basis');
  if (
    (resource.rightsBasis === 'licensed' || resource.rightsBasis === 'permission_granted') &&
    (!resource.rightsNote || resource.rightsNote.trim() === '')
  ) {
    missing.push('rights note');
  }
  if (!resource.rightsConfirmedAt) missing.push('rights confirmation');
  return missing;
}

export function resourceTypeLabel(type: string): string {
  switch (type) {
    case 'pdf':
      return 'PDF';
    case 'document':
      return 'Document';
    case 'worksheet':
      return 'Worksheet';
    case 'guide':
      return 'Guide';
    case 'external_link':
      return 'External link';
    default:
      return type;
  }
}

export function rightsBasisLabel(basis: string): string {
  switch (basis) {
    case 'platform_authored':
      return 'ednori authored';
    case 'licensed':
      return 'Licensed';
    case 'public_domain':
      return 'Public domain';
    case 'permission_granted':
      return 'Permission granted';
    default:
      return basis;
  }
}

export function resourceStatusLabel(status: string): string {
  switch (status) {
    case 'draft':
      return 'Draft';
    case 'published':
      return 'Published';
    case 'archived':
      return 'Archived';
    default:
      return status;
  }
}

export function formatFileSize(bytes: number | null): string | null {
  if (bytes === null || !Number.isFinite(bytes) || bytes < 1) return null;
  if (bytes >= 1024 * 1024) {
    const mb = bytes / (1024 * 1024);
    return `${Number.isInteger(mb) ? mb : mb.toFixed(1)} MB`;
  }
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} bytes`;
}
