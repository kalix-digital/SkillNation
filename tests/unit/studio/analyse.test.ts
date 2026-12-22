import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  parseStudioReport,
  reviewStudioProject,
  summariseDocumentForConsultation,
} from '@/modules/studio/application/analyse';
import type {
  StudioAsset,
  StudioDesignModel,
  StudioJobRecord,
  StudioProject,
} from '@/modules/studio/domain/studio';
import type { StudioRepository } from '@/modules/studio/ports/studio-repository';
import type { StudioDesignProvider } from '@/modules/studio/ports/studio-design-provider';
import type { StudioStorage } from '@/modules/studio/ports/studio-storage';

const ACTOR = '00000000-0000-0000-0000-000000000181';
const PROJECT = '11111111-1111-4111-8111-111111111111';
const JOB = '55555555-5555-4555-8555-555555555555';
const ASSET = '44444444-4444-4444-8444-444444444444';

const VISION_MODEL: StudioDesignModel = {
  id: '77777777-7777-4777-8777-777777777777',
  provider: 'openai',
  modelId: 'gpt-vision-test',
  displayName: 'Test vision model',
  maxOutputTokens: 2048,
  role: 'vision',
};
const TEXT_MODEL: StudioDesignModel = {
  ...VISION_MODEL,
  id: '88888888-8888-4888-8888-888888888888',
  modelId: 'gpt-text-test',
  displayName: 'Test text model',
  role: 'fast_text',
};

const ASSET_ROW: StudioAsset = {
  id: ASSET,
  projectId: PROJECT,
  kind: 'upload',
  storagePath: `${ACTOR}/${PROJECT}/${ASSET}/${'a'.repeat(64)}.png`,
  sha256: 'a'.repeat(64),
  mime: 'image/png',
  width: 1080,
  height: 1350,
  bytes: 1234,
  source: 'user',
  rightsAttestedAt: '2026-12-21T00:00:00.000Z',
  createdAt: '2026-12-21T00:00:00.000Z',
};

const ANALYSIS_SECTION_IDS = [
  'composition',
  'typography',
  'fontChoices',
  'colour',
  'imageQuality',
  'alignment',
  'spacing',
  'hierarchy',
  'branding',
  'readability',
  'presentation',
];

function reportJson(kind: 'analysis' | 'consultation') {
  const sections =
    kind === 'analysis'
      ? ANALYSIS_SECTION_IDS.map((id) => ({
          id,
          summary: `Observations about ${id}.`,
          strengths: [`Good ${id}.`],
          suggestions: [`Improve ${id}.`],
        }))
      : [
          {
            id: 'colour',
            summary: 'The palette is coherent but dark text on green is weak.',
            strengths: ['Consistent green and gold.'],
            suggestions: ['Use white body text on the dark green background.'],
          },
        ];
  return JSON.stringify({
    title: kind === 'analysis' ? 'Flyer analysis' : 'Colour advice',
    overview: 'A clear and useful report.',
    sections,
    priorities: ['Fix body-text contrast.', 'Shorten the headline.'],
  });
}

