import { describe, expect, it, vi } from 'vitest';
import type { StudioRepository } from '@/modules/studio/ports/studio-repository';
import {
  detectImageMime,
  readImageDimensions,
  stripImageMetadata,
  validateAssetUpload,
} from '@/modules/studio/application/assets';
import { validateDesignDocument } from '@/modules/studio/application/document';
import { addShapeLayer } from '@/modules/studio/application/editing';
import * as projects from '@/modules/studio/application/projects';

const ACTOR = '00000000-0000-0000-0000-000000000161';
const PROJECT = '11111111-1111-4111-8111-111111111111';
const VERSION = '22222222-2222-4222-8222-222222222222';

function validDoc() {
  return {
    schemaVersion: 1,
    title: 'Ramadan flyer',
    canvas: { width: 1080, height: 1350, background: '#0B3D2E' },
    direction: 'auto',
    layers: [
      { id: '33333333-3333-4333-8333-333333333331', type: 'text', text: 'Hello', protection: 'editable' },
    ],
  };
}

function pngBytes(width: number, height: number, extra: Uint8Array = new Uint8Array()): Uint8Array {
  const head = new Uint8Array(33);
  head.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  head.set([0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52], 8);
  const view = new DataView(head.buffer);
  view.setUint32(16, width);
  view.setUint32(20, height);
  head.set([8, 6, 0, 0, 0], 24);
  head.set([0, 0, 0, 0], 29);
  const out = new Uint8Array(head.length + extra.length);
  out.set(head, 0);
  out.set(extra, head.length);
  return out;
}

function jpegBytes(width: number, height: number, withExif = false): Uint8Array {
  const parts: number[] = [0xff, 0xd8];
  if (withExif) {
    parts.push(0xff, 0xe1, 0x00, 0x08, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00);
  }
  parts.push(0xff, 0xc0, 0x00, 0x0b, 0x08);
  parts.push((height >> 8) & 0xff, height & 0xff);
  parts.push((width >> 8) & 0xff, width & 0xff, 0x01, 0x01, 0x11, 0x00);
  parts.push(0xff, 0xda, 0x00, 0x02);
  return new Uint8Array(parts);
}

