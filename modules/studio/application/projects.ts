import { createHash, randomUUID } from 'node:crypto';
import { isStudioUuid, postgresStudioRepository } from '../adapters/postgres-studio-repository';
import { supabaseStudioStorage } from '../adapters/supabase-studio-storage';
import type { StudioAsset, StudioFont, StudioMode, StudioResult, StudioVersion } from '../domain/studio';
import { STUDIO_MODES } from '../modes';
import type { StudioProjectCursor } from '../ports/studio-repository';
import type { StudioRepository } from '../ports/studio-repository';
import type { StudioStorage } from '../ports/studio-storage';
import { validateAssetUpload } from './assets';
import { validateDesignDocument } from './document';
import { lockedLayerChanges } from './editing';

/**
 * Studio project, version and asset use cases (SN-API-171…174, SN-FS-STU-001 F02–F04, F15–F16,
 * SN-DSS-001 §3, §8). Input is validated here and again by the database functions; prices and
 * ownership never come from the client.
 */

const MAX_PAGE = 50;
const SIGNED_URL_TTL_SECONDS = 300;

function asRecord(body: unknown): Record<string, unknown> {
  return body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
}

function stringField(body: Record<string, unknown>, key: string): string {
  return typeof body[key] === 'string' ? (body[key] as string).trim() : '';
}

export function encodeStudioCursor(item: { updatedAt: string; id: string }): string {
  return Buffer.from(JSON.stringify({ t: item.updatedAt, id: item.id }), 'utf8').toString('base64url');
}

export function decodeStudioCursor(raw: string | null): StudioProjectCursor | null | 'invalid' {
  if (raw === null || raw === '') return null;
  try {
    const parsed = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as {
      t?: unknown;
      id?: unknown;
    };
    if (typeof parsed.t !== 'string' || Number.isNaN(Date.parse(parsed.t))) return 'invalid';
    if (typeof parsed.id !== 'string' || !isStudioUuid(parsed.id)) return 'invalid';
    return { beforeAt: parsed.t, beforeId: parsed.id };
  } catch {
    return 'invalid';
  }
}

export async function listStudioProjects(
  actorId: string,
  input: { limit?: number | null; cursor?: string | null } = {},
  deps: { repository?: StudioRepository } = {},
): Promise<StudioResult<{ items: Awaited<ReturnType<StudioRepository['listProjects']>> extends StudioResult<infer T> ? T : never; nextCursor: string | null; hasMore: boolean }>> {
  const repository = deps.repository ?? postgresStudioRepository;
  const limit = input.limit ?? 20;
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_PAGE) {
    return { ok: false, code: 'validation_failed', message: `limit must be between 1 and ${MAX_PAGE}.` };
  }
  const cursor = decodeStudioCursor(input.cursor ?? null);
  if (cursor === 'invalid') {
    return { ok: false, code: 'validation_failed', message: 'The cursor is not valid.' };
  }
  const result = await repository.listProjects(actorId, {
    limit: limit + 1,
    beforeAt: cursor?.beforeAt ?? null,
    beforeId: cursor?.beforeId ?? null,
  });
  if (!result.ok) return result;
  const rows = result.value;
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  const last = items.at(-1);
  return {
    ok: true,
    value: {
      items,
      nextCursor: hasMore && last ? encodeStudioCursor(last) : null,
      hasMore,
    },
  };
}

export async function createStudioProject(
  actorId: string,
  body: unknown,
  deps: { repository?: StudioRepository } = {},
): Promise<StudioResult<{ id: string }>> {
  const repository = deps.repository ?? postgresStudioRepository;
  const input = asRecord(body);
  const title = stringField(input, 'title');
  const mode = stringField(input, 'mode');
  const designType = stringField(input, 'designType');
  const duplicateOf = stringField(input, 'duplicateOf');
  const templateId = stringField(input, 'templateId');
  if (title.length < 1 || title.length > 120) {
    return { ok: false, code: 'validation_failed', message: 'Project title must be 1 to 120 characters.' };
  }
  if (!STUDIO_MODES.includes(mode as StudioMode)) {
    return { ok: false, code: 'validation_failed', message: 'Choose a Studio mode.' };
  }
  if (designType !== '' && (designType.length < 2 || designType.length > 60)) {
    return { ok: false, code: 'validation_failed', message: 'Design type must be 2 to 60 characters.' };
  }
  if (duplicateOf !== '' && !isStudioUuid(duplicateOf)) {
    return { ok: false, code: 'validation_failed', message: 'duplicateOf must be a project id.' };
  }
  if (templateId !== '' && !isStudioUuid(templateId)) {
    return { ok: false, code: 'validation_failed', message: 'templateId must be a template id.' };
  }
  if (duplicateOf !== '' && templateId !== '') {
    return { ok: false, code: 'validation_failed', message: 'Choose either duplicateOf or templateId, not both.' };
  }
  return repository.createProject(actorId, {
    title,
    mode: mode as StudioMode,
    designType: designType || null,
    duplicateOf: duplicateOf || null,
    templateId: templateId || null,
  });
}

