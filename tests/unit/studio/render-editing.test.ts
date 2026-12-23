import { describe, expect, it, vi } from 'vitest';
import * as projects from '@/modules/studio/application/projects';
import {
  DocumentHistory,
  addImageLayer,
  addShapeLayer,
  addTextLayer,
  createStarterDocument,
  deleteLayer,
  duplicateLayer,
  getCanvas,
  getLayers,
  isLayerEditable,
  layerBounds,
  lockedLayerChanges,
  moveLayer,
  reorderLayer,
  resizeLayer,
  updateLayer,
} from '@/modules/studio/application/editing';
import { STUDIO_RENDER_CSP, renderDocument, renderDocumentPage } from '@/modules/studio/render/render-document';
import type { StudioFont } from '@/modules/studio/domain/studio';
import type { StudioLayer } from '@/modules/studio/application/editing';
import type { StudioRepository } from '@/modules/studio/ports/studio-repository';

const ACTOR = '00000000-0000-0000-0000-000000000161';
const PROJECT = '11111111-1111-4111-8111-111111111111';
const VERSION = '22222222-2222-4222-8222-222222222222';
const LAYER_A = '33333333-3333-4333-8333-333333333331';
const LAYER_B = '33333333-3333-4333-8333-333333333332';
const ASSET = '44444444-4444-4444-8444-444444444444';

const FONTS: StudioFont[] = [
  {
    id: 'inter-700',
    family: 'Inter',
    weight: 700,
    style: 'normal',
    scripts: ['Latin'],
    filePath: '/fonts/studio/inter-latin-700-normal.woff2',
    licence: 'OFL-1.1',
    licenceSourceUrl: 'https://example.test/inter',
    version: '5.1.0',
  },
  {
    id: 'noto-naskh-arabic-700',
    family: 'Noto Naskh Arabic',
    weight: 700,
    style: 'normal',
    scripts: ['Arabic'],
    filePath: '/fonts/studio/noto-naskh-arabic-arabic-700-normal.woff2',
    licence: 'OFL-1.1',
    licenceSourceUrl: 'https://example.test/naskh',
    version: '5.1.0',
  },
];

function baseDoc() {
  return {
    schemaVersion: 1,
    title: 'Flyer',
    canvas: { width: 1080, height: 1350, background: '#0B3D2E' },
    direction: 'auto',
    layers: [
      {
        id: LAYER_A,
        type: 'text',
        name: 'Headline',
        text: 'Hello <world>',
        x: 80,
        y: 820,
        width: 920,
        height: 160,
        fontId: 'inter-700',
        fontSize: 76,
        lineHeight: 1.2,
        letterSpacing: 0,
        color: '#FFFFFF',
        align: 'start',
        direction: 'auto',
        z: 1,
        locked: false,
        hidden: false,
        protection: 'editable',
      },
    ],
  } as Record<string, unknown>;
}

let idCounter = 0;
function newId(): string {
  idCounter += 1;
  return `55555555-5555-4555-8555-${String(idCounter).padStart(12, '0')}`;
}