function fakeRepo(overrides: Partial<StudioRepository> = {}): StudioRepository {
  return {
    listProjects: vi.fn().mockResolvedValue({ ok: true, value: [] }),
    createProject: vi.fn().mockResolvedValue({ ok: true, value: { id: PROJECT } }),
    getProject: vi.fn().mockResolvedValue({ ok: true, value: { id: PROJECT, title: 't' } }),
    renameProject: vi.fn().mockResolvedValue({ ok: true, value: { id: PROJECT, title: 'Renamed' } }),
    deleteProject: vi.fn().mockResolvedValue({ ok: true, value: undefined }),
    listVersions: vi.fn().mockResolvedValue({ ok: true, value: [] }),
    saveVersion: vi.fn().mockResolvedValue({
      ok: true,
      value: { id: VERSION, projectId: PROJECT, version: 1, documentHash: 'a'.repeat(64), note: null, createdBy: ACTOR, createdAt: '2026-12-20T00:00:00.000Z' },
    }),
    restoreVersion: vi.fn().mockResolvedValue({
      ok: true,
      value: { id: VERSION, projectId: PROJECT, version: 2, documentHash: 'a'.repeat(64), note: 'Restored', createdBy: ACTOR, createdAt: '2026-12-20T00:00:00.000Z' },
    }),
    getVersion: vi.fn().mockResolvedValue({ ok: true, value: { id: VERSION, projectId: PROJECT, version: 1, documentHash: 'a'.repeat(64), note: null, createdBy: ACTOR, createdAt: '2026-12-20T00:00:00.000Z', document: validDoc() } }),
    listAssets: vi.fn().mockResolvedValue({ ok: true, value: [] }),
    listFonts: vi.fn().mockResolvedValue([]),
    createAsset: vi.fn().mockResolvedValue({
      ok: true,
      value: { id: '44444444-4444-4444-8444-444444444444', projectId: PROJECT, kind: 'reference', storagePath: 'p', sha256: 'a'.repeat(64), mime: 'image/png', width: 10, height: 10, bytes: 1, source: 'user', rightsAttestedAt: '2026-12-20T00:00:00.000Z', createdAt: '2026-12-20T00:00:00.000Z' },
    }),
    listPublishedTemplates: vi.fn().mockResolvedValue([]),
    getPublishedTemplate: vi.fn(),
    adminListTemplates: vi.fn(),
    saveTemplate: vi.fn(),
    adminOverview: vi.fn(),
    setFeatureStudio: vi.fn(),
    setFontEnabled: vi.fn(),
    savePricing: vi.fn(),
    createJob: vi.fn().mockResolvedValue({ ok: true, value: { id: '55555555-5555-4555-8555-555555555555' } }),
    getJob: vi.fn().mockResolvedValue({
      ok: true,
      value: {
        id: '55555555-5555-4555-8555-555555555555',
        projectId: PROJECT,
        kind: 'generate',
        status: 'queued',
        idempotencyKey: 'key',
        payload: {},
        result: null,
        resultVersionId: null,
        errorCode: null,
        creditHoldId: null,
        creditOutcome: null,
        attempts: 0,
        maxAttempts: 2,
        createdAt: '2026-12-20T00:00:00.000Z',
        updatedAt: '2026-12-20T00:00:00.000Z',
      },
    }),
    placeJobHold: vi.fn().mockResolvedValue({ ok: true, value: { creditHoldId: '66666666-6666-4666-8666-666666666666' } }),
    captureJobHold: vi.fn().mockResolvedValue({ ok: true, value: { creditsCharged: 10 } }),
    finishJob: vi.fn().mockResolvedValue({ ok: true, value: { id: '55555555-5555-4555-8555-555555555555', projectId: PROJECT, kind: 'generate', status: 'failed', idempotencyKey: 'key', payload: {}, result: null, resultVersionId: null, errorCode: null, creditHoldId: null, creditOutcome: null, attempts: 0, maxAttempts: 2, createdAt: '2026-12-20T00:00:00.000Z', updatedAt: '2026-12-20T00:00:00.000Z' } }),
    cancelJob: vi.fn().mockResolvedValue({ ok: true, value: { id: '55555555-5555-4555-8555-555555555555', projectId: PROJECT, kind: 'generate', status: 'cancelled', idempotencyKey: 'key', payload: {}, result: null, resultVersionId: null, errorCode: null, creditHoldId: null, creditOutcome: null, attempts: 0, maxAttempts: 2, createdAt: '2026-12-20T00:00:00.000Z', updatedAt: '2026-12-20T00:00:00.000Z' } }),
    getDesignModel: vi.fn().mockResolvedValue({ ok: true, value: null }),
    getAnalysisModel: vi.fn().mockResolvedValue({ ok: true, value: null }),
    listRegions: vi.fn().mockResolvedValue({ ok: true, value: [] }),
    saveRegions: vi.fn().mockResolvedValue({ ok: true, value: [] }),
    ...overrides,
  };
}

