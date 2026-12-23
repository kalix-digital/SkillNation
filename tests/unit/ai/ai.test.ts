import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/modules/ai/adapters/postgres-ai-repository', () => ({
  postgresAiRepository: {
    listModels: vi.fn(),
    saveModel: vi.fn(),
    setModelEnabled: vi.fn(),
    listPresets: vi.fn(),
    savePreset: vi.fn(),
    listPrompts: vi.fn(),
    createPrompt: vi.fn(),
    savePromptDraft: vi.fn(),
    publishPromptVersion: vi.fn(),
    archivePromptVersion: vi.fn(),
    rollbackPrompt: vi.fn(),
    listControls: vi.fn(),
    setControl: vi.fn(),
    listPackages: vi.fn(),
    listActivePackages: vi.fn(),
    issuePromotionalCredits: vi.fn(),
    adjustCredits: vi.fn(),
    saveCreditPackage: vi.fn(),
    listRateCard: vi.fn(),
    setRateCard: vi.fn(),
    setFxRate: vi.fn(),
    listReports: vi.fn(),
    reviewReport: vi.fn(),
    getMyUsage: vi.fn(),
    getMyCredits: vi.fn(),
    listMyCreditEntries: vi.fn(),
    listCreditAccounts: vi.fn(),
    listCreditEntriesAdmin: vi.fn(),
    listCreditSales: vi.fn(),
    listUsageCost: vi.fn(),
    listCostDaily: vi.fn(),
    listNegativeMarginRuns: vi.fn(),
    getSupportDiagnostics: vi.fn(),
    beginRun: vi.fn(),
    getRunContext: vi.fn(),
    completeRun: vi.fn(),
    failRun: vi.fn(),
    cancelRun: vi.fn(),
    expireDueLots: vi.fn(),
    refreshUsageDaily: vi.fn(),
  },
}));

const { postgresAiRepository: repo } = await import('@/modules/ai/adapters/postgres-ai-repository');
const mockRepo = repo as unknown as { [K in keyof typeof repo]: ReturnType<typeof vi.fn> };

const rules = await import('@/modules/ai/application/credit-rules');
const { runAssistantTurn, refusalMessage, spendCapReached } = await import(
  '@/modules/ai/application/orchestrate-run'
);
const manage = await import('@/modules/ai/application/manage-ai');
const { createStubAiProvider } = await import('@/modules/ai/adapters/stub-ai-provider');
const { parseJobDay, runDailyAiJobs } = await import('@/modules/ai/application/jobs');

const ACTOR = '00000000-0000-0000-0000-000000000131';
const CONV = '11111111-1111-4111-8111-111111111111';
const RUN = '22222222-2222-4222-8222-222222222222';
const MODEL = '33333333-3333-4333-8333-333333333333';

const context = {
  runId: RUN,
  modelRowId: MODEL,
  modelId: 'gpt-test-mini',
  provider: 'openai' as const,
  role: 'fast_text' as const,
  displayName: 'Test Fast',
  inputUsdPerMillion: 0.15,
  outputUsdPerMillion: 0.6,
  imageUsdPerUnit: null,
  presetKey: 'general',
  maxOutputTokens: 2000,
  systemPrompt: 'You are the SkillNation assistant.',
  status: 'reserved',
};

beforeEach(() => {
  for (const fn of Object.values(mockRepo)) fn.mockReset();
});

