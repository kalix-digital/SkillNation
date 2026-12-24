import { describe, expect, it, vi } from 'vitest';
import { canAccess, canManageStudio, canReadStudioAdmin, canWrite } from '@/lib/admin/guard';
import type { Actor } from '@/lib/auth/actor';
import {
  getAdminStudioOverview,
  getStudioTemplateDocument,
  listAdminStudioTemplates,
  saveAdminStudioTemplate,
  saveStudioPricing,
  setStudioFeatureFlag,
  setStudioFontEnabled,
  starterTemplateDocument,
} from '@/modules/studio/application/templates';
import { createStudioProject } from '@/modules/studio/application/projects';
import type { StudioAdminOverview, StudioAdminTemplate } from '@/modules/studio/domain/studio';
import type { StudioRepository } from '@/modules/studio/ports/studio-repository';

const ACTOR = '00000000-0000-0000-0000-000000000184';
const TEMPLATE = '99999999-9999-4999-8999-999999999991';
const PROJECT = '11111111-1111-4111-8111-111111111111';

function template(overrides: Partial<StudioAdminTemplate> = {}): StudioAdminTemplate {
  return {
    id: TEMPLATE,
    title: 'Open day flyer',
    slug: 'open-day-flyer',
    category: 'flyer',
    previewAssetId: null,
    position: 0,
    document: starterTemplateDocument(),
    status: 'draft',
    createdAt: '2026-12-22T00:00:00.000Z',
    updatedAt: '2026-12-22T00:00:00.000Z',
    ...overrides,
  };
}

function fakeRepo(overrides: Partial<StudioRepository> = {}): StudioRepository {
  return {
    listProjects: vi.fn(),
    createProject: vi.fn().mockResolvedValue({ ok: true, value: { id: PROJECT } }),
    getProject: vi.fn(),
    renameProject: vi.fn(),
    deleteProject: vi.fn(),
    listVersions: vi.fn(),
    saveVersion: vi.fn(),
    restoreVersion: vi.fn(),
    getVersion: vi.fn(),
    listAssets: vi.fn(),
    listFonts: vi.fn(),
    createAsset: vi.fn(),
    listPublishedTemplates: vi.fn(),
    getPublishedTemplate: vi.fn().mockResolvedValue({
      ok: true,
      value: { ...template({ status: 'published' }), document: starterTemplateDocument() },
    }),
    adminListTemplates: vi.fn().mockResolvedValue({ ok: true, value: [template()] }),
    saveTemplate: vi.fn().mockImplementation(async (_actor, input) => ({
      ok: true,
      value: template({ id: input.id ?? TEMPLATE, ...input }),
    })),
    adminOverview: vi.fn().mockResolvedValue({
      ok: true,
      value: {
        featureStudio: false,
        fonts: [],
        pricing: [],
        queue: { total: 0, queued: 0, dispatched: 0, running: 0, succeeded: 0, failed: 0, cancelled: 0, expired: 0 },
        usage: {
          jobsByKind: [],
          creditsHeld: 0,
          creditsCaptured: 0,
          creditsReleased: 0,
          providerCostMicros: null,
          providerMarginMinor: null,
          costNote: 'provider cost is not attributed in this build',
        },
      } satisfies StudioAdminOverview,
    }),
    setFeatureStudio: vi.fn().mockResolvedValue({ ok: true, value: undefined }),
    setFontEnabled: vi.fn().mockResolvedValue({ ok: true, value: undefined }),
    savePricing: vi.fn().mockResolvedValue({ ok: true, value: undefined }),
    createJob: vi.fn(),
    getJob: vi.fn(),
    placeJobHold: vi.fn(),
    captureJobHold: vi.fn(),
    finishJob: vi.fn(),
    cancelJob: vi.fn(),
    getDesignModel: vi.fn(),
    getAnalysisModel: vi.fn(),
    listRegions: vi.fn(),
    saveRegions: vi.fn(),
    ...overrides,
  };
}

