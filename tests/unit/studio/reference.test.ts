import { describe, expect, it, vi } from 'vitest';
import { validateDesignDocument } from '@/modules/studio/application/document';
import {
  MODE4_ROLES,
  describeReferenceApplication,
  generateStudioReferenceDesign,
  parseMode4Interpretation,
  planMode4Document,
  qualityCheckMode4,
  type Mode4Interpretation,
} from '@/modules/studio/application/reference';
import { qualityCheckDesign } from '@/modules/studio/application/generate';
import type {
  StudioAsset,
  StudioDesignModel,
  StudioFont,
  StudioJobRecord,
} from '@/modules/studio/domain/studio';
import type { StudioRepository } from '@/modules/studio/ports/studio-repository';
import type { StudioDesignProvider } from '@/modules/studio/ports/studio-design-provider';
import type { StudioStorage } from '@/modules/studio/ports/studio-storage';

const ACTOR = '00000000-0000-0000-0000-000000000171';
const PROJECT = '11111111-1111-4111-8111-111111111111';
const JOB = '55555555-5555-4555-8555-555555555555';
const VERSION = '22222222-2222-4222-8222-222222222222';
const ASSET_LAYOUT = '44444444-4444-4444-8444-444444444441';
const ASSET_COLOUR = '44444444-4444-4444-8444-444444444442';
const ASSET_PHOTO = '44444444-4444-4444-8444-444444444443';

const FONTS: StudioFont[] = [
  { id: 'inter-400', family: 'Inter', weight: 400, style: 'normal', scripts: ['Latin'], filePath: '/fonts/studio/inter-latin-400-normal.woff2', licence: 'OFL-1.1', licenceSourceUrl: 'https://example.test', version: '5.1.0' },
  { id: 'inter-600', family: 'Inter', weight: 600, style: 'normal', scripts: ['Latin'], filePath: '/fonts/studio/inter-latin-600-normal.woff2', licence: 'OFL-1.1', licenceSourceUrl: 'https://example.test', version: '5.1.0' },
  { id: 'inter-700', family: 'Inter', weight: 700, style: 'normal', scripts: ['Latin'], filePath: '/fonts/studio/inter-latin-700-normal.woff2', licence: 'OFL-1.1', licenceSourceUrl: 'https://example.test', version: '5.1.0' },
  { id: 'noto-sans-arabic-400', family: 'Noto Sans Arabic', weight: 400, style: 'normal', scripts: ['Arabic'], filePath: '/fonts/studio/noto-sans-arabic-arabic-400-normal.woff2', licence: 'OFL-1.1', licenceSourceUrl: 'https://example.test', version: '5.1.0' },
  { id: 'noto-sans-arabic-700', family: 'Noto Sans Arabic', weight: 700, style: 'normal', scripts: ['Arabic'], filePath: '/fonts/studio/noto-sans-arabic-arabic-700-normal.woff2', licence: 'OFL-1.1', licenceSourceUrl: 'https://example.test', version: '5.1.0' },
  { id: 'noto-naskh-arabic-700', family: 'Noto Naskh Arabic', weight: 700, style: 'normal', scripts: ['Arabic'], filePath: '/fonts/studio/noto-naskh-arabic-arabic-700-normal.woff2', licence: 'OFL-1.1', licenceSourceUrl: 'https://example.test', version: '5.1.0' },
];

const MODEL: StudioDesignModel = {
  id: '77777777-7777-4777-8777-777777777777',
  provider: 'openai',
  modelId: 'gpt-vision-test',
  displayName: 'Test vision model',
  maxOutputTokens: 2048,
  role: 'vision',
};

