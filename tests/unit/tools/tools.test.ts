import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/modules/tools/adapters/postgres-tools-repository', () => ({
  postgresToolsRepository: {
    listPublicTools: vi.fn(),
    findPublicToolBySlug: vi.fn(),
    listAdminTools: vi.fn(),
    updateTool: vi.fn(),
    setToolActive: vi.fn(),
    setToolsVisibility: vi.fn(),
  },
}));

const { postgresToolsRepository: repo } = await import('@/modules/tools/adapters/postgres-tools-repository');
const { listTools } = await import('@/modules/tools/application/list-tools');
const { getToolBySlug } = await import('@/modules/tools/application/get-tool');
const {
  listAdminTools,
  setToolActive,
  setToolsVisibility,
  updateTool,
} = await import('@/modules/tools/application/manage-tools');
const { TOOL_CATEGORIES, isToolCategoryKey, toolCategoryLabel } = await import('@/modules/tools');

const listPublicTools = vi.mocked(repo.listPublicTools);
const findPublicToolBySlug = vi.mocked(repo.findPublicToolBySlug);
const listAdmin = vi.mocked(repo.listAdminTools);
const update = vi.mocked(repo.updateTool);
const setActive = vi.mocked(repo.setToolActive);
const setVisibility = vi.mocked(repo.setToolsVisibility);

const ACTOR_ID = 'content-manager-1';
const TOOL_ID = '55555555-5555-4555-8555-555555555555';

const tool = {
  id: TOOL_ID,
  slug: 'vat-calculator',
  name: 'VAT Calculator',
  summary: 'Add or remove 7.5% VAT from an amount.',
  description: 'Add or remove VAT.',
  categoryKey: 'business',
  iconKey: 'receipt',
  relatedCategorySlug: 'digital-marketing',
  position: 2,
  isActive: false,
  seoTitle: 'VAT Calculator',
  seoDescription: 'Add or remove VAT.',
};

describe('tool categories (SN-FS-TOOLS-001 §5)', () => {
  it('keeps the six fixed categories in order', () => {
    expect(TOOL_CATEGORIES.map((category) => category.key)).toEqual([
      'education',
      'business',
      'documents',
      'career',
      'technology',
      'practical',
    ]);
    expect(TOOL_CATEGORIES.map((category) => category.label)).toEqual([
      'Education',
      'Business',
      'Documents',
      'Career',
      'Technology',
      'Practical Work',
    ]);
    expect(toolCategoryLabel('practical')).toBe('Practical Work');
    expect(toolCategoryLabel('unknown')).toBe('unknown');
  });

  it('recognises only the six fixed keys', () => {
    expect(isToolCategoryKey('education')).toBe(true);
    expect(isToolCategoryKey('practical')).toBe(true);
    expect(isToolCategoryKey('Education')).toBe(false);
    expect(isToolCategoryKey('finance')).toBe(false);
  });
});

describe('public tools list (SN-API-122, SN-FS-TOOLS-001 F01)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listPublicTools.mockResolvedValue([tool]);
  });

  it('delegates the default list without filters', async () => {
    await expect(listTools({})).resolves.toEqual({ items: [tool] });
    expect(listPublicTools).toHaveBeenCalledWith({ category: undefined, q: undefined });
  });

  it('trims the search and passes a valid category through', async () => {
    await listTools({ category: 'business', q: '  vat  ' });
    expect(listPublicTools).toHaveBeenCalledWith({ category: 'business', q: 'vat' });
  });

  it('refuses an unknown category before touching the database', async () => {
    await expect(listTools({ category: 'finance' })).resolves.toEqual({
      items: [],
      error: { field: 'category', message: 'Unsupported category.' },
    });
    expect(listPublicTools).not.toHaveBeenCalled();
  });

  it('refuses a search longer than 80 characters after trimming', async () => {
    await expect(listTools({ q: 'a'.repeat(81) })).resolves.toEqual({
      items: [],
      error: { field: 'q', message: 'Search must be 80 characters or fewer.' },
    });
    await listTools({ q: `  ${'a'.repeat(80)}  ` });
    expect(listPublicTools).toHaveBeenCalledWith({ category: undefined, q: 'a'.repeat(80) });
  });
});

