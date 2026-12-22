import { describe, expect, it, vi } from 'vitest';
import { validateDesignDocument } from '@/modules/studio/application/document';
import {
  MODE3_MAX_REGIONS,
  applyMode3Edit,
  detectMode3DiffFlags,
  editStudioDesign,
  listStudioRegions,
  normalizePolygonGeometry,
  normalizeRectGeometry,
  parseMode3Plan,
  parseMode3Regions,
  qualityCheckMode3,
  resolveLayerClasses,
  saveStudioRegions,
  type Mode3Plan,
} from '@/modules/studio/application/precision';
import type {
  StudioAsset,
  StudioDesignDocument,
  StudioDesignModel,
  StudioFont,
  StudioJobRecord,
  StudioRegion,
} from '@/modules/studio/domain/studio';
import type { StudioRepository } from '@/modules/studio/ports/studio-repository';
import type { StudioDesignProvider } from '@/modules/studio/ports/studio-design-provider';
import type { StudioStorage } from '@/modules/studio/ports/studio-storage';

const ACTOR = '00000000-0000-0000-0000-000000000191';
const PROJECT = '11111111-1111-4111-8111-111111111111';
const JOB = '55555555-5555-4555-8555-555555555555';
const VERSION = '22222222-2222-4222-8222-222222222222';
const ASSET = '44444444-4444-4444-8444-444444444441';
const REGION = '88888888-8888-4888-8888-888888888881';

const VENUE = '33333333-3333-4333-8333-333333333301';
const ORG = '33333333-3333-4333-8333-333333333302';
const LOGO = '33333333-3333-4333-8333-333333333303';
const DECOR = '33333333-3333-4333-8333-333333333304';
const LOCKED = '33333333-3333-4333-8333-333333333305';
const ARABIC = '33333333-3333-4333-8333-333333333306';

const FONTS: StudioFont[] = [
  { id: 'inter-400', family: 'Inter', weight: 400, style: 'normal', scripts: ['Latin'], filePath: '/fonts/studio/inter-latin-400-normal.woff2', licence: 'OFL-1.1', licenceSourceUrl: 'https://example.test', version: '5.1.0' },
  { id: 'inter-700', family: 'Inter', weight: 700, style: 'normal', scripts: ['Latin'], filePath: '/fonts/studio/inter-latin-700-normal.woff2', licence: 'OFL-1.1', licenceSourceUrl: 'https://example.test', version: '5.1.0' },
  { id: 'noto-sans-arabic-700', family: 'Noto Sans Arabic', weight: 700, style: 'normal', scripts: ['Arabic'], filePath: '/fonts/studio/noto-sans-arabic-arabic-700-normal.woff2', licence: 'OFL-1.1', licenceSourceUrl: 'https://example.test', version: '5.1.0' },
];

const MODEL: StudioDesignModel = {
  id: '77777777-7777-4777-8777-777777777777',
  provider: 'openai',
  modelId: 'gpt-vision-test',
  displayName: 'Test vision model',
  maxOutputTokens: 2048,
  role: 'vision',
};

const TEXT_MODEL: StudioDesignModel = { ...MODEL, id: '77777777-7777-4777-8777-777777777778', role: 'fast_text' };

const textLayer = (
  id: string,
  name: string,
  text: string,
  protection: 'editable' | 'protected' | 'optional',
  extra: Record<string, unknown> = {},
): Record<string, unknown> => ({
  id,
  type: 'text',
  name,
  text,
  x: 100,
  y: 500,
  width: 880,
  height: 90,
  fontId: 'inter-400',
  fontSize: 32,
  lineHeight: 1.2,
  letterSpacing: 0,
  color: '#FFFFFF',
  align: 'start',
  direction: 'auto',
  z: 1,
  locked: false,
  hidden: false,
  protection,
  ...extra,
});

const shapeLayer = (
  id: string,
  name: string,
  protection: 'editable' | 'protected' | 'optional',
  x: number,
  y: number,
  width: number,
  height: number,
): Record<string, unknown> => ({
  id,
  type: 'shape',
  name,
  shape: 'rect',
  x,
  y,
  width,
  height,
  fill: '#C9A227',
  stroke: null,
  z: 1,
  opacity: 1,
  radius: 0,
  locked: false,
  hidden: false,
  protection,
});

function baseDocument(): StudioDesignDocument {
  return {
    schemaVersion: 1,
    id: PROJECT,
    title: 'Mode 3 flyer',
    designType: 'event_flyer',
    canvas: { width: 1080, height: 1350, background: '#0B3D2E', bleed: 0 },
    direction: 'auto',
    palette: ['#0B3D2E', '#C9A227', '#FFFFFF'],
    layers: [
      textLayer(VENUE, 'Venue', 'Old Hall', 'editable'),
      textLayer(ORG, 'Organisation', 'Nur Centre', 'protected', { y: 100, fontId: 'inter-700', fontSize: 40 }),
      textLayer(ARABIC, 'Arabic title', 'نور', 'protected', { y: 200, fontId: 'noto-sans-arabic-700' }),
      shapeLayer(LOGO, 'Logo', 'protected', 40, 40, 120, 120),
      shapeLayer(DECOR, 'Decor', 'optional', 800, 100, 100, 100),
      textLayer(LOCKED, 'Footer', 'www.example.test', 'editable', { y: 1200, locked: true }),
    ],
  };
}

