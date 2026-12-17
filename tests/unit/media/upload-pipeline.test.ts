import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MediaAsset } from '@/modules/media/domain/media';

vi.mock('@/modules/media/adapters/postgres-media-repository', () => ({
  postgresMediaRepository: {
    requestAsset: vi.fn(),
    asset: vi.fn(),
    confirmAsset: vi.fn(),
    readyPath: vi.fn(),
  },
}));

vi.mock('@/modules/media/adapters/supabase-storage', () => ({
  supabaseMediaStorage: {
    uploadUrl: vi.fn(),
    stat: vi.fn(),
    downloadUrl: vi.fn(),
  },
}));

const { postgresMediaRepository: repo } = await import('@/modules/media/adapters/postgres-media-repository');
const { supabaseMediaStorage: storage } = await import('@/modules/media/adapters/supabase-storage');
const { confirmMediaAsset, createUploadIntent, signedDownload } = await import(
  '@/modules/media/application/media'
);

const ACTOR = '11111111-1111-1111-1111-111111111111';
const ASSET = '66666666-6666-6666-6666-666666666666';
const PATH = `${ACTOR}/${ASSET}.png`;

const requestAsset = vi.mocked(repo.requestAsset);
const asset = vi.mocked(repo.asset);
const confirmAsset = vi.mocked(repo.confirmAsset);
const uploadUrl = vi.mocked(storage.uploadUrl);
const stat = vi.mocked(storage.stat);
const downloadUrl = vi.mocked(storage.downloadUrl);

const assetRow: MediaAsset = {
  id: ASSET,
  kind: 'image',
  status: 'pending',
  path: PATH,
  contentType: 'image/png',
  declaredSizeBytes: 1024,
  confirmedSizeBytes: null,
  rejectionReason: null,
};

const imageBody = { kind: 'image', name: 'diagram.png', contentType: 'image/png', sizeBytes: 1024 };

