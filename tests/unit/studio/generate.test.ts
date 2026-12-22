import { describe, expect, it, vi } from 'vitest';
import { validateDesignDocument } from '@/modules/studio/application/document';
import {
  cancelStudioJob,
  contrastRatio,
  generateStudioDesign,
  getStudioJob,
  parseMode1Interpretation,
  planMode1Document,
  qualityCheckDesign,
  type Mode1Interpretation,
} from '@/modules/studio/application/generate';
import type { StudioDesignModel, StudioFont, StudioJobRecord, StudioResult } from '@/modules/studio/domain/studio';
import type { StudioRepository } from '@/modules/studio/ports/studio-repository';
import type { StudioDesignProvider } from '@/modules/studio/ports/studio-design-provider';

const ACTOR = '00000000-0000-0000-0000-000000000171';
const PROJECT = '11111111-1111-4111-8111-111111111111';
const JOB = '55555555-5555-4555-8555-555555555555';
const VERSION = '22222222-2222-4222-8222-222222222222';

const FONTS: StudioFont[] = [
  { id: 'inter-400', family: 'Inter', weight: 400, style: 'normal', scripts: ['Latin'], filePath: '/fonts/studio/inter-latin-400-normal.woff2', licence: 'OFL-1.1', licenceSourceUrl: 'https://example.test', version: '5.1.0' },
  { id: 'inter-600', family: 'Inter', weight: 600, style: 'normal', scripts: ['Latin'], filePath: '/fonts/studio/inter-latin-600-normal.woff2', licence: 'OFL-1.1', licenceSourceUrl: 'https://example.test', version: '5.1.0' },
  { id: 'inter-700', family: 'Inter', weight: 700, style: 'normal', scripts: ['Latin'], filePath: '/fonts/studio/inter-latin-700-normal.woff2', licence: 'OFL-1.1', licenceSourceUrl: 'https://example.test', version: '5.1.0' },
  { id: 'noto-sans-arabic-400', family: 'Noto Sans Arabic', weight: 400, style: 'normal', scripts: ['Arabic'], filePath: '/fonts/studio/noto-sans-arabic-arabic-400-normal.woff2', licence: 'OFL-1.1', licenceSourceUrl: 'https://example.test', version: '5.1.0' },
  { id: 'noto-naskh-arabic-700', family: 'Noto Naskh Arabic', weight: 700, style: 'normal', scripts: ['Arabic'], filePath: '/fonts/studio/noto-naskh-arabic-arabic-700-normal.woff2', licence: 'OFL-1.1', licenceSourceUrl: 'https://example.test', version: '5.1.0' },
];

const MODEL: StudioDesignModel = {
  id: '77777777-7777-4777-8777-777777777777',
  provider: 'openai',
  modelId: 'gpt-test',
  displayName: 'Test text model',
  maxOutputTokens: 2048,
};

const BRIEF_JSON = JSON.stringify({
  title: 'Ramadan lecture flyer',
  designType: 'event_flyer',
  purpose: 'Ramadan lecture',
  audience: 'general public',
  style: 'premium islamic',
  orientation: 'portrait',
  palette: ['#0B3D2E', '#C9A227', '#FFFFFF'],
  text: [
    { role: 'organisation', label: 'Organisation', value: 'Nur Islamic Centre' },
    { role: 'headline', label: 'Title', value: 'رمضان lecture' },
    { role: 'detail', label: 'Date', value: 'Friday 12 March, 5:00 pm' },
    { role: 'contact', label: 'Contact', value: '0800 000 0000 · info@example.test' },
  ],
  missingCritical: [],
});