const ELEMENT_REGIONS = [
  { elementId: ORG, class: 'protected' as const, shape: 'rect' as const, geometry: { x: 0, y: 0, width: 1, height: 1 } },
  { elementId: null, class: 'optional' as const, shape: 'rect' as const, geometry: { x: 0.7, y: 0.05, width: 0.25, height: 0.2 } },
];

const REGION_ROWS: StudioRegion[] = [
  {
    id: REGION,
    projectId: PROJECT,
    assetId: null,
    elementId: ORG,
    class: 'protected',
    shape: 'rect',
    geometry: { x: 0, y: 0, width: 1, height: 1 },
    maskAssetId: null,
    confirmedBy: ACTOR,
    createdAt: '2026-12-22T00:00:00.000Z',
  },
];

function uploadRow(overrides: Partial<StudioAsset> = {}): StudioAsset {
  return {
    id: ASSET,
    projectId: PROJECT,
    kind: 'upload',
    storagePath: `actor/project/${ASSET}/hash.png`,
    sha256: 'a'.repeat(64),
    mime: 'image/png',
    width: 1080,
    height: 1350,
    bytes: 102400,
    source: 'user',
    rightsAttestedAt: '2026-12-22T00:00:00.000Z',
    createdAt: '2026-12-22T00:00:00.000Z',
    ...overrides,
  };
}

function baseJob(overrides: Partial<StudioJobRecord> = {}): StudioJobRecord {
  return {
    id: JOB,
    projectId: PROJECT,
    kind: 'edit',
    status: 'queued',
    idempotencyKey: 'mode3-key-1',
    payload: { mode: 'edit', instruction: 'Change the venue to New Hall' },
    result: null,
    resultVersionId: null,
    errorCode: null,
    creditHoldId: null,
    creditOutcome: null,
    attempts: 0,
    maxAttempts: 2,
    createdAt: '2026-12-22T00:00:00.000Z',
    updatedAt: '2026-12-22T00:00:00.000Z',
    ...overrides,
  };
}

function fakeRepo(
  options: {
    existing?: StudioJobRecord;
    projectMode?: string;
    hasVersion?: boolean;
    model?: StudioDesignModel | null;
    assets?: StudioAsset[];
    regions?: StudioRegion[];
  } = {},
) {
  const job: StudioJobRecord = { ...baseJob(), ...(options.existing ?? {}) };
  const savedVersions: unknown[] = [];
  const saveRegionCalls: unknown[] = [];
  const document = baseDocument();
  const repository: StudioRepository = {
    listProjects: vi.fn(),
    createProject: vi.fn(),
    getProject: vi.fn().mockResolvedValue({
      ok: true,
      value: {
        id: PROJECT,
        title: 'Mode 3 flyer',
        mode: options.projectMode ?? 'edit',
        designType: 'event_flyer',
        currentVersionId: options.hasVersion === false ? null : VERSION,
        status: 'active',
        createdAt: '2026-12-22T00:00:00.000Z',
        updatedAt: '2026-12-22T00:00:00.000Z',
        currentVersion:
          options.hasVersion === false
            ? null
            : {
                id: VERSION,
                projectId: PROJECT,
                version: 1,
                documentHash: 'a'.repeat(64),
                note: 'Test version',
                createdBy: ACTOR,
                createdAt: '2026-12-22T00:00:00.000Z',
                document,
              },
      },
    }),
    renameProject: vi.fn(),
    deleteProject: vi.fn(),
    listVersions: vi.fn(),
    saveVersion: vi.fn().mockImplementation(async (_actor, projectId, doc, note) => {
      savedVersions.push({ projectId, document: doc, note });
      return {
        ok: true,
        value: {
          id: VERSION,
          projectId,
          version: 2,
          documentHash: 'b'.repeat(64),
          note,
          createdBy: ACTOR,
          createdAt: '2026-12-22T00:00:00.000Z',
        },
      };
    }),
    restoreVersion: vi.fn(),
    getVersion: vi.fn(),
    listAssets: vi.fn().mockResolvedValue({ ok: true, value: options.assets ?? [] }),
    listFonts: vi.fn().mockResolvedValue(FONTS),
    createAsset: vi.fn(),
    listPublishedTemplates: vi.fn(),
    getPublishedTemplate: vi.fn(),
    adminListTemplates: vi.fn(),
    saveTemplate: vi.fn(),
    adminOverview: vi.fn(),
    setFeatureStudio: vi.fn(),
    setFontEnabled: vi.fn(),
    savePricing: vi.fn(),
    createJob: vi.fn().mockResolvedValue({ ok: true, value: { id: JOB } }),
    getJob: vi.fn().mockImplementation(async () => ({ ok: true, value: { ...job } })),
    placeJobHold: vi.fn().mockImplementation(async () => {
      job.creditHoldId = '66666666-6666-4666-8666-666666666666';
      job.creditOutcome = 'held';
      return { ok: true, value: { creditHoldId: job.creditHoldId } };
    }),
    captureJobHold: vi.fn().mockImplementation(async () => {
      job.creditOutcome = 'captured';
      return { ok: true, value: { creditsCharged: 10 } };
    }),
    finishJob: vi.fn().mockImplementation(async (_actor, _jobId, status, input) => {
      job.status = status;
      if (status === 'succeeded') {
        job.resultVersionId = input.versionId ?? null;
        job.result = input.result ?? null;
        job.errorCode = null;
      } else {
        job.result = input.result ?? null;
        job.errorCode = input.errorCode ?? null;
        if (job.creditHoldId) job.creditOutcome = 'released';
      }
      return { ok: true, value: { ...job } };
    }),
    cancelJob: vi.fn(),
    getDesignModel: vi.fn().mockResolvedValue({ ok: true, value: null }),
    getAnalysisModel: vi.fn().mockResolvedValue({
      ok: true,
      value: options.model === undefined ? MODEL : options.model,
    }),
    listRegions: vi.fn().mockResolvedValue({ ok: true, value: options.regions ?? REGION_ROWS }),
    saveRegions: vi.fn().mockImplementation(async (_actor, projectId, regions) => {
      saveRegionCalls.push({ projectId, regions });
      return {
        ok: true,
        value: (regions as { elementId: string | null; class: StudioRegion['class']; shape: StudioRegion['shape']; geometry: Record<string, unknown>; assetId?: string | null }[]).map(
          (region, index) => ({
            id: `88888888-8888-4888-8888-88888888888${index + 1}`,
            projectId,
            assetId: region.assetId ?? null,
            elementId: region.elementId || null,
            class: region.class,
            shape: region.shape,
            geometry: region.geometry,
            maskAssetId: null,
            confirmedBy: ACTOR,
            createdAt: '2026-12-22T00:00:00.000Z',
          }),
        ),
      };
    }),
  };
  return { repository, job, savedVersions, saveRegionCalls };
}

