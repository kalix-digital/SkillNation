import { postgresAiRepository } from '../adapters/postgres-ai-repository';
import type { AiResult } from '../domain/ai';

/** The thirteen assistant preset keys (SN-FS-AI-001 §4.3). Kept outside the declarative domain layer. */
export const AI_PRESET_KEYS = [
  'general',
  'writing',
  'study',
  'mathematics',
  'business',
  'cv',
  'presentation',
  'document',
  'coding',
  'research',
  'translation',
  'image',
  'design',
] as const;

/**
 * Admin and learner use cases for the AI platform (SN-API-165…170, SN-API-160/161/164).
 * Each write validates its input, calls one guarded database function and maps database refusals
 * onto the shared result shape. The database re-checks roles, limits and audit.
 */

type ErrorWithCode = { code?: string; message?: string };

function fromError<T>(error: unknown): AiResult<T> {
  const code = (error as ErrorWithCode | null)?.code;
  const message = error instanceof Error ? error.message : ((error as ErrorWithCode | null)?.message ?? '');
  if (code === 'P0002') return { ok: false, code: 'not_found' };
  if (code === '42501') return { ok: false, code: 'forbidden', message: 'Staff access only.' };
  if (code === '23505' || message.includes('duplicate key')) {
    return { ok: false, code: 'conflict', message: 'A record with that key already exists.' };
  }
  if (code === '55000') return { ok: false, code: 'invalid_state', message };
  if (code === '22023') return { ok: false, code: 'validation_failed', message };
  if (code === '23514' || code === '23503' || code === '23502' || code === '22P02') {
    return { ok: false, code: 'validation_failed', message: message || 'Please correct the values.' };
  }
  throw error;
}

const ROLES = ['fast_text', 'reasoning_text', 'vision', 'image'] as const;
const PROVIDERS = ['openai', 'gemini'] as const;
const CONTROL_KEYS: Record<string, string> = {
  featureAi: 'feature_ai',
  dailySpendCapUsd: 'ai.daily_spend_cap_usd',
  under18DailyCredits: 'ai.under18_daily_credits',
  dailyFreeCredits: 'ai.daily_free_credits',
  holdSeconds: 'ai.hold_seconds',
  marginPct: 'ai.margin_pct',
  fxNgnPerUsd: 'ai.fx_ngn_per_usd',
  ratePerMinute: 'ai.rate_per_minute',
  ratePerHour: 'ai.rate_per_hour',
  ratePerDay: 'ai.rate_per_day',
  maxActiveRuns: 'ai.max_active_runs',
};

function asRecord(body: unknown): Record<string, unknown> {
  return body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
}

function stringField(body: Record<string, unknown>, key: string): string {
  return typeof body[key] === 'string' ? (body[key] as string).trim() : '';
}

function numberField(body: Record<string, unknown>, key: string): number | null {
  const value = body[key];
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) return Number(value);
  return null;
}

function booleanField(body: Record<string, unknown>, key: string): boolean | null {
  const value = body[key];
  if (typeof value === 'boolean') return value;
  if (value === 'true') return true;
  if (value === 'false') return false;
  return null;
}

export const listAiModels = (actorId: string) => postgresAiRepository.listModels(actorId);

export async function saveAiModel(actorId: string, body: unknown): Promise<AiResult<{ id: string }>> {
  const input = asRecord(body);
  const role = stringField(input, 'role');
  const provider = stringField(input, 'provider');
  const modelId = stringField(input, 'modelId');
  const displayName = stringField(input, 'displayName');
  const contextWindow = numberField(input, 'contextWindow');
  const maxOutputTokens = numberField(input, 'maxOutputTokens');
  const inputPrice = numberField(input, 'inputUsdPerMillion');
  const outputPrice = numberField(input, 'outputUsdPerMillion');
  const imagePrice = numberField(input, 'imageUsdPerUnit');
  const isEnabled = booleanField(input, 'isEnabled') ?? false;
  if (!(ROLES as readonly string[]).includes(role)) {
    return { ok: false, code: 'validation_failed', message: 'Role must be one of the four model roles.' };
  }
  if (!(PROVIDERS as readonly string[]).includes(provider)) {
    return { ok: false, code: 'validation_failed', message: 'Provider must be openai or gemini.' };
  }
  if (modelId.length < 2 || modelId.length > 120) {
    return { ok: false, code: 'validation_failed', message: 'Model id is required.' };
  }
  if (displayName.length < 2 || displayName.length > 120) {
    return { ok: false, code: 'validation_failed', message: 'Display name is required.' };
  }
  if (contextWindow === null || contextWindow < 1000 || maxOutputTokens === null || maxOutputTokens < 1) {
    return { ok: false, code: 'validation_failed', message: 'Context and output token limits are required.' };
  }
  if (inputPrice === null || inputPrice < 0 || outputPrice === null || outputPrice < 0) {
    return { ok: false, code: 'validation_failed', message: 'Token prices must be zero or more.' };
  }
  try {
    return {
      ok: true,
      value: await postgresAiRepository.saveModel(actorId, {
        role,
        provider,
        modelId,
        displayName,
        contextWindow,
        maxOutputTokens,
        inputUsdPerMillion: inputPrice,
        outputUsdPerMillion: outputPrice,
        imageUsdPerUnit: imagePrice,
        isEnabled,
      }),
    };
  } catch (error) {
    return fromError(error);
  }
}

