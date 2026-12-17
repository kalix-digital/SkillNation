import type { UploadFileInput } from '../domain/blog-rules';

const MAX_SECTION_SLOTS = 40;

export type BlogFormUploads = { cover?: UploadFileInput };

async function toUpload(entry: FormDataEntryValue | null): Promise<UploadFileInput | undefined> {
  if (!entry || typeof entry === 'string' || entry.size < 1) return undefined;
  const bytes = new Uint8Array(await entry.arrayBuffer());
  return { name: entry.name, type: entry.type, size: entry.size, bytes };
}

function lines(value: FormDataEntryValue | null): string[] {
  return String(value ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

export async function readBlogForm(
  formData: FormData,
): Promise<{ body: Record<string, unknown>; uploads: BlogFormUploads }> {
  const text = (name: string): string => String(formData.get(name) ?? '');
  const sections: unknown[] = [];
  for (let slot = 0; slot < MAX_SECTION_SLOTS; slot += 1) {
    const heading = text(`section-${slot}-heading`).trim();
    const paragraphs = lines(formData.get(`section-${slot}-paragraphs`));
    const bullets = lines(formData.get(`section-${slot}-bullets`));
    if (heading === '' && paragraphs.length === 0 && bullets.length === 0) continue;
    sections.push({
      ...(heading === '' ? {} : { heading }),
      ...(paragraphs.length === 0 ? {} : { paragraphs }),
      ...(bullets.length === 0 ? {} : { bullets }),
    });
  }

  const body: Record<string, unknown> = {
    slug: text('slug'),
    title: text('title'),
    excerpt: text('excerpt'),
    categoryId: text('categoryId'),
    coverImagePath: text('coverImagePath'),
    coverImageAlt: text('coverImageAlt'),
    authorDisplayName: text('authorDisplayName'),
    seoTitle: text('seoTitle'),
    seoDescription: text('seoDescription'),
    tags: formData.getAll('tags').map((value) => String(value)).join(','),
    bodySections: sections,
  };

  const uploads: BlogFormUploads = {};
  const cover = await toUpload(formData.get('cover'));
  if (cover) uploads.cover = cover;
  return { body, uploads };
}

export async function readBlogRequest(
  request: Request,
): Promise<{ body: Record<string, unknown>; uploads: BlogFormUploads } | null> {
  const contentType = request.headers.get('content-type') ?? '';
  if (contentType.includes('multipart/form-data')) {
    try {
      return readBlogForm(await request.formData());
    } catch {
      return null;
    }
  }
  try {
    const body = (await request.json()) as unknown;
    if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
    return { body: body as Record<string, unknown>, uploads: {} };
  } catch {
    return null;
  }
}