function fakeStorage(fail = false): StudioStorage & { calls: string[] } {
  const calls: string[] = [];
  return {
    calls,
    async upload() {
      return false;
    },
    async remove() {},
    async signedUrl(path) {
      if (fail) return null;
      calls.push(path);
      return { url: `https://storage.example.test/signed/${path}`, expiresAt: '2026-12-22T00:05:00.000Z' };
    },
  };
}

function providerReturning(text: string): StudioDesignProvider & { calls: { imageUrls?: string[]; prompt: string }[] } {
  const calls: { imageUrls?: string[]; prompt: string }[] = [];
  return {
    calls,
    async complete(request) {
      calls.push({ imageUrls: request.imageUrls, prompt: request.prompt });
      return { ok: true, text, inputTokens: 100, outputTokens: 80, latencyMs: 50, providerRequestId: 'req-1' };
    },
  };
}

const VENUE_PLAN = JSON.stringify({
  summary: 'Change the venue text',
  changes: [{ elementId: VENUE, field: 'text', value: 'New Hall' }],
  optionalSuggestions: [],
  protectedRequests: [],
});

describe('studio Mode 3 region validation and protection graph', () => {
  it('validates rect and polygon geometry in normalised coordinates', () => {
    expect(normalizeRectGeometry({ x: 0.1, y: 0.2, width: 0.5, height: 0.3 })).toEqual({ x: 0.1, y: 0.2, width: 0.5, height: 0.3 });
    expect(normalizeRectGeometry({ x: 0.8, y: 0, width: 0.5, height: 0.1 })).toBeNull();
    expect(normalizeRectGeometry({ x: -0.1, y: 0, width: 0.5, height: 0.1 })).toBeNull();
    expect(normalizeRectGeometry({ x: 0, y: 0, width: 0, height: 0.1 })).toBeNull();
    expect(normalizePolygonGeometry({ points: [[0, 0], [0.5, 0], [0.5, 0.5]] })).toEqual({ points: [[0, 0], [0.5, 0], [0.5, 0.5]] });
    expect(normalizePolygonGeometry({ points: [[0, 0], [0.5, 0]] })).toBeNull();
    expect(normalizePolygonGeometry({ points: [[0, 0], [0.5, 1.2], [0.5, 0.5]] })).toBeNull();
  });

  it('accepts element class rows and rejects invalid region lists', () => {
    const ok = parseMode3Regions([
      { elementId: ORG, class: 'protected' },
      { class: 'editable', shape: 'rect', geometry: { x: 0.05, y: 0.37, width: 0.9, height: 0.07 } },
      { class: 'optional', shape: 'polygon', geometry: { points: [[0.1, 0.1], [0.4, 0.1], [0.4, 0.3]] }, assetId: ASSET },
    ]);
    expect(ok.ok).toBe(true);
    if (!ok.ok) return;
    expect(ok.value[0]).toMatchObject({ elementId: ORG, class: 'protected', geometry: { x: 0, y: 0, width: 1, height: 1 } });
    expect(ok.value[2]).toMatchObject({ class: 'optional', shape: 'polygon', assetId: ASSET });
    expect(parseMode3Regions('nope')).toMatchObject({ ok: false, code: 'validation_failed' });
    expect(parseMode3Regions([{ class: 'public' }])).toMatchObject({ ok: false });
    expect(parseMode3Regions([{ class: 'editable', shape: 'rect', geometry: { x: 0.8, y: 0, width: 0.5, height: 0.1 } }])).toMatchObject({ ok: false });
    expect(parseMode3Regions([{ class: 'editable', shape: 'circle', geometry: { x: 0, y: 0, width: 1, height: 1 } }])).toMatchObject({ ok: false });
    expect(parseMode3Regions([{ class: 'editable', shape: 'rect', geometry: { x: 0, y: 0, width: 1, height: 1 }, assetId: 'not-a-uuid' }])).toMatchObject({ ok: false });
    expect(parseMode3Regions(Array.from({ length: MODE3_MAX_REGIONS + 1 }, () => ({ class: 'editable' })))).toMatchObject({ ok: false });
  });

  it('resolves element classes and geometric regions and lets Protected win on overlap', () => {
    const classes = resolveLayerClasses(baseDocument(), ELEMENT_REGIONS);
    expect(classes.get(VENUE)).toBe('editable');
    expect(classes.get(ORG)).toBe('protected');
    expect(classes.get(LOGO)).toBe('protected');
    expect(classes.get(DECOR)).toBe('optional');
    // An editable geometric region over a protected layer and a protected element row over an
    // optional region must never lower the protection.
    const overlap = resolveLayerClasses(baseDocument(), [
      ...ELEMENT_REGIONS,
      { elementId: null, class: 'editable' as const, shape: 'rect' as const, geometry: { x: 0, y: 0, width: 0.2, height: 0.2 } },
      { elementId: DECOR, class: 'protected' as const, shape: 'rect' as const, geometry: { x: 0, y: 0, width: 1, height: 1 } },
    ]);
    expect(overlap.get(LOGO)).toBe('protected');
    expect(overlap.get(DECOR)).toBe('protected');
    // A polygon region applies when it contains the layer centre.
    const polygon = resolveLayerClasses(baseDocument(), [
      { elementId: null, class: 'protected' as const, shape: 'polygon' as const, geometry: { points: [[0.05, 0.33], [0.95, 0.33], [0.95, 0.46], [0.05, 0.46]] } },
    ]);
    expect(polygon.get(VENUE)).toBe('protected');
    expect(polygon.get(DECOR)).toBe('optional');
  });
});