const BASE_FIELDS = {
  title: 'Open day flyer',
  designType: 'event_flyer',
  purpose: 'Open day',
  audience: 'Families',
  style: 'clean modern',
  orientation: 'portrait' as const,
  palette: ['#1D2939', '#F79009', '#FFFFFF'],
  text: [
    { role: 'organisation', label: 'Organisation', value: 'Nur Centre' },
    { role: 'headline', label: 'Headline', value: 'Open Day 2027' },
    { role: 'detail', label: 'Detail', value: 'Saturday 10 April, 10 am' },
    { role: 'contact', label: 'Contact', value: '0800 000 0000' },
  ],
  missingCritical: [],
};

const REFERENCE_JSON = JSON.stringify({
  ...BASE_FIELDS,
  signals: {
    layout: { alignment: 'center', margin: 'wide' },
    colour: { palette: ['#0B3D2E', '#C9A227', '#F5F5F5'] },
    typography: { style: 'display' },
    decoration: { motif: 'stripes', density: 'high' },
    photo: { treatment: 'Place a portrait photo top right with a soft crop' },
  },
});

function referenceRow(id: string, overrides: Partial<StudioAsset> = {}): StudioAsset {
  return {
    id,
    projectId: PROJECT,
    kind: 'reference',
    storagePath: `actor/project/${id}/hash.png`,
    sha256: 'a'.repeat(64),
    mime: 'image/png',
    width: 1200,
    height: 800,
    bytes: 102400,
    source: 'user',
    rightsAttestedAt: '2026-12-21T00:00:00.000Z',
    createdAt: '2026-12-21T00:00:00.000Z',
    ...overrides,
  };
}

function baseJob(overrides: Partial<StudioJobRecord> = {}): StudioJobRecord {
  return {
    id: JOB,
    projectId: PROJECT,
    kind: 'generate',
    status: 'queued',
    idempotencyKey: 'mode4-key-1',
    payload: { brief: 'x', mode: 'reference', references: [] },
    result: null,
    resultVersionId: null,
    errorCode: null,
    creditHoldId: null,
    creditOutcome: null,
    attempts: 0,
    maxAttempts: 2,
    createdAt: '2026-12-21T00:00:00.000Z',
    updatedAt: '2026-12-21T00:00:00.000Z',
    ...overrides,
  };
}

function fakeRepo(
  options: {
    existing?: StudioJobRecord;
    projectMode?: string;
    model?: StudioDesignModel | null;
    assets?: StudioAsset[];
  } = {},
) {
  const job: StudioJobRecord = { ...baseJob(), ...(options.existing ?? {}) };
  const savedVersions: unknown[] = [];
  const finishCalls: { status: string; input: unknown }[] = [];
  const repository: StudioRepository = {
    listProjects: vi.fn(),
    createProject: vi.fn(),
    getProject: vi.fn().mockResolvedValue({
      ok: true,
      value: {
        id: PROJECT,
        title: 'Open day flyer',
        mode: options.projectMode ?? 'reference',
        designType: 'event_flyer',
        currentVersionId: null,
        status: 'active',
        createdAt: '2026-12-21T00:00:00.000Z',
        updatedAt: '2026-12-21T00:00:00.000Z',
        currentVersion: null,
      },
    }),
    renameProject: vi.fn(),
    deleteProject: vi.fn(),
    listVersions: vi.fn(),
    saveVersion: vi.fn().mockImplementation(async (_actor, projectId, document, note) => {
      savedVersions.push({ projectId, document, note });
      return {
        ok: true,
        value: { id: VERSION, projectId, version: 1, documentHash: 'a'.repeat(64), note, createdBy: ACTOR, createdAt: '2026-12-21T00:00:00.000Z' },
      };
    }),
    restoreVersion: vi.fn(),
    getVersion: vi.fn(),
    listAssets: vi.fn().mockResolvedValue({
      ok: true,
      value: options.assets ?? [referenceRow(ASSET_LAYOUT), referenceRow(ASSET_COLOUR), referenceRow(ASSET_PHOTO)],
    }),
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
      finishCalls.push({ status, input });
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
    getAnalysisModel: vi.fn().mockResolvedValue({ ok: true, value: options.model === undefined ? MODEL : options.model }),
    listRegions: vi.fn().mockResolvedValue({ ok: true, value: [] }),
    saveRegions: vi.fn().mockResolvedValue({ ok: true, value: [] }),
  };
  return { repository, job, savedVersions, finishCalls };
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
      return { url: `https://storage.example.test/signed/${path}`, expiresAt: '2026-12-21T00:05:00.000Z' };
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

describe('studio Mode 4 interpretation and role signals', () => {
  it('keeps signals only for the roles the user supplied', () => {
    const result = parseMode4Interpretation(REFERENCE_JSON, { title: 'fallback' }, ['colour', 'layout']);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.roles).toEqual(['layout', 'colour']);
    expect(result.value.signals.layout).toEqual({ alignment: 'center', margin: 'wide' });
    expect(result.value.signals.colour?.palette).toEqual(['#0B3D2E', '#C9A227', '#F5F5F5']);
    expect(result.value.signals.typography).toBeUndefined();
    expect(result.value.signals.decoration).toBeUndefined();
    expect(result.value.signals.photo).toBeUndefined();
    expect(result.value.palette[0]).toBe('#0B3D2E');
  });

  it('keeps the brief palette when no colour reference was supplied', () => {
    const result = parseMode4Interpretation(REFERENCE_JSON, { title: 'fallback' }, ['layout']);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.signals.colour).toBeUndefined();
    expect(result.value.palette).toEqual(BASE_FIELDS.palette);
  });

  it('rejects non-JSON model output', () => {
    const broken = parseMode4Interpretation('not json at all', { title: 'fallback' }, ['layout']);
    expect(broken).toMatchObject({ ok: false, code: 'invalid_output' });
  });
});