describe('upload intent (SN-API-050, SN-FS-CM-F05/F06)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requestAsset.mockResolvedValue(assetRow);
    uploadUrl.mockResolvedValue({ url: 'https://storage.test/sign/abc', expiresAt: '2026-11-24T12:00:00.000Z' });
  });

  it('reserves an asset and returns the signed upload URL', async () => {
    const result = await createUploadIntent(ACTOR, imageBody);

    expect(result).toEqual({
      ok: true,
      value: {
        assetId: ASSET,
        path: PATH,
        uploadUrl: 'https://storage.test/sign/abc',
        expiresAt: '2026-11-24T12:00:00.000Z',
      },
    });
    expect(requestAsset).toHaveBeenCalledWith(ACTOR, {
      kind: 'image',
      name: 'diagram.png',
      contentType: 'image/png',
      sizeBytes: 1024,
    });
    expect(uploadUrl).toHaveBeenCalledWith(PATH);
  });

  it('accepts a PDF resource at the storage plan\'s 50 MB ceiling', async () => {
    requestAsset.mockResolvedValue({ ...assetRow, kind: 'resource', path: `${ACTOR}/${ASSET}.pdf` });

    const result = await createUploadIntent(ACTOR, {
      kind: 'resource',
      name: 'workbook.pdf',
      contentType: 'application/pdf',
      sizeBytes: 50 * 1024 * 1024,
    });

    expect(result.ok).toBe(true);
  });

  it.each([
    ['guide.doc', 'application/msword'],
    ['brief.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
    ['deck.ppt', 'application/vnd.ms-powerpoint'],
    ['slides.pptx', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'],
    ['sheet.xls', 'application/vnd.ms-excel'],
    ['book.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
    ['bundle.zip', 'application/zip'],
  ])('accepts the allowed lesson resource type %s', async (name, contentType) => {
    requestAsset.mockResolvedValue({ ...assetRow, kind: 'resource', path: `${ACTOR}/${ASSET}.bin` });
    const result = await createUploadIntent(ACTOR, {
      kind: 'resource',
      name,
      contentType,
      sizeBytes: 1024,
    });
    expect(result.ok).toBe(true);
  });

  it.each(['text/plain', 'text/csv', 'application/x-rar-compressed', 'image/svg+xml', 'application/figma'])('refuses an unlisted resource type %s', async (contentType) => {
    const result = await createUploadIntent(ACTOR, {
      kind: 'resource',
      name: 'notes.txt',
      contentType,
      sizeBytes: 1024,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toBe('That file type cannot be shared as a resource.');
    expect(requestAsset).not.toHaveBeenCalled();
  });

  it.each([
    [{ ...imageBody, kind: 'video' }, 'Choose an image, a resource or an audio file.'],
    [{ ...imageBody, name: '' }, 'File name must be 1–120 characters.'],
    [{ ...imageBody, name: 'a'.repeat(121) }, 'File name must be 1–120 characters.'],
    [{ ...imageBody, name: '../escape.png' }, 'Use the plain file name, without a path.'],
    [{ ...imageBody, contentType: 'image/gif' }, 'Images must be JPEG, PNG or WebP.'],
    [{ ...imageBody, sizeBytes: 6 * 1024 * 1024 }, 'Images are limited to 5 MB.'],
    [{ ...imageBody, sizeBytes: 0 }, 'The file size could not be read.'],
    [{ ...imageBody, sizeBytes: 1.5 }, 'The file size could not be read.'],
    [
      { kind: 'resource', name: 'page.html', contentType: 'text/html', sizeBytes: 1024 },
      'That file type cannot be shared as a resource.',
    ],
    [
      { kind: 'resource', name: 'huge.zip', contentType: 'application/zip', sizeBytes: 50 * 1024 * 1024 + 1 },
      'Resources are limited to 50 MB.',
    ],
    [
      { kind: 'resource', name: 'huge.zip', contentType: 'application/zip', sizeBytes: 201 * 1024 * 1024 },
      'Resources are limited to 50 MB.',
    ],
        [{ ...imageBody, contentType: 'png' }, 'The file type could not be read.'],
    [
      { kind: 'audio', name: 'lesson.html', contentType: 'text/html', sizeBytes: 1024 },
      'Audio files must be MP3, M4A, AAC, Ogg or WAV.',
    ],
    [
      { kind: 'audio', name: 'huge.mp3', contentType: 'audio/mpeg', sizeBytes: 50 * 1024 * 1024 + 1 },
      'Audio files are limited to 50 MB.',
    ],
  ])('refuses %j before any write', async (body, message) => {
    const result = await createUploadIntent(ACTOR, body);

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toBe(message);
    expect(requestAsset).not.toHaveBeenCalled();
    expect(uploadUrl).not.toHaveBeenCalled();
  });

  it('accepts an MP3 audio file at the storage plan\'s 50 MB ceiling', async () => {
    requestAsset.mockResolvedValue({
      ...assetRow,
      kind: 'audio',
      path: `${ACTOR}/${ASSET}.mp3`,
      contentType: 'audio/mpeg',
    });

    const result = await createUploadIntent(ACTOR, {
      kind: 'audio',
      name: 'lesson.mp3',
      contentType: 'audio/mpeg',
      sizeBytes: 50 * 1024 * 1024,
    });

    expect(result.ok).toBe(true);
  });

  it('reports storage as unavailable instead of a broken upload URL', async () => {
    uploadUrl.mockResolvedValue(null);

    const result = await createUploadIntent(ACTOR, imageBody);

    expect(result).toEqual({
      ok: false,
      code: 'unavailable',
      message: 'Uploads are not available right now.',
    });
  });
});

describe('confirmation at attach (SN-UPL-001 §4.3)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns the stored path of an already-ready asset without touching storage', async () => {
    asset.mockResolvedValue({ ...assetRow, status: 'ready' });

    const result = await confirmMediaAsset(ACTOR, ASSET, 'image');

    expect(result).toEqual({ ok: true, value: { path: PATH, sizeBytes: 1024 } });
    expect(stat).not.toHaveBeenCalled();
    expect(confirmAsset).not.toHaveBeenCalled();
  });

  it('stats a pending object and records the confirmed size and type', async () => {
    asset.mockResolvedValue(assetRow);
    stat.mockResolvedValue({ sizeBytes: 2048, contentType: 'image/png' });
    confirmAsset.mockResolvedValue({ status: 'ready', path: PATH, sizeBytes: 2048 });

    const result = await confirmMediaAsset(ACTOR, ASSET, 'image');

    expect(result).toEqual({ ok: true, value: { path: PATH, sizeBytes: 2048 } });
    expect(stat).toHaveBeenCalledWith(PATH);
    expect(confirmAsset).toHaveBeenCalledWith(ACTOR, ASSET, 2048, 'image/png');
  });

  it('marks an object that never arrived as rejected', async () => {
    asset.mockResolvedValue(assetRow);
    stat.mockResolvedValue(null);
    confirmAsset.mockResolvedValue({ status: 'rejected', reason: 'The upload did not arrive.' });

    const result = await confirmMediaAsset(ACTOR, ASSET, 'image');

    expect(result).toEqual({
      ok: false,
      code: 'rejected',
      message: 'The upload did not arrive. Try again.',
    });
    expect(confirmAsset).toHaveBeenCalledWith(ACTOR, ASSET, 0, 'image/png');
  });

  it('passes on the stored reason when the object breaks the rules', async () => {
    asset.mockResolvedValue({ ...assetRow, kind: 'resource', path: `${ACTOR}/${ASSET}.pdf` });
    stat.mockResolvedValue({ sizeBytes: 1024, contentType: 'text/html' });
    confirmAsset.mockResolvedValue({
      status: 'rejected',
      reason: 'That file type cannot be shared as a resource.',
    });

    const result = await confirmMediaAsset(ACTOR, ASSET, 'resource');

    expect(result).toEqual({
      ok: false,
      code: 'rejected',
      message: 'That file type cannot be shared as a resource.',
    });
  });

  it('refuses a rejected asset without re-checking storage', async () => {
    asset.mockResolvedValue({ ...assetRow, status: 'rejected', rejectionReason: 'Images must be JPEG, PNG or WebP.' });

    const result = await confirmMediaAsset(ACTOR, ASSET, 'image');

    expect(result).toEqual({ ok: false, code: 'rejected', message: 'Images must be JPEG, PNG or WebP.' });
    expect(stat).not.toHaveBeenCalled();
  });

  it('refuses a foreign or missing asset as not found', async () => {
    asset.mockResolvedValue(null);

    await expect(confirmMediaAsset(ACTOR, ASSET, 'image')).resolves.toEqual({
      ok: false,
      code: 'not_found',
      message: 'That upload does not exist.',
    });
  });

  it('refuses an asset of the wrong kind for the field', async () => {
    asset.mockResolvedValue({ ...assetRow, kind: 'resource' });

    await expect(confirmMediaAsset(ACTOR, ASSET, 'image')).resolves.toEqual({
      ok: false,
      code: 'validation_failed',
      message: 'That upload is not an image.',
    });
  });

  it('refuses an image upload offered as an audio file', async () => {
    asset.mockResolvedValue({ ...assetRow, kind: 'image' });

    await expect(confirmMediaAsset(ACTOR, ASSET, 'audio')).resolves.toEqual({
      ok: false,
      code: 'validation_failed',
      message: 'That upload is not an audio file.',
    });
    expect(stat).not.toHaveBeenCalled();
  });
});

describe('signed delivery (SN-FS-CM-F24)', () => {
  it('asks storage for a 15-minute link by default', async () => {
    downloadUrl.mockResolvedValue({ url: 'https://storage.test/object/sign/x', expiresAt: '2026-11-24T12:15:00.000Z' });

    const signed = await signedDownload(PATH);

    expect(downloadUrl).toHaveBeenCalledWith(PATH, 900);
    expect(signed?.url).toBe('https://storage.test/object/sign/x');
  });

  it('returns null when storage cannot sign', async () => {
    downloadUrl.mockResolvedValue(null);

    await expect(signedDownload(PATH)).resolves.toBeNull();
  });
});