describe('public tool detail (SN-API-123, SN-FS-TOOLS-001 F02/F10)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('does not query for a malformed or too-long slug', async () => {
    await expect(getToolBySlug('Not A Slug')).resolves.toBeNull();
    await expect(getToolBySlug('a'.repeat(81))).resolves.toBeNull();
    await expect(getToolBySlug('--bad')).resolves.toBeNull();
    expect(findPublicToolBySlug).not.toHaveBeenCalled();
  });

  it('returns the active repository row or null for unknown and inactive tools', async () => {
    findPublicToolBySlug.mockResolvedValueOnce(null);
    await expect(getToolBySlug('vat-calculator')).resolves.toBeNull();
    expect(findPublicToolBySlug).toHaveBeenCalledWith('vat-calculator');

    findPublicToolBySlug.mockResolvedValueOnce(tool);
    await expect(getToolBySlug('vat-calculator')).resolves.toEqual(tool);
  });
});

describe('admin tools list (SN-API-133, SN-FS-TOOLS-001 F09)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('delegates the admin list unchanged', async () => {
    listAdmin.mockResolvedValue([tool]);
    await expect(listAdminTools(ACTOR_ID)).resolves.toEqual([tool]);
    expect(listAdmin).toHaveBeenCalledWith(ACTOR_ID);
  });
});

describe('tool metadata update (SN-API-133, SN-FS-TOOLS-001 F09/F11)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('requires at least one field', async () => {
    await expect(updateTool(ACTOR_ID, TOOL_ID, {})).resolves.toEqual({
      ok: false,
      code: 'validation_failed',
      message: 'Send a description, related category or position to update.',
    });
    expect(update).not.toHaveBeenCalled();
  });

  it('rejects an empty or too-long description', async () => {
    await expect(updateTool(ACTOR_ID, TOOL_ID, { description: '   ' })).resolves.toEqual({
      ok: false,
      code: 'validation_failed',
      message: 'Description is required and must be at most 4000 characters.',
    });
    await expect(updateTool(ACTOR_ID, TOOL_ID, { description: 'd'.repeat(4001) })).resolves.toEqual({
      ok: false,
      code: 'validation_failed',
      message: 'Description is required and must be at most 4000 characters.',
    });
    expect(update).not.toHaveBeenCalled();
  });

  it('rejects a malformed related category slug', async () => {
    await expect(updateTool(ACTOR_ID, TOOL_ID, { relatedCategorySlug: 'Digital Marketing' })).resolves.toEqual({
      ok: false,
      code: 'validation_failed',
      message: 'Choose a valid related category.',
    });
    await expect(updateTool(ACTOR_ID, TOOL_ID, { relatedCategorySlug: 'a'.repeat(61) })).resolves.toEqual({
      ok: false,
      code: 'validation_failed',
      message: 'Choose a valid related category.',
    });
    expect(update).not.toHaveBeenCalled();
  });

  it('rejects a negative, fractional or non-numeric position', async () => {
    for (const position of [-1, 1.5, Number.NaN, '2', 100001]) {
      await expect(updateTool(ACTOR_ID, TOOL_ID, { position })).resolves.toEqual({
        ok: false,
        code: 'validation_failed',
        message: 'Position must be a whole number of zero or more.',
      });
    }
    expect(update).not.toHaveBeenCalled();
  });

  it('trims and forwards valid metadata, turning an empty related category into null', async () => {
    update.mockResolvedValue({ id: TOOL_ID });
    await expect(
      updateTool(ACTOR_ID, TOOL_ID, {
        description: ' Updated description. ',
        relatedCategorySlug: '',
        position: 3,
      }),
    ).resolves.toEqual({ ok: true, value: { id: TOOL_ID } });
    expect(update).toHaveBeenCalledWith(ACTOR_ID, TOOL_ID, {
      description: 'Updated description.',
      relatedCategorySlug: null,
      position: 3,
    });
  });

  it('accepts a null related category to remove the link', async () => {
    update.mockResolvedValue({ id: TOOL_ID });
    await updateTool(ACTOR_ID, TOOL_ID, { relatedCategorySlug: null });
    expect(update).toHaveBeenCalledWith(ACTOR_ID, TOOL_ID, { relatedCategorySlug: null });
  });

  it('maps a missing row to not_found', async () => {
    update.mockResolvedValueOnce(null);
    await expect(updateTool(ACTOR_ID, TOOL_ID, { position: 1 })).resolves.toEqual({
      ok: false,
      code: 'not_found',
    });
    update.mockRejectedValueOnce(Object.assign(new Error('not_found'), { code: 'P0002' }));
    await expect(updateTool(ACTOR_ID, TOOL_ID, { position: 1 })).resolves.toEqual({
      ok: false,
      code: 'not_found',
    });
  });

  it('maps a database validation error to validation_failed and rethrows others', async () => {
    update.mockRejectedValueOnce(
      Object.assign(new Error('Related category must be an active course category.'), { code: '22023' }),
    );
    await expect(updateTool(ACTOR_ID, TOOL_ID, { relatedCategorySlug: 'missing' })).resolves.toEqual({
      ok: false,
      code: 'validation_failed',
      message: 'Related category must be an active course category.',
    });
    update.mockRejectedValueOnce(new Error('connection terminated'));
    await expect(updateTool(ACTOR_ID, TOOL_ID, { position: 1 })).rejects.toThrow('connection terminated');
  });
});

