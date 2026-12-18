import { postgresAiRepository } from '../adapters/postgres-ai-repository';
import type {
  AiConversationDetail,
  AiConversationSummary,
  AiPublicPreset,
  AiResult,
} from '../domain/ai';
import type { AiRepository } from '../ports/ai-repository';

/**
 * Conversation and feedback use cases for the AI Assistant interface (SN-API-150…159,
 * SN-FS-AI-001 F02–F05, F13, F17). Each write validates its input here; the database functions
 * check ownership, the feature flag and the row state again.
 */

type ErrorWithCode = { code?: string; message?: string };

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PRESET_KEY_PATTERN = /^[a-z_]{2,30}$/;
const MAX_PAGE = 50;

function asRecord(body: unknown): Record<string, unknown> {
  return body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
}

function stringField(body: Record<string, unknown>, key: string): string {
  return typeof body[key] === 'string' ? (body[key] as string).trim() : '';
}

function conversationError(error: unknown): AiResult<never> {
  const code = (error as ErrorWithCode | null)?.code;
  const message = error instanceof Error ? error.message : ((error as ErrorWithCode | null)?.message ?? '');
  if (code === 'P0001') {
    const known = [
      'feature_disabled',
      'account_inactive',
      'email_verification_required',
      'preset_disabled',
      'model_unavailable',
    ].find((item) => message.startsWith(item));
    return { ok: false, code: known ?? 'refused', message: known ? undefined : message };
  }
  if (code === 'P0002') return { ok: false, code: 'not_found' };
  if (code === '42501') return { ok: false, code: 'forbidden' };
  if (code === '22023') return { ok: false, code: 'validation_failed', message };
  if (code === '22P02') return { ok: false, code: 'not_found' };
  throw error;
}

export type ConversationCursor = { beforeAt: string; beforeId: string };

export function encodeConversationCursor(item: { lastMessageAt: string | null; createdAt: string; id: string }): string {
  const payload = JSON.stringify({ t: item.lastMessageAt ?? item.createdAt, id: item.id });
  return Buffer.from(payload, 'utf8').toString('base64url');
}

export function decodeConversationCursor(raw: string | null): ConversationCursor | null | 'invalid' {
  if (raw === null || raw === '') return null;
  try {
    const text = Buffer.from(raw, 'base64url').toString('utf8');
    const parsed = JSON.parse(text) as { t?: unknown; id?: unknown };
    if (typeof parsed.t !== 'string' || Number.isNaN(Date.parse(parsed.t))) return 'invalid';
    if (typeof parsed.id !== 'string' || !UUID_PATTERN.test(parsed.id)) return 'invalid';
    return { beforeAt: parsed.t, beforeId: parsed.id };
  } catch {
    return 'invalid';
  }
}

export const listAiPublicPresets = (
  deps: { repository?: AiRepository } = {},
): Promise<AiPublicPreset[]> => (deps.repository ?? postgresAiRepository).listPublicPresets();

export async function listAiConversations(
  actorId: string,
  input: { limit?: number | null; cursor?: string | null } = {},
  deps: { repository?: AiRepository } = {},
): Promise<AiResult<{ items: AiConversationSummary[]; nextCursor: string | null; hasMore: boolean }>> {
  const repository = deps.repository ?? postgresAiRepository;
  const limit = input.limit ?? 20;
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_PAGE) {
    return { ok: false, code: 'validation_failed', message: `limit must be between 1 and ${MAX_PAGE}.` };
  }
  const cursor = decodeConversationCursor(input.cursor ?? null);
  if (cursor === 'invalid') {
    return { ok: false, code: 'validation_failed', message: 'The cursor is not valid.' };
  }
  const rows = await repository.listConversations(actorId, {
    limit: limit + 1,
    beforeAt: cursor?.beforeAt ?? null,
    beforeId: cursor?.beforeId ?? null,
  });
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  const last = items.at(-1);
  return {
    ok: true,
    value: { items, nextCursor: hasMore && last ? encodeConversationCursor(last) : null, hasMore },
  };
}