function baseJob(overrides: Partial<StudioJobRecord> = {}): StudioJobRecord {
  return {
    id: JOB,
    projectId: PROJECT,
    kind: 'analyze',
    status: 'queued',
    idempotencyKey: 'review-key-1',
    payload: {},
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

function fakeRepo(options: {
  projectMode?: 'analyse' | 'consult';
  existing?: StudioJobRecord;
  model?: StudioDesignModel | null;
  assets?: StudioAsset[];
  currentVersion?: StudioProject['currentVersion'];
} = {}) {
  const job: StudioJobRecord = { ...baseJob(), ...(options.existing ?? {}) };
  const projectMode = options.projectMode ?? 'analyse';
  const repository = {
    listProjects: vi.fn(),
    createProject: vi.fn(),
    getProject: vi.fn().mockResolvedValue({
      ok: true,
      value: {
        id: PROJECT,
        title: 'Existing flyer',
        mode: projectMode,
        designType: 'event_flyer',
        currentVersionId: options.currentVersion ? '22222222-2222-4222-8222-222222222222' : null,
        status: 'active',
        createdAt: '2026-12-21T00:00:00.000Z',
        updatedAt: '2026-12-21T00:00:00.000Z',
        currentVersion:
          'currentVersion' in options
            ? options.currentVersion
            : projectMode === 'consult'
              ? {
                  id: '22222222-2222-4222-8222-222222222222',
                  projectId: PROJECT,
                  version: 1,
                  documentHash: 'b'.repeat(64),
                  note: null,
                  createdBy: ACTOR,
                  createdAt: '2026-12-21T00:00:00.000Z',
                  document: {
                    schemaVersion: 1,
                    id: PROJECT,
                    title: 'Open Day flyer',
                    designType: 'event_flyer',
                    canvas: { width: 1080, height: 1350, background: '#0B3D2E', bleed: 0 },
                    direction: 'auto',
                    palette: ['#0B3D2E', '#C9A227', '#FFFFFF'],
                    layers: [
                      { id: 'l1', type: 'text', name: 'Headline', text: 'Open Day', x: 80, y: 100, width: 920, height: 160, fontId: 'inter-700', fontSize: 72, lineHeight: 1.15, color: '#777777', align: 'start', z: 1, protection: 'editable', locked: false, hidden: false, opacity: 1, radius: 0 },
                    ],
                  },
                }
              : null,
      },
    }),
    renameProject: vi.fn(),
    deleteProject: vi.fn(),
    listVersions: vi.fn(),
    saveVersion: vi.fn(),
    restoreVersion: vi.fn(),
    getVersion: vi.fn(),
    listAssets: vi.fn().mockResolvedValue({ ok: true, value: options.assets ?? [ASSET_ROW] }),
    listFonts: vi.fn().mockResolvedValue([]),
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
    getDesignModel: vi.fn().mockResolvedValue({ ok: true, value: TEXT_MODEL }),
    getAnalysisModel: vi.fn().mockResolvedValue({
      ok: true,
      value: options.model === undefined ? VISION_MODEL : options.model,
    }),
    listRegions: vi.fn().mockResolvedValue({ ok: true, value: [] }),
    saveRegions: vi.fn().mockResolvedValue({ ok: true, value: [] }),
  } as unknown as StudioRepository;
  return { repository, job };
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

const SIGNED_URL = 'https://storage.example.test/signed/image.png?token=abc';
const storage: StudioStorage & { calls: unknown[] } = {
  calls: [],
  upload: vi.fn().mockResolvedValue(true),
  remove: vi.fn().mockResolvedValue(undefined),
  signedUrl: vi.fn().mockImplementation(async (path, ttl) => {
    storage.calls.push({ path, ttl });
    return { url: SIGNED_URL, expiresAt: '2026-12-21T00:05:00.000Z' };
  }),
};

beforeEach(() => {
  storage.calls.length = 0;
});

describe('studio review report parsing', () => {
  it('parses a full Mode 2 analysis report with limits and no edit', () => {
    const result = parseStudioReport(reportJson('analysis'), 'analysis', { title: 'fallback', imageSupplied: true });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.kind).toBe('analysis');
    expect(result.value.sections).toHaveLength(11);
    expect(result.value.sections[0]).toMatchObject({ id: 'composition', label: 'Composition' });
    expect(result.value.priorities).toEqual(['Fix body-text contrast.', 'Shorten the headline.']);
    expect(result.value.aiAssisted).toBe(true);
    expect(result.value.edited).toBe(false);
    expect(result.value.limits.some((line) => line.includes('not changed'))).toBe(true);
    expect(result.value.limits.some((line) => line.includes('No OCR'))).toBe(true);
  });

  it('accepts bounded free-topic Mode 5 sections and drops unknown analysis ids', () => {
    const consult = parseStudioReport(reportJson('consultation'), 'consultation', { title: 'fallback', imageSupplied: false });
    expect(consult.ok).toBe(true);
    if (consult.ok) {
      expect(consult.value.kind).toBe('consultation');
      expect(consult.value.sections[0]?.label).toBe('Colour');
      expect(consult.value.limits.some((line) => line.includes('No OCR'))).toBe(false);
    }
    const partial = parseStudioReport(
      JSON.stringify({
        overview: 'ok',
        sections: [{ id: 'composition', summary: 'a' }, { id: 'invented', summary: 'b' }],
      }),
      'analysis',
      { title: 'fallback', imageSupplied: true },
    );
    expect(partial).toMatchObject({ ok: false, code: 'invalid_output' });
  });

  it('refuses non-JSON, empty overview and script-bearing labels safely', () => {
    expect(parseStudioReport('no json', 'analysis', { title: 't', imageSupplied: true })).toMatchObject({
      ok: false,
      code: 'invalid_output',
    });
    expect(
      parseStudioReport(JSON.stringify({ overview: '', sections: [] }), 'consultation', { title: 't', imageSupplied: false }),
    ).toMatchObject({ ok: false, code: 'invalid_output' });
    const xss = parseStudioReport(
      JSON.stringify({
        overview: '<b>ok</b>',
        sections: [{ id: 'colour', label: '<i>Colour</i>', summary: '<script>x</script>Fine', suggestions: ['<x>'] }],
      }),
      'consultation',
      { title: 't', imageSupplied: false },
    );
    expect(xss.ok).toBe(true);
    if (xss.ok) {
      expect(xss.value.overview).toBe('bok/b');
      expect(xss.value.sections[0]?.summary).toBe('scriptx/scriptFine');
      expect(xss.value.limits.join(' ')).not.toContain('<');
    }
  });
});

describe('studio Mode 2 analysis use case', () => {
  it('sends a signed image URL to the vision model, captures the hold and changes nothing', async () => {
    const { repository } = fakeRepo();
    const provider = providerReturning(reportJson('analysis'));
    const result = await reviewStudioProject(
      ACTOR,
      PROJECT,
      { mode: 'analyse', assetId: ASSET, question: 'Is the headline readable?', idempotencyKey: 'review-key-1' },
      { repository, provider, storage },
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.job.status).toBe('succeeded');
    expect(result.value.job.resultVersionId).toBeNull();
    expect(result.value.report?.kind).toBe('analysis');
    expect(result.value.job.result).toMatchObject({ mode: 'analyse', aiAssisted: true, edited: false, creditsCharged: 10 });
    expect(repository.createJob).toHaveBeenCalledWith(ACTOR, PROJECT, 'analyze', 'review-key-1', {
      mode: 'analyse',
      assetId: ASSET,
      question: 'Is the headline readable?',
    });
    expect(repository.placeJobHold).toHaveBeenCalledWith(ACTOR, JOB, 'analyse');
    expect(repository.captureJobHold).toHaveBeenCalledWith(ACTOR, JOB);
    expect(repository.saveVersion).not.toHaveBeenCalled();
    expect(repository.finishJob).toHaveBeenCalledWith(
      ACTOR,
      JOB,
      'succeeded',
      expect.objectContaining({ result: expect.objectContaining({ edited: false }) }),
    );
    expect(storage.calls).toEqual([{ path: ASSET_ROW.storagePath, ttl: 300 }]);
    expect(provider.calls).toHaveLength(1);
    const call = provider.calls[0] as { imageUrls?: string[]; prompt: string; systemPrompt: string };
    expect(call.imageUrls).toEqual([SIGNED_URL]);
    expect(call.prompt).toContain('Is the headline readable?');
    expect(call.systemPrompt).toContain('untrusted data');
  });

  it('needs a vision model for image analysis and releases the hold when none is enabled', async () => {
    const { repository } = fakeRepo({ model: TEXT_MODEL });
    const provider = providerReturning(reportJson('analysis'));
    const result = await reviewStudioProject(
      ACTOR,
      PROJECT,
      { mode: 'analyse', assetId: ASSET, idempotencyKey: 'review-key-2' },
      { repository, provider, storage },
    );
    expect(result).toMatchObject({ ok: false, code: 'provider_unavailable' });
    expect(repository.finishJob).toHaveBeenCalledWith(ACTOR, JOB, 'failed', expect.objectContaining({ errorCode: 'model_unavailable' }));
    expect(provider.calls).toHaveLength(0);
    expect(repository.captureJobHold).not.toHaveBeenCalled();
  });

  it('releases the hold in full on provider failure and on an unreadable report', async () => {
    const { repository } = fakeRepo();
    const failing: StudioDesignProvider = {
      complete: vi.fn().mockResolvedValue({ ok: false, code: 'provider_unavailable', message: 'not available' }),
    };
    const failed = await reviewStudioProject(
      ACTOR,
      PROJECT,
      { mode: 'analyse', assetId: ASSET, idempotencyKey: 'review-key-3' },
      { repository, provider: failing, storage },
    );
    expect(failed).toMatchObject({ ok: false, code: 'provider_error' });
    expect(repository.captureJobHold).not.toHaveBeenCalled();

    const second = fakeRepo();
    const broken = providerReturning('not json');
    const invalid = await reviewStudioProject(
      ACTOR,
      PROJECT,
      { mode: 'analyse', assetId: ASSET, idempotencyKey: 'review-key-4' },
      { repository: second.repository, provider: broken, storage },
    );
    expect(invalid).toMatchObject({ ok: false, code: 'invalid_output' });
    expect(second.repository.finishJob).toHaveBeenCalledWith(
      ACTOR,
      JOB,
      'failed',
      expect.objectContaining({ errorCode: 'invalid_report_output' }),
    );
    expect(second.repository.captureJobHold).not.toHaveBeenCalled();
  });

  it('refuses invalid input, wrong project mode and foreign images before any job', async () => {
    const { repository } = fakeRepo();
    const provider = providerReturning(reportJson('analysis'));
    const deps = { repository, provider, storage };
    expect(await reviewStudioProject(ACTOR, 'bad-id', {}, deps)).toMatchObject({ ok: false, code: 'not_found' });
    expect(await reviewStudioProject(ACTOR, PROJECT, { mode: 'analyse' }, deps)).toMatchObject({
      ok: false,
      code: 'validation_failed',
    });
    expect(
      await reviewStudioProject(ACTOR, PROJECT, { mode: 'consult', question: 'Is this good?' }, deps),
    ).toMatchObject({ ok: false, code: 'validation_failed' });
    expect(
      await reviewStudioProject(ACTOR, PROJECT, { mode: 'analyse', assetId: 'nope' }, deps),
    ).toMatchObject({ ok: false, code: 'validation_failed' });
    const foreign = fakeRepo({ assets: [] });
    expect(
      await reviewStudioProject(ACTOR, PROJECT, { mode: 'analyse', assetId: ASSET }, { ...deps, repository: foreign.repository }),
    ).toMatchObject({ ok: false, code: 'not_found' });
    expect(repository.createJob).not.toHaveBeenCalled();
  });

  it('replays a finished job idempotently without a provider call', async () => {
    const finished = baseJob({
      status: 'succeeded',
      result: { mode: 'analyse', report: { kind: 'analysis', title: 'Saved', overview: 'x', sections: [], priorities: [], aiAssisted: true, edited: false, limits: [] } },
    });
    const { repository } = fakeRepo({ existing: finished });
    const provider = providerReturning(reportJson('analysis'));
    const result = await reviewStudioProject(
      ACTOR,
      PROJECT,
      { mode: 'analyse', assetId: ASSET, idempotencyKey: 'review-key-1' },
      { repository, provider, storage },
    );
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.report?.title).toBe('Saved');
    expect(provider.calls).toHaveLength(0);
    expect(repository.placeJobHold).not.toHaveBeenCalled();
  });
});

describe('studio Mode 5 consultation use case', () => {
  it('answers about the current project design as text with no image and no change', async () => {
    const { repository } = fakeRepo({ projectMode: 'consult' });
    const provider = providerReturning(reportJson('consultation'));
    const result = await reviewStudioProject(
      ACTOR,
      PROJECT,
      { mode: 'consult', question: 'Is the green and gold colour combination suitable?', idempotencyKey: 'review-key-5' },
      { repository, provider, storage },
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.report?.kind).toBe('consultation');
    expect(result.value.job.resultVersionId).toBeNull();
    expect(repository.placeJobHold).toHaveBeenCalledWith(ACTOR, JOB, 'consult');
    expect(repository.saveVersion).not.toHaveBeenCalled();
    expect(storage.calls).toHaveLength(0);
    const call = provider.calls[0] as { imageUrls?: string[]; prompt: string };
    expect(call.imageUrls).toBeUndefined();
    expect(call.prompt).toContain('Open Day flyer');
    expect(call.prompt).toContain('Is the green and gold colour combination suitable?');
  });

  it('uses a signed image URL and the vision model when an image is chosen', async () => {
    const { repository } = fakeRepo({ projectMode: 'consult' });
    const provider = providerReturning(reportJson('consultation'));
    const result = await reviewStudioProject(
      ACTOR,
      PROJECT,
      { mode: 'consult', assetId: ASSET, question: 'What should I improve first on this flyer?', idempotencyKey: 'review-key-6' },
      { repository, provider, storage },
    );
    expect(result.ok).toBe(true);
    const call = provider.calls[0] as { imageUrls?: string[] };
    expect(call.imageUrls).toEqual([SIGNED_URL]);

    const textOnly = fakeRepo({ projectMode: 'consult', model: TEXT_MODEL });
    const visionNeeded = providerReturning(reportJson('consultation'));
    const blocked = await reviewStudioProject(
      ACTOR,
      PROJECT,
      { mode: 'consult', assetId: ASSET, question: 'What should I improve first on this flyer?', idempotencyKey: 'review-key-7' },
      { repository: textOnly.repository, provider: visionNeeded, storage },
    );
    expect(blocked).toMatchObject({ ok: false, code: 'provider_unavailable' });
    expect(visionNeeded.calls).toHaveLength(0);
  });

  it('refuses a short question, a project without a design or image, and a missing signed URL', async () => {
    const { repository } = fakeRepo({ projectMode: 'consult' });
    const provider = providerReturning(reportJson('consultation'));
    expect(await reviewStudioProject(ACTOR, PROJECT, { mode: 'consult', question: 'hi' }, { repository, provider, storage })).toMatchObject({
      ok: false,
      code: 'validation_failed',
    });
    const empty = fakeRepo({ projectMode: 'consult', currentVersion: null });
    expect(
      await reviewStudioProject(
        ACTOR,
        PROJECT,
        { mode: 'consult', question: 'How can I improve this design overall?' },
        { repository: empty.repository, provider, storage },
      ),
    ).toMatchObject({ ok: false, code: 'validation_failed' });
    const noSign = { ...storage, signedUrl: vi.fn().mockResolvedValue(null) };
    const blocked = await reviewStudioProject(
      ACTOR,
      PROJECT,
      { mode: 'consult', assetId: ASSET, question: 'How can I improve this flyer overall?' },
      { repository, provider, storage: noSign },
    );
    expect(blocked).toMatchObject({ ok: false, code: 'storage_unavailable' });
    expect(provider.calls).toHaveLength(0);
  });

  it('bounds the design summary text for the prompt', () => {
    const summary = summariseDocumentForConsultation({
      title: 'Open Day',
      designType: 'event_flyer',
      canvas: { width: 1080, height: 1350, background: '#0B3D2E' },
      palette: ['#0B3D2E', 'not-a-colour', '#FFFFFF'],
      layers: [
        { type: 'text', name: 'Headline', text: 'Open Day'.repeat(400), fontId: 'inter-700', fontSize: 72, color: '#FFFFFF' },
        { type: 'shape', shape: 'rect', fill: '#C9A227', x: 0, y: 0, width: 1080, height: 12 },
      ],
    });
    expect(summary.length).toBeLessThanOrEqual(12000);
    const parsed = JSON.parse(summary) as { palette: string[]; layerCount: number; layers: { text: string }[] };
    expect(parsed.palette).toEqual(['#0B3D2E', '#FFFFFF']);
    expect(parsed.layerCount).toBe(2);
    expect(parsed.layers[0]?.text.length).toBeLessThanOrEqual(600);
  });
});
