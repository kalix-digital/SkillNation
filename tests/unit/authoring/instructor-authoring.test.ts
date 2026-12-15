import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthoringCourse, AuthoringLesson } from '@/modules/authoring/domain/authoring';
import { courseReadiness } from '@/modules/authoring/application/readiness';

vi.mock('@/modules/authoring/adapters/postgres-authoring-repository', () => ({
  postgresAuthoringRepository: {
    isApprovedInstructor: vi.fn(),
    categoryExists: vi.fn(),
    createCourse: vi.fn(),
  },
}));

const { postgresAuthoringRepository: repo } = await import(
  '@/modules/authoring/adapters/postgres-authoring-repository'
);
const { createInstructorCourse } = await import('@/modules/authoring/application/authoring');

const ACTOR = 'instructor-2';
const CATEGORY = '22222222-2222-2222-2222-222222222222';
const COURSE = '33333333-3333-3333-3333-333333333333';

const isApprovedInstructor = vi.mocked(repo.isApprovedInstructor);
const categoryExists = vi.mocked(repo.categoryExists);
const createCourse = vi.mocked(repo.createCourse);

const input = { title: 'Learning TypeScript', categoryId: CATEGORY, level: 'beginner' };

describe('instructor course creation (SN-API-043, SN-FS-CM-F01)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    isApprovedInstructor.mockResolvedValue(true);
    categoryExists.mockResolvedValue(true);
    createCourse.mockResolvedValue({ id: COURSE, slug: 'learning-typescript' });
  });

  it('creates an instructor-owned course for an approved instructor', async () => {
    const result = await createInstructorCourse(ACTOR, input);

    expect(result).toEqual({ ok: true, value: { id: COURSE, slug: 'learning-typescript' } });
    expect(createCourse).toHaveBeenCalledWith(ACTOR, {
      title: 'Learning TypeScript',
      categoryId: CATEGORY,
      level: 'beginner',
      language: 'en',
      owner: 'instructor',
      quizEnabled: false,
      certificateEnabled: false,
      certificateRequiresQuiz: false,
    });
  });

  it('refuses an applicant or revoked instructor before any write', async () => {
    isApprovedInstructor.mockResolvedValue(false);

    await expect(createInstructorCourse(ACTOR, input)).resolves.toEqual({
      ok: false,
      code: 'not_approved',
      message: 'Instructor access is not active for this account.',
    });
    expect(categoryExists).not.toHaveBeenCalled();
    expect(createCourse).not.toHaveBeenCalled();
  });

  it.each([
    [{ ...input, title: 'abc' }, 'Title must be 5–120 characters.'],
    [{ ...input, categoryId: 'nope' }, 'Choose a category.'],
    [{ ...input, level: 'expert' }, 'Choose beginner, intermediate or advanced.'],
    [{ ...input, language: 'english' }, 'Use a language code such as en or en-NG.'],
  ])('keeps the F01 validation for %j', async (body, message) => {
    const result = await createInstructorCourse(ACTOR, body);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toBe(message);
    expect(createCourse).not.toHaveBeenCalled();
  });

  it('refuses a category that does not exist', async () => {
    categoryExists.mockResolvedValue(false);

    await expect(createInstructorCourse(ACTOR, input)).resolves.toEqual({
      ok: false,
      code: 'not_found',
      message: 'That category does not exist.',
    });
    expect(createCourse).not.toHaveBeenCalled();
  });
});

const VIDEO: AuthoringLesson = {
  id: '55555555-5555-5555-5555-555555555555',
  title: 'Welcome',
  type: 'video',
  position: 1,
  body: null,
  mediaAssetId: 'dQw4w9WgXcQ',
  imageUrl: null,
  imageAssetId: null,
  resourceUrl: null,
  resourceAssetId: null,
  resourceName: null,
  resourceSizeBytes: null,
  audioAssetId: null,
  durationSeconds: 90,
  isPublished: true,
};

function course(overrides: Partial<AuthoringCourse> = {}): AuthoringCourse {
  return {
    id: COURSE,
    slug: 'learning-typescript',
    title: 'Learning TypeScript',
    subtitle: null,
    description: null,
    outcomes: ['Understand the type system'],
    requirements: [],
    categoryId: CATEGORY,
    categoryName: 'Web Development',
    level: 'beginner',
    language: 'en',
    lifecycle: 'draft',
    moderation: 'none',
    thumbnailUrl: 'https://cdn.test/thumb.png',
    promoMediaUrl: null,
    accessType: 'free',
    priceMinor: 0,
    quizEnabled: false,
    certificateEnabled: false,
    certificateRequiresQuiz: false,
    chapters: [
      {
        id: '44444444-4444-4444-4444-444444444444',
        title: 'Getting started',
        position: 1,
        lessons: [VIDEO],
      },
    ],
    ...overrides,
  };
}