describe('studio design document validation', () => {
  it('accepts a valid schema v1 document', () => {
    const result = validateDesignDocument(validDoc());
    expect(result.ok).toBe(true);
  });

  it('accepts a design with a default rectangle layer and saves it', async () => {
    const withRectangle = addShapeLayer(validDoc(), () => '33333333-3333-4333-8333-333333333332', 'rect');
    const result = validateDesignDocument(withRectangle);
    expect(result.ok).toBe(true);
    const repo = fakeRepo();
    const saved = await projects.saveStudioVersion(ACTOR, PROJECT, { document: withRectangle, note: 'With rectangle' }, { repository: repo });
    expect(saved.ok).toBe(true);
    expect(repo.saveVersion).toHaveBeenCalledWith(ACTOR, PROJECT, withRectangle, 'With rectangle');
  });

  it('refuses unknown fields, scripts, remote URLs and schema mismatch', () => {
    expect(validateDesignDocument({ ...validDoc(), extra: true })).toMatchObject({ ok: false, message: expect.stringContaining('Unknown document field') });
    const script = validDoc();
    script.layers[0] = { ...script.layers[0], text: '<script>alert(1)</script>' } as (typeof script.layers)[number];
    expect(validateDesignDocument(script)).toMatchObject({ ok: false, message: expect.stringContaining('Scripts and HTML') });
    const url = validDoc();
    url.layers[0] = { ...url.layers[0], fill: { url: 'https://example.test/x.png' } } as (typeof url.layers)[number];
    expect(validateDesignDocument(url)).toMatchObject({ ok: false, message: expect.stringContaining('Remote URLs') });
    const unknown = validDoc();
    unknown.layers[0] = { ...unknown.layers[0], url: 'https://example.test/x.png' } as (typeof unknown.layers)[number];
    expect(validateDesignDocument(unknown)).toMatchObject({ ok: false, message: expect.stringContaining('Unknown layer field') });
    expect(validateDesignDocument({ ...validDoc(), schemaVersion: 2 })).toMatchObject({ ok: false, message: expect.stringContaining('schemaVersion') });
  });

  it('enforces canvas, layer, text and size limits', () => {
    expect(validateDesignDocument({ ...validDoc(), canvas: { width: 10, height: 10 } })).toMatchObject({ ok: false, message: expect.stringContaining('64 to 6000') });
    expect(validateDesignDocument({ ...validDoc(), canvas: { width: 1.5, height: 100 } })).toMatchObject({ ok: false, message: expect.stringContaining('integer') });
    expect(validateDesignDocument({ ...validDoc(), canvas: {} })).toMatchObject({ ok: false });
    expect(validateDesignDocument({ ...validDoc(), layers: new Array(301).fill(validDoc().layers[0]) })).toMatchObject({ ok: false, message: expect.stringContaining('300 layers') });
    const longText = validDoc();
    longText.layers[0] = { ...longText.layers[0], text: 'a'.repeat(20001) } as (typeof longText.layers)[number];
    expect(validateDesignDocument(longText)).toMatchObject({ ok: false, message: expect.stringContaining('20,000') });
    const huge = validDoc();
    huge.layers[0] = { ...huge.layers[0], name: 'a'.repeat(2_100_000) } as (typeof huge.layers)[number];
    expect(validateDesignDocument(huge)).toMatchObject({ ok: false, message: expect.stringContaining('2 MB') });
    const missing = validDoc();
    delete (missing.layers[0] as Record<string, unknown>).protection;
    expect(validateDesignDocument(missing)).toMatchObject({ ok: false });
    const badType = validDoc();
    badType.layers[0] = { ...badType.layers[0], type: 'video' } as unknown as (typeof badType.layers)[number];
    expect(validateDesignDocument(badType)).toMatchObject({ ok: false });
    const badImage = validDoc();
    badImage.layers[0] = { ...badImage.layers[0], type: 'image', assetId: 'nope' } as unknown as (typeof badImage.layers)[number];
    expect(validateDesignDocument(badImage)).toMatchObject({ ok: false });
    expect(validateDesignDocument(null)).toMatchObject({ ok: false });
    expect(validateDesignDocument({ ...validDoc(), canvas: { width: 100, height: 100, background: 'red' } })).toMatchObject({ ok: false });
    expect(validateDesignDocument({ ...validDoc(), direction: 'up' })).toMatchObject({ ok: false });
    expect(validateDesignDocument({ ...validDoc(), palette: 'red' })).toMatchObject({ ok: false });
    expect(validateDesignDocument({ ...validDoc(), canvas: { width: 100, height: 100, foo: 1 } })).toMatchObject({ ok: false });
    expect(validateDesignDocument({ ...validDoc(), layers: [{}] })).toMatchObject({ ok: false });
  });
});