describe('AI credit arithmetic (SN-FS-AIC-001 §5.3, §6.2)', () => {
  it('rounds up to a whole credit with minimum 1', () => {
    expect(rules.ceilCredits(1.44)).toBe(2);
    expect(rules.ceilCredits(0.01)).toBe(1);
    expect(rules.ceilCredits(3)).toBe(3);
    expect(rules.ceilCredits(0)).toBe(0);
    expect(rules.ceilCredits(-5)).toBe(0);
    expect(rules.ceilCredits(Number.NaN)).toBe(0);
  });

  it('computes provider cost in USD micros from model prices', () => {
    const model = { inputUsdPerMillion: 0.15, outputUsdPerMillion: 0.6, imageUsdPerUnit: 0.04 };
    expect(rules.providerCostUsdMicros(model, { inputTokens: 2000, outputTokens: 500, imageUnits: 0 })).toBe(
      300 + 300,
    );
    expect(rules.providerCostUsdMicros(model, { inputTokens: 0, outputTokens: 0, imageUnits: 2 })).toBe(80000);
    expect(
      rules.providerCostUsdMicros({ inputUsdPerMillion: 0.15, outputUsdPerMillion: 0.6, imageUsdPerUnit: null }, {
        inputTokens: 0,
        outputTokens: 0,
        imageUnits: 1,
      }),
    ).toBe(0);
  });

  it('matches the worked example: $0.15/$0.60, FX 1600, 50% margin gives 2 credits', () => {
    const model = { inputUsdPerMillion: 0.15, outputUsdPerMillion: 0.6, imageUsdPerUnit: null };
    const usage = { inputTokens: 2000, outputTokens: 500, imageUnits: 0 };
    expect(rules.creditsFromProviderCost(model, usage, 1600, 50)).toBe(2);
    expect(rules.creditsFromRateCard(usage, {
      inputCreditsPer1k: 1,
      outputCreditsPer1k: 2,
      imageCreditsPerUnit: null,
    })).toBe(3);
    expect(rules.estimateHoldCredits(model, 2000, 2000, 1600, 50)).toBeGreaterThanOrEqual(1);
    expect(rules.estimateHoldCredits(model, 0, 0, 1600, 50)).toBe(0);
    expect(rules.estimateHoldCredits(model, 1000, 1000, 1600, 50, {
      inputCreditsPer1k: 1,
      outputCreditsPer1k: 2,
      imageCreditsPerUnit: 5,
    })).toBe(3);
  });

  it('allocates first-expiry-first-out and refuses an overdraft', () => {
    const lots = [
      { id: 'b', remainingCredits: 10, expiresAt: '2027-03-01T00:00:00Z' },
      { id: 'a', remainingCredits: 5, expiresAt: '2027-01-01T00:00:00Z' },
      { id: 'c', remainingCredits: 0, expiresAt: '2026-12-01T00:00:00Z' },
    ];
    const result = rules.allocateFefo(lots, 8);
    expect(result).toEqual({ ok: true, slices: [{ lotId: 'a', amount: 5 }, { lotId: 'b', amount: 3 }] });
    expect(rules.allocateFefo(lots, 20)).toEqual({ ok: false });
    expect(rules.allocateFefo(lots, 0)).toEqual({ ok: false });
    expect(rules.allocateFefo(lots, 1.5)).toEqual({ ok: false });
    // equal expiry falls back to id order
    expect(
      rules.allocateFefo(
        [
          { id: 'z', remainingCredits: 2, expiresAt: '2027-01-01T00:00:00Z' },
          { id: 'm', remainingCredits: 2, expiresAt: '2027-01-01T00:00:00Z' },
        ],
        1,
      ),
    ).toEqual({ ok: true, slices: [{ lotId: 'm', amount: 1 }] });
  });

  it('classifies age from date of birth and text presets for minors', () => {
    const today = new Date('2026-12-18T00:00:00Z');
    expect(rules.ageCategory('2020-01-01', today)).toBe('under_13');
    expect(rules.ageCategory('2014-12-17', today)).toBe('under_13');
    expect(rules.ageCategory('2013-12-18', today)).toBe('minor');
    expect(rules.ageCategory('2008-12-19', today)).toBe('minor');
    expect(rules.ageCategory('2008-12-18', today)).toBe('adult');
    expect(rules.ageCategory('bad-date', today)).toBe('under_13');
    expect(rules.isTextPreset('fast_text', 'general')).toBe(true);
    expect(rules.isTextPreset('reasoning_text', 'mathematics')).toBe(true);
    expect(rules.isTextPreset('image', 'image')).toBe(false);
    expect(rules.isTextPreset('vision', 'document')).toBe(false);
    expect(rules.isTextPreset('fast_text', 'design')).toBe(false);
    expect(rules.isTextPreset('fast_text', 'document')).toBe(false);
    expect(rules.isTextPreset('fast_text', 'image')).toBe(false);
  });

  it('computes spend cap and cap reach', () => {
    expect(rules.spendCapMicros(50)).toBe(50_000_000);
    expect(spendCapReached(50_000_000, 50)).toBe(true);
    expect(spendCapReached(49_999_999, 50)).toBe(false);
  });
});