export async function setAiModelEnabled(
  actorId: string,
  id: string,
  enabled: unknown,
): Promise<AiResult<{ id: string; enabled: boolean }>> {
  const parsed = booleanField({ enabled }, 'enabled');
  if (parsed === null) return { ok: false, code: 'validation_failed', message: 'Enabled state is required.' };
  try {
    await postgresAiRepository.setModelEnabled(actorId, id, parsed);
    return { ok: true, value: { id, enabled: parsed } };
  } catch (error) {
    return fromError(error);
  }
}

export const listAiPresets = (actorId: string) => postgresAiRepository.listPresets(actorId);

export async function saveAiPreset(actorId: string, body: unknown): Promise<AiResult<{ id: string }>> {
  const input = asRecord(body);
  const key = stringField(input, 'key');
  const name = stringField(input, 'name');
  const description = stringField(input, 'description');
  const iconKey = stringField(input, 'iconKey') || null;
  const role = stringField(input, 'defaultModelRole');
  const maxInput = numberField(input, 'maxInputTokens');
  const maxOutput = numberField(input, 'maxOutputTokens');
  const minAge = numberField(input, 'minAge') ?? 13;
  const isEnabled = booleanField(input, 'isEnabled') ?? false;
  const position = numberField(input, 'position') ?? 0;
  const attachments = Array.isArray(input.allowedAttachmentTypes)
    ? input.allowedAttachmentTypes.filter((item): item is string => typeof item === 'string')
    : [];
  if (!(AI_PRESET_KEYS as readonly string[]).includes(key)) {
    return { ok: false, code: 'validation_failed', message: 'Preset key is not one of the thirteen presets.' };
  }
  if (name.length < 2 || name.length > 80) {
    return { ok: false, code: 'validation_failed', message: 'Preset name must be 2–80 characters.' };
  }
  if (description.length < 10 || description.length > 320) {
    return { ok: false, code: 'validation_failed', message: 'Description must be 10–320 characters.' };
  }
  if (!(ROLES as readonly string[]).includes(role)) {
    return { ok: false, code: 'validation_failed', message: 'Default model role is not valid.' };
  }
  if (maxInput === null || maxInput < 100 || maxOutput === null || maxOutput < 1) {
    return { ok: false, code: 'validation_failed', message: 'Input and output limits are required.' };
  }
  if (!Number.isInteger(minAge) || minAge < 13 || minAge > 18) {
    return { ok: false, code: 'validation_failed', message: 'Minimum age must be between 13 and 18.' };
  }
  if (!Number.isInteger(position) || position < 0) {
    return { ok: false, code: 'validation_failed', message: 'Position must be a whole number of zero or more.' };
  }
  try {
    return {
      ok: true,
      value: await postgresAiRepository.savePreset(actorId, {
        key,
        name,
        description,
        iconKey,
        defaultModelRole: role,
        maxInputTokens: maxInput,
        maxOutputTokens: maxOutput,
        allowedAttachmentTypes: attachments,
        minAge,
        isEnabled,
        position,
      }),
    };
  } catch (error) {
    return fromError(error);
  }
}

export const listAiPrompts = (actorId: string) => postgresAiRepository.listPrompts(actorId);