export async function getStudioProject(
  actorId: string,
  projectId: string,
  deps: { repository?: StudioRepository } = {},
): Promise<StudioResult<Awaited<ReturnType<StudioRepository['getProject']>> extends StudioResult<infer T> ? T : never>> {
  const repository = deps.repository ?? postgresStudioRepository;
  if (!isStudioUuid(projectId)) {
    return { ok: false, code: 'not_found', message: 'That Studio item does not exist.' };
  }
  return repository.getProject(actorId, projectId);
}

export async function renameStudioProject(
  actorId: string,
  projectId: string,
  body: unknown,
  deps: { repository?: StudioRepository } = {},
): Promise<StudioResult<{ id: string; title: string }>> {
  const repository = deps.repository ?? postgresStudioRepository;
  if (!isStudioUuid(projectId)) {
    return { ok: false, code: 'not_found', message: 'That Studio item does not exist.' };
  }
  const title = stringField(asRecord(body), 'title');
  if (title.length < 1 || title.length > 120) {
    return { ok: false, code: 'validation_failed', message: 'Project title must be 1 to 120 characters.' };
  }
  return repository.renameProject(actorId, projectId, title);
}

export async function deleteStudioProject(
  actorId: string,
  projectId: string,
  deps: { repository?: StudioRepository } = {},
): Promise<StudioResult<void>> {
  const repository = deps.repository ?? postgresStudioRepository;
  if (!isStudioUuid(projectId)) {
    return { ok: false, code: 'not_found', message: 'That Studio item does not exist.' };
  }
  return repository.deleteProject(actorId, projectId);
}

export async function listStudioVersions(
  actorId: string,
  projectId: string,
  deps: { repository?: StudioRepository } = {},
): Promise<StudioResult<Awaited<ReturnType<StudioRepository['listVersions']>> extends StudioResult<infer T> ? T : never>> {
  const repository = deps.repository ?? postgresStudioRepository;
  if (!isStudioUuid(projectId)) {
    return { ok: false, code: 'not_found', message: 'That Studio item does not exist.' };
  }
  return repository.listVersions(actorId, projectId);
}

export async function saveStudioVersion(
  actorId: string,
  projectId: string,
  body: unknown,
  deps: { repository?: StudioRepository } = {},
): Promise<StudioResult<Awaited<ReturnType<StudioRepository['saveVersion']>> extends StudioResult<infer T> ? T : never>> {
  const repository = deps.repository ?? postgresStudioRepository;
  if (!isStudioUuid(projectId)) {
    return { ok: false, code: 'not_found', message: 'That Studio item does not exist.' };
  }
  const input = asRecord(body);
  const note = stringField(input, 'note');
  if (note.length > 500) {
    return { ok: false, code: 'validation_failed', message: 'Version note may be at most 500 characters.' };
  }
  const document = validateDesignDocument(input.document);
  if (!document.ok) return document;
  // Locked layers in the previous version cannot change; unlocking alone is allowed (SN-DSS-001 §4).
  const current = await repository.getProject(actorId, projectId);
  if (!current.ok) return current;
  const locked = lockedLayerChanges(current.value.currentVersion?.document ?? null, document.value);
  if (locked) {
    return {
      ok: false,
      code: 'validation_failed',
      message: 'A locked layer cannot be changed. Unlock it first, then edit.',
    };
  }
  return repository.saveVersion(actorId, projectId, document.value, note || null);
}

export async function restoreStudioVersion(
  actorId: string,
  projectId: string,
  body: unknown,
  deps: { repository?: StudioRepository } = {},
): Promise<StudioResult<Awaited<ReturnType<StudioRepository['restoreVersion']>> extends StudioResult<infer T> ? T : never>> {
  const repository = deps.repository ?? postgresStudioRepository;
  if (!isStudioUuid(projectId)) {
    return { ok: false, code: 'not_found', message: 'That Studio item does not exist.' };
  }
  const input = asRecord(body);
  const versionId = stringField(input, 'versionId');
  const note = stringField(input, 'note');
  if (!isStudioUuid(versionId)) {
    return { ok: false, code: 'validation_failed', message: 'versionId must be a version id.' };
  }
  if (note.length > 500) {
    return { ok: false, code: 'validation_failed', message: 'Version note may be at most 500 characters.' };
  }
  return repository.restoreVersion(actorId, projectId, versionId, note || null);
}