describe('studio upload validation', () => {
  it('detects PNG, JPEG and WebP signatures and reads dimensions', () => {
    const png = pngBytes(1200, 800);
    const jpg = jpegBytes(640, 480, true);
    expect(detectImageMime(png)).toBe('image/png');
    expect(detectImageMime(jpg)).toBe('image/jpeg');
    expect(detectImageMime(new Uint8Array([1, 2, 3]))).toBeNull();
    expect(readImageDimensions(png, 'image/png')).toEqual({ width: 1200, height: 800 });
    expect(readImageDimensions(jpg, 'image/jpeg')).toEqual({ width: 640, height: 480 });

    const webp = new Uint8Array(30);
    webp.set([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50], 0);
    webp.set([0x56, 0x50, 0x38, 0x58], 12);
    webp[24] = 99;
    webp[27] = 49;
    expect(detectImageMime(webp)).toBe('image/webp');
    expect(readImageDimensions(webp, 'image/webp')).toEqual({ width: 100, height: 50 });
  });

  it('refuses empty, oversized, fake and too-large images', () => {
    expect(validateAssetUpload({ bytes: new Uint8Array() })).toMatchObject({ ok: false, code: 'validation_failed' });
    expect(validateAssetUpload({ bytes: new Uint8Array(20 * 1024 * 1024 + 1) })).toMatchObject({ ok: false, code: 'upload_too_large' });
    expect(validateAssetUpload({ bytes: new Uint8Array([1, 2, 3, 4]) })).toMatchObject({ ok: false, code: 'upload_type_not_allowed' });
    expect(validateAssetUpload({ bytes: pngBytes(10, 10), declaredMime: 'image/jpeg' })).toMatchObject({ ok: false, code: 'upload_type_not_allowed' });
    expect(validateAssetUpload({ bytes: pngBytes(6001, 10) })).toMatchObject({ ok: false, code: 'image_too_large' });
    expect(validateAssetUpload({ bytes: new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 0, 0, 0, 0]) })).toMatchObject({ ok: false, code: 'validation_failed' });
  });

  it('accepts a valid PNG and strips embedded metadata', () => {
    const tEXt = new Uint8Array([0, 0, 0, 5, 0x74, 0x45, 0x58, 0x74, 1, 2, 3, 4, 0, 0, 0, 0, 0]);
    const withMeta = pngBytes(100, 100, tEXt);
    const result = validateAssetUpload({ bytes: withMeta, declaredMime: 'image/png' });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.width).toBe(100);
      expect(result.value.bytes.length).toBeLessThan(withMeta.length);
      expect(stripImageMetadata(withMeta, 'image/png').length).toBe(result.value.bytes.length);
    }
    const jpg = jpegBytes(100, 100, true);
    const stripped = stripImageMetadata(jpg, 'image/jpeg');
    expect(stripped.length).toBeLessThan(jpg.length);
  });
});