describe('F12 readiness checklist (SN-BR-303, SN-FS-CM §7)', () => {
  it('passes a complete course and carries all seven items', () => {
    const readiness = courseReadiness(course());
    expect(readiness.ready).toBe(true);
    expect(readiness.blocked).toEqual([]);
    expect(readiness.items.map((item) => item.id)).toEqual([
      'title',
      'outcomes',
      'thumbnail',
      'chapters',
      'chapter_lessons',
      'lesson_content',
      'price',
    ]);
  });

  it('blocks a course with no thumbnail (SN-BR-303)', () => {
    const readiness = courseReadiness(course({ thumbnailUrl: null }));
    expect(readiness.ready).toBe(false);
    expect(readiness.blocked).toEqual(['thumbnail']);
  });

  it('blocks a course with no chapters and says where to start', () => {
    const readiness = courseReadiness(course({ chapters: [] }));
    expect(readiness.blocked).toEqual(['chapters', 'chapter_lessons']);
    expect(readiness.items.find((item) => item.id === 'chapter_lessons')?.detail).toBe(
      'Add a chapter, then a lesson inside it.',
    );
  });

  it('names the empty chapter (SN-BR-303)', () => {
    const readiness = courseReadiness(
      course({
        chapters: [
          { id: 'a', title: 'Week one', position: 1, lessons: [VIDEO] },
          { id: 'b', title: 'Week two', position: 2, lessons: [] },
        ],
      }),
    );
    expect(readiness.blocked).toContain('chapter_lessons');
    expect(readiness.items.find((item) => item.id === 'chapter_lessons')?.detail).toBe(
      'Add a lesson to: “Week two”.',
    );
  });

  it('blocks a lesson whose own type has no content', () => {
    const emptyText = { ...VIDEO, id: 'e', title: 'Reading', type: 'text' as const, mediaAssetId: null, body: '   ' };
    const readiness = courseReadiness(
      course({ chapters: [{ id: 'a', title: 'Week one', position: 1, lessons: [emptyText] }] }),
    );
    expect(readiness.blocked).toEqual(['lesson_content']);
    expect(readiness.items.find((item) => item.id === 'lesson_content')?.detail).toBe(
      'Add the missing content to: “Reading”.',
    );
  });

  it.each<[string, AuthoringLesson]>([
    ['video', { ...VIDEO, mediaAssetId: null }],
    ['image', { ...VIDEO, type: 'image', mediaAssetId: null, imageUrl: '' }],
    ['resource', { ...VIDEO, type: 'resource', mediaAssetId: null, resourceName: 'Guide' }],
    ['audio', { ...VIDEO, type: 'audio', mediaAssetId: null }],
  ])('requires content for a %s lesson', (_type, lesson) => {
    const readiness = courseReadiness(
      course({ chapters: [{ id: 'a', title: 'Week one', position: 1, lessons: [lesson] }] }),
    );
    expect(readiness.blocked).toContain('lesson_content');
  });

  it('accepts a resource lesson with a link and a name', () => {
    const readiness = courseReadiness(
      course({
        chapters: [
          {
            id: 'a',
            title: 'Week one',
            position: 1,
            lessons: [
              {
                ...VIDEO,
                type: 'resource',
                mediaAssetId: null,
                resourceUrl: 'https://cdn.test/guide.pdf',
                resourceName: 'Guide',
              },
            ],
          },
        ],
      }),
    );
    expect(readiness.ready).toBe(true);
  });

  it.each([
    ['no outcome', []],
    ['thirteen outcomes', Array.from({ length: 13 }, (_, index) => `Outcome ${index}`)],
    ['an over-long outcome', ['a'.repeat(121)]],
  ])('blocks %s', (_label, outcomes) => {
    const readiness = courseReadiness(course({ outcomes }));
    expect(readiness.blocked).toEqual(['outcomes']);
  });

  it('blocks a title outside 5–120 characters', () => {
    expect(courseReadiness(course({ title: 'abc' })).blocked).toEqual(['title']);
  });

  it('blocks a paid course with no price (SN-BR-303)', () => {
    const readiness = courseReadiness(course({ accessType: 'paid', priceMinor: 0 }));
    expect(readiness.blocked).toEqual(['price']);

    const priced = courseReadiness(course({ accessType: 'paid', priceMinor: 500_000 }));
    expect(priced.ready).toBe(true);
  });

  it('collects every blocker at once', () => {
    const readiness = courseReadiness(
      course({ title: 'abc', outcomes: [], thumbnailUrl: null, chapters: [] }),
    );
    expect(readiness.blocked).toEqual(['title', 'outcomes', 'thumbnail', 'chapters', 'chapter_lessons']);
  });
});