describe('studio Mode 3 plan parsing and deterministic apply', () => {
  it('drops invalid changes and keeps bounded valid ones', () => {
    const plan = parseMode3Plan(
      JSON.stringify({
        summary: 'Change venue colour and font',
        changes: [
          { elementId: VENUE, field: 'text', value: 'New Hall' },
          { elementId: VENUE, field: 'color', value: '#ff0000' },
          { elementId: VENUE, field: 'fontId', value: 'inter-700' },
          { elementId: VENUE, field: 'fontId', value: 'comic-sans' },
          { elementId: VENUE, field: 'fontSize', value: 9999 },
          { elementId: VENUE, field: 'protection', value: 'editable' },
          { elementId: 'not-a-uuid', field: 'text', value: 'Hack' },
          { elementId: ORG, field: 'text', value: 'Other' },
        ],
        optionalSuggestions: [{ elementId: DECOR, suggestion: 'Try a softer accent' }],
        protectedRequests: [{ elementId: ORG, reason: 'Instruction targets the organisation name' }],
      }),
      { fonts: FONTS, layerIds: [VENUE, ORG, DECOR] },
    );
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    expect(plan.value.changes).toEqual([
      { elementId: VENUE, field: 'text', value: 'New Hall' },
      { elementId: VENUE, field: 'color', value: '#FF0000' },
      { elementId: VENUE, field: 'fontId', value: 'inter-700' },
      { elementId: ORG, field: 'text', value: 'Other' },
    ]);
    expect(plan.value.optionalSuggestions).toEqual([{ elementId: DECOR, suggestion: 'Try a softer accent' }]);
    expect(plan.value.protectedRequests).toEqual([{ elementId: ORG, reason: 'Instruction targets the organisation name' }]);
    expect(parseMode3Plan('not json')).toMatchObject({ ok: false, code: 'invalid_output' });
    expect(parseMode3Plan('{}')).toMatchObject({ ok: false, code: 'invalid_output' });
  });

  it('applies a change only to an Editable layer and leaves every other layer untouched', () => {
    const before = baseDocument();
    const result = applyMode3Edit({
      document: before,
      plan: {
        summary: 'Change the venue',
        changes: [{ elementId: VENUE, field: 'text', value: 'New Hall' }],
        optionalSuggestions: [{ elementId: DECOR, suggestion: 'Soften the accent' }],
        protectedRequests: [],
      },
      regions: ELEMENT_REGIONS,
      fonts: FONTS,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.applied).toHaveLength(1);
    expect(result.value.protectedTargets).toEqual([]);
    expect(result.value.diffFlags).toEqual([]);
    expect(result.value.optionalSuggestions).toHaveLength(1);
    const afterLayers = result.value.document.layers as Record<string, unknown>[];
    expect(afterLayers.find((layer) => layer.id === VENUE)?.text).toBe('New Hall');
    for (const layer of before.layers as Record<string, unknown>[]) {
      if (layer.id === VENUE) continue;
      expect(afterLayers.find((item) => item.id === layer.id)).toEqual(layer);
    }
    expect(validateDesignDocument(result.value.document)).toMatchObject({ ok: true });
  });

  it('refuses a Protected target until the user explicitly confirms it', () => {
    const plan: Mode3Plan = {
      summary: 'Change the organisation name',
      changes: [{ elementId: ORG, field: 'text', value: 'Other Centre' }],
      optionalSuggestions: [],
      protectedRequests: [],
    };
    const blocked = applyMode3Edit({ document: baseDocument(), plan, regions: ELEMENT_REGIONS, fonts: FONTS });
    expect(blocked.ok).toBe(true);
    if (!blocked.ok) return;
    expect(blocked.value.applied).toHaveLength(0);
    expect(blocked.value.protectedTargets[0]).toMatchObject({ elementId: ORG });
    expect((blocked.value.document.layers as Record<string, unknown>[]).find((layer) => layer.id === ORG)?.text).toBe('Nur Centre');

    const confirmed = applyMode3Edit({
      document: baseDocument(),
      plan,
      regions: ELEMENT_REGIONS,
      fonts: FONTS,
      confirmProtected: [ORG],
    });
    expect(confirmed.ok).toBe(true);
    if (!confirmed.ok) return;
    expect(confirmed.value.applied).toHaveLength(1);
    expect(confirmed.value.protectedTargets).toEqual([]);
    expect(confirmed.value.diffFlags).toEqual([]);
  });

  it('never applies an Optional change without confirmation and applies it after confirmation', () => {
    const plan: Mode3Plan = {
      summary: 'Restyle decoration',
      changes: [{ elementId: DECOR, field: 'fill', value: '#000000' }],
      optionalSuggestions: [],
      protectedRequests: [],
    };
    const pending = applyMode3Edit({ document: baseDocument(), plan, regions: ELEMENT_REGIONS, fonts: FONTS });
    expect(pending.ok).toBe(true);
    if (!pending.ok) return;
    expect(pending.value.applied).toHaveLength(0);
    expect(pending.value.optionalSuggestions.some((item) => item.elementId === DECOR)).toBe(true);
    expect((pending.value.document.layers as Record<string, unknown>[]).find((layer) => layer.id === DECOR)?.fill).toBe('#C9A227');

    const confirmed = applyMode3Edit({
      document: baseDocument(),
      plan,
      regions: ELEMENT_REGIONS,
      fonts: FONTS,
      confirmOptional: [DECOR],
    });
    expect(confirmed.ok).toBe(true);
    if (!confirmed.ok) return;
    expect(confirmed.value.applied).toHaveLength(1);
    expect((confirmed.value.document.layers as Record<string, unknown>[]).find((layer) => layer.id === DECOR)?.fill).toBe('#000000');
  });

  it('refuses a locked layer and ignores fields that do not fit the layer type', () => {
    const result = applyMode3Edit({
      document: baseDocument(),
      plan: {
        summary: 'Edit locked footer and shape text',
        changes: [
          { elementId: LOCKED, field: 'text', value: 'Changed' },
          { elementId: DECOR, field: 'text', value: 'Not a text layer' },
        ],
        optionalSuggestions: [],
        protectedRequests: [],
      },
      regions: ELEMENT_REGIONS,
      fonts: FONTS,
      confirmOptional: [DECOR],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.applied).toHaveLength(0);
    expect(result.value.protectedTargets[0]).toMatchObject({ elementId: LOCKED });
    expect((result.value.document.layers as Record<string, unknown>[]).find((layer) => layer.id === LOCKED)?.text).toBe('www.example.test');
  });
});

describe('studio Mode 3 before/after diff flags', () => {
  const before = baseDocument();

  it('reports no flags for a clean edit of an authorised layer', () => {
    const after: StudioDesignDocument = {
      ...before,
      layers: (before.layers as Record<string, unknown>[]).map((layer) =>
        layer.id === VENUE ? { ...layer, text: 'New Hall' } : layer,
      ),
    };
    expect(
      detectMode3DiffFlags(before, after, { authorizedLayerIds: [VENUE], classes: resolveLayerClasses(before, ELEMENT_REGIONS), confirmedLayerIds: [] }),
    ).toEqual([]);
  });

  it('flags a synthetic change outside the authorised region and any protected change', () => {
    const classes = resolveLayerClasses(before, ELEMENT_REGIONS);
    const after: StudioDesignDocument = {
      ...before,
      layers: (before.layers as Record<string, unknown>[]).map((layer) => {
        if (layer.id === VENUE) return { ...layer, text: 'New Hall' };
        if (layer.id === LOGO) return { ...layer, fill: '#FF0000' };
        if (layer.id === ARABIC) return { ...layer, text: 'Changed' };
        if (layer.id === DECOR) return { ...layer, fill: '#000000' };
        if (layer.id === ORG) return { ...layer, color: '#000000' };
        return layer;
      }),
      palette: ['#000000'],
    };
    const flags = detectMode3DiffFlags(before, after, {
      authorizedLayerIds: [VENUE],
      classes,
      confirmedLayerIds: [],
    });
    expect(flags.some((flag) => flag.kind === 'protected_changed' && flag.target === 'Logo')).toBe(true);
    expect(flags.some((flag) => flag.kind === 'outside_authorised' && flag.target === 'document' && flag.fields.includes('palette'))).toBe(true);
    expect(flags.some((flag) => flag.kind === 'protected_changed' && flag.target === 'Arabic title')).toBe(true);
    expect(flags.some((flag) => flag.kind === 'protected_changed' && flag.target === 'Organisation')).toBe(true);
    expect(flags.some((flag) => flag.kind === 'optional_unconfirmed' && flag.target === 'Decor')).toBe(true);
    // Confirmations clear the protected/optional flags when the change is authorised.
    const confirmedFlags = detectMode3DiffFlags(
      before,
      { ...before, layers: (before.layers as Record<string, unknown>[]).map((layer) => (layer.id === ORG ? { ...layer, color: '#000000' } : layer)) },
      { authorizedLayerIds: [ORG], classes, confirmedLayerIds: [ORG] },
    );
    expect(confirmedFlags).toEqual([]);
  });
});

describe('studio Mode 3 quality check', () => {
  it('passes a clean edit and states the worker and flattened-image limits', () => {
    const before = baseDocument();
    const applied = applyMode3Edit({
      document: before,
      plan: { summary: 'Change venue', changes: [{ elementId: VENUE, field: 'text', value: 'New Hall' }], optionalSuggestions: [], protectedRequests: [] },
      regions: ELEMENT_REGIONS,
      fonts: FONTS,
    });
    expect(applied.ok).toBe(true);
    if (!applied.ok) return;
    const report = qualityCheckMode3({
      before,
      after: applied.value.document,
      plan: { summary: 'Change venue', changes: [], optionalSuggestions: [], protectedRequests: [] },
      applied: applied.value.applied,
      protectedTargets: [],
      diffFlags: [],
      fonts: FONTS,
      imageSupplied: true,
    });
    expect(report.passed).toBe(true);
    expect(report.aiAssisted).toBe(true);
    expect(report.checks.find((check) => check.id === 'instruction_scope')?.status).toBe('pass');
    expect(report.checks.find((check) => check.id === 'protection')?.status).toBe('pass');
    expect(report.checks.find((check) => check.id === 'diff_flags')?.status).toBe('pass');
    expect(report.unresolvedWarnings.some((warning) => warning.includes('flattened image'))).toBe(true);
    expect(report.unresolvedWarnings.some((warning) => warning.includes('OCR, segmentation, mask, compositing'))).toBe(true);
  });

  it('warns when an unintended change is flagged', () => {
    const before = baseDocument();
    const after: StudioDesignDocument = {
      ...before,
      layers: (before.layers as Record<string, unknown>[]).map((layer) => (layer.id === VENUE ? { ...layer, text: 'New Hall' } : layer)),
    };
    const flags = detectMode3DiffFlags(before, { ...after, title: 'Changed title' }, {
      authorizedLayerIds: [VENUE],
      classes: resolveLayerClasses(before, ELEMENT_REGIONS),
    });
    const report = qualityCheckMode3({
      before,
      after,
      plan: { summary: 'Change venue', changes: [], optionalSuggestions: [], protectedRequests: [] },
      applied: [{ elementId: VENUE, layerName: 'Venue', field: 'text', value: 'New Hall' }],
      protectedTargets: [],
      diffFlags: flags,
      fonts: FONTS,
      imageSupplied: false,
    });
    expect(flags.length).toBeGreaterThan(0);
    expect(report.checks.find((check) => check.id === 'diff_flags')?.status).toBe('warn');
    expect(report.passed).toBe(true);
    expect(report.unresolvedWarnings.some((warning) => warning.includes('flagged'))).toBe(true);
  });
});

describe('studio Mode 3 precision edit use case', () => {
  const instruction = 'Change the venue text to New Hall. Do not touch anything else.';

  it('applies an authorised edit, saves a version and captures the edit hold', async () => {
    const { repository, savedVersions } = fakeRepo();
    const provider = providerReturning(VENUE_PLAN);
    const result = await editStudioDesign(
      ACTOR,
      PROJECT,
      { instruction, idempotencyKey: 'mode3-key-1' },
      { repository, provider, storage: fakeStorage() },
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.job.status).toBe('succeeded');
    expect(result.value.job.resultVersionId).toBe(VERSION);
    expect(result.value.version?.id).toBe(VERSION);
    expect(result.value.qualityReport?.passed).toBe(true);
    expect(result.value.diffFlags).toEqual([]);
    expect(result.value.applied).toHaveLength(1);
    expect(provider.calls).toHaveLength(1);
    expect(provider.calls[0]?.imageUrls).toBeUndefined();
    expect(provider.calls[0]?.prompt).toContain(`element ${ORG}: protected (element class)`);
    expect(repository.placeJobHold).toHaveBeenCalledWith(ACTOR, JOB, 'edit');
    expect(repository.captureJobHold).toHaveBeenCalledWith(ACTOR, JOB);
    expect(repository.createJob).toHaveBeenCalledWith(
      ACTOR,
      PROJECT,
      'edit',
      'mode3-key-1',
      expect.objectContaining({ mode: 'edit', instruction, regionCount: 1 }),
    );
    expect(savedVersions).toHaveLength(1);
    expect((savedVersions[0] as { note: string }).note).toContain('precision edit');
    const saved = (savedVersions[0] as { document: Record<string, unknown> }).document;
    const layers = saved.layers as Record<string, unknown>[];
    expect(layers.find((layer) => layer.id === VENUE)?.text).toBe('New Hall');
    expect(layers.find((layer) => layer.id === ORG)?.text).toBe('Nur Centre');
  });

  it('sends an uploaded image as a signed vision URL to help locate the target', async () => {
    const { repository } = fakeRepo({ assets: [uploadRow()] });
    const provider = providerReturning(VENUE_PLAN);
    const storage = fakeStorage();
    const result = await editStudioDesign(
      ACTOR,
      PROJECT,
      { instruction, assetId: ASSET, idempotencyKey: 'mode3-key-asset' },
      { repository, provider, storage },
    );
    expect(result.ok).toBe(true);
    expect(storage.calls).toHaveLength(1);
    expect(provider.calls[0]?.imageUrls).toHaveLength(1);
    expect(provider.calls[0]?.imageUrls?.[0]).toContain('https://');
    expect(provider.calls[0]?.prompt).toContain('flattened design is attached');
    if (result.ok) {
      expect(result.value.qualityReport?.unresolvedWarnings.some((warning) => warning.includes('flattened image'))).toBe(true);
    }
  });

  it('refuses a flattened project with no editable document before any job or hold', async () => {
    const { repository } = fakeRepo({ hasVersion: false });
    const provider = providerReturning(VENUE_PLAN);
    const result = await editStudioDesign(ACTOR, PROJECT, { instruction }, { repository, provider, storage: fakeStorage() });
    expect(result).toMatchObject({ ok: false, code: 'flattened_image_unsupported' });
    expect(repository.createJob).not.toHaveBeenCalled();
    expect(repository.placeJobHold).not.toHaveBeenCalled();
    expect(provider.calls).toHaveLength(0);
  });

  it('fails a Protected target, releases the hold in full and saves no version', async () => {
    const { repository, savedVersions } = fakeRepo();
    const provider = providerReturning(
      JSON.stringify({
        summary: 'Change the organisation name',
        changes: [{ elementId: ORG, field: 'text', value: 'Other Centre' }],
        optionalSuggestions: [],
        protectedRequests: [],
      }),
    );
    const result = await editStudioDesign(ACTOR, PROJECT, { instruction }, { repository, provider, storage: fakeStorage() });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.job.status).toBe('failed');
    expect(result.value.job.errorCode).toBe('protected_target');
    expect(result.value.job.creditOutcome).toBe('released');
    expect(result.value.blockedProtected?.[0]?.elementId).toBe(ORG);
    expect(savedVersions).toHaveLength(0);
    expect(repository.captureJobHold).not.toHaveBeenCalled();
  });

  it('returns Optional suggestions without applying them and releases the hold', async () => {
    const { repository, savedVersions } = fakeRepo();
    const provider = providerReturning(
      JSON.stringify({
        summary: 'Restyle decoration',
        changes: [{ elementId: DECOR, field: 'fill', value: '#000000' }],
        optionalSuggestions: [],
        protectedRequests: [],
      }),
    );
    const result = await editStudioDesign(ACTOR, PROJECT, { instruction }, { repository, provider, storage: fakeStorage() });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.job.status).toBe('failed');
    expect(result.value.job.errorCode).toBe('confirmation_required');
    expect(result.value.optionalSuggestions?.some((item) => item.elementId === DECOR)).toBe(true);
    expect(savedVersions).toHaveLength(0);
  });

  it('fails a no-change plan and releases the hold', async () => {
    const { repository, savedVersions } = fakeRepo();
    const provider = providerReturning(JSON.stringify({ summary: 'Nothing to change', changes: [], optionalSuggestions: [], protectedRequests: [] }));
    const result = await editStudioDesign(ACTOR, PROJECT, { instruction }, { repository, provider, storage: fakeStorage() });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.job.status).toBe('failed');
    expect(result.value.job.errorCode).toBe('no_change');
    expect(savedVersions).toHaveLength(0);
  });

  it('saves supplied regions before the job and rejects invalid input before any job', async () => {
    const { repository, saveRegionCalls } = fakeRepo();
    const provider = providerReturning(VENUE_PLAN);
    const deps = { repository, provider, storage: fakeStorage() };
    expect(await editStudioDesign(ACTOR, PROJECT, { instruction: 'short' }, deps)).toMatchObject({ ok: false, code: 'validation_failed' });
    expect(await editStudioDesign(ACTOR, PROJECT, { instruction, regions: [{ class: 'public' }] }, deps)).toMatchObject({ ok: false, code: 'validation_failed' });
    expect(repository.createJob).not.toHaveBeenCalled();

    const okResult = await editStudioDesign(
      ACTOR,
      PROJECT,
      {
        instruction,
        regions: [{ elementId: ORG, class: 'protected' }],
        idempotencyKey: 'mode3-key-regions',
      },
      deps,
    );
    expect(okResult.ok).toBe(true);
    expect(saveRegionCalls).toHaveLength(1);
  });

  it('needs a vision model when an image is attached and rejects wrong mode and unattested images', async () => {
    const textOnly = fakeRepo({ model: TEXT_MODEL, assets: [uploadRow()] });
    const provider = providerReturning(VENUE_PLAN);
    const visionResult = await editStudioDesign(
      ACTOR,
      PROJECT,
      { instruction, assetId: ASSET, idempotencyKey: 'mode3-key-vision' },
      { repository: textOnly.repository, provider, storage: fakeStorage() },
    );
    expect(visionResult).toMatchObject({ ok: false, code: 'provider_unavailable' });
    expect(provider.calls).toHaveLength(0);
    expect(textOnly.repository.finishJob).toHaveBeenCalledWith(
      ACTOR,
      JOB,
      'failed',
      expect.objectContaining({ errorCode: 'model_unavailable' }),
    );

    const wrongMode = fakeRepo({ projectMode: 'create' });
    expect(
      await editStudioDesign(ACTOR, PROJECT, { instruction }, { repository: wrongMode.repository, provider, storage: fakeStorage() }),
    ).toMatchObject({ ok: false, code: 'validation_failed' });
    expect(wrongMode.repository.createJob).not.toHaveBeenCalled();

    const unattested = fakeRepo({ assets: [uploadRow({ rightsAttestedAt: null })] });
    expect(
      await editStudioDesign(
        ACTOR,
        PROJECT,
        { instruction, assetId: ASSET },
        { repository: unattested.repository, provider, storage: fakeStorage() },
      ),
    ).toMatchObject({ ok: false, code: 'rights_required' });
    expect(unattested.repository.createJob).not.toHaveBeenCalled();
  });

  it('releases the hold in full on a provider failure or unreadable output', async () => {
    const failing = fakeRepo();
    const provider: StudioDesignProvider = {
      complete: vi.fn().mockResolvedValue({ ok: false, code: 'provider_unavailable', message: 'Not available.' }),
    };
    const result = await editStudioDesign(ACTOR, PROJECT, { instruction, idempotencyKey: 'mode3-key-fail' }, {
      repository: failing.repository,
      provider,
      storage: fakeStorage(),
    });
    expect(result).toMatchObject({ ok: false, code: 'provider_error' });
    expect(failing.repository.finishJob).toHaveBeenCalledWith(
      ACTOR,
      JOB,
      'failed',
      expect.objectContaining({ errorCode: 'provider_unavailable' }),
    );
    expect(failing.savedVersions).toHaveLength(0);

    const badOutput = fakeRepo();
    const badProvider = providerReturning('not json');
    const badResult = await editStudioDesign(ACTOR, PROJECT, { instruction, idempotencyKey: 'mode3-key-bad' }, {
      repository: badOutput.repository,
      provider: badProvider,
      storage: fakeStorage(),
    });
    expect(badResult).toMatchObject({ ok: false, code: 'invalid_output' });
    expect(badOutput.repository.finishJob).toHaveBeenCalledWith(
      ACTOR,
      JOB,
      'failed',
      expect.objectContaining({ errorCode: 'invalid_edit_output' }),
    );
  });

  it('replays a finished edit job idempotently without a provider call', async () => {
    const finished = baseJob({
      status: 'succeeded',
      resultVersionId: VERSION,
      result: {
        mode: 'edit',
        edited: true,
        deliveredVersion: { id: VERSION, version: 2, documentHash: 'b'.repeat(64), note: 'AI-assisted: precision edit' },
        qualityReport: { passed: true },
        applied: [{ elementId: VENUE, layerName: 'Venue', field: 'text', value: 'New Hall' }],
        diffFlags: [],
      },
    });
    const { repository } = fakeRepo({ existing: finished });
    const provider = providerReturning(VENUE_PLAN);
    const result = await editStudioDesign(ACTOR, PROJECT, { instruction, idempotencyKey: 'mode3-key-1' }, {
      repository,
      provider,
      storage: fakeStorage(),
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.job.status).toBe('succeeded');
      expect(result.value.version?.id).toBe(VERSION);
      expect(result.value.applied).toHaveLength(1);
    }
    expect(provider.calls).toHaveLength(0);
    expect(repository.placeJobHold).not.toHaveBeenCalled();
  });
});