describe('studio editing rules', () => {
  it('creates a starter document with a valid headline and clamps canvas size', () => {
    const doc = createStarterDocument({ id: PROJECT, title: 'Ramadan lecture', designType: 'event_flyer' }, newId);
    expect(doc).toMatchObject({ schemaVersion: 1, id: PROJECT, title: 'Ramadan lecture', designType: 'event_flyer' });
    const starter = getLayers(doc)[0];
    expect(starter).toBeDefined();
    expect(starter?.type).toBe('text');
    expect(starter?.fontId).toBe('inter-700');
    expect(getCanvas(doc)).toMatchObject({ width: 1080, height: 1350, background: '#0B3D2E' });
    const small = createStarterDocument({ id: PROJECT, title: 'Tiny', width: 10, height: 99999 }, newId);
    expect(getCanvas(small)).toMatchObject({ width: 64, height: 6000 });
  });

  it('adds, moves, resizes, duplicates, reorders and deletes layers while keeping z order', () => {
    let doc = baseDoc();
    doc = addTextLayer(doc, newId);
    doc = addShapeLayer(doc, newId, 'ellipse');
    doc = addImageLayer(doc, ASSET, newId);
    const layers = getLayers(doc);
    expect(layers).toHaveLength(4);
    expect(layers.map((layer) => layer.z)).toEqual([1, 2, 3, 4]);
    const added = layers[1];
    expect(added).toBeDefined();
    if (!added) return;

    doc = moveLayer(doc, added.id, 15, -10);
    expect(layerBounds(getLayers(doc)[1] as never)).toMatchObject({ x: 123, y: 598 });
    doc = resizeLayer(doc, added.id, 400, 120);
    expect(layerBounds(getLayers(doc)[1] as never)).toMatchObject({ width: 400, height: 120 });
    doc = resizeLayer(doc, added.id, -5, 0);
    expect(layerBounds(getLayers(doc)[1] as never)).toMatchObject({ width: 1, height: 1 });
    doc = updateLayer(doc, added.id, { color: '#000000' });
    expect(getLayers(doc)[1]?.color).toBe('#000000');

    doc = duplicateLayer(doc, added.id, newId);
    expect(getLayers(doc)).toHaveLength(5);
    expect(String(getLayers(doc)[4]?.name)).toContain('copy');

    doc = reorderLayer(doc, added.id, 'up');
    expect(getLayers(doc).find((layer) => layer.id === added.id)?.z).toBe(3);
    doc = reorderLayer(doc, added.id, 'front');
    expect(getLayers(doc).find((layer) => layer.id === added.id)?.z).toBe(5);
    doc = reorderLayer(doc, added.id, 'back');
    expect(getLayers(doc).find((layer) => layer.id === added.id)?.z).toBe(1);
    doc = reorderLayer(doc, added.id, 'down');
    expect(getLayers(doc).find((layer) => layer.id === added.id)?.z).toBe(1);

    doc = deleteLayer(doc, added.id);
    expect(getLayers(doc).some((layer) => layer.id === added.id)).toBe(false);
    expect(reorderLayer(doc, 'missing', 'up')).toEqual(doc);
    expect(duplicateLayer(doc, 'missing', newId)).toEqual(doc);
    expect(deleteLayer(doc, 'missing')).toEqual(doc);
  });

  it('marks locked and protected layers read-only and refuses locked layer changes', () => {
    const locked = { ...(getLayers(baseDoc())[0] as StudioLayer), locked: true };
    const protectedLayer = { ...(getLayers(baseDoc())[0] as StudioLayer), protection: 'protected' };
    expect(isLayerEditable(locked)).toBe(false);
    expect(isLayerEditable(protectedLayer)).toBe(false);
    expect(isLayerEditable({ ...locked, locked: false })).toBe(true);

    const previous = { ...baseDoc(), layers: [locked] };
    const changedText = { ...previous, layers: [{ ...locked, text: 'Changed' }] };
    const unlocked = { ...previous, layers: [{ ...locked, locked: false }] };
    const removed = { ...previous, layers: [] };
    expect(lockedLayerChanges(null, changedText)).toBeNull();
    expect(lockedLayerChanges(previous, changedText)).toBe(LAYER_A);
    expect(lockedLayerChanges(previous, removed)).toBe(LAYER_A);
    expect(lockedLayerChanges(previous, unlocked)).toBeNull();
    expect(lockedLayerChanges(previous, { ...baseDoc(), layers: [{ ...locked, locked: false, text: 'Changed' }] })).toBe(LAYER_A);
  });

  it('stores undo and redo as document states and ignores no-op commits', () => {
    const first = baseDoc();
    const history = new DocumentHistory(first, 2);
    expect(history.canUndo).toBe(false);
    expect(history.undo()).toEqual(first);
    history.commit(baseDoc());
    expect(history.canUndo).toBe(false);

    const second = addTextLayer(first, newId);
    const third = addShapeLayer(second, newId, 'rect');
    const fourth = deleteLayer(third, LAYER_A);
    history.commit(second);
    history.commit(third);
    history.commit(fourth);
    expect(history.present).toEqual(fourth);
    expect(history.undo()).toEqual(third);
    expect(history.undo()).toEqual(second);
    expect(history.undo()).toEqual(second);
    expect(history.canRedo).toBe(true);
    expect(history.redo()).toEqual(third);
    expect(history.redo()).toEqual(fourth);
    expect(history.redo()).toEqual(fourth);
    history.reset(first);
    expect(history.canUndo).toBe(false);
    expect(history.canRedo).toBe(false);
    history.commit(addTextLayer(first, newId));
    expect(history.canRedo).toBe(false);
  });
});