describe('tool visibility toggle (SN-API-133, SN-FS-TOOLS-001 F09/F10/F11)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('requires a boolean flag', async () => {
    await expect(setToolActive(ACTOR_ID, TOOL_ID, { isActive: 'yes' })).resolves.toEqual({
      ok: false,
      code: 'validation_failed',
      message: 'isActive must be true or false.',
    });
    expect(setActive).not.toHaveBeenCalled();
  });

  it('forwards the flag and returns the new state', async () => {
    setActive.mockResolvedValue({ id: TOOL_ID, isActive: true });
    await expect(setToolActive(ACTOR_ID, TOOL_ID, { isActive: true })).resolves.toEqual({
      ok: true,
      value: { id: TOOL_ID, isActive: true },
    });
    expect(setActive).toHaveBeenCalledWith(ACTOR_ID, TOOL_ID, true);
  });

  it('answers not_found when the repository returns null or the database reports P0002', async () => {
    setActive.mockResolvedValueOnce(null);
    await expect(setToolActive(ACTOR_ID, TOOL_ID, { isActive: false })).resolves.toEqual({
      ok: false,
      code: 'not_found',
    });
    setActive.mockRejectedValueOnce(Object.assign(new Error('not_found'), { code: 'P0002' }));
    await expect(setToolActive(ACTOR_ID, TOOL_ID, { isActive: false })).resolves.toEqual({
      ok: false,
      code: 'not_found',
    });
  });
});

describe('tools hub flag (SN-FS-TOOLS-001 F13, SN-BR-420)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('requires a boolean enabled flag', async () => {
    await expect(setToolsVisibility(ACTOR_ID, { enabled: 'true' })).resolves.toEqual({
      ok: false,
      code: 'validation_failed',
      message: 'enabled must be true or false.',
    });
    expect(setVisibility).not.toHaveBeenCalled();
  });

  it('passes the enabled flag through', async () => {
    setVisibility.mockResolvedValue(undefined);
    await expect(setToolsVisibility(ACTOR_ID, { enabled: true })).resolves.toEqual({
      ok: true,
      value: { enabled: true },
    });
    expect(setVisibility).toHaveBeenCalledWith(ACTOR_ID, true);
  });
});