export async function createAiPrompt(
  actorId: string,
  body: unknown,
): Promise<AiResult<{ id: string }>> {
  const input = asRecord(body);
  const presetKey = stringField(input, 'presetKey');
  const name = stringField(input, 'name');
  if (!presetKey) return { ok: false, code: 'validation_failed', message: 'A preset is required.' };
  if (name.length < 2 || name.length > 120) {
    return { ok: false, code: 'validation_failed', message: 'Prompt name must be 2–120 characters.' };
  }
  try {
    return { ok: true, value: await postgresAiRepository.createPrompt(actorId, presetKey, name) };
  } catch (error) {
    return fromError(error);
  }
}

export async function saveAiPromptDraft(
  actorId: string,
  promptId: string,
  body: unknown,
): Promise<AiResult<{ id: string }>> {
  const input = asRecord(body);
  const content = stringField(input, 'content');
  const changeNote = stringField(input, 'changeNote');
  const testRecord = input.testRecord ?? null;
  if (content.length < 10) {
    return { ok: false, code: 'validation_failed', message: 'Prompt content is required.' };
  }
  if (changeNote.length < 3 || changeNote.length > 500) {
    return { ok: false, code: 'validation_failed', message: 'A short change note is required.' };
  }
  try {
    return {
      ok: true,
      value: await postgresAiRepository.savePromptDraft(actorId, { promptId, content, changeNote, testRecord }),
    };
  } catch (error) {
    return fromError(error);
  }
}

export async function publishAiPromptVersion(
  actorId: string,
  versionId: string,
): Promise<AiResult<{ id: string }>> {
  try {
    await postgresAiRepository.publishPromptVersion(actorId, versionId);
    return { ok: true, value: { id: versionId } };
  } catch (error) {
    return fromError(error);
  }
}

export async function archiveAiPromptVersion(
  actorId: string,
  versionId: string,
): Promise<AiResult<{ id: string }>> {
  try {
    await postgresAiRepository.archivePromptVersion(actorId, versionId);
    return { ok: true, value: { id: versionId } };
  } catch (error) {
    return fromError(error);
  }
}

export async function rollbackAiPrompt(
  actorId: string,
  body: unknown,
): Promise<AiResult<{ id: string }>> {
  const input = asRecord(body);
  const promptId = stringField(input, 'promptId');
  const toVersionId = stringField(input, 'toVersionId');
  const testRecord = input.testRecord ?? null;
  if (!promptId || !toVersionId) {
    return { ok: false, code: 'validation_failed', message: 'Prompt and target version are required.' };
  }
  if (testRecord === null) {
    return { ok: false, code: 'validation_failed', message: 'A test run record is required before rollback.' };
  }
  try {
    return {
      ok: true,
      value: await postgresAiRepository.rollbackPrompt(actorId, { promptId, toVersionId, testRecord }),
    };
  } catch (error) {
    return fromError(error);
  }
}

export const getAiControls = (actorId: string) => postgresAiRepository.listControls(actorId);

export async function setAiControl(
  actorId: string,
  body: unknown,
): Promise<AiResult<{ key: string; value: string | number | boolean }>> {
  const input = asRecord(body);
  const field = stringField(input, 'key');
  const dbKey = CONTROL_KEYS[field] ?? (Object.values(CONTROL_KEYS).includes(field) ? field : '');
  if (!dbKey) return { ok: false, code: 'validation_failed', message: 'Unknown AI control.' };
  const raw = input.value;
  if (typeof raw !== 'boolean' && typeof raw !== 'number' && typeof raw !== 'string') {
    return { ok: false, code: 'validation_failed', message: 'A control value is required.' };
  }
  if (dbKey === 'feature_ai' && typeof raw !== 'boolean') {
    return { ok: false, code: 'validation_failed', message: 'feature_ai must be true or false.' };
  }
  try {
    await postgresAiRepository.setControl(actorId, dbKey, raw);
    return { ok: true, value: { key: dbKey, value: raw } };
  } catch (error) {
    return fromError(error);
  }
}

export const listAiPackages = (actorId: string) => postgresAiRepository.listPackages(actorId);