export async function getStudioVersion(
  actorId: string,
  projectId: string,
  versionId: string,
  deps: { repository?: StudioRepository } = {},
): Promise<StudioResult<StudioVersion>> {
  const repository = deps.repository ?? postgresStudioRepository;
  if (!isStudioUuid(projectId) || !isStudioUuid(versionId)) {
    return { ok: false, code: 'not_found', message: 'That Studio item does not exist.' };
  }
  return repository.getVersion(actorId, projectId, versionId);
}

export async function listStudioFonts(
  deps: { repository?: StudioRepository } = {},
): Promise<StudioFont[]> {
  return (deps.repository ?? postgresStudioRepository).listFonts();
}

/** Signed 5-minute URLs for a project's assets, keyed by asset id (SN-DSS-001 §8). */
export async function signedStudioAssetUrls(
  actorId: string,
  projectId: string,
  deps: { repository?: StudioRepository; storage?: StudioStorage } = {},
): Promise<Record<string, string>> {
  const repository = deps.repository ?? postgresStudioRepository;
  const storage = deps.storage ?? supabaseStudioStorage;
  const assets = await listStudioAssets(actorId, projectId, { repository });
  if (!assets.ok) return {};
  const entries = await Promise.all(
    assets.value.map(async (asset) => {
      const signed = await storage.signedUrl(asset.storagePath, SIGNED_URL_TTL_SECONDS);
      return signed ? ([asset.id, signed.url] as const) : null;
    }),
  );
  return Object.fromEntries(entries.filter((entry): entry is readonly [string, string] => entry !== null));
}

export async function listStudioAssets(
  actorId: string,
  projectId: string,
  deps: { repository?: StudioRepository } = {},
): Promise<StudioResult<StudioAsset[]>> {
  const repository = deps.repository ?? postgresStudioRepository;
  if (!isStudioUuid(projectId)) {
    return { ok: false, code: 'not_found', message: 'That Studio item does not exist.' };
  }
  return repository.listAssets(actorId, projectId);
}

export async function uploadStudioAsset(
  actorId: string,
  projectId: string,
  input: {
    bytes: Uint8Array;
    declaredMime?: string | null;
    kind?: string | null;
    rightsAttested?: boolean;
  },
  deps: { repository?: StudioRepository; storage?: StudioStorage } = {},
): Promise<StudioResult<{ asset: StudioAsset; signedUrl: { url: string; expiresAt: string } | null }>> {
  const repository = deps.repository ?? postgresStudioRepository;
  const storage = deps.storage ?? supabaseStudioStorage;
  if (!isStudioUuid(projectId)) {
    return { ok: false, code: 'not_found', message: 'That Studio item does not exist.' };
  }
  const kind = input.kind === 'upload' ? 'upload' : input.kind === 'reference' || !input.kind ? 'reference' : null;
  if (!kind) {
    return { ok: false, code: 'validation_failed', message: 'Asset kind must be upload or reference.' };
  }
  if (input.rightsAttested !== true) {
    return {
      ok: false,
      code: 'rights_required',
      message: 'Confirm that you own the image or have permission to use it.',
    };
  }
  const validated = validateAssetUpload({ bytes: input.bytes, declaredMime: input.declaredMime });
  if (!validated.ok) return validated;
  const value = validated.value;
  const sha256 = createHash('sha256').update(value.bytes).digest('hex');
  const assetId = randomUUID();
  const path = `${actorId}/${projectId}/${assetId}/${sha256}.${value.ext}`;
  const uploaded = await storage.upload(path, value.bytes, value.mime);
  if (!uploaded) {
    return {
      ok: false,
      code: 'storage_unavailable',
      message: 'The image could not be stored right now. Please try again.',
    };
  }
  const created = await repository.createAsset(actorId, {
    id: assetId,
    projectId,
    kind,
    sha256,
    mime: value.mime,
    width: value.width,
    height: value.height,
    bytes: value.bytes.length,
    source: 'user',
    rightsAttested: true,
  });
  if (!created.ok) {
    await storage.remove(path);
    return created;
  }
  const signedUrl = await storage.signedUrl(path, SIGNED_URL_TTL_SECONDS);
  return { ok: true, value: { asset: created.value, signedUrl } };
}

export async function listStudioTemplates(
  deps: { repository?: StudioRepository } = {},
): Promise<Awaited<ReturnType<StudioRepository['listPublishedTemplates']>>> {
  return (deps.repository ?? postgresStudioRepository).listPublishedTemplates();
}
