import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/modules/cms/adapters/postgres-cms-repository', () => ({
  postgresCmsRepository: {
    listPages: vi.fn(),
    getPage: vi.fn(),
    savePage: vi.fn(),
    publishPage: vi.fn(),
    revertPage: vi.fn(),
    pageHistory: vi.fn(),
    publicPage: vi.fn(),
  },
}));

const { postgresCmsRepository: repo } = await import('@/modules/cms/adapters/postgres-cms-repository');
const cms = await import('@/modules/cms');

const ACTOR = '00000000-4000-8000-000000000001';

const PAGE = {
  slug: 'about' as const,
  status: 'published' as const,
  version: 1,
  publishAt: '2026-11-16T00:00:00+00:00',
  title: 'About SkillNation',
  description: 'Learn about SkillNation.',
  intro: null,
  sections: [],
  faqs: null,
  lastUpdated: '2026-11-16',
  updatedBy: null,
  updatedAt: '2026-11-16T00:00:00+00:00',
};

const ok = <T>(value: T) => ({ ok: true as const, value });

describe('static page CMS use cases (SN-SPC-001 s5.3)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('accepts only the six page slugs', () => {
    expect(cms.isPageSlug('terms')).toBe(true);
    expect(cms.isPageSlug('refunds')).toBe(true);
    expect(cms.isPageSlug('pricing')).toBe(false);
    expect(cms.isPageSlug('')).toBe(false);
  });

  describe('the list (SN-API-115)', () => {
    it('reduces each page to the summary the console lists', async () => {
      vi.mocked(repo.listPages).mockResolvedValue(ok([PAGE]));

      const result = await cms.listPages(ACTOR);

      expect(result).toEqual({
        ok: true,
        value: [
          {
            slug: 'about',
            title: 'About SkillNation',
            status: 'published',
            version: 1,
            publishAt: '2026-11-16T00:00:00+00:00',
            lastUpdated: '2026-11-16',
            updatedBy: null,
            updatedAt: '2026-11-16T00:00:00+00:00',
          },
        ],
      });
    });

    it('passes a staff refusal through with its own message', async () => {
      vi.mocked(repo.listPages).mockResolvedValue({ ok: false, code: 'forbidden' });

      await expect(cms.listPages(ACTOR)).resolves.toEqual({
        ok: false,
        code: 'forbidden',
        message: 'Staff access only.',
      });
    });
  });

  describe('reading a page (SN-API-116)', () => {
    it('answers not_found for a slug outside the six without touching the database', async () => {
      const result = await cms.getPage(ACTOR, 'pricing');

      expect(result).toMatchObject({ ok: false, code: 'not_found' });
      expect(repo.getPage).not.toHaveBeenCalled();
    });

    it('returns the page as stored, draft body included', async () => {
      vi.mocked(repo.getPage).mockResolvedValue(ok({ ...PAGE, status: 'draft', version: 2 }));

      await expect(cms.getPage(ACTOR, 'about')).resolves.toEqual({
        ok: true,
        value: { ...PAGE, status: 'draft', version: 2 },
      });
      expect(repo.getPage).toHaveBeenCalledWith(ACTOR, 'about');
    });
  });

  describe('saving (SN-API-116)', () => {
    it('defaults to a draft and trims the text it sends', async () => {
      vi.mocked(repo.savePage).mockResolvedValue(ok(PAGE));

      await cms.savePage(ACTOR, 'about', {
        title: '  About SkillNation  ',
        description: ' Learn about SkillNation. ',
        intro: '   ',
        sections: [],
        faqs: null,
      });

      expect(repo.savePage).toHaveBeenCalledWith(
        ACTOR,
        'about',
        {
          title: 'About SkillNation',
          description: 'Learn about SkillNation.',
          intro: null,
          sections: [],
          faqs: null,
        },
        false,
      );
    });

    it('publishes only on an explicit true', async () => {
      vi.mocked(repo.savePage).mockResolvedValue(ok(PAGE));

      await cms.savePage(ACTOR, 'about', { title: 'T', description: 'D', publish: true });
      expect(vi.mocked(repo.savePage).mock.calls[0]?.[3]).toBe(true);

      await cms.savePage(ACTOR, 'about', { title: 'T', description: 'D', publish: 'true' });
      expect(vi.mocked(repo.savePage).mock.calls[1]?.[3]).toBe(false);
    });

    it('names the field the database refused', async () => {
      vi.mocked(repo.savePage).mockResolvedValue({
        ok: false,
        code: 'validation_failed',
        field: 'title',
      });

      await expect(cms.savePage(ACTOR, 'about', { title: '' })).resolves.toEqual({
        ok: false,
        code: 'validation_failed',
        message: 'Title must be 1–120 characters.',
        field: 'title',
      });
    });

    it('falls back to a general message for a field it has no copy for', async () => {
      vi.mocked(repo.savePage).mockResolvedValue({
        ok: false,
        code: 'validation_failed',
        field: 'body',
      });

      const result = await cms.savePage(ACTOR, 'about', {});

      expect(result).toMatchObject({ ok: false, field: 'body', message: 'Please correct the request.' });
    });

    it('refuses a slug outside the six with the slug field named', async () => {
      const result = await cms.savePage(ACTOR, 'pricing', {});

      expect(result).toEqual({
        ok: false,
        code: 'validation_failed',
        message: 'That is not one of the six static pages.',
        field: 'slug',
      });
      expect(repo.savePage).not.toHaveBeenCalled();
    });

    it('carries an invalid_state refusal as a 409-shaped case', async () => {
      vi.mocked(repo.savePage).mockResolvedValue({ ok: false, code: 'invalid_state' });

      await expect(cms.savePage(ACTOR, 'about', {})).resolves.toEqual({
        ok: false,
        code: 'invalid_state',
        message: 'That page cannot make this change from where it is.',
      });
    });
  });

  describe('publishing and rescheduling (D3)', () => {
    it('publishes now when no instant is given', async () => {
      vi.mocked(repo.publishPage).mockResolvedValue(ok(PAGE));

      await cms.publishPage(ACTOR, 'about', {});
      expect(repo.publishPage).toHaveBeenCalledWith(ACTOR, 'about', null);
    });

    it('converts a stated instant to ISO and refuses a broken one', async () => {
      vi.mocked(repo.publishPage).mockResolvedValue(ok(PAGE));

      await cms.publishPage(ACTOR, 'about', { publishAt: '2026-12-01T09:00:00Z' });
      expect(repo.publishPage).toHaveBeenCalledWith(ACTOR, 'about', '2026-12-01T09:00:00.000Z');

      const refused = await cms.publishPage(ACTOR, 'about', { publishAt: 'tomorrow-ish' });
      expect(refused).toEqual({
        ok: false,
        code: 'validation_failed',
        message: 'Choose a valid publication date and time.',
        field: 'publishAt',
      });
      expect(repo.publishPage).toHaveBeenCalledTimes(1);
    });

    it('answers not_found for a slug outside the six', async () => {
      await expect(cms.publishPage(ACTOR, 'pricing', {})).resolves.toMatchObject({
        ok: false,
        code: 'not_found',
      });
    });
  });

  describe('reverting (SN-API-117, D4)', () => {
    it('replays a whole version number only', async () => {
      vi.mocked(repo.revertPage).mockResolvedValue(ok(PAGE));

      await cms.revertPage(ACTOR, 'about', { version: 2 });
      expect(repo.revertPage).toHaveBeenCalledWith(ACTOR, 'about', 2);

      for (const version of [0, -1, 1.5, 'two', undefined]) {
        await expect(cms.revertPage(ACTOR, 'about', { version })).resolves.toEqual({
          ok: false,
          code: 'validation_failed',
          message: 'Choose a version from the history.',
          field: 'version',
        });
      }
      expect(repo.revertPage).toHaveBeenCalledTimes(1);
    });

    it('answers not_found for a slug outside the six', async () => {
      await expect(cms.revertPage(ACTOR, 'pricing', { version: 1 })).resolves.toMatchObject({
        ok: false,
        code: 'not_found',
      });
    });
  });

  describe('history and the public read', () => {
    it('returns the versions newest first from the adapter', async () => {
      const version = {
        id: 'v2',
        slug: 'about' as const,
        version: 2,
        title: 'About SkillNation',
        description: 'Learn about SkillNation.',
        intro: null,
        sections: [],
        faqs: null,
        lastUpdated: '2026-12-01',
        savedBy: ACTOR,
        savedAt: '2026-12-01T00:00:00+00:00',
        publishedAt: null,
      };
      vi.mocked(repo.pageHistory).mockResolvedValue(ok([version]));

      await expect(cms.pageHistory(ACTOR, 'about')).resolves.toEqual({ ok: true, value: [version] });
    });

    it('answers not_found for the history of a slug outside the six', async () => {
      await expect(cms.pageHistory(ACTOR, 'pricing')).resolves.toMatchObject({
        ok: false,
        code: 'not_found',
      });
    });

    it('passes the public read through, null included', async () => {
      vi.mocked(repo.publicPage).mockResolvedValue(null);
      await expect(cms.getPublicPage('about')).resolves.toBeNull();

      const published = {
        slug: 'about' as const,
        version: 1,
        title: 'About SkillNation',
        description: 'Learn about SkillNation.',
        intro: null,
        sections: [],
        faqs: null,
        lastUpdated: '2026-11-16',
      };
      vi.mocked(repo.publicPage).mockResolvedValue(published);
      await expect(cms.getPublicPage('about')).resolves.toEqual(published);
    });
  });
});