describe('AI orchestrator pre-call gates (SN-FS-AI-001 F06, F09, SN-BR-423)', () => {
  it('rejects invalid input before calling the repository or provider', async () => {
    const provider = createStubAiProvider();
    const empty = await runAssistantTurn({ provider, repository: repo }, {
      actorId: ACTOR,
      conversationId: CONV,
      userText: '   ',
      estimatedCredits: 5,
    });
    expect(empty).toMatchObject({ ok: false, code: 'validation_failed' });
    const tooLong = await runAssistantTurn({ provider, repository: repo }, {
      actorId: ACTOR,
      conversationId: CONV,
      userText: 'x'.repeat(32001),
      estimatedCredits: 5,
    });
    expect(tooLong).toMatchObject({ ok: false, code: 'validation_failed' });
    const badCredits = await runAssistantTurn({ provider, repository: repo }, {
      actorId: ACTOR,
      conversationId: CONV,
      userText: 'Hello',
      estimatedCredits: 0,
    });
    expect(badCredits).toMatchObject({ ok: false, code: 'validation_failed' });
    expect(mockRepo.beginRun).not.toHaveBeenCalled();
    expect(provider.calls).toHaveLength(0);
  });

  it('does not call the provider when the pre-call gate refuses', async () => {
    for (const code of [
      'feature_disabled',
      'email_verification_required',
      'guardian_consent_required',
      'rate_limited',
      'insufficient_credits',
      'concurrency_limit',
    ]) {
      mockRepo.beginRun.mockResolvedValueOnce({ ok: false, code });
      const provider = createStubAiProvider();
      const result = await runAssistantTurn({ provider, repository: repo }, {
        actorId: ACTOR,
        conversationId: CONV,
        userText: 'Explain photosynthesis.',
        estimatedCredits: 10,
      });
      expect(result).toMatchObject({ ok: false, code });
      expect(provider.calls).toHaveLength(0);
      expect(mockRepo.completeRun).not.toHaveBeenCalled();
      expect(mockRepo.failRun).not.toHaveBeenCalled();
    }
  });

  it('runs the provider, records provider cost and captures actual credits', async () => {
    mockRepo.beginRun.mockResolvedValue({ ok: true, value: context });
    mockRepo.completeRun.mockResolvedValue({ charged: 3 });
    const provider = createStubAiProvider({
      outcome: {
        ok: true,
        usage: {
          text: 'Answer text',
          inputTokens: 2000,
          outputTokens: 500,
          imageUnits: 0,
          latencyMs: 120,
          providerRequestId: 'req_1',
        },
      },
    });
    const result = await runAssistantTurn({ provider, repository: repo }, {
      actorId: ACTOR,
      conversationId: CONV,
      userText: 'Explain photosynthesis.',
      estimatedCredits: 10,
      history: [{ role: 'user', content: 'Earlier question' }],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value).toMatchObject({
      runId: RUN,
      status: 'completed',
      text: 'Answer text',
      inputTokens: 2000,
      outputTokens: 500,
      creditsCharged: 3,
      providerCostUsdMicros: 600,
    });
    expect(provider.calls).toHaveLength(1);
    expect(provider.calls[0]).toMatchObject({
      modelId: 'gpt-test-mini',
      systemPrompt: expect.stringContaining('You are the SkillNation assistant.'),
      maxOutputTokens: 2000,
    });
    expect(provider.calls[0]?.systemPrompt).toContain('Follow these platform rules');
    expect(provider.calls[0]?.messages).toHaveLength(2);
    expect(mockRepo.completeRun).toHaveBeenCalledWith(ACTOR, RUN, {
      inputTokens: 2000,
      outputTokens: 500,
      imageUnits: 0,
      latencyMs: 120,
      providerCostUsdMicros: 600,
      providerRequestId: 'req_1',
    });
  });

  it('retries one transient provider error, then succeeds', async () => {
    mockRepo.beginRun.mockResolvedValue({ ok: true, value: context });
    mockRepo.completeRun.mockResolvedValue({ charged: 1 });
    const provider = createStubAiProvider({
      responses: [
        { ok: false, code: 'timeout', retryable: true, latencyMs: 5000 },
        {
          ok: true,
          usage: {
            text: 'Second attempt',
            inputTokens: 10,
            outputTokens: 5,
            imageUnits: 0,
            latencyMs: 40,
            providerRequestId: 'req_2',
          },
        },
      ],
    });
    const result = await runAssistantTurn({ provider, repository: repo }, {
      actorId: ACTOR,
      conversationId: CONV,
      userText: 'Hello',
      estimatedCredits: 5,
    });
    expect(result.ok).toBe(true);
    expect(provider.calls).toHaveLength(2);
    expect(mockRepo.completeRun).toHaveBeenCalledTimes(1);
  });

  it('releases the hold in full when the provider fails and does not retry a non-transient error', async () => {
    mockRepo.beginRun.mockResolvedValue({ ok: true, value: context });
    const provider = createStubAiProvider({
      outcome: { ok: false, code: 'invalid_request', retryable: false, latencyMs: 10 },
    });
    const result = await runAssistantTurn({ provider, repository: repo }, {
      actorId: ACTOR,
      conversationId: CONV,
      userText: 'Hello',
      estimatedCredits: 5,
    });
    expect(result).toMatchObject({ ok: false, code: 'provider_error' });
    expect(provider.calls).toHaveLength(1);
    expect(mockRepo.failRun).toHaveBeenCalledWith(ACTOR, RUN, 'failed', 'invalid_request');
    expect(mockRepo.completeRun).not.toHaveBeenCalled();
  });

  it('marks a provider safety refusal as refused and treats a thrown provider call as a failure', async () => {
    mockRepo.beginRun.mockResolvedValue({ ok: true, value: context });
    const refusing = createStubAiProvider({
      outcome: { ok: false, code: 'safety_refused', retryable: false, latencyMs: 5 },
    });
    const refused = await runAssistantTurn({ provider: refusing, repository: repo }, {
      actorId: ACTOR,
      conversationId: CONV,
      userText: 'Hello',
      estimatedCredits: 5,
    });
    expect(refused).toMatchObject({ ok: false, code: 'refused' });
    expect(mockRepo.failRun).toHaveBeenCalledWith(ACTOR, RUN, 'refused', 'safety_refused');

    mockRepo.failRun.mockClear();
    const throwing = {
      async generate() {
        throw new Error('socket hang up');
      },
    };
    const failed = await runAssistantTurn({ provider: throwing, repository: repo }, {
      actorId: ACTOR,
      conversationId: CONV,
      userText: 'Hello',
      estimatedCredits: 5,
    });
    expect(failed).toMatchObject({ ok: false, code: 'provider_error' });
    expect(mockRepo.failRun).toHaveBeenCalledWith(ACTOR, RUN, 'failed', 'provider_unavailable');
  });

  it('provides plain-language refusal messages', () => {
    expect(refusalMessage('insufficient_credits')).toContain('credits');
    expect(refusalMessage('rate_limited')).toContain('Too many');
    expect(refusalMessage('feature_disabled')).toContain('not available');
    expect(refusalMessage('unknown')).toBe('The request could not be started.');
    expect(refusalMessage('not_found')).toContain('not found');
    expect(refusalMessage('forbidden')).toContain('cannot');
  });
});

describe('AI admin use cases (SN-API-165…170)', () => {
  it('validates a model save and maps database refusals', async () => {
    const invalid = await manage.saveAiModel(ACTOR, {
      role: 'bad',
      provider: 'openai',
      modelId: 'x',
      displayName: 'X',
      contextWindow: 1000,
      maxOutputTokens: 10,
      inputUsdPerMillion: 1,
      outputUsdPerMillion: 1,
    });
    expect(invalid).toMatchObject({ ok: false, code: 'validation_failed' });
    expect(
      await manage.saveAiModel(ACTOR, {
        role: 'fast_text',
        provider: 'bad',
        modelId: 'model',
        displayName: 'Model',
        contextWindow: 1000,
        maxOutputTokens: 10,
        inputUsdPerMillion: 1,
        outputUsdPerMillion: 1,
      }),
    ).toMatchObject({ ok: false, code: 'validation_failed' });
    expect(
      await manage.saveAiModel(ACTOR, {
        role: 'fast_text',
        provider: 'openai',
        modelId: 'm',
        displayName: '',
        contextWindow: 1000,
        maxOutputTokens: 10,
        inputUsdPerMillion: 1,
        outputUsdPerMillion: 1,
      }),
    ).toMatchObject({ ok: false, code: 'validation_failed' });
    expect(
      await manage.saveAiModel(ACTOR, {
        role: 'fast_text',
        provider: 'openai',
        modelId: 'model',
        displayName: 'Model',
        contextWindow: 100,
        maxOutputTokens: null,
        inputUsdPerMillion: 1,
        outputUsdPerMillion: 1,
      }),
    ).toMatchObject({ ok: false, code: 'validation_failed' });
    expect(
      await manage.saveAiModel(ACTOR, {
        role: 'fast_text',
        provider: 'openai',
        modelId: 'model',
        displayName: 'Model',
        contextWindow: 1000,
        maxOutputTokens: 10,
        inputUsdPerMillion: -1,
        outputUsdPerMillion: 1,
      }),
    ).toMatchObject({ ok: false, code: 'validation_failed' });

    mockRepo.saveModel.mockResolvedValueOnce({ id: MODEL });
    const valid = await manage.saveAiModel(ACTOR, {
      role: 'fast_text',
      provider: 'openai',
      modelId: 'gpt-test-mini',
      displayName: 'Test Fast',
      contextWindow: '128000',
      maxOutputTokens: 4000,
      inputUsdPerMillion: 0.15,
      outputUsdPerMillion: 0.6,
      imageUsdPerUnit: null,
      isEnabled: 'true',
    });
    expect(valid).toEqual({ ok: true, value: { id: MODEL } });
    expect(mockRepo.saveModel).toHaveBeenCalledWith(
      ACTOR,
      expect.objectContaining({ provider: 'openai', isEnabled: true, contextWindow: 128000 }),
    );

    mockRepo.saveModel.mockRejectedValueOnce({ code: '42501' });
    expect(
      await manage.saveAiModel(ACTOR, {
        role: 'fast_text',
        provider: 'openai',
        modelId: 'gpt-test-mini',
        displayName: 'Test Fast',
        contextWindow: 128000,
        maxOutputTokens: 4000,
        inputUsdPerMillion: 0.15,
        outputUsdPerMillion: 0.6,
      }),
    ).toMatchObject({ ok: false, code: 'forbidden' });
    mockRepo.saveModel.mockRejectedValueOnce({ code: 'P0002' });
    expect(
      await manage.saveAiModel(ACTOR, {
        role: 'fast_text',
        provider: 'openai',
        modelId: 'gpt-test-mini',
        displayName: 'Test Fast',
        contextWindow: 128000,
        maxOutputTokens: 4000,
        inputUsdPerMillion: 0.15,
        outputUsdPerMillion: 0.6,
      }),
    ).toMatchObject({ ok: false, code: 'not_found' });
    mockRepo.saveModel.mockRejectedValueOnce({ code: '23505' });
    expect(
      await manage.saveAiModel(ACTOR, {
        role: 'fast_text',
        provider: 'openai',
        modelId: 'gpt-test-mini',
        displayName: 'Test Fast',
        contextWindow: 128000,
        maxOutputTokens: 4000,
        inputUsdPerMillion: 0.15,
        outputUsdPerMillion: 0.6,
      }),
    ).toMatchObject({ ok: false, code: 'conflict' });
    mockRepo.saveModel.mockRejectedValueOnce({ code: '55000', message: 'State' });
    expect(
      await manage.saveAiModel(ACTOR, {
        role: 'fast_text',
        provider: 'openai',
        modelId: 'gpt-test-mini',
        displayName: 'Test Fast',
        contextWindow: 128000,
        maxOutputTokens: 4000,
        inputUsdPerMillion: 0.15,
        outputUsdPerMillion: 0.6,
      }),
    ).toMatchObject({ ok: false, code: 'invalid_state' });
    mockRepo.saveModel.mockRejectedValueOnce({ code: '22023', message: 'Bad value' });
    expect(
      await manage.saveAiModel(ACTOR, {
        role: 'fast_text',
        provider: 'openai',
        modelId: 'gpt-test-mini',
        displayName: 'Test Fast',
        contextWindow: 128000,
        maxOutputTokens: 4000,
        inputUsdPerMillion: 0.15,
        outputUsdPerMillion: 0.6,
      }),
    ).toMatchObject({ ok: false, code: 'validation_failed', message: 'Bad value' });
    mockRepo.saveModel.mockRejectedValueOnce({ code: '23514' });
    expect(
      await manage.saveAiModel(ACTOR, {
        role: 'fast_text',
        provider: 'openai',
        modelId: 'gpt-test-mini',
        displayName: 'Test Fast',
        contextWindow: 128000,
        maxOutputTokens: 4000,
        inputUsdPerMillion: 0.15,
        outputUsdPerMillion: 0.6,
      }),
    ).toMatchObject({ ok: false, code: 'validation_failed' });
    mockRepo.saveModel.mockRejectedValueOnce(new Error('boom'));
    await expect(
      manage.saveAiModel(ACTOR, {
        role: 'fast_text',
        provider: 'openai',
        modelId: 'gpt-test-mini',
        displayName: 'Test Fast',
        contextWindow: 128000,
        maxOutputTokens: 4000,
        inputUsdPerMillion: 0.15,
        outputUsdPerMillion: 0.6,
      }),
    ).rejects.toThrow('boom');

    mockRepo.setModelEnabled.mockResolvedValueOnce(undefined);
    expect(await manage.setAiModelEnabled(ACTOR, MODEL, 'false')).toEqual({
      ok: true,
      value: { id: MODEL, enabled: false },
    });
    expect(await manage.setAiModelEnabled(ACTOR, MODEL, 'maybe')).toMatchObject({
      ok: false,
      code: 'validation_failed',
    });
    mockRepo.setModelEnabled.mockRejectedValueOnce({ code: 'P0002' });
    expect(await manage.setAiModelEnabled(ACTOR, MODEL, true)).toMatchObject({
      ok: false,
      code: 'not_found',
    });
  });

  it('validates presets and prompt actions', async () => {
    expect(await manage.saveAiPreset(ACTOR, { key: 'nope' })).toMatchObject({ code: 'validation_failed' });
    expect(
      await manage.saveAiPreset(ACTOR, {
        key: 'general',
        name: 'AI',
        description: 'short',
        defaultModelRole: 'fast_text',
        maxInputTokens: 100,
        maxOutputTokens: 10,
      }),
    ).toMatchObject({ code: 'validation_failed' });
    expect(
      await manage.saveAiPreset(ACTOR, {
        key: 'general',
        name: 'Assistant',
        description: 'A valid description for the preset.',
        defaultModelRole: 'fast_text',
        maxInputTokens: 100,
        maxOutputTokens: 10,
        minAge: 10,
      }),
    ).toMatchObject({ code: 'validation_failed' });

    mockRepo.savePreset.mockResolvedValueOnce({ id: MODEL });
    const saved = await manage.saveAiPreset(ACTOR, {
      key: 'general',
      name: 'AI Assistant',
      description: 'General questions, explanations and drafting.',
      defaultModelRole: 'fast_text',
      maxInputTokens: 8000,
      maxOutputTokens: 2000,
      allowedAttachmentTypes: ['pdf', 42],
      isEnabled: true,
      position: 1,
    });
    expect(saved).toEqual({ ok: true, value: { id: MODEL } });
    expect(mockRepo.savePreset).toHaveBeenCalledWith(
      ACTOR,
      expect.objectContaining({ key: 'general', allowedAttachmentTypes: ['pdf'], isEnabled: true }),
    );

    mockRepo.createPrompt.mockResolvedValueOnce({ id: MODEL });
    expect(await manage.createAiPrompt(ACTOR, { presetKey: 'general', name: 'Prompt' })).toEqual({
      ok: true,
      value: { id: MODEL },
    });
    expect(await manage.createAiPrompt(ACTOR, { presetKey: '', name: 'Prompt' })).toMatchObject({
      code: 'validation_failed',
    });
    expect(await manage.createAiPrompt(ACTOR, { presetKey: 'general', name: 'x' })).toMatchObject({
      code: 'validation_failed',
    });

    mockRepo.savePromptDraft.mockResolvedValueOnce({ id: MODEL });
    expect(
      await manage.saveAiPromptDraft(ACTOR, MODEL, {
        content: 'A valid system prompt body.',
        changeNote: 'First draft',
        testRecord: { cases: 3 },
      }),
    ).toEqual({ ok: true, value: { id: MODEL } });
    expect(await manage.saveAiPromptDraft(ACTOR, MODEL, { content: 'short', changeNote: '' })).toMatchObject({
      code: 'validation_failed',
    });
    expect(
      await manage.saveAiPromptDraft(ACTOR, MODEL, { content: 'A valid system prompt body.', changeNote: 'x' }),
    ).toMatchObject({ code: 'validation_failed' });

    mockRepo.publishPromptVersion.mockResolvedValueOnce(undefined);
    expect(await manage.publishAiPromptVersion(ACTOR, MODEL)).toEqual({ ok: true, value: { id: MODEL } });
    mockRepo.archivePromptVersion.mockResolvedValueOnce(undefined);
    expect(await manage.archiveAiPromptVersion(ACTOR, MODEL)).toEqual({ ok: true, value: { id: MODEL } });
    mockRepo.rollbackPrompt.mockResolvedValueOnce({ id: MODEL });
    expect(
      await manage.rollbackAiPrompt(ACTOR, { promptId: MODEL, toVersionId: MODEL, testRecord: { cases: 1 } }),
    ).toEqual({ ok: true, value: { id: MODEL } });
    expect(await manage.rollbackAiPrompt(ACTOR, { promptId: MODEL, toVersionId: MODEL })).toMatchObject({
      code: 'validation_failed',
    });
    expect(await manage.rollbackAiPrompt(ACTOR, { promptId: '', toVersionId: '', testRecord: {} })).toMatchObject({
      code: 'validation_failed',
    });
  });

  it('validates controls, packages, rate cards, credit awards and reports', async () => {
    expect(await manage.setAiControl(ACTOR, { key: 'nope', value: 1 })).toMatchObject({
      code: 'validation_failed',
    });
    expect(await manage.setAiControl(ACTOR, { key: 'featureAi', value: 'true' })).toMatchObject({
      code: 'validation_failed',
    });
    expect(await manage.setAiControl(ACTOR, { key: 'dailySpendCapUsd', value: null })).toMatchObject({
      code: 'validation_failed',
    });
    mockRepo.setControl.mockResolvedValueOnce(undefined);
    expect(await manage.setAiControl(ACTOR, { key: 'featureAi', value: true })).toEqual({
      ok: true,
      value: { key: 'feature_ai', value: true },
    });
    mockRepo.setControl.mockResolvedValueOnce(undefined);
    expect(await manage.setAiControl(ACTOR, { key: 'ai.margin_pct', value: 55 })).toEqual({
      ok: true,
      value: { key: 'ai.margin_pct', value: 55 },
    });
    mockRepo.setControl.mockResolvedValueOnce(undefined);
    expect(await manage.setAiControl(ACTOR, { key: 'dailyFreeCredits', value: 5 })).toEqual({
      ok: true,
      value: { key: 'ai.daily_free_credits', value: 5 },
    });

    expect(await manage.saveAiCreditPackage(ACTOR, { name: 'x', credits: 0, priceMinor: 100 })).toMatchObject({
      code: 'validation_failed',
    });
    expect(await manage.saveAiCreditPackage(ACTOR, { name: 'Starter', credits: 1000, priceMinor: 0 })).toMatchObject({
      code: 'validation_failed',
    });
    mockRepo.saveCreditPackage.mockResolvedValueOnce({ id: MODEL });
    expect(
      await manage.saveAiCreditPackage(ACTOR, {
        name: 'Starter',
        credits: 1000,
        priceMinor: 100000,
        isActive: false,
        position: 1,
      }),
    ).toEqual({ ok: true, value: { id: MODEL } });

    expect(await manage.setAiRateCard(ACTOR, { modelId: '' })).toMatchObject({ code: 'validation_failed' });
    expect(
      await manage.setAiRateCard(ACTOR, { modelId: MODEL, effectiveFrom: 'not-a-date' }),
    ).toMatchObject({ code: 'validation_failed' });
    expect(
      await manage.setAiRateCard(ACTOR, {
        modelId: MODEL,
        effectiveFrom: '2026-12-18T00:00:00Z',
        inputCreditsPer1k: -1,
        outputCreditsPer1k: 1,
        marginPct: 50,
        fxNgnPerUsd: 1600,
      }),
    ).toMatchObject({ code: 'validation_failed' });
    expect(
      await manage.setAiRateCard(ACTOR, {
        modelId: MODEL,
        effectiveFrom: '2026-12-18T00:00:00Z',
        inputCreditsPer1k: 1,
        outputCreditsPer1k: 1,
        marginPct: 900,
        fxNgnPerUsd: 1600,
      }),
    ).toMatchObject({ code: 'validation_failed' });
    expect(
      await manage.setAiRateCard(ACTOR, {
        modelId: MODEL,
        effectiveFrom: '2026-12-18T00:00:00Z',
        inputCreditsPer1k: 1,
        outputCreditsPer1k: 1,
        marginPct: 50,
        fxNgnPerUsd: 0,
      }),
    ).toMatchObject({ code: 'validation_failed' });
    mockRepo.setRateCard.mockResolvedValueOnce({ id: MODEL });
    expect(
      await manage.setAiRateCard(ACTOR, {
        modelId: MODEL,
        effectiveFrom: '2026-12-18T00:00:00Z',
        inputCreditsPer1k: 1,
        outputCreditsPer1k: 2,
        marginPct: 50,
        fxNgnPerUsd: 1600,
      }),
    ).toEqual({ ok: true, value: { id: MODEL } });

    expect(await manage.setAiFxRate(ACTOR, { ngnPerUsd: 0, effectiveFrom: '2026-12-18T00:00:00Z' })).toMatchObject({
      code: 'validation_failed',
    });
    expect(await manage.setAiFxRate(ACTOR, { ngnPerUsd: 1600, effectiveFrom: 'bad' })).toMatchObject({
      code: 'validation_failed',
    });
    mockRepo.setFxRate.mockResolvedValueOnce({ id: MODEL });
    expect(
      await manage.setAiFxRate(ACTOR, { ngnPerUsd: 1600, effectiveFrom: '2026-12-18T00:00:00Z' }),
    ).toEqual({ ok: true, value: { id: MODEL } });

    expect(
      await manage.issueAiPromotionalCredits(ACTOR, { accountId: '', credits: 10, reason: 'Test', idempotencyKey: 'k' }),
    ).toMatchObject({ code: 'validation_failed' });
    expect(
      await manage.issueAiPromotionalCredits(ACTOR, { accountId: ACTOR, credits: 0, reason: 'Test', idempotencyKey: 'k' }),
    ).toMatchObject({ code: 'validation_failed' });
    expect(
      await manage.issueAiPromotionalCredits(ACTOR, { accountId: ACTOR, credits: 10, reason: '', idempotencyKey: 'k' }),
    ).toMatchObject({ code: 'validation_failed' });
    expect(
      await manage.issueAiPromotionalCredits(ACTOR, { accountId: ACTOR, credits: 10, reason: 'Test', idempotencyKey: '' }),
    ).toMatchObject({ code: 'validation_failed' });
    mockRepo.issuePromotionalCredits.mockResolvedValueOnce({ lotId: MODEL });
    expect(
      await manage.issueAiPromotionalCredits(ACTOR, {
        accountId: ACTOR,
        credits: 100,
        reason: 'Launch grant',
        idempotencyKey: 'promo-1',
      }),
    ).toEqual({ ok: true, value: { lotId: MODEL } });
    mockRepo.adjustCredits.mockResolvedValueOnce({ lotId: MODEL });
    expect(
      await manage.adjustAiCredits(ACTOR, {
        accountId: ACTOR,
        credits: 20,
        reason: 'Correction',
        idempotencyKey: 'adj-1',
      }),
    ).toEqual({ ok: true, value: { lotId: MODEL } });

    expect(await manage.reviewAiReport(ACTOR, MODEL, { status: 'open', note: 'x' })).toMatchObject({
      code: 'validation_failed',
    });
    expect(await manage.reviewAiReport(ACTOR, MODEL, { status: 'reviewed', note: '' })).toMatchObject({
      code: 'validation_failed',
    });
    mockRepo.reviewReport.mockResolvedValueOnce(undefined);
    expect(await manage.reviewAiReport(ACTOR, MODEL, { status: 'dismissed', note: 'No breach' })).toEqual({
      ok: true,
      value: { id: MODEL, status: 'dismissed' },
    });
  });
});

describe('AI jobs and public packages (SN-API-162, SN-FS-AIC-F08)', () => {
  it('parses the job day and runs both jobs', async () => {
    expect(parseJobDay(null, new Date('2026-12-18T10:00:00Z'))).toEqual({
      ok: true,
      value: '2026-12-18',
    });
    expect(parseJobDay('2026-12-17')).toEqual({ ok: true, value: '2026-12-17' });
    expect(parseJobDay('18-12-2026')).toMatchObject({ ok: false, code: 'validation_failed' });
    expect(parseJobDay('2026-99-99')).toMatchObject({ ok: false, code: 'validation_failed' });

    mockRepo.expireDueLots.mockResolvedValueOnce(2);
    mockRepo.refreshUsageDaily.mockResolvedValueOnce(4);
    expect(await runDailyAiJobs('2026-12-17')).toEqual({ expiredLots: 2, usageRows: 4, day: '2026-12-17' });
  });

  it('lists only active packages through the public read and quota reads delegate', async () => {
    mockRepo.listActivePackages.mockResolvedValueOnce([
      { id: MODEL, name: 'Starter', credits: 1000, priceMinor: 100000, currency: 'NGN', isActive: true, position: 1 },
    ]);
    expect(await manage.listActiveAiPackages()).toHaveLength(1);
    mockRepo.getMyUsage.mockResolvedValueOnce({ balance: 10, dailyCreditsUsed: 2, dailyRuns: 1, activeRuns: 0 });
    expect(await manage.getMyAiUsage(ACTOR)).toMatchObject({ balance: 10 });
    mockRepo.getMyCredits.mockResolvedValueOnce({ balance: 10, lots: [], holds: [] });
    expect(await manage.getMyAiCredits(ACTOR)).toMatchObject({ balance: 10 });
    mockRepo.listMyCreditEntries.mockResolvedValueOnce([]);
    expect(await manage.listMyAiCreditEntries(ACTOR)).toEqual([]);
  });

  it('delegates the staff credit ledger, sales and cost reads (SN-API-168)', async () => {
    mockRepo.listCreditAccounts.mockResolvedValueOnce([
      { accountId: ACTOR, displayName: 'Learner', email: 'learner@example.test', balanceCredits: 1000, heldCredits: 0, liveLots: 1 },
    ]);
    expect(await manage.listAiCreditAccounts(ACTOR)).toHaveLength(1);
    mockRepo.listCreditEntriesAdmin.mockResolvedValueOnce([]);
    expect(await manage.listAiCreditEntriesAdmin(ACTOR)).toEqual([]);
    mockRepo.listCreditSales.mockResolvedValueOnce([
      { packageId: MODEL, packageName: 'Starter', paidOrders: 1, refundedOrders: 0, creditsSold: 1000, revenueMinor: 100000 },
    ]);
    expect(await manage.listAiCreditSales(ACTOR)).toMatchObject([{ revenueMinor: 100000 }]);
    mockRepo.listUsageCost.mockResolvedValueOnce([]);
    expect(await manage.listAiUsageCost(ACTOR)).toEqual([]);
    mockRepo.listCostDaily.mockResolvedValueOnce([
      {
        day: '2026-12-19',
        runs: 2,
        providerCostUsdMicros: 1000600,
        providerCostMinor: 160096,
        creditsCharged: 102,
        creditRevenueMinor: 10200,
        marginMinor: -149896,
        negativeMarginRuns: 1,
      },
    ]);
    expect(await manage.listAiCostDaily(ACTOR)).toMatchObject([{ day: '2026-12-19', marginMinor: -149896 }]);
    mockRepo.listNegativeMarginRuns.mockResolvedValueOnce([
      {
        runId: RUN,
        startedAt: '2026-12-19T11:00:00.000Z',
        modelName: 'P156 Cost Fast',
        presetKey: 'study',
        creditsCharged: 100,
        providerCostUsdMicros: 1000000,
        fxNgnPerUsd: 1600,
        marginMinor: -150000,
      },
    ]);
    expect(await manage.listAiNegativeMarginRuns(ACTOR)).toMatchObject([{ runId: RUN, marginMinor: -150000 }]);
  });

  it('validates and delegates the guarded support diagnostics read (SN-FS-AI-001 F20)', async () => {
    expect(await manage.getAiSupportDiagnostics(ACTOR, { accountId: 'bad', ticket: 'SUP-1' })).toMatchObject({
      ok: false,
      code: 'validation_failed',
    });
    expect(await manage.getAiSupportDiagnostics(ACTOR, { accountId: ACTOR, ticket: '' })).toMatchObject({
      ok: false,
      code: 'validation_failed',
    });
    expect(await manage.getAiSupportDiagnostics(ACTOR, { accountId: ACTOR, ticket: 'x' })).toMatchObject({
      ok: false,
      code: 'validation_failed',
    });

    mockRepo.getSupportDiagnostics.mockResolvedValueOnce({
      account: { id: ACTOR, displayName: 'Learner', email: 'learner@example.test', status: 'active', emailVerified: true },
      balanceCredits: 40,
      heldCredits: 5,
      liveLots: 1,
      lots: [],
      entries: [],
      runs: [],
      content: null,
    });
    expect(
      await manage.getAiSupportDiagnostics(ACTOR, { accountId: ACTOR, ticket: 'SUP-1001', includeContent: 'true' }),
    ).toMatchObject({ ok: true, value: { balanceCredits: 40, content: null } });
    expect(mockRepo.getSupportDiagnostics).toHaveBeenCalledWith(ACTOR, {
      accountId: ACTOR,
      ticket: 'SUP-1001',
      includeContent: true,
    });
    mockRepo.getSupportDiagnostics.mockRejectedValueOnce({ code: '42501' });
    expect(
      await manage.getAiSupportDiagnostics(ACTOR, { accountId: ACTOR, ticket: 'SUP-1001' }),
    ).toMatchObject({ ok: false, code: 'forbidden' });
    mockRepo.getSupportDiagnostics.mockRejectedValueOnce({ code: 'P0002' });
    expect(
      await manage.getAiSupportDiagnostics(ACTOR, { accountId: ACTOR, ticket: 'SUP-1001' }),
    ).toMatchObject({ ok: false, code: 'not_found' });
  });
});