describe('studio canonical renderer', () => {
  it('renders real escaped text with the approved font and direction', () => {
    const doc = { ...baseDoc(), layers: [{ ...getLayers(baseDoc())[0], text: 'رمضان <lecture>' }] };
    const result = renderDocument(doc, { fonts: FONTS });
    expect(result.width).toBe(1080);
    expect(result.height).toBe(1350);
    expect(result.html).toContain('@font-face');
    expect(result.html).toContain("font-family:'Inter'");
    expect(result.html).toContain('/fonts/studio/inter-latin-700-normal.woff2');
    expect(result.html).toContain('رمضان &lt;lecture&gt;');
    expect(result.html).not.toContain('<lecture>');
    expect(result.html).toContain('dir="auto"');
    expect(result.html).toContain('unicode-bidi:plaintext');
    expect(result.warnings).toEqual([]);

    const rtl = renderDocument(
      { ...doc, layers: [{ ...getLayers(doc)[0], direction: 'rtl', align: 'end', color: '#GGGGGG' }] },
      { fonts: FONTS },
    );
    expect(rtl.html).toContain('dir="rtl"');
    expect(rtl.html).toContain('direction:rtl');
    expect(rtl.html).toContain('text-align:end');
    expect(rtl.html).toContain('color:#000000');
  });

  it('renders shapes as sanitised SVG and refuses unsafe paths', () => {
    const shapes = ['rect', 'ellipse', 'line', 'polygon', 'path', 'unknown'];
    const layers = shapes.map((shape, index) => ({
      id: `66666666-6666-4666-8666-${String(index).padStart(12, '0')}`,
      type: 'shape',
      shape,
      name: `Shape ${shape}`,
      x: 10 * index,
      y: 0,
      width: 100,
      height: 60,
      fill: 'url(https://evil.test/x)',
      stroke: '#C9A227',
      strokeWidth: 4,
      points: '0,0 100,60 0,60',
      path: shape === 'path' ? 'M0 0 L10 10 Z' : '',
      z: index + 1,
      protection: 'editable',
    }));
    layers.push({
      id: '66666666-6666-4666-8666-000000000099',
      type: 'video',
      name: 'Video',
      x: 0,
      y: 0,
      width: 10,
      height: 10,
      z: 99,
      protection: 'editable',
    } as unknown as (typeof layers)[number]);
    const result = renderDocument({ ...baseDoc(), layers }, { fonts: FONTS });
    expect(result.html).toContain('<ellipse');
    expect(result.html).toContain('<line');
    expect(result.html).toContain('<polygon');
    expect(result.html).toContain('d="M0 0 L10 10 Z"');
    expect(result.html).not.toContain('url(https://evil.test/x)');
    expect(result.html).toContain('fill="#000000"');
    expect(result.warnings.some((warning) => warning.includes('unsupported type'))).toBe(true);

    const badPath = renderDocument(
      {
        ...baseDoc(),
        layers: [{ ...getLayers(baseDoc())[0], id: LAYER_B, type: 'shape', shape: 'path', path: 'M0 0 <script>', name: 'Bad path' }],
      },
      { fonts: FONTS },
    );
    expect(badPath.warnings.some((warning) => warning.includes('unsupported SVG path'))).toBe(true);
    expect(badPath.html).not.toContain('<script>');
  });

  it('renders images from signed URLs, placeholders and warnings for missing assets and fonts', () => {
    const image = {
      id: LAYER_B,
      type: 'image',
      name: 'Photo',
      assetId: ASSET,
      x: 0,
      y: 0,
      width: 500,
      height: 300,
      fit: 'contain',
      credit: 'ignored',
      protection: 'editable',
    };
    const withUrl = renderDocument(
      { ...baseDoc(), layers: [image] },
      { fonts: FONTS, assetUrls: { [ASSET]: 'https://signed.example/photo.png' } },
    );
    expect(withUrl.html).toContain('src="https://signed.example/photo.png"');
    expect(withUrl.html).toContain('object-fit:contain');

    const missing = renderDocument({ ...baseDoc(), layers: [image] }, { fonts: FONTS });
    expect(missing.html).toContain('Image unavailable');
    expect(missing.warnings.some((warning) => warning.includes('no loaded asset'))).toBe(true);

    const unknownFont = renderDocument(
      { ...baseDoc(), layers: [{ ...getLayers(baseDoc())[0], fontId: 'comic-sans' }] },
      { fonts: FONTS },
    );
    expect(unknownFont.html).toContain('font-family:sans-serif');
    expect(unknownFont.warnings.some((warning) => warning.includes('unknown font id'))).toBe(true);

    const noFont = renderDocument({ ...baseDoc(), layers: [{ ...getLayers(baseDoc())[0], fontId: undefined }] }, { fonts: FONTS });
    expect(noFont.warnings.some((warning) => warning.includes('no approved font'))).toBe(true);
  });

  it('orders layers by z, skips hidden layers and renders groups, background and rich runs', () => {
    const doc = {
      ...baseDoc(),
      layers: [
        {
          id: LAYER_A,
          type: 'text',
          name: 'Top',
          text: 'Top',
          x: 0,
          y: 0,
          width: 100,
          height: 40,
          fontId: 'inter-700',
          runs: [{ text: 'A', color: '#FF0000', fontWeight: 600 }, { text: 'B' }],
          z: 3,
          hidden: false,
          protection: 'editable',
          shadow: '0 2px 4px rgba(0,0,0,0.4)',
          blur: 2,
          opacity: 0.8,
          rotation: 15,
        },
        {
          id: LAYER_B,
          type: 'text',
          name: 'Hidden',
          text: 'Hidden',
          x: 0,
          y: 0,
          width: 100,
          height: 40,
          fontId: 'inter-700',
          z: 2,
          hidden: true,
          protection: 'editable',
        },
        {
          id: '66666666-6666-4666-8666-999999999991',
          type: 'background',
          name: 'Backdrop',
          fill: '#112233',
          z: 0,
          protection: 'editable',
          children: [
            { id: '66666666-6666-4666-8666-999999999992', type: 'text', text: 'Child', x: 1, y: 1, width: 50, height: 20, fontId: 'inter-700', z: 1, protection: 'editable' },
          ],
        },
        {
          id: '66666666-6666-4666-8666-999999999993',
          type: 'group',
          name: 'Group',
          x: 5,
          y: 5,
          width: 200,
          height: 200,
          z: 1,
          protection: 'editable',
          children: [
            { id: '66666666-6666-4666-8666-999999999994', type: 'shape', shape: 'rect', x: 0, y: 0, width: 10, height: 10, fill: '#FFFFFF', z: 1, protection: 'editable' },
          ],
        },
      ],
    };
    const result = renderDocument(doc, { fonts: FONTS });
    expect(result.html).not.toContain('Hidden');
    expect(result.html.indexOf('Backdrop')).toBeLessThan(result.html.indexOf('data-layer-id="66666666-6666-4666-8666-999999999993"'));
    expect(result.html.indexOf('data-layer-id="66666666-6666-4666-8666-999999999993"')).toBeLessThan(result.html.indexOf(`data-layer-id="${LAYER_A}"`));
    expect(result.html).toContain('background:#112233');
    expect(result.html).toContain('Child');
    expect(result.html).toContain('<span style="color:#FF0000;font-weight:600">A</span>');
    expect(result.html).toContain('box-shadow:0 2px 4px rgba(0,0,0,0.4)');
    expect(result.html).toContain('filter:blur(2px)');
    expect(result.html).toContain('opacity:0.8');
    expect(result.html).not.toContain('rotation');
  });

  it('wraps the snippet in a CSP page with print size in points', () => {
    const page = renderDocumentPage(baseDoc(), { fonts: FONTS, print: true, title: 'My <flyer>' });
    expect(page.html).toContain(`Content-Security-Policy" content="${STUDIO_RENDER_CSP}"`);
    expect(page.html).toContain('<style data-sn-studio="1">');
    expect(page.html).not.toContain('<style data-sn-studio>');
    expect(page.html).toContain('@page{size:810.00pt 1012.50pt;margin:0;}');
    expect(page.html).toContain('<title>My &lt;flyer&gt;</title>');
    expect(page.html).toContain('<!doctype html>');
    const plain = renderDocumentPage(baseDoc(), { fonts: FONTS });
    expect(plain.html).not.toContain('@page');
  });
});