describe('studio Mode 4 planner applies each role to its own purpose', () => {
  let counter = 0;
  const newId = () => {
    counter += 1;
    return `33333333-3333-4333-8333-${String(counter).padStart(12, '0')}`;
  };
  const baseInterpretation = (roles: Mode4Interpretation['roles'], signals: Mode4Interpretation['signals']): Mode4Interpretation => ({
    ...BASE_FIELDS,
    text: BASE_FIELDS.text as Mode4Interpretation['text'],
    roles,
    signals,
  });
  const plan = (interpretation: Mode4Interpretation) => {
    counter = 0;
    return planMode4Document(interpretation, { projectId: PROJECT, title: 'Open day flyer', fonts: FONTS, newId });
  };
  const layersOf = (document: Record<string, unknown>) => document.layers as Record<string, unknown>[];

  it('applies a colour reference to palette and colours only', () => {
    const plain = plan(baseInterpretation([], {}));
    const coloured = plan(baseInterpretation(['colour'], { colour: { palette: ['#0B3D2E', '#C9A227'] } }));
    expect(coloured.canvas).toMatchObject({ background: '#0B3D2E' });
    expect(coloured.palette).not.toEqual(plain.palette);
    expect(layersOf(coloured).map((layer) => [layer.type, layer.name, layer.x, layer.y, layer.width, layer.height, layer.fontId, layer.align])).toEqual(
      layersOf(plain).map((layer) => [layer.type, layer.name, layer.x, layer.y, layer.width, layer.height, layer.fontId, layer.align]),
    );
    expect(validateDesignDocument(coloured)).toMatchObject({ ok: true });
  });

  it('applies a layout reference to text alignment and margins only', () => {
    const plain = plan(baseInterpretation([], {}));
    const laid = plan(baseInterpretation(['layout'], { layout: { alignment: 'center', margin: 'wide' } }));
    expect(laid.canvas).toEqual(plain.canvas);
    expect(laid.palette).toEqual(plain.palette);
    const plainLayers = layersOf(plain);
    const laidLayers = layersOf(laid);
    expect(laidLayers).toHaveLength(plainLayers.length);
    for (let index = 0; index < laidLayers.length; index += 1) {
      const before = plainLayers[index]!;
      const after = laidLayers[index]!;
      if (before.type === 'text') {
        expect(after.align).toBe('center');
        expect(Number(after.x)).toBe(Math.round(1080 * 0.12));
        expect(Number(after.width)).toBe(1080 - Math.round(1080 * 0.12) * 2);
        expect(after.fontId).toBe(before.fontId);
        expect(after.color).toBe(before.color);
      } else {
        expect(after).toEqual(before);
      }
    }
    expect(validateDesignDocument(laid)).toMatchObject({ ok: true });
  });

  it('applies a typography reference to approved font choices only', () => {
    const plain = plan(baseInterpretation([], {}));
    const typed = plan(baseInterpretation(['typography'], { typography: { style: 'display' } }));
    expect(typed.canvas).toEqual(plain.canvas);
    expect(typed.palette).toEqual(plain.palette);
    const plainLayers = layersOf(plain);
    const typedLayers = layersOf(typed);
    expect(typedLayers.map((layer) => layer.fontId)).not.toEqual(plainLayers.map((layer) => layer.fontId));
    for (let index = 0; index < typedLayers.length; index += 1) {
      const before = plainLayers[index]!;
      const after = typedLayers[index]!;
      expect({ ...after, fontId: before.fontId }).toEqual(before);
      if (after.type === 'text') {
        expect(FONTS.some((font) => font.id === after.fontId)).toBe(true);
      }
    }
  });

  it('applies a decoration reference to decorative shapes only, and keeps bounds valid', () => {
    const plain = plan(baseInterpretation([], {}));
    const decorated = plan(baseInterpretation(['decoration'], { decoration: { motif: 'stripes', density: 'high' } }));
    expect(decorated.canvas).toEqual(plain.canvas);
    expect(decorated.palette).toEqual(plain.palette);
    const plainLayers = layersOf(plain);
    const decoratedLayers = layersOf(decorated);
    expect(decoratedLayers.filter((layer) => layer.type === 'text')).toEqual(plainLayers.filter((layer) => layer.type === 'text'));
    expect(decoratedLayers.filter((layer) => layer.name === 'Decorative circle')).toHaveLength(0);
    expect(decoratedLayers.filter((layer) => String(layer.name ?? '').startsWith('Decorative stripe'))).toHaveLength(4);
    expect(decoratedLayers.find((layer) => layer.name === 'Contact band')).toEqual(plainLayers.find((layer) => layer.name === 'Contact band'));
    for (const layer of decoratedLayers) {
      expect(Number(layer.x) + Number(layer.width)).toBeLessThanOrEqual(1080);
      expect(Number(layer.y) + Number(layer.height)).toBeLessThanOrEqual(1350);
    }
    expect(validateDesignDocument(decorated)).toMatchObject({ ok: true });
    const none = plan(baseInterpretation(['decoration'], { decoration: { motif: 'none', density: 'low' } }));
    expect(layersOf(none).some((layer) => layer.name === 'Decorative circle' || layer.name === 'Top accent strip')).toBe(false);
  });

  it('keeps the design document unchanged for a photo reference (guidance only)', () => {
    const plain = plan(baseInterpretation([], {}));
    const photo = plan(baseInterpretation(['photo'], { photo: { treatment: 'Bright portrait at top right' } }));
    expect(photo).toEqual(plain);
  });
});