function baseJob(overrides: Partial<StudioJobRecord> = {}): StudioJobRecord {
  return {
    id: JOB,
    projectId: PROJECT,
    kind: 'generate',
    status: 'queued',
    idempotencyKey: 'mode1-key-1',
    payload: { brief: 'x', mode: 'create' },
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

function fakeRepo(options: { existing?: StudioJobRecord; projectMode?: string; model?: StudioDesignModel | null } = {}) {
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
        title: 'Ramadan flyer',
        mode: options.projectMode ?? 'create',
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
    saveVersion: vi.fn().mockImplementation(async (_actor, projectId, document) => {
      savedVersions.push({ projectId, document });
      return {
        ok: true,
        value: { id: VERSION, projectId, version: 1, documentHash: 'a'.repeat(64), note: 'AI-assisted', createdBy: ACTOR, createdAt: '2026-12-21T00:00:00.000Z' },
      };
    }),
    restoreVersion: vi.fn(),
    getVersion: vi.fn(),
    listAssets: vi.fn(),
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
    cancelJob: vi.fn().mockImplementation(async () => {
      job.status = 'cancelled';
      job.errorCode = 'cancelled';
      if (job.creditHoldId) job.creditOutcome = 'released';
      return { ok: true, value: { ...job } };
    }),
    getDesignModel: vi.fn().mockResolvedValue({ ok: true, value: options.model === undefined ? MODEL : options.model }),
    getAnalysisModel: vi.fn().mockResolvedValue({ ok: true, value: null }),
    listRegions: vi.fn().mockResolvedValue({ ok: true, value: [] }),
    saveRegions: vi.fn().mockResolvedValue({ ok: true, value: [] }),
  };
  return { repository, job, savedVersions, finishCalls };
}

function providerReturning(text: string): StudioDesignProvider & { calls: unknown[] } {
  const calls: unknown[] = [];
  return {
    calls,
    async complete(request) {
      calls.push(request);
      return { ok: true, text, inputTokens: 100, outputTokens: 80, latencyMs: 50, providerRequestId: 'req-1' };
    },
  };
}

describe('studio Mode 1 brief interpretation', () => {
  it('parses the model JSON into bounded fields, palette and questions', () => {
    const result = parseMode1Interpretation(
      '```json\n' + JSON.stringify({
        title: '  Ramadan <flyer>  ',
        designType: 'event_flyer',
        purpose: 'Lecture',
        audience: 'Public',
        style: 'premium islamic',
        orientation: 'square',
        palette: ['#0b3d2e', 'not-a-colour', '#C9A227'],
        text: [
          { role: 'detail', label: 'Date', value: '  12 March  ' },
          { role: 'unknown', label: 'Venue', value: '<b>Hall</b>' },
        ],
        missingCritical: [{ field: 'contact', question: 'What contact number should appear?' }, { field: 'x', question: '' }],
      }) + '\n```',
      { title: 'fallback', designType: 'flyer' },
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.title).toBe('Ramadan flyer');
    expect(result.value.orientation).toBe('square');
    expect(result.value.palette[0]).toBe('#0B3D2E');
    expect(result.value.palette).toHaveLength(3);
    expect(result.value.text[0]).toEqual({ role: 'headline', label: 'Date', value: '12 March' });
    expect(result.value.text[1]).toEqual({ role: 'detail', label: 'Venue', value: 'bHall/b' });
    expect(result.value.missingCritical).toEqual([{ field: 'contact', question: 'What contact number should appear?' }]);
  });

  it('asks for main text when none was supplied, and refuses non-JSON output', () => {
    const empty = parseMode1Interpretation(JSON.stringify({ title: 'T', text: [], missingCritical: [] }), { title: 'fallback' });
    expect(empty.ok).toBe(true);
    if (empty.ok) expect(empty.value.missingCritical[0]).toMatchObject({ field: 'text' });
    const broken = parseMode1Interpretation('not json at all', { title: 'fallback' });
    expect(broken).toMatchObject({ ok: false, code: 'invalid_output' });
  });
});

describe('studio Mode 1 planner and quality check', () => {
  const interpretation: Mode1Interpretation = {
    title: 'Ramadan lecture flyer',
    designType: 'event_flyer',
    purpose: 'Ramadan lecture',
    audience: 'general public',
    style: 'premium islamic',
    orientation: 'portrait',
    palette: ['#0B3D2E', '#C9A227', '#FFFFFF'],
    text: [
      { role: 'organisation', label: 'Organisation', value: 'Nur Islamic Centre' },
      { role: 'headline', label: 'Title', value: 'رمضان lecture' },
      { role: 'detail', label: 'Date', value: 'Friday 12 March, 5:00 pm' },
      { role: 'contact', label: 'Contact', value: '0800 000 0000 · info@example.test' },
    ],
    missingCritical: [],
  };
  let counter = 0;
  const newId = () => {
    counter += 1;
    return `33333333-3333-4333-8333-${String(counter).padStart(12, '0')}`;
  };

  it('composes a valid editable document with Arabic fonts, RTL and real text', () => {
    counter = 0;
    const document = planMode1Document(interpretation, { projectId: PROJECT, title: 'Ramadan flyer', fonts: FONTS, newId });
    expect(validateDesignDocument(document)).toMatchObject({ ok: true });
    expect(document.direction).toBe('rtl');
    const layers = document.layers as Record<string, unknown>[];
    const texts = layers.filter((layer) => layer.type === 'text');
    expect(texts).toHaveLength(4);
    expect(texts.find((layer) => layer.name === 'Headline')?.fontId).toBe('noto-naskh-arabic-700');
    expect(texts.find((layer) => layer.name === 'Details')?.fontId).toBe('noto-sans-arabic-400');
    expect(texts.every((layer) => layer.protection === 'editable' && layer.locked === false)).toBe(true);
    expect(layers.filter((layer) => layer.type === 'shape').length).toBe(3);
    for (const layer of layers) {
      expect(Number(layer.x)).toBeGreaterThanOrEqual(0);
      expect(Number(layer.y)).toBeGreaterThanOrEqual(0);
      expect(Number(layer.x) + Number(layer.width)).toBeLessThanOrEqual(1080);
      expect(Number(layer.y) + Number(layer.height)).toBeLessThanOrEqual(1350);
    }
  });

  it('uses Latin fonts and landscape size when asked, and keeps contrast readable', () => {
    counter = 0;
    const latin: Mode1Interpretation = {
      ...interpretation,
      orientation: 'landscape',
      palette: ['#101828', '#F79009', '#FFFFFF'],
      text: [
        { role: 'headline', label: 'Headline', value: 'Open Day 2027' },
        { role: 'detail', label: 'Detail', value: 'Saturday 10 April, 10 am' },
      ],
    };
    const document = planMode1Document(latin, { projectId: PROJECT, title: 'Open day', fonts: FONTS, newId });
    expect(document.canvas).toMatchObject({ width: 1200, height: 675 });
    const layers = document.layers as Record<string, unknown>[];
    expect(layers.find((layer) => layer.name === 'Headline')?.fontId).toBe('inter-700');
    const report = qualityCheckDesign(document, latin, FONTS);
    expect(report.passed).toBe(true);
    expect(report.aiAssisted).toBe(true);
    expect(report.checks.find((check) => check.id === 'text_accuracy')?.status).toBe('pass');
    expect(report.unresolvedWarnings.some((warning) => warning.includes('image generation'))).toBe(true);
  });

  it('flags low contrast and text overflow honestly', () => {
    const document = planMode1Document(interpretation, { projectId: PROJECT, title: 't', fonts: FONTS, newId });
    const layers = document.layers as Record<string, unknown>[];
    const textLayer = layers.find((layer) => layer.type === 'text') as Record<string, unknown>;
    textLayer.color = '#777777';
    (document.canvas as Record<string, unknown>).background = '#808080';
    textLayer.height = 10;
    const report = qualityCheckDesign(document, interpretation, FONTS);
    expect(report.passed).toBe(false);
    expect(report.checks.find((check) => check.id === 'contrast')?.status).toBe('fail');
    expect(report.checks.find((check) => check.id === 'overflow')?.status).toBe('warn');
    expect(report.checks.find((check) => check.id === 'fonts')?.status).toBe('pass');
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 1);
  });
});