export async function createAiConversation(
  actorId: string,
  body: unknown,
  deps: { repository?: AiRepository } = {},
): Promise<AiResult<{ id: string }>> {
  const repository = deps.repository ?? postgresAiRepository;
  const input = asRecord(body);
  const presetKey = stringField(input, 'presetKey');
  const title = stringField(input, 'title');
  if (!PRESET_KEY_PATTERN.test(presetKey)) {
    return { ok: false, code: 'validation_failed', message: 'Choose an assistant preset.' };
  }
  if (title !== '' && (title.length < 2 || title.length > 120)) {
    return { ok: false, code: 'validation_failed', message: 'Conversation title must be 2 to 120 characters.' };
  }
  try {
    return await repository.createConversation(actorId, { presetKey, title: title || null });
  } catch (error) {
    return conversationError(error);
  }
}

export function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}

export async function getAiConversation(
  actorId: string,
  id: string,
  deps: { repository?: AiRepository } = {},
): Promise<AiResult<AiConversationDetail>> {
  if (!isUuid(id)) return { ok: false, code: 'not_found' };
  return (deps.repository ?? postgresAiRepository).getConversation(actorId, id);
}

export async function renameAiConversation(
  actorId: string,
  id: string,
  body: unknown,
  deps: { repository?: AiRepository } = {},
): Promise<AiResult<{ id: string; title: string }>> {
  const title = stringField(asRecord(body), 'title');
  if (title.length < 2 || title.length > 120) {
    return { ok: false, code: 'validation_failed', message: 'Conversation title must be 2 to 120 characters.' };
  }
  if (!isUuid(id)) return { ok: false, code: 'not_found' };
  return (deps.repository ?? postgresAiRepository).renameConversation(actorId, id, title);
}

export async function deleteAiConversation(
  actorId: string,
  id: string,
  deps: { repository?: AiRepository } = {},
): Promise<AiResult<{ id: string }>> {
  if (!isUuid(id)) return { ok: false, code: 'not_found' };
  return (deps.repository ?? postgresAiRepository).deleteConversation(actorId, id);
}

export async function cancelAiRun(
  actorId: string,
  runId: string,
  deps: { repository?: AiRepository } = {},
): Promise<AiResult<{ runId: string; status: 'cancelled' }>> {
  if (!isUuid(runId)) return { ok: false, code: 'not_found' };
  const repository = deps.repository ?? postgresAiRepository;
  try {
    await repository.cancelRun(actorId, runId);
    return { ok: true, value: { runId, status: 'cancelled' } };
  } catch (error) {
    const code = (error as ErrorWithCode | null)?.code;
    if (code === 'P0002' || code === '42501' || code === '22P02') return { ok: false, code: 'not_found' };
    if (code === '55000') return { ok: false, code: 'invalid_state', message: 'That run is already finished.' };
    throw error;
  }
}

export async function saveAiFeedback(
  actorId: string,
  runId: string,
  body: unknown,
  deps: { repository?: AiRepository } = {},
): Promise<AiResult<{ id: string }>> {
  const input = asRecord(body);
  const rating = stringField(input, 'rating');
  const comment = stringField(input, 'comment');
  if (rating !== 'up' && rating !== 'down') {
    return { ok: false, code: 'validation_failed', message: 'Rating must be up or down.' };
  }
  if (comment.length > 1000) {
    return { ok: false, code: 'validation_failed', message: 'Feedback comment must be 1000 characters or fewer.' };
  }
  if (!isUuid(runId)) return { ok: false, code: 'not_found' };
  return (deps.repository ?? postgresAiRepository).saveFeedback(actorId, runId, {
    rating,
    comment: comment || null,
  });
}

export async function reportAiRun(
  actorId: string,
  runId: string,
  body: unknown,
  deps: { repository?: AiRepository } = {},
): Promise<AiResult<{ id: string }>> {
  const input = asRecord(body);
  const category = stringField(input, 'category');
  const note = stringField(input, 'note');
  if (category.length < 2 || category.length > 60) {
    return { ok: false, code: 'validation_failed', message: 'Choose a report category.' };
  }
  if (note.length > 2000) {
    return { ok: false, code: 'validation_failed', message: 'Report note must be 2000 characters or fewer.' };
  }
  if (!isUuid(runId)) return { ok: false, code: 'not_found' };
  return (deps.repository ?? postgresAiRepository).createReport(actorId, runId, {
    category,
    note: note || null,
  });
}