describe('studio Mode 4 quality check', () => {
  const interpretation: Mode4Interpretation = {
    ...BASE_FIELDS,
    text: BASE_FIELDS.text as Mode4Interpretation['text'],
    roles: ['layout', 'colour', 'photo'],
    signals: {
      layout: { alignment: 'center', margin: 'wide' },
      colour: { palette: ['#0B3D2E', '#C9A227'] },
      photo: { treatment: 'Bright portrait at top right' },
    },
  };
  let counter = 0;
  const newId = () => {
    counter += 1;
    return `33333333-3333-4333-8333-${String(counter).padStart(12, '0')}`;
  };

  it('passes and states role separation, no copied reference text and the photo limit', () => {
    counter = 0;
    const document = planMode4Document(interpretation, { projectId: PROJECT, title: 'Open day flyer', fonts: FONTS, newId });
    const report = qualityCheckMode4(document, interpretation, FONTS);
    expect(report.passed).toBe(true);
    expect(report.aiAssisted).toBe(true);
    const rolesCheck = report.checks.find((check) => check.id === 'reference_roles');
    expect(rolesCheck?.status).toBe('pass');
    expect(rolesCheck?.detail).toContain('layout → layout (text alignment and margins)');
    expect(rolesCheck?.detail).toContain('colour → colour palette');
    expect(rolesCheck?.detail).toContain('photo → photo placement guidance only');
    expect(report.unresolvedWarnings.some((warning) => warning.includes('text and logos inside references are not copied'))).toBe(true);
    expect(report.unresolvedWarnings.some((warning) => warning.includes('no raster image is generated'))).toBe(true);
    expect(describeReferenceApplication(interpretation)).toHaveLength(3);
  });

  it('warns when a supplied role returned no usable signal', () => {
    counter = 0;
    const noSignal: Mode4Interpretation = { ...interpretation, roles: ['layout'], signals: {} };
    const document = planMode4Document(noSignal, { projectId: PROJECT, title: 'Open day flyer', fonts: FONTS, newId });
    const report = qualityCheckMode4(document, noSignal, FONTS);
    const rolesCheck = report.checks.find((check) => check.id === 'reference_roles');
    expect(rolesCheck?.status).toBe('warn');
    expect(report.unresolvedWarnings.some((warning) => warning.includes('layout'))).toBe(true);
  });

  it('keeps the Mode 1 checks as the base of the report', () => {
    counter = 0;
    const document = planMode4Document(interpretation, { projectId: PROJECT, title: 'Open day flyer', fonts: FONTS, newId });
    const base = qualityCheckDesign(document, interpretation, FONTS);
    const report = qualityCheckMode4(document, interpretation, FONTS);
    for (const check of base.checks) {
      expect(report.checks.find((item) => item.id === check.id)?.status).toBe(check.status);
    }
    expect(MODE4_ROLES).toEqual(['layout', 'colour', 'typography', 'photo', 'decoration']);
  });
});