describe('studio Mode 1 generation use case', () => {
  const brief = 'Create a Ramadan lecture flyer for Nur Islamic Centre with date and contact.';

  it('delivers an editable version, captures the hold and returns a quality report', async () => {
    const { repository, savedVersions } = fakeRepo();
    const provider = providerReturning(BRIEF_JSON);
    const result = await generateStudioDesign(ACTOR, PROJECT, { brief, idempotencyKey: 'mode1-key-1' }, { repository, provider });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.job.status).toBe('succeeded');
    expect(result.value.job.resultVersionId).toBe(VERSION);
    expect(result.value.version?.id).toBe(VERSION);
    expect(result.value.qualityReport?.passed).toBe(true);
    expect(result.value.clarifyingQuestions).toBeUndefined();
    expect(savedVersions).toHaveLength(1);
    expect(repository.captureJobHold).toHaveBeenCalledWith(ACTOR, JOB);
    expect(repository.finishJob).toHaveBeenCalledWith(ACTOR, JOB, 'succeeded', expect.objectContaining({ versionId: VERSION }));
    expect(provider.calls).toHaveLength(1);
  });

  it('asks only critical questions, releases the hold and saves no version', async () => {
    const { repository, savedVersions } = fakeRepo();
    const question = { field: 'contact', question: 'What contact details should appear?' };
    const provider = providerReturning(JSON.stringify({ ...JSON.parse(BRIEF_JSON), text: [], missingCritical: [question] }));
    const result = await generateStudioDesign(ACTOR, PROJECT, { brief: 'Create a business flyer for my fashion company.', idempotencyKey: 'mode1-key-2' }, { repository, provider });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.clarifyingQuestions).toEqual([question]);
    expect(result.value.job.status).toBe('failed');
    expect(result.value.job.errorCode).toBe('needs_clarification');
    expect(result.value.job.creditOutcome).toBe('released');
    expect(savedVersions).toHaveLength(0);
    expect(repository.captureJobHold).not.toHaveBeenCalled();
  });

  it('releases the hold in full on a provider failure', async () => {
    const { repository, savedVersions } = fakeRepo();
    const provider: StudioDesignProvider = {
      complete: vi.fn().mockResolvedValue({ ok: false, code: 'provider_unavailable', message: 'Design generation is not available right now.' }),
    };
    const result = await generateStudioDesign(ACTOR, PROJECT, { brief, idempotencyKey: 'mode1-key-3' }, { repository, provider });
    expect(result).toMatchObject({ ok: false, code: 'provider_error' });
    expect(repository.finishJob).toHaveBeenCalledWith(ACTOR, JOB, 'failed', expect.objectContaining({ errorCode: 'provider_unavailable' }));
    expect(savedVersions).toHaveLength(0);
  });

  it('refuses invalid input and non-create projects before any job or hold', async () => {
    const { repository } = fakeRepo();
    const provider = providerReturning(BRIEF_JSON);
    expect(await generateStudioDesign(ACTOR, PROJECT, { brief: 'too short' }, { repository, provider })).toMatchObject({ ok: false, code: 'validation_failed' });
    expect(repository.createJob).not.toHaveBeenCalled();
    expect(await generateStudioDesign(ACTOR, 'not-a-uuid', { brief: 'x'.repeat(30) }, { repository, provider })).toMatchObject({ ok: false, code: 'not_found' });
    const analyse = fakeRepo({ projectMode: 'analyse' });
    expect(await generateStudioDesign(ACTOR, PROJECT, { brief: 'x'.repeat(30) }, { repository: analyse.repository, provider })).toMatchObject({ ok: false, code: 'validation_failed' });
  });

  it('replays a finished job idempotently without a provider call', async () => {
    const finished = baseJob({ status: 'succeeded', resultVersionId: VERSION, result: { qualityReport: { passed: true } } });
    const { repository } = fakeRepo({ existing: finished });
    const provider = providerReturning(BRIEF_JSON);
    const result = await generateStudioDesign(ACTOR, PROJECT, { brief, idempotencyKey: 'mode1-key-1' }, { repository, provider });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.job.status).toBe('succeeded');
    expect(provider.calls).toHaveLength(0);
    expect(repository.placeJobHold).not.toHaveBeenCalled();
  });

  it('reports a missing design model and releases the hold', async () => {
    const { repository } = fakeRepo({ model: null });
    const provider = providerReturning(BRIEF_JSON);
    const result = await generateStudioDesign(ACTOR, PROJECT, { brief, idempotencyKey: 'mode1-key-4' }, { repository, provider });
    expect(result).toMatchObject({ ok: false, code: 'provider_unavailable' });
    expect(repository.finishJob).toHaveBeenCalledWith(ACTOR, JOB, 'failed', expect.objectContaining({ errorCode: 'model_unavailable' }));
    expect(provider.calls).toHaveLength(0);
  });

  it('validates job ids and cancels a job for its owner only', async () => {
    const { repository } = fakeRepo();
    const result: StudioResult<StudioJobRecord> = await getStudioJob(ACTOR, PROJECT, 'bad', { repository });
    expect(result).toMatchObject({ ok: false, code: 'not_found' });
    const cancelled = await cancelStudioJob(ACTOR, PROJECT, JOB, { repository });
    expect(cancelled).toMatchObject({ ok: true, value: { status: 'cancelled' } });
    expect(repository.cancelJob).toHaveBeenCalledWith(ACTOR, JOB);
  });
});
