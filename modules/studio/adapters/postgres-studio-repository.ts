import { readAs } from '@/lib/db';
import type {
  StudioAsset,
  StudioDesignDocument,
  StudioFont,
  StudioProject,
  StudioProjectSummary,
  StudioResult,
  StudioTemplate,
  StudioVersion,
  StudioVersionMeta,
} from '../domain/studio';
import type {
  CreateStudioAssetInput,
  CreateStudioProjectInput,
  StudioRepository,
} from '../ports/studio-repository';

type Row = Record<string, unknown>;
type ErrorWithCode = { code?: string; message?: string };

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function text(value: unknown): string {
  return value === null || value === undefined ? '' : String(value);
}

function nullableText(value: unknown): string | null {
  return value === null || value === undefined ? null : String(value);
}

function num(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function nullableNum(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function iso(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  return value instanceof Date ? value.toISOString() : new Date(String(value)).toISOString();
}

function asObject(value: unknown): Row {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Row) : {};
}

function asArray(value: unknown): Row[] {
  return Array.isArray(value) ? (value as Row[]) : [];
}

function toVersionMeta(row: Row): StudioVersionMeta {
  return {
    id: text(row.id),
    projectId: text(row.projectId ?? row.project_id),
    version: num(row.version),
    documentHash: text(row.documentHash ?? row.document_hash),
    note: nullableText(row.note),
    createdBy: nullableText(row.createdBy ?? row.created_by),
    createdAt: iso(row.createdAt ?? row.created_at) ?? new Date(0).toISOString(),
    bytes: nullableNum(row.bytes) ?? undefined,
  };
}

function toVersion(row: Row): StudioVersion {
  return {
    ...toVersionMeta(row),
    document: asObject(row.document) as StudioDesignDocument,
  };
}

function toProjectSummary(row: Row): StudioProjectSummary {
  return {
    id: text(row.id),
    title: text(row.title),
    mode: text(row.mode) as StudioProjectSummary['mode'],
    designType: nullableText(row.designType),
    currentVersionId: nullableText(row.currentVersionId),
    status: text(row.status) === 'deleted' ? 'deleted' : 'active',
    createdAt: iso(row.createdAt) ?? new Date(0).toISOString(),
    updatedAt: iso(row.updatedAt) ?? new Date(0).toISOString(),
    currentVersion: nullableNum(row.currentVersion),
    versionCount: num(row.versionCount),
  };
}

function toProject(row: Row): StudioProject | null {
  if (!row.id) return null;
  const current = row.currentVersion && typeof row.currentVersion === 'object' ? asObject(row.currentVersion) : null;
  return {
    id: text(row.id),
    title: text(row.title),
    mode: text(row.mode) as StudioProject['mode'],
    designType: nullableText(row.designType),
    currentVersionId: nullableText(row.currentVersionId),
    status: text(row.status) === 'deleted' ? 'deleted' : 'active',
    createdAt: iso(row.createdAt) ?? new Date(0).toISOString(),
    updatedAt: iso(row.updatedAt) ?? new Date(0).toISOString(),
    currentVersion: current ? toVersion(current) : null,
  };
}

function toAsset(row: Row): StudioAsset {
  return {
    id: text(row.id),
    projectId: nullableText(row.projectId),
    kind: text(row.kind) as StudioAsset['kind'],
    storagePath: text(row.storagePath),
    sha256: text(row.sha256),
    mime: text(row.mime) as StudioAsset['mime'],
    width: nullableNum(row.width),
    height: nullableNum(row.height),
    bytes: num(row.bytes),
    source: (nullableText(row.source) as StudioAsset['source']) ?? null,
    rightsAttestedAt: iso(row.rightsAttestedAt),
    createdAt: iso(row.createdAt) ?? new Date(0).toISOString(),
  };
}

function toFont(row: Row): StudioFont {
  return {
    id: text(row.id),
    family: text(row.family),
    weight: num(row.weight),
    style: text(row.style) === 'italic' ? 'italic' : 'normal',
    scripts: Array.isArray(row.scripts) ? row.scripts.map((item) => String(item)) : [],
    filePath: text(row.filePath ?? row.file_path),
    licence: text(row.licence) === 'Apache-2.0' ? 'Apache-2.0' : 'OFL-1.1',
    licenceSourceUrl: text(row.licenceSourceUrl ?? row.licence_source_url),
    version: text(row.version),
  };
}

function toTemplate(row: Row): StudioTemplate {
  return {
    id: text(row.id),
    title: text(row.title),
    slug: text(row.slug),
    category: text(row.category),
    previewAssetId: nullableText(row.previewAssetId),
    position: num(row.position),
  };
}

export function studioError(error: unknown): StudioResult<never> {
  const code = (error as ErrorWithCode | null)?.code;
  const message = error instanceof Error ? error.message : ((error as ErrorWithCode | null)?.message ?? '');
  if (code === 'P0002' || code === 'P0003') return { ok: false, code: 'not_found', message: 'That Studio item does not exist.' };
  if (code === '42501') {
    if (message.startsWith('unauthenticated')) {
      return { ok: false, code: 'unauthenticated', message: 'Sign in to continue.' };
    }
    return { ok: false, code: 'forbidden', message: 'You do not have access to that action.' };
  }
  if (code === '22023') {
    return { ok: false, code: 'validation_failed', message };
  }
  const known = [
    'feature_disabled',
    'account_inactive',
    'email_verification_required',
    'age_verification_required',
    'under_age',
    'rights_required',
    'upload_type_not_allowed',
    'upload_too_large',
    'image_too_large',
    'quota_exceeded',
    'insufficient_credits',
    'concurrency_limit',
    'job_rate_limited',
    'pricing_unavailable',
  ].find((item) => message.startsWith(item));
  if (known) return { ok: false, code: known, message };
  throw error;
}

export const postgresStudioRepository: StudioRepository = {
  async listProjects(actorId, input) {
    try {
      return await readAs<StudioResult<StudioProjectSummary[]>>(
        'authenticated',
        async (client) => {
          const result = await client.query<{ value: unknown }>(
            'select studio.list_my_projects($1, $2, $3) as value',
            [input.limit, input.beforeAt, input.beforeId],
          );
          return { ok: true, value: asArray(result.rows[0]?.value).map(toProjectSummary) };
        },
        actorId,
      );
    } catch (error) {
      return studioError(error);
    }
  },

  async createProject(actorId, input: CreateStudioProjectInput) {
    try {
      return await readAs<StudioResult<{ id: string }>>(
        'authenticated',
        async (client) => {
          const result = await client.query<{ id: string }>(
            'select studio.create_project($1, $2, $3, $4) as id',
            [input.title, input.mode, input.designType, input.duplicateOf],
          );
          return { ok: true, value: { id: result.rows[0]?.id ?? '' } };
        },
        actorId,
      );
    } catch (error) {
      return studioError(error);
    }
  },

  async getProject(actorId, id) {
    try {
      return await readAs<StudioResult<StudioProject>>(
        'authenticated',
        async (client) => {
          const result = await client.query<{ value: unknown }>('select studio.get_project($1) as value', [id]);
          const project = toProject(asObject(result.rows[0]?.value));
          if (!project) return { ok: false, code: 'not_found', message: 'That Studio item does not exist.' };
          return { ok: true, value: project };
        },
        actorId,
      );
    } catch (error) {
      return studioError(error);
    }
  },

  async renameProject(actorId, id, title) {
    try {
      return await readAs<StudioResult<{ id: string; title: string }>>(
        'authenticated',
        async (client) => {
          const result = await client.query<{ value: unknown }>(
            'select studio.rename_project($1, $2) as value',
            [id, title],
          );
          const value = asObject(result.rows[0]?.value);
          return { ok: true, value: { id: text(value.id), title: text(value.title) } };
        },
        actorId,
      );
    } catch (error) {
      return studioError(error);
    }
  },

  async deleteProject(actorId, id) {
    try {
      return await readAs<StudioResult<void>>(
        'authenticated',
        async (client) => {
          await client.query('select studio.delete_project($1)', [id]);
          return { ok: true, value: undefined };
        },
        actorId,
      );
    } catch (error) {
      return studioError(error);
    }
  },

  async listVersions(actorId, projectId) {
    try {
      return await readAs<StudioResult<StudioVersionMeta[]>>(
        'authenticated',
        async (client) => {
          const result = await client.query<{ value: unknown }>(
            'select studio.list_versions($1) as value',
            [projectId],
          );
          return { ok: true, value: asArray(result.rows[0]?.value).map(toVersionMeta) };
        },
        actorId,
      );
    } catch (error) {
      return studioError(error);
    }
  },

  async saveVersion(actorId, projectId, document, note) {
    try {
      return await readAs<StudioResult<StudioVersionMeta>>(
        'authenticated',
        async (client) => {
          const result = await client.query<{ value: unknown }>(
            'select studio.save_version($1, $2::jsonb, $3) as value',
            [projectId, JSON.stringify(document), note],
          );
          return { ok: true, value: toVersionMeta(asObject(result.rows[0]?.value)) };
        },
        actorId,
      );
    } catch (error) {
      return studioError(error);
    }
  },

  async restoreVersion(actorId, projectId, versionId, note) {
    try {
      return await readAs<StudioResult<StudioVersionMeta & { restoredFrom?: number }>>(
        'authenticated',
        async (client) => {
          const result = await client.query<{ value: unknown }>(
            'select studio.restore_version($1, $2, $3) as value',
            [projectId, versionId, note],
          );
          const row = asObject(result.rows[0]?.value);
          return {
            ok: true,
            value: { ...toVersionMeta(row), restoredFrom: nullableNum(row.restoredFrom) ?? undefined },
          };
        },
        actorId,
      );
    } catch (error) {
      return studioError(error);
    }
  },

  async getVersion(actorId, projectId, versionId) {
    try {
      return await readAs<StudioResult<StudioVersion>>(
        'authenticated',
        async (client) => {
          const result = await client.query<{ value: unknown }>(
            'select studio.get_version($1, $2) as value',
            [projectId, versionId],
          );
          const row = asObject(result.rows[0]?.value);
          if (!row.id) return { ok: false, code: 'not_found', message: 'That Studio item does not exist.' };
          return { ok: true, value: toVersion(row) };
        },
        actorId,
      );
    } catch (error) {
      return studioError(error);
    }
  },

  async listFonts() {
    try {
      return await readAs<StudioFont[]>('authenticated', async (client) => {
        const result = await client.query<Row>(
          `select id, family, weight, style, scripts, file_path, licence, licence_source_url, version
           from studio.fonts where is_enabled order by family, weight`,
        );
        return result.rows.map(toFont);
      });
    } catch {
      return [];
    }
  },

  async listAssets(actorId, projectId) {
    try {
      return await readAs<StudioResult<StudioAsset[]>>(
        'authenticated',
        async (client) => {
          const result = await client.query<{ value: unknown }>(
            'select studio.list_assets($1) as value',
            [projectId],
          );
          return { ok: true, value: asArray(result.rows[0]?.value).map(toAsset) };
        },
        actorId,
      );
    } catch (error) {
      return studioError(error);
    }
  },

  async createAsset(actorId, input: CreateStudioAssetInput) {
    try {
      return await readAs<StudioResult<StudioAsset>>(
        'authenticated',
        async (client) => {
          const result = await client.query<{ value: unknown }>(
            'select studio.create_asset($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) as value',
            [
              input.id,
              input.projectId,
              input.kind,
              input.sha256,
              input.mime,
              input.width,
              input.height,
              input.bytes,
              input.source,
              input.rightsAttested,
            ],
          );
          return { ok: true, value: toAsset(asObject(result.rows[0]?.value)) };
        },
        actorId,
      );
    } catch (error) {
      return studioError(error);
    }
  },

  async listPublishedTemplates() {
    try {
      return await readAs<StudioTemplate[]>('anon', async (client) => {
        const result = await client.query<{ value: unknown }>(
          'select studio.list_published_templates() as value',
        );
        return asArray(result.rows[0]?.value).map(toTemplate);
      });
    } catch {
      return [];
    }
  },
};

export function isStudioUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_PATTERN.test(value);
}