function mockRepo(overrides: Record<string, unknown> = {}): StudioRepository {
  return {
    listProjects: vi.fn(),
    createProject: vi.fn(),
    getProject: vi.fn().mockResolvedValue({ ok: true, value: { id: PROJECT, title: 't', currentVersion: null } }),
    renameProject: vi.fn(),
    deleteProject: vi.fn(),
    listVersions: vi.fn().mockResolvedValue({ ok: true, value: [] }),
    saveVersion: vi.fn().mockResolvedValue({
      ok: true,
      value: { id: VERSION, projectId: PROJECT, version: 1, documentHash: 'a'.repeat(64), note: null, createdBy: ACTOR, createdAt: '2026-12-20T00:00:00.000Z' },
    }),
    restoreVersion: vi.fn(),
    getVersion: vi.fn().mockResolvedValue({
      ok: true,
      value: { id: VERSION, projectId: PROJECT, version: 1, documentHash: 'a'.repeat(64), note: null, createdBy: ACTOR, createdAt: '2026-12-20T00:00:00.000Z', document: baseDoc() },
    }),
    listAssets: vi.fn().mockResolvedValue({
      ok: true,
      value: [
        { id: ASSET, projectId: PROJECT, kind: 'upload', storagePath: `${ACTOR}/${PROJECT}/${ASSET}/x.png`, sha256: 'a'.repeat(64), mime: 'image/png', width: 10, height: 10, bytes: 1, source: 'user', rightsAttestedAt: null, createdAt: '2026-12-20T00:00:00.000Z' },
      ],
    }),
    listFonts: vi.fn().mockResolvedValue(FONTS),
    createAsset: vi.fn(),
    listPublishedTemplates: vi.fn().mockResolvedValue([]),
    getPublishedTemplate: vi.fn(),
    adminListTemplates: vi.fn(),
    saveTemplate: vi.fn(),
    adminOverview: vi.fn(),
    setFeatureStudio: vi.fn(),
    setFontEnabled: vi.fn(),
    savePricing: vi.fn(),
    ...overrides,
  } as unknown as StudioRepository;
}

