import type { UploadFileInput } from '../domain/rules';

export type FormUploads = {
  file?: UploadFileInput;
  cover?: UploadFileInput;
};

async function toUpload(entry: FormDataEntryValue | null): Promise<UploadFileInput | undefined> {
  if (!entry || typeof entry === 'string') return undefined;
  if (entry.size < 1) return undefined;
  const bytes = new Uint8Array(await entry.arrayBuffer());
  return { name: entry.name, type: entry.type, size: entry.size, bytes };
}

/** Reads the library resource form once for both the admin server action and the API route. */
export async function readResourceForm(
  formData: FormData,
): Promise<{ body: Record<string, unknown>; uploads: FormUploads }> {
  const text = (name: string): string => String(formData.get(name) ?? '');
  const body: Record<string, unknown> = {
    slug: text('slug'),
    title: text('title'),
    summary: text('summary'),
    description: text('description'),
    categoryId: text('categoryId'),
    academyId: text('academyId'),
    resourceType: text('resourceType'),
    externalUrl: text('externalUrl'),
    authorName: text('authorName'),
    sourceName: text('sourceName'),
    licenceName: text('licenceName'),
    licenceUrl: text('licenceUrl'),
    rightsBasis: text('rightsBasis'),
    rightsNote: text('rightsNote'),
    tags: text('tags'),
  };

  if (formData.has('confirmRights')) {
    body.confirmRights = text('confirmRights') === 'true' || text('confirmRights') === 'on';
  }

  const uploads: FormUploads = {};
  const file = await toUpload(formData.get('file'));
  if (file) uploads.file = file;
  const cover = await toUpload(formData.get('cover'));
  if (cover) uploads.cover = cover;

  return { body, uploads };
}

/** Reads multipart or JSON bodies on the admin API routes. */
export async function readResourceRequest(
  request: Request,
): Promise<{ body: Record<string, unknown>; uploads: FormUploads } | null> {
  const contentType = request.headers.get('content-type') ?? '';
  if (contentType.includes('multipart/form-data')) {
    try {
      const formData = await request.formData();
      return readResourceForm(formData);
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
