import { isStudioUuid, postgresStudioRepository } from '../adapters/postgres-studio-repository';
import type {
  StudioAdminOverview,
  StudioAdminTemplate,
  StudioDesignDocument,
  StudioPricingRow,
  StudioResult,
  StudioTemplateDocument,
  StudioTemplateStatus,
} from '../domain/studio';
import type { StudioRepository } from '../ports/studio-repository';

/**
 * Studio templates and Admin Studio use cases (SN-API-183/184/185, SN-FS-STU-001 §5, F24,
 * SN-DSS-001 §9–§10, SN-UIS-001 §3.11 and §8).
 *
 * Published templates are read-only to users; using one copies the document into a new owned
 * project. Admin writes (templates, fonts, prices and `feature_studio`) go through guarded,
 * audited database functions, and finance reads the overview without any write path.
 */

export const TEMPLATE_SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{1,78}[a-z0-9]$/;
export const STUDIO_PRICING_OPERATIONS = ['create', 'analyse', 'edit', 'reference', 'consult', 'export'];

function asRecord(body: unknown): Record<string, unknown> {
  return body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
}

function stringField(body: Record<string, unknown>, key: string): string {
  return typeof body[key] === 'string' ? (body[key] as string).trim() : '';
}

/** A valid schema v1 starter document used when a template is created without one. */
export function starterTemplateDocument(): StudioDesignDocument {
  return {
    schemaVersion: 1,
    title: 'New template',
    designType: 'flyer',
    canvas: { width: 1080, height: 1350, background: '#1D2939' },
    direction: 'auto',
    palette: ['#1D2939', '#F79009', '#FFFFFF'],
    layers: [
      {
        id: '33333333-3333-4333-8333-333333333301',
        type: 'text',
        name: 'Headline',
        text: 'Your headline',
        x: 86,
        y: 240,
        width: 908,
        height: 160,
        fontId: 'inter-700',
        fontSize: 84,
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
  };
}

/** One published template with its document for a signed-in 18+ account (SN-API-183). */
export async function getStudioTemplateDocument(
  actorId: string,
  templateId: string,
  deps: { repository?: StudioRepository } = {},
): Promise<StudioResult<StudioTemplateDocument>> {
  const repository = deps.repository ?? postgresStudioRepository;
  if (!isStudioUuid(templateId)) {
    return { ok: false, code: 'not_found', message: 'That Studio item does not exist.' };
  }
  return repository.getPublishedTemplate(actorId, templateId);
}

/** Administrator template list for SN-API-184. */
export async function listAdminStudioTemplates(
  actorId: string,
  deps: { repository?: StudioRepository } = {},
): Promise<StudioResult<StudioAdminTemplate[]>> {
  return (deps.repository ?? postgresStudioRepository).adminListTemplates(actorId);
}

/**
 * Validates a template save. Create takes a full body; edit (with `id`) may send only the fields
 * to change, merged over the current template from the admin list. The database re-checks every
 * rule and records the audit row.
 */
export async function saveAdminStudioTemplate(
  actorId: string,
  body: unknown,
  deps: { repository?: StudioRepository } = {},
): Promise<StudioResult<StudioAdminTemplate>> {
  const repository = deps.repository ?? postgresStudioRepository;
  const input = asRecord(body);
  const rawId = stringField(input, 'id');
  if (rawId !== '' && !isStudioUuid(rawId)) {
    return { ok: false, code: 'validation_failed', message: 'Template id must be a template id.' };
  }
  let existing: StudioAdminTemplate | null = null;
  if (rawId !== '') {
    const list = await repository.adminListTemplates(actorId);
    if (!list.ok) return list;
    existing = list.value.find((item) => item.id === rawId) ?? null;
    if (!existing) {
      return { ok: false, code: 'not_found', message: 'That template does not exist.' };
    }
  }
  const title = input.title === undefined ? (existing?.title ?? '') : stringField(input, 'title');
  const slug = input.slug === undefined ? (existing?.slug ?? '') : stringField(input, 'slug');
  const category = input.category === undefined ? (existing?.category ?? '') : stringField(input, 'category');
  const statusRaw = input.status === undefined ? (existing?.status ?? 'draft') : stringField(input, 'status');
  const positionRaw = input.position === undefined ? (existing?.position ?? 0) : input.position;
  const previewRaw =
    input.previewAssetId === undefined ? (existing?.previewAssetId ?? null) : input.previewAssetId;
  const documentRaw = input.document === undefined ? (existing?.document ?? starterTemplateDocument()) : input.document;

  if (title.length < 1 || title.length > 120) {
    return { ok: false, code: 'validation_failed', message: 'Template title must be 1 to 120 characters.' };
  }
  if (!TEMPLATE_SLUG_PATTERN.test(slug)) {
    return {
      ok: false,
      code: 'validation_failed',
      message: 'Template slug must be 3 to 80 lowercase letters, digits and single hyphens.',
    };
  }
  if (category.length < 1 || category.length > 60) {
    return { ok: false, code: 'validation_failed', message: 'Template category must be 1 to 60 characters.' };
  }
  if (statusRaw !== 'draft' && statusRaw !== 'published' && statusRaw !== 'archived') {
    return { ok: false, code: 'validation_failed', message: 'Template status must be draft, published or archived.' };
  }
  const position = typeof positionRaw === 'number' ? positionRaw : Number(positionRaw);
  if (!Number.isInteger(position) || position < 0 || position > 100000) {
    return { ok: false, code: 'validation_failed', message: 'Template position must be 0 to 100000.' };
  }
  const previewAssetId =
    previewRaw === null || previewRaw === undefined || previewRaw === '' ? null : String(previewRaw).trim();
  if (previewAssetId !== null && !isStudioUuid(previewAssetId)) {
    return { ok: false, code: 'validation_failed', message: 'previewAssetId must be an image asset id.' };
  }
  return repository.saveTemplate(actorId, {
    id: rawId || null,
    title,
    slug,
    category,
    document: documentRaw as StudioDesignDocument,
    status: statusRaw as StudioTemplateStatus,
    position,
    previewAssetId,
  });
}

/** Admin Studio overview (SN-API-185) for Administrator, Finance and Super Administrator read. */
export async function getAdminStudioOverview(
  actorId: string,
  deps: { repository?: StudioRepository } = {},
): Promise<StudioResult<StudioAdminOverview>> {
  return (deps.repository ?? postgresStudioRepository).adminOverview(actorId);
}

/** Opens or closes `feature_studio` (Administrator only, audited). */
export async function setStudioFeatureFlag(
  actorId: string,
  body: unknown,
  deps: { repository?: StudioRepository } = {},
): Promise<StudioResult<{ featureStudio: boolean }>> {
  const repository = deps.repository ?? postgresStudioRepository;
  const input = asRecord(body);
  const value = input.featureStudio;
  if (typeof value !== 'boolean') {
    return { ok: false, code: 'validation_failed', message: 'featureStudio must be true or false.' };
  }
  const result = await repository.setFeatureStudio(actorId, value);
  if (!result.ok) return result;
  return { ok: true, value: { featureStudio: value } };
}

/** Enables or disables one approved font (Administrator only, audited, licence checked in the DB). */
export async function setStudioFontEnabled(
  actorId: string,
  body: unknown,
  deps: { repository?: StudioRepository } = {},
): Promise<StudioResult<{ fontId: string; enabled: boolean }>> {
  const repository = deps.repository ?? postgresStudioRepository;
  const input = asRecord(body);
  const fontId = stringField(input, 'fontId');
  const enabled = input.enabled;
  if (!fontId || fontId.length > 80) {
    return { ok: false, code: 'validation_failed', message: 'fontId is required.' };
  }
  if (typeof enabled !== 'boolean') {
    return { ok: false, code: 'validation_failed', message: 'enabled must be true or false.' };
  }
  const result = await repository.setFontEnabled(actorId, fontId, enabled);
  if (!result.ok) return result;
  return { ok: true, value: { fontId, enabled } };
}

/** Saves one Studio credit price (Administrator only, audited). */
export async function saveStudioPricing(
  actorId: string,
  body: unknown,
  deps: { repository?: StudioRepository } = {},
): Promise<StudioResult<StudioPricingRow>> {
  const repository = deps.repository ?? postgresStudioRepository;
  const input = asRecord(body);
  const operation = stringField(input, 'operation');
  if (!STUDIO_PRICING_OPERATIONS.includes(operation)) {
    return { ok: false, code: 'validation_failed', message: 'Studio operation is not valid.' };
  }
  const creditCostRaw = input.creditCost;
  const creditCost = typeof creditCostRaw === 'number' ? creditCostRaw : Number(creditCostRaw);
  if (!Number.isInteger(creditCost) || creditCost < 0 || creditCost > 100000) {
    return { ok: false, code: 'validation_failed', message: 'Credit cost must be 0 to 100000.' };
  }
  const isActive = input.isActive;
  if (typeof isActive !== 'boolean') {
    return { ok: false, code: 'validation_failed', message: 'isActive must be true or false.' };
  }
  const result = await repository.savePricing(actorId, operation, creditCost, isActive);
  if (!result.ok) return result;
  return { ok: true, value: { operation, creditCost, isActive } };
}