export async function saveAiCreditPackage(
  actorId: string,
  body: unknown,
): Promise<AiResult<{ id: string }>> {
  const input = asRecord(body);
  const id = stringField(input, 'id') || null;
  const name = stringField(input, 'name');
  const credits = numberField(input, 'credits');
  const priceMinor = numberField(input, 'priceMinor');
  const isActive = booleanField(input, 'isActive') ?? false;
  const position = numberField(input, 'position') ?? 0;
  if (name.length < 2 || name.length > 80) {
    return { ok: false, code: 'validation_failed', message: 'Package name must be 2–80 characters.' };
  }
  if (credits === null || !Number.isInteger(credits) || credits <= 0) {
    return { ok: false, code: 'validation_failed', message: 'Credits must be a whole number above zero.' };
  }
  if (priceMinor === null || !Number.isInteger(priceMinor) || priceMinor <= 0) {
    return { ok: false, code: 'validation_failed', message: 'Price in kobo must be a whole number above zero.' };
  }
  try {
    return {
      ok: true,
      value: await postgresAiRepository.saveCreditPackage(actorId, {
        id,
        name,
        credits,
        priceMinor,
        isActive,
        position: Math.trunc(position),
      }),
    };
  } catch (error) {
    return fromError(error);
  }
}

export const listAiRateCard = (actorId: string) => postgresAiRepository.listRateCard(actorId);

export async function setAiRateCard(actorId: string, body: unknown): Promise<AiResult<{ id: string }>> {
  const input = asRecord(body);
  const modelId = stringField(input, 'modelId');
  const effectiveFrom = stringField(input, 'effectiveFrom');
  const inputRate = numberField(input, 'inputCreditsPer1k');
  const outputRate = numberField(input, 'outputCreditsPer1k');
  const imageRate = numberField(input, 'imageCreditsPerUnit');
  const marginPct = numberField(input, 'marginPct');
  const fx = numberField(input, 'fxNgnPerUsd');
  if (!modelId) return { ok: false, code: 'validation_failed', message: 'A model is required.' };
  if (!effectiveFrom || Number.isNaN(Date.parse(effectiveFrom))) {
    return { ok: false, code: 'validation_failed', message: 'An effective time is required.' };
  }
  if (inputRate === null || inputRate < 0 || outputRate === null || outputRate < 0) {
    return { ok: false, code: 'validation_failed', message: 'Rates must be zero or more.' };
  }
  if (marginPct === null || marginPct < 0 || marginPct > 500) {
    return { ok: false, code: 'validation_failed', message: 'Margin must be between 0 and 500.' };
  }
  if (fx === null || fx <= 0) {
    return { ok: false, code: 'validation_failed', message: 'FX rate must be greater than zero.' };
  }
  try {
    return {
      ok: true,
      value: await postgresAiRepository.setRateCard(actorId, {
        modelId,
        effectiveFrom,
        inputCreditsPer1k: inputRate,
        outputCreditsPer1k: outputRate,
        imageCreditsPerUnit: imageRate,
        marginPct,
        fxNgnPerUsd: fx,
      }),
    };
  } catch (error) {
    return fromError(error);
  }
}

export async function setAiFxRate(actorId: string, body: unknown): Promise<AiResult<{ id: string }>> {
  const input = asRecord(body);
  const ngnPerUsd = numberField(input, 'ngnPerUsd');
  const effectiveFrom = stringField(input, 'effectiveFrom');
  if (ngnPerUsd === null || ngnPerUsd <= 0) {
    return { ok: false, code: 'validation_failed', message: 'FX rate must be greater than zero.' };
  }
  if (!effectiveFrom || Number.isNaN(Date.parse(effectiveFrom))) {
    return { ok: false, code: 'validation_failed', message: 'An effective time is required.' };
  }
  try {
    return {
      ok: true,
      value: await postgresAiRepository.setFxRate(actorId, { ngnPerUsd, effectiveFrom }),
    };
  } catch (error) {
    return fromError(error);
  }
}

export const listAiReports = (actorId: string) => postgresAiRepository.listReports(actorId);

const REPORT_STATUSES = ['reviewed', 'actioned', 'dismissed'] as const;

export async function reviewAiReport(
  actorId: string,
  reportId: string,
  body: unknown,
): Promise<AiResult<{ id: string; status: string }>> {
  const input = asRecord(body);
  const status = stringField(input, 'status');
  const note = stringField(input, 'note');
  if (!(REPORT_STATUSES as readonly string[]).includes(status)) {
    return { ok: false, code: 'validation_failed', message: 'Status must be reviewed, actioned or dismissed.' };
  }
  if (note.length < 3) {
    return { ok: false, code: 'validation_failed', message: 'A resolution note is required.' };
  }
  try {
    await postgresAiRepository.reviewReport(actorId, reportId, status as (typeof REPORT_STATUSES)[number], note);
    return { ok: true, value: { id: reportId, status } };
  } catch (error) {
    return fromError(error);
  }
}