function actor(roles: Actor['roles']): Actor {
  return {
    id: ACTOR,
    email: 'staff@example.test',
    accessToken: 'token',
    roles,
    instructorStatus: null,
    displayName: 'Staff',
    bio: null,
    locale: 'en',
    emailVerified: true,
    dateOfBirth: null,
    countryCode: null,
    timezone: null,
  };
}

describe('Studio templates and admin use cases', () => {
  it('creates a project from a template through SN-API-171 and refuses duplicateOf with templateId', async () => {
    const repository = fakeRepo();
    const created = await createStudioProject(
      ACTOR,
      { title: 'My open day', mode: 'create', templateId: TEMPLATE },
      { repository },
    );
    expect(created).toEqual({ ok: true, value: { id: PROJECT } });
    expect(repository.createProject).toHaveBeenCalledWith(ACTOR, {
      title: 'My open day',
      mode: 'create',
      designType: null,
      duplicateOf: null,
      templateId: TEMPLATE,
    });
    expect(
      await createStudioProject(ACTOR, { title: 'Both', mode: 'create', templateId: TEMPLATE, duplicateOf: PROJECT }, { repository }),
    ).toMatchObject({ ok: false, code: 'validation_failed' });
    expect(
      await createStudioProject(ACTOR, { title: 'Bad', mode: 'create', templateId: 'not-a-uuid' }, { repository }),
    ).toMatchObject({ ok: false, code: 'validation_failed' });
  });

  it('reads one published template document for a signed-in account and refuses bad ids', async () => {
    const repository = fakeRepo();
    const found = await getStudioTemplateDocument(ACTOR, TEMPLATE, { repository });
    expect(found.ok).toBe(true);
    expect(repository.getPublishedTemplate).toHaveBeenCalledWith(ACTOR, TEMPLATE);
    expect(await getStudioTemplateDocument(ACTOR, 'nope', { repository })).toMatchObject({ ok: false, code: 'not_found' });
  });

  it('lists admin templates and validates template create/edit input before the database call', async () => {
    const repository = fakeRepo();
    expect((await listAdminStudioTemplates(ACTOR, { repository })).ok).toBe(true);

    const created = await saveAdminStudioTemplate(
      ACTOR,
      {
        title: 'Ramadan flyer',
        slug: 'ramadan-flyer',
        category: 'flyer',
        status: 'published',
        position: 5,
      },
      { repository },
    );
    expect(created.ok).toBe(true);
    const call = (repository.saveTemplate as ReturnType<typeof vi.fn>).mock.calls[0]?.[1];
    expect(call).toMatchObject({
      id: null,
      title: 'Ramadan flyer',
      slug: 'ramadan-flyer',
      category: 'flyer',
      status: 'published',
      position: 5,
      previewAssetId: null,
    });
    expect((call.document as Record<string, unknown>).schemaVersion).toBe(1);

    // Edit merges omitted fields over the current template.
    vi.mocked(repository.saveTemplate).mockClear();
    const edited = await saveAdminStudioTemplate(ACTOR, { id: TEMPLATE, status: 'archived', position: 7 }, { repository });
    expect(edited.ok).toBe(true);
    expect(repository.saveTemplate).toHaveBeenCalledWith(
      ACTOR,
      expect.objectContaining({
        id: TEMPLATE,
        title: 'Open day flyer',
        slug: 'open-day-flyer',
        category: 'flyer',
        status: 'archived',
        position: 7,
      }),
    );
    expect(await saveAdminStudioTemplate(ACTOR, { id: 'bad', title: 'x' }, { repository })).toMatchObject({ ok: false });
    expect(
      await saveAdminStudioTemplate(ACTOR, { id: '99999999-9999-4999-8999-999999999999', status: 'published' }, { repository }),
    ).toMatchObject({ ok: false, code: 'not_found' });
  });

  it('refuses invalid template values', async () => {
    const repository = fakeRepo();
    const base = { title: 'Title', slug: 'good-slug', category: 'flyer' };
    expect(await saveAdminStudioTemplate(ACTOR, { ...base, title: '' }, { repository })).toMatchObject({ ok: false, code: 'validation_failed' });
    expect(await saveAdminStudioTemplate(ACTOR, { ...base, slug: 'Bad Slug!' }, { repository })).toMatchObject({ ok: false, code: 'validation_failed' });
    expect(await saveAdminStudioTemplate(ACTOR, { ...base, category: '' }, { repository })).toMatchObject({ ok: false, code: 'validation_failed' });
    expect(await saveAdminStudioTemplate(ACTOR, { ...base, status: 'live' }, { repository })).toMatchObject({ ok: false, code: 'validation_failed' });
    expect(await saveAdminStudioTemplate(ACTOR, { ...base, position: -1 }, { repository })).toMatchObject({ ok: false, code: 'validation_failed' });
    expect(await saveAdminStudioTemplate(ACTOR, { ...base, previewAssetId: 'nope' }, { repository })).toMatchObject({ ok: false, code: 'validation_failed' });
    expect(repository.saveTemplate).not.toHaveBeenCalled();
  });

  it('validates and forwards the Studio flag, font switch, pricing and overview', async () => {
    const repository = fakeRepo();
    expect(await setStudioFeatureFlag(ACTOR, { featureStudio: true }, { repository })).toEqual({
      ok: true,
      value: { featureStudio: true },
    });
    expect(repository.setFeatureStudio).toHaveBeenCalledWith(ACTOR, true);
    expect(await setStudioFeatureFlag(ACTOR, { featureStudio: 'yes' }, { repository })).toMatchObject({ ok: false, code: 'validation_failed' });

    expect(await setStudioFontEnabled(ACTOR, { fontId: 'inter-400', enabled: false }, { repository })).toEqual({
      ok: true,
      value: { fontId: 'inter-400', enabled: false },
    });
    expect(repository.setFontEnabled).toHaveBeenCalledWith(ACTOR, 'inter-400', false);
    expect(await setStudioFontEnabled(ACTOR, { fontId: '', enabled: true }, { repository })).toMatchObject({ ok: false, code: 'validation_failed' });
    expect(await setStudioFontEnabled(ACTOR, { fontId: 'inter-400', enabled: 'true' }, { repository })).toMatchObject({ ok: false, code: 'validation_failed' });

    expect(await saveStudioPricing(ACTOR, { operation: 'create', creditCost: 25, isActive: true }, { repository })).toEqual({
      ok: true,
      value: { operation: 'create', creditCost: 25, isActive: true },
    });
    expect(repository.savePricing).toHaveBeenCalledWith(ACTOR, 'create', 25, true);
    expect(await saveStudioPricing(ACTOR, { operation: 'unknown', creditCost: 1, isActive: true }, { repository })).toMatchObject({ ok: false, code: 'validation_failed' });
    expect(await saveStudioPricing(ACTOR, { operation: 'edit', creditCost: -1, isActive: true }, { repository })).toMatchObject({ ok: false, code: 'validation_failed' });
    expect(await saveStudioPricing(ACTOR, { operation: 'edit', creditCost: 1.5, isActive: true }, { repository })).toMatchObject({ ok: false, code: 'validation_failed' });
    expect(await saveStudioPricing(ACTOR, { operation: 'edit', creditCost: 1, isActive: 'yes' }, { repository })).toMatchObject({ ok: false, code: 'validation_failed' });

    const overview = await getAdminStudioOverview(ACTOR, { repository });
    expect(overview).toMatchObject({ ok: true, value: { featureStudio: false } });
  });

  it('keeps Studio admin writes with the Administrator and reads open to Finance read-only', () => {
    const admin = actor(['admin']);
    const finance = actor(['finance']);
    const superAdmin = actor(['super_admin']);
    const learner = actor([]);
    expect(canManageStudio(admin)).toBe(true);
    expect(canManageStudio(finance)).toBe(false);
    expect(canReadStudioAdmin(admin)).toBe(true);
    expect(canReadStudioAdmin(finance)).toBe(true);
    expect(canReadStudioAdmin(superAdmin)).toBe(true);
    expect(canReadStudioAdmin(learner)).toBe(false);
    expect(canAccess(finance, 'studio')).toBe(true);
    expect(canWrite(finance, 'studio')).toBe(false);
    expect(canWrite(admin, 'studio')).toBe(true);
    expect(canAccess(learner, 'studio')).toBe(false);
  });
});