describe('studio project use cases', () => {
  it('validates createProject input and delegates', async () => {
    const repo = fakeRepo();
    expect(await projects.createStudioProject(ACTOR, { title: '', mode: 'create' }, { repository: repo })).toMatchObject({ ok: false });
    expect(await projects.createStudioProject(ACTOR, { title: 'Valid', mode: 'draw' }, { repository: repo })).toMatchObject({ ok: false });
    expect(await projects.createStudioProject(ACTOR, { title: 'Valid', mode: 'create', designType: 'x' }, { repository: repo })).toMatchObject({ ok: false });
    expect(await projects.createStudioProject(ACTOR, { title: 'Valid', mode: 'create', duplicateOf: 'bad' }, { repository: repo })).toMatchObject({ ok: false });
    const ok = await projects.createStudioProject(ACTOR, { title: 'Valid', mode: 'create', designType: 'event_flyer' }, { repository: repo });
    expect(ok).toEqual({ ok: true, value: { id: PROJECT } });
    expect(repo.createProject).toHaveBeenCalledWith(ACTOR, { title: 'Valid', mode: 'create', designType: 'event_flyer', duplicateOf: null, templateId: null });
  });

  it('paginates projects with an opaque cursor', async () => {
    const rows = [
      { id: PROJECT, title: 'a', mode: 'create', designType: null, currentVersionId: null, status: 'active', createdAt: '2026-12-20T00:00:00.000Z', updatedAt: '2026-12-20T00:00:00.000Z', currentVersion: null, versionCount: 0 },
      { id: '55555555-5555-4555-8555-555555555555', title: 'b', mode: 'create', designType: null, currentVersionId: null, status: 'active', createdAt: '2026-12-19T00:00:00.000Z', updatedAt: '2026-12-19T00:00:00.000Z', currentVersion: null, versionCount: 0 },
    ];
    const repo = fakeRepo({ listProjects: vi.fn().mockResolvedValue({ ok: true, value: rows }) });
    const page = await projects.listStudioProjects(ACTOR, { limit: 1 }, { repository: repo });
    expect(page.ok).toBe(true);
    if (page.ok) {
      expect(page.value.items).toHaveLength(1);
      expect(page.value.hasMore).toBe(true);
      expect(projects.decodeStudioCursor(page.value.nextCursor)).toEqual({ beforeAt: rows[0]!.updatedAt, beforeId: rows[0]!.id });
    }
    expect(projects.decodeStudioCursor('not-a-cursor')).toBe('invalid');
    expect(projects.decodeStudioCursor(null)).toBeNull();
    expect(await projects.listStudioProjects(ACTOR, { limit: 0 }, { repository: repo })).toMatchObject({ ok: false });
    expect(await projects.listStudioProjects(ACTOR, { cursor: 'bad' }, { repository: repo })).toMatchObject({ ok: false });
    const errorRepo = fakeRepo({ listProjects: vi.fn().mockResolvedValue({ ok: false, code: 'under_age' }) });
    expect(await projects.listStudioProjects(ACTOR, {}, { repository: errorRepo })).toEqual({ ok: false, code: 'under_age' });
  });

  it('guards ids, titles, versions and notes', async () => {
    const repo = fakeRepo();
    expect(await projects.getStudioProject(ACTOR, 'bad', { repository: repo })).toMatchObject({ ok: false, code: 'not_found' });
    expect(await projects.renameStudioProject(ACTOR, PROJECT, { title: '' }, { repository: repo })).toMatchObject({ ok: false });
    expect(await projects.renameStudioProject(ACTOR, PROJECT, { title: 'Renamed' }, { repository: repo })).toEqual({ ok: true, value: { id: PROJECT, title: 'Renamed' } });
    expect(await projects.deleteStudioProject(ACTOR, PROJECT, { repository: repo })).toEqual({ ok: true, value: undefined });
    expect(await projects.deleteStudioProject(ACTOR, 'bad', { repository: repo })).toMatchObject({ ok: false });
    expect(await projects.listStudioVersions(ACTOR, 'bad', { repository: repo })).toMatchObject({ ok: false });
    expect(await projects.listStudioAssets(ACTOR, 'bad', { repository: repo })).toMatchObject({ ok: false });
    expect(await projects.saveStudioVersion(ACTOR, 'bad', { document: validDoc() }, { repository: repo })).toMatchObject({ ok: false });
    expect(await projects.saveStudioVersion(ACTOR, PROJECT, { document: { bad: true } }, { repository: repo })).toMatchObject({ ok: false });
    expect(await projects.saveStudioVersion(ACTOR, PROJECT, { document: validDoc(), note: 'x'.repeat(501) }, { repository: repo })).toMatchObject({ ok: false });
    const saved = await projects.saveStudioVersion(ACTOR, PROJECT, { document: validDoc(), note: 'First' }, { repository: repo });
    expect(saved.ok).toBe(true);
    expect(await projects.restoreStudioVersion(ACTOR, PROJECT, { versionId: 'bad' }, { repository: repo })).toMatchObject({ ok: false });
    expect(await projects.restoreStudioVersion(ACTOR, PROJECT, { versionId: VERSION }, { repository: repo })).toMatchObject({ ok: true });
    expect(await projects.getStudioProject(ACTOR, PROJECT, { repository: repo })).toMatchObject({ ok: true });
  });

  it('uploads a valid attested reference and cleans up on repository failure', async () => {
    const storage = {
      upload: vi.fn().mockResolvedValue(true),
      remove: vi.fn().mockResolvedValue(undefined),
      signedUrl: vi.fn().mockResolvedValue({ url: 'https://signed.example/x', expiresAt: '2026-12-20T00:05:00.000Z' }),
    };
    const repo = fakeRepo();
    const png = pngBytes(100, 100);
    expect(await projects.uploadStudioAsset(ACTOR, 'bad', { bytes: png, rightsAttested: true }, { repository: repo, storage })).toMatchObject({ ok: false });
    expect(await projects.uploadStudioAsset(ACTOR, PROJECT, { bytes: png, rightsAttested: false }, { repository: repo, storage })).toMatchObject({ ok: false, code: 'rights_required' });
    expect(await projects.uploadStudioAsset(ACTOR, PROJECT, { bytes: new Uint8Array([1, 2]), rightsAttested: true }, { repository: repo, storage })).toMatchObject({ ok: false });
    expect(await projects.uploadStudioAsset(ACTOR, PROJECT, { bytes: png, rightsAttested: true, kind: 'weird' }, { repository: repo, storage })).toMatchObject({ ok: false });

    const good = await projects.uploadStudioAsset(ACTOR, PROJECT, { bytes: png, rightsAttested: true, kind: 'reference', declaredMime: 'image/png' }, { repository: repo, storage });
    expect(good).toMatchObject({ ok: true });
    expect(storage.upload).toHaveBeenCalledTimes(1);
    const uploadCall = storage.upload.mock.calls[0] as [string, Uint8Array, string];
    expect(uploadCall[0]).toMatch(new RegExp(`^${ACTOR}/${PROJECT}/[0-9a-f-]{36}/[0-9a-f]{64}\\.png$`));
    expect(uploadCall[2]).toBe('image/png');

    const failingRepo = fakeRepo({ createAsset: vi.fn().mockResolvedValue({ ok: false, code: 'quota_exceeded', message: 'quota' }) });
    const cleanStorage = { ...storage, upload: vi.fn().mockResolvedValue(true), remove: vi.fn().mockResolvedValue(undefined) };
    const failed = await projects.uploadStudioAsset(ACTOR, PROJECT, { bytes: png, rightsAttested: true }, { repository: failingRepo, storage: cleanStorage });
    expect(failed).toMatchObject({ ok: false, code: 'quota_exceeded' });
    expect(cleanStorage.remove).toHaveBeenCalledTimes(1);

    const noStorage = { ...storage, upload: vi.fn().mockResolvedValue(false) };
    expect(await projects.uploadStudioAsset(ACTOR, PROJECT, { bytes: png, rightsAttested: true }, { repository: repo, storage: noStorage })).toMatchObject({ ok: false, code: 'storage_unavailable' });
    expect(await projects.uploadStudioAsset(ACTOR, PROJECT, { bytes: png, kind: 'upload', rightsAttested: true }, { repository: fakeRepo(), storage: { ...storage, signedUrl: vi.fn().mockResolvedValue(null) } })).toMatchObject({ ok: true });
  });

  it('lists published templates from the repository', async () => {
    const repo = fakeRepo({ listPublishedTemplates: vi.fn().mockResolvedValue([{ id: 't', title: 'T', slug: 't', category: 'flyer', previewAssetId: null, position: 0 }]) });
    expect(await projects.listStudioTemplates({ repository: repo })).toHaveLength(1);
  });
});