export const getMyAiUsage = (actorId: string) => postgresAiRepository.getMyUsage(actorId);
export const getMyAiCredits = (actorId: string) => postgresAiRepository.getMyCredits(actorId);
export const listMyAiCreditEntries = (actorId: string, limit = 20) =>
  postgresAiRepository.listMyCreditEntries(actorId, limit);

export const listActiveAiPackages = () => postgresAiRepository.listActivePackages();
export const listAiCreditAccounts = (actorId: string) => postgresAiRepository.listCreditAccounts(actorId);
export const listAiCreditEntriesAdmin = (actorId: string) => postgresAiRepository.listCreditEntriesAdmin(actorId);
export const listAiCreditSales = (actorId: string) => postgresAiRepository.listCreditSales(actorId);
export const listAiUsageCost = (actorId: string) => postgresAiRepository.listUsageCost(actorId);
export const listAiCostDaily = (actorId: string) => postgresAiRepository.listCostDaily(actorId);
export const listAiNegativeMarginRuns = (actorId: string) =>
  postgresAiRepository.listNegativeMarginRuns(actorId);

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Guarded support diagnostics read (P15-6 follow-up, SN-FS-AI-001 F20, SN-FS-AIC-001 F14). */
export async function getAiSupportDiagnostics(
  actorId: string,
  body: unknown,
): Promise<AiResult<Awaited<ReturnType<typeof postgresAiRepository.getSupportDiagnostics>>>> {
  const input = asRecord(body);
  const accountId = stringField(input, 'accountId');
  const ticket = stringField(input, 'ticket');
  const includeContent = booleanField(input, 'includeContent') ?? false;
  if (!UUID_PATTERN.test(accountId)) {
    return { ok: false, code: 'validation_failed', message: 'A valid account id is required.' };
  }
  if (ticket.length < 3 || ticket.length > 120) {
    return { ok: false, code: 'validation_failed', message: 'A ticket reference of 3–120 characters is required.' };
  }
  try {
    return {
      ok: true,
      value: await postgresAiRepository.getSupportDiagnostics(actorId, {
        accountId,
        ticket,
        includeContent,
      }),
    };
  } catch (error) {
    return fromError(error);
  }
}

function creditAward(body: unknown): { ok: true; value: { accountId: string; credits: number; reason: string; idempotencyKey: string } } | { ok: false; code: string; message: string } {
  const input = asRecord(body);
  const accountId = stringField(input, 'accountId');
  const credits = numberField(input, 'credits');
  const reason = stringField(input, 'reason');
  const idempotencyKey = stringField(input, 'idempotencyKey');
  if (!accountId) return { ok: false, code: 'validation_failed', message: 'An account is required.' };
  if (credits === null || !Number.isInteger(credits) || credits <= 0) {
    return { ok: false, code: 'validation_failed', message: 'Credits must be a whole number above zero.' };
  }
  if (reason.length < 3) return { ok: false, code: 'validation_failed', message: 'A reason is required.' };
  if (idempotencyKey.length < 3) {
    return { ok: false, code: 'validation_failed', message: 'An idempotency key is required.' };
  }
  return { ok: true, value: { accountId, credits, reason, idempotencyKey } };
}

export async function issueAiPromotionalCredits(
  actorId: string,
  body: unknown,
): Promise<AiResult<{ lotId: string }>> {
  const parsed = creditAward(body);
  if (!parsed.ok) return parsed;
  try {
    return { ok: true, value: await postgresAiRepository.issuePromotionalCredits(actorId, parsed.value) };
  } catch (error) {
    return fromError(error);
  }
}

export async function adjustAiCredits(
  actorId: string,
  body: unknown,
): Promise<AiResult<{ lotId: string }>> {
  const parsed = creditAward(body);
  if (!parsed.ok) return parsed;
  try {
    return { ok: true, value: await postgresAiRepository.adjustCredits(actorId, parsed.value) };
  } catch (error) {
    return fromError(error);
  }
}
