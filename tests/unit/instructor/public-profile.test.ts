import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/modules/instructor/adapters/postgres-instructor-repository', () => ({
  postgresInstructorRepository: { publicProfile: vi.fn() },
}));

const { postgresInstructorRepository } = await import(
  '@/modules/instructor/adapters/postgres-instructor-repository'
);
const { getPublicProfile } = await import('@/modules/instructor/application/public-profile');

const publicProfile = vi.mocked(postgresInstructorRepository.publicProfile);

const PROFILE = {
  slug: 'ada-lovelace',
  displayName: 'Ada Lovelace',
  headline: 'Teaches analytical engines',
  biography: 'Two paragraphs.',
  expertise: ['Web development'],
  courses: [{ title: 'Analytical Engines', slug: 'analytical-engines', lessonCount: 3 }],
  learners: 12,
};

describe('public instructor profile (SN-API-015, SN-FS-IM-F07)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('normalises the slug before reading', async () => {
    publicProfile.mockResolvedValue(PROFILE);
    await expect(getPublicProfile('  Ada-Lovelace ')).resolves.toEqual({ ok: true, profile: PROFILE });
    expect(publicProfile).toHaveBeenCalledWith('ada-lovelace');
  });

  it('answers not_found for a malformed slug without touching the database', async () => {
    await expect(getPublicProfile('not a slug')).resolves.toEqual({ ok: false, code: 'not_found' });
    await expect(getPublicProfile('')).resolves.toEqual({ ok: false, code: 'not_found' });
    expect(publicProfile).not.toHaveBeenCalled();
  });

  it('answers not_found when the projection returns nothing', async () => {
    publicProfile.mockResolvedValue(null);
    await expect(getPublicProfile('ada-lovelace')).resolves.toEqual({ ok: false, code: 'not_found' });
  });
});