describe('studio P16-3 use cases', () => {
  it('refuses to change a locked layer, but allows unlocking it and editing after', async () => {
    const locked = { ...(getLayers(baseDoc())[0] as StudioLayer), locked: true };
    const previous = { ...baseDoc(), layers: [locked] };
    const repo = mockRepo({
      getProject: vi.fn().mockResolvedValue({
        ok: true,
        value: { id: PROJECT, title: 't', currentVersion: { id: VERSION, document: previous } },
      }),
    });
    const changed = { ...previous, layers: [{ ...locked, text: 'Changed' }] };
    expect(await projects.saveStudioVersion(ACTOR, PROJECT, { document: changed }, { repository: repo })).toMatchObject({
      ok: false,
      code: 'validation_failed',
      message: expect.stringContaining('locked layer'),
    });
    expect(repo.saveVersion).not.toHaveBeenCalled();
    const unlocked = { ...previous, layers: [{ ...locked, locked: false }] };
    expect(await projects.saveStudioVersion(ACTOR, PROJECT, { document: unlocked }, { repository: repo })).toMatchObject({ ok: true });
    expect(repo.saveVersion).toHaveBeenCalledTimes(1);

    const missing = mockRepo({ getProject: vi.fn().mockResolvedValue({ ok: false, code: 'not_found' }) });
    expect(await projects.saveStudioVersion(ACTOR, PROJECT, { document: baseDoc() }, { repository: missing })).toMatchObject({ ok: false, code: 'not_found' });
  });

  it('loads one version, lists fonts and signs asset URLs', async () => {
    const repo = mockRepo();
    expect(await projects.getStudioVersion(ACTOR, PROJECT, VERSION, { repository: repo })).toMatchObject({ ok: true });
    expect(repo.getVersion).toHaveBeenCalledWith(ACTOR, PROJECT, VERSION);
    expect(await projects.getStudioVersion(ACTOR, 'bad', VERSION, { repository: repo })).toMatchObject({ ok: false, code: 'not_found' });
    expect(await projects.getStudioVersion(ACTOR, PROJECT, 'bad', { repository: repo })).toMatchObject({ ok: false, code: 'not_found' });
    expect(await projects.listStudioFonts({ repository: repo })).toHaveLength(2);

    const storage = {
      upload: vi.fn(),
      remove: vi.fn(),
      signedUrl: vi.fn().mockResolvedValue({ url: 'https://signed.example/asset', expiresAt: '2026-12-20T00:05:00.000Z' }),
    };
    const urls = await projects.signedStudioAssetUrls(ACTOR, PROJECT, { repository: repo, storage });
    expect(urls).toEqual({ [ASSET]: 'https://signed.example/asset' });
    expect(storage.signedUrl).toHaveBeenCalledWith(`${ACTOR}/${PROJECT}/${ASSET}/x.png`, 300);

    const noUrl = { ...storage, signedUrl: vi.fn().mockResolvedValue(null) };
    expect(await projects.signedStudioAssetUrls(ACTOR, PROJECT, { repository: repo, storage: noUrl })).toEqual({});
    const listFail = mockRepo({ listAssets: vi.fn().mockResolvedValue({ ok: false, code: 'not_found' }) });
    expect(await projects.signedStudioAssetUrls(ACTOR, PROJECT, { repository: listFail, storage })).toEqual({});
    expect(await projects.signedStudioAssetUrls(ACTOR, 'bad', { repository: repo, storage })).toEqual({});
  });
});