describe('studio Mode 3 regions use case', () => {
  it('saves valid regions and rejects invalid ones before the repository call', async () => {
    const { repository, saveRegionCalls } = fakeRepo();
    const ok = await saveStudioRegions(ACTOR, PROJECT, {
      regions: [{ elementId: ORG, class: 'protected' }],
    }, { repository });
    expect(ok.ok).toBe(true);
    if (ok.ok) expect(ok.value.regions).toHaveLength(1);
    expect(saveRegionCalls).toHaveLength(1);
    expect(await saveStudioRegions(ACTOR, PROJECT, { regions: [{ class: 'nope' }] }, { repository })).toMatchObject({
      ok: false,
      code: 'validation_failed',
    });
    expect(await saveStudioRegions(ACTOR, 'not-a-uuid', { regions: [] }, { repository })).toMatchObject({ ok: false, code: 'not_found' });
    expect(saveRegionCalls).toHaveLength(1);
  });

  it('lists saved regions and rejects a non-project id', async () => {
    const { repository } = fakeRepo();
    const listed = await listStudioRegions(ACTOR, PROJECT, { repository });
    expect(listed.ok).toBe(true);
    if (listed.ok) expect(listed.value[0]?.id).toBe(REGION);
    expect(await listStudioRegions(ACTOR, 'nope', { repository })).toMatchObject({ ok: false, code: 'not_found' });
  });
});
