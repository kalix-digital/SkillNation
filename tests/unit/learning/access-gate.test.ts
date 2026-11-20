import { beforeEach, describe, expect, it, vi } from 'vitest';

const query = vi.fn();
vi.mock('@/lib/db', () => ({
  readAs: (_role: string, work: (client: unknown) => unknown) => work({ query }),
}));

const { postgresLearningRepository } = await import(
  '@/modules/learning/adapters/postgres-learning-repository'
);

const ACCOUNT = 'account-1';
const COURSE = '33333333-3333-3333-3333-333333333333';
const LESSON = '55555555-5555-5555-5555-555555555555';

function gate(row: {
  is_preview: boolean;
  is_published: boolean;
  entitled: boolean;
  course_published: boolean;
}) {
  query.mockResolvedValue({ rows: [row] });
}

describe('lesson gate ordering (SN-FS-CM-F16, SN-API-023)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('keeps an entitled learner’s access when the course is unpublished', async () => {
    gate({ is_preview: false, is_published: true, entitled: true, course_published: false });
    await expect(
      postgresLearningRepository.checkAccess(ACCOUNT, COURSE, LESSON),
    ).resolves.toEqual({ allowed: true, entitled: true });
  });

  it('still refuses an unentitled learner once the course is unpublished', async () => {
    gate({ is_preview: true, is_published: true, entitled: false, course_published: false });
    await expect(
      postgresLearningRepository.checkAccess(ACCOUNT, COURSE, LESSON),
    ).resolves.toEqual({ allowed: false, code: 'preview_not_available' });
  });

  it('gates a live course for an unentitled learner without preview', async () => {
    gate({ is_preview: false, is_published: true, entitled: false, course_published: true });
    await expect(
      postgresLearningRepository.checkAccess(ACCOUNT, COURSE, LESSON),
    ).resolves.toEqual({ allowed: false, code: 'entitlement_required' });
  });

  it('allows a preview of a live course without an entitlement', async () => {
    gate({ is_preview: true, is_published: true, entitled: false, course_published: true });
    await expect(
      postgresLearningRepository.checkAccess(ACCOUNT, COURSE, LESSON),
    ).resolves.toEqual({ allowed: true, entitled: false });
  });

  it('answers lesson_not_found when the gate has no row or the lesson is withdrawn', async () => {
    query.mockResolvedValue({ rows: [] });
    await expect(
      postgresLearningRepository.checkAccess(ACCOUNT, COURSE, LESSON),
    ).resolves.toEqual({ allowed: false, code: 'lesson_not_found' });
    gate({ is_preview: false, is_published: false, entitled: true, course_published: true });
    await expect(
      postgresLearningRepository.checkAccess(ACCOUNT, COURSE, LESSON),
    ).resolves.toEqual({ allowed: false, code: 'lesson_not_found' });
  });
});