describe('studio Mode 4 reference generation use case', () => {
  const brief = 'Create an open day flyer for Nur Centre with date, time, venue and contact information.';
  const references = [
    { assetId: ASSET_LAYOUT, role: 'layout' },
    { assetId: ASSET_COLOUR, role: 'colour' },
    { assetId: ASSET_PHOTO, role: 'photo' },
  ];

  it('sends tagged references to the vision model, captures the hold and saves an editable version', async () => {
    const { repository, savedVersions } = fakeRepo();
    const provider = providerReturning(REFERENCE_JSON);
    const storage = fakeStorage();
    const result = await generateStudioReferenceDesign(
      ACTOR,
      PROJECT,
      { brief, references, idempotencyKey: 'mode4-key-1' },
      { repository, provider, storage },
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.job.status).toBe('succeeded');
    expect(result.value.job.resultVersionId).toBe(VERSION);
    expect(result.value.version?.id).toBe(VERSION);
    expect(result.value.qualityReport?.passed).toBe(true);
    expect(provider.calls).toHaveLength(1);
    expect(provider.calls[0]?.imageUrls).toHaveLength(3);
    expect(provider.calls[0]?.imageUrls?.[0]).toContain('https://');
    expect(provider.calls[0]?.prompt).toContain('Reference image 1: role layout.');
    expect(provider.calls[0]?.prompt).toContain('Reference image 3: role photo.');
    expect(repository.placeJobHold).toHaveBeenCalledWith(ACTOR, JOB, 'reference');
    expect(repository.captureJobHold).toHaveBeenCalledWith(ACTOR, JOB);
    expect(repository.createJob).toHaveBeenCalledWith(
      ACTOR,
      PROJECT,
      'generate',
      'mode4-key-1',
      expect.objectContaining({ mode: 'reference', brief, references }),
    );
    expect(savedVersions).toHaveLength(1);
    expect((savedVersions[0] as { note: string }).note).toContain('role-tagged references (layout, colour, photo');
    const savedDocument = (savedVersions[0] as { document: Record<string, unknown> }).document;
    const savedLayers = savedDocument.layers as Record<string, unknown>[];
    const textValues = savedLayers.filter((layer) => layer.type === 'text').map((layer) => layer.text);
    expect(textValues.every((value) => BASE_FIELDS.text.some((field) => field.value === value))).toBe(true);
    expect((savedDocument.canvas as Record<string, unknown>).background).toBe('#0B3D2E');
    expect(repository.finishJob).toHaveBeenCalledWith(
      ACTOR,
      JOB,
      'succeeded',
      expect.objectContaining({
        versionId: VERSION,
        result: expect.objectContaining({
          mode: 'reference',
          references: [
            expect.objectContaining({ assetId: ASSET_LAYOUT, role: 'layout' }),
            expect.objectContaining({ assetId: ASSET_COLOUR, role: 'colour' }),
            expect.objectContaining({ assetId: ASSET_PHOTO, role: 'photo' }),
          ],
        }),
      }),
    );
  });

  it('refuses invalid references, wrong project mode and unattested assets before any job', async () => {
    const { repository } = fakeRepo();
    const provider = providerReturning(REFERENCE_JSON);
    const storage = fakeStorage();
    const deps = { repository, provider, storage };
    expect(await generateStudioReferenceDesign(ACTOR, PROJECT, { brief, references: [] }, deps)).toMatchObject({
      ok: false,
      code: 'validation_failed',
    });
    expect(
      await generateStudioReferenceDesign(ACTOR, PROJECT, { brief, references: [{ assetId: ASSET_LAYOUT, role: 'logo' }] }, deps),
    ).toMatchObject({ ok: false, code: 'validation_failed' });
    expect(
      await generateStudioReferenceDesign(
        ACTOR,
        PROJECT,
        { brief, references: [{ assetId: ASSET_LAYOUT, role: 'layout' }, { assetId: ASSET_COLOUR, role: 'layout' }] },
        deps,
      ),
    ).toMatchObject({ ok: false, code: 'validation_failed' });
    expect(
      await generateStudioReferenceDesign(
        ACTOR,
        PROJECT,
        { brief, references: [{ assetId: ASSET_LAYOUT, role: 'layout' }, { assetId: ASSET_LAYOUT, role: 'colour' }] },
        deps,
      ),
    ).toMatchObject({ ok: false, code: 'validation_failed' });
    expect(
      await generateStudioReferenceDesign(
        ACTOR,
        PROJECT,
        { brief, references: [{ assetId: '44444444-4444-4444-8444-444444444449', role: 'layout' }] },
        deps,
      ),
    ).toMatchObject({ ok: false, code: 'not_found' });
    expect(repository.createJob).not.toHaveBeenCalled();
    const create = fakeRepo({ projectMode: 'create' });
    expect(
      await generateStudioReferenceDesign(
        ACTOR,
        PROJECT,
        { brief, references: [{ assetId: ASSET_LAYOUT, role: 'layout' }] },
        { ...deps, repository: create.repository },
      ),
    ).toMatchObject({ ok: false, code: 'validation_failed' });
    const unattested = fakeRepo({ assets: [referenceRow(ASSET_LAYOUT, { rightsAttestedAt: null })] });
    expect(
      await generateStudioReferenceDesign(
        ACTOR,
        PROJECT,
        { brief, references: [{ assetId: ASSET_LAYOUT, role: 'layout' }] },
        { ...deps, repository: unattested.repository },
      ),
    ).toMatchObject({ ok: false, code: 'rights_required' });
  });

  it('needs a vision model and releases the hold when none is available', async () => {
    const { repository } = fakeRepo({
      model: { ...MODEL, role: 'fast_text' },
    });
    const provider = providerReturning(REFERENCE_JSON);
    const result = await generateStudioReferenceDesign(
      ACTOR,
      PROJECT,
      { brief, references: [{ assetId: ASSET_LAYOUT, role: 'layout' }], idempotencyKey: 'mode4-key-2' },
      { repository, provider, storage: fakeStorage() },
    );
    expect(result).toMatchObject({ ok: false, code: 'provider_unavailable' });
    expect(repository.finishJob).toHaveBeenCalledWith(ACTOR, JOB, 'failed', expect.objectContaining({ errorCode: 'model_unavailable' }));
    expect(provider.calls).toHaveLength(0);
  });

  it('releases the hold in full on a provider failure', async () => {
    const { repository, savedVersions } = fakeRepo();
    const provider: StudioDesignProvider = {
      complete: vi.fn().mockResolvedValue({ ok: false, code: 'provider_unavailable', message: 'Not available.' }),
    };
    const result = await generateStudioReferenceDesign(
      ACTOR,
      PROJECT,
      { brief, references: [{ assetId: ASSET_LAYOUT, role: 'layout' }], idempotencyKey: 'mode4-key-3' },
      { repository, provider, storage: fakeStorage() },
    );
    expect(result).toMatchObject({ ok: false, code: 'provider_error' });
    expect(repository.finishJob).toHaveBeenCalledWith(ACTOR, JOB, 'failed', expect.objectContaining({ errorCode: 'provider_unavailable' }));
    expect(savedVersions).toHaveLength(0);
  });

  it('fails before the provider call when a reference image cannot be signed', async () => {
    const { repository } = fakeRepo();
    const provider = providerReturning(REFERENCE_JSON);
    const result = await generateStudioReferenceDesign(
      ACTOR,
      PROJECT,
      { brief, references: [{ assetId: ASSET_LAYOUT, role: 'layout' }], idempotencyKey: 'mode4-key-4' },
      { repository, provider, storage: fakeStorage(true) },
    );
    expect(result).toMatchObject({ ok: false, code: 'storage_unavailable' });
    expect(provider.calls).toHaveLength(0);
    expect(repository.captureJobHold).not.toHaveBeenCalled();
  });

  it('asks only critical questions and saves no version', async () => {
    const { repository, savedVersions } = fakeRepo();
    const question = { field: 'contact', question: 'What contact details should appear?' };
    const provider = providerReturning(JSON.stringify({ ...JSON.parse(REFERENCE_JSON), text: [], missingCritical: [question] }));
    const result = await generateStudioReferenceDesign(
      ACTOR,
      PROJECT,
      { brief, references: [{ assetId: ASSET_LAYOUT, role: 'layout' }], idempotencyKey: 'mode4-key-5' },
      { repository, provider, storage: fakeStorage() },
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.clarifyingQuestions).toEqual([question]);
    expect(result.value.job.errorCode).toBe('needs_clarification');
    expect(result.value.job.creditOutcome).toBe('released');
    expect(savedVersions).toHaveLength(0);
  });

  it('replays a finished job idempotently without a provider call', async () => {
    const finished = baseJob({ status: 'succeeded', resultVersionId: VERSION, result: { qualityReport: { passed: true } } });
    const { repository } = fakeRepo({ existing: finished });
    const provider = providerReturning(REFERENCE_JSON);
    const result = await generateStudioReferenceDesign(
      ACTOR,
      PROJECT,
      { brief, references: [{ assetId: ASSET_LAYOUT, role: 'layout' }], idempotencyKey: 'mode4-key-1' },
      { repository, provider, storage: fakeStorage() },
    );
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.job.status).toBe('succeeded');
    expect(provider.calls).toHaveLength(0);
    expect(repository.placeJobHold).not.toHaveBeenCalled();
  });
});
