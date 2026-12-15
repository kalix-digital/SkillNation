import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/modules/authoring/adapters/postgres-authoring-repository', () => ({
  postgresAuthoringRepository: {
    getCourse: vi.fn(),
    isApprovedInstructor: vi.fn(),
    categoryExists: vi.fn(),
    createCourse: vi.fn(),
    updateCourse: vi.fn(),
    addChapter: vi.fn(),
    renameChapter: vi.fn(),
    moveChapter: vi.fn(),
    deleteChapter: vi.fn(),
    addLesson: vi.fn(),
    updateLesson: vi.fn(),
    deleteLesson: vi.fn(),
  },
}));

vi.mock('@/modules/media', () => ({ confirmMediaAsset: vi.fn() }));

const { postgresAuthoringRepository: repo } = await import(
  '@/modules/authoring/adapters/postgres-authoring-repository'
);
const { confirmMediaAsset: confirmMedia } = await import('@/modules/media');
const authoring = await import('@/modules/authoring/application/authoring');
const confirmUpload = vi.mocked(confirmMedia);

const ACTOR = 'admin-1';
const CATEGORY = '22222222-2222-2222-2222-222222222222';
const COURSE = '33333333-3333-3333-3333-333333333333';
const CHAPTER = '44444444-4444-4444-4444-444444444444';
const LESSON = '55555555-5555-5555-5555-555555555555';

const categoryExists = vi.mocked(repo.categoryExists);
const createCourse = vi.mocked(repo.createCourse);
const updateCourse = vi.mocked(repo.updateCourse);
const addChapter = vi.mocked(repo.addChapter);
const moveChapter = vi.mocked(repo.moveChapter);
const deleteChapter = vi.mocked(repo.deleteChapter);
const addLesson = vi.mocked(repo.addLesson);
const updateLesson = vi.mocked(repo.updateLesson);

const validCourse = { title: 'Learning TypeScript', categoryId: CATEGORY, level: 'beginner' };

describe('course creation (SN-FS-CM-F01)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    categoryExists.mockResolvedValue(true);
    createCourse.mockResolvedValue({ id: COURSE, slug: 'learning-typescript' });
  });

  it('creates a course with the documented defaults', async () => {
    const result = await authoring.createCourse(ACTOR, validCourse);
    expect(result).toEqual({ ok: true, value: { id: COURSE, slug: 'learning-typescript' } });
    expect(createCourse).toHaveBeenCalledWith(ACTOR, {
      title: 'Learning TypeScript',
      categoryId: CATEGORY,
      level: 'beginner',
      language: 'en',
      owner: 'platform',
      quizEnabled: false,
      certificateEnabled: false,
      certificateRequiresQuiz: false,
    });
  });

  it.each(['', 'Abcd', 'a'.repeat(121)])('refuses title %j', async (title) => {
    const result = await authoring.createCourse(ACTOR, { ...validCourse, title: `  ${title}  ` });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toBe('Title must be 5–120 characters.');
    expect(createCourse).not.toHaveBeenCalled();
  });

  it('refuses a missing or malformed category id', async () => {
    await expect(authoring.createCourse(ACTOR, { ...validCourse, categoryId: 'design' })).resolves.toEqual({
      ok: false,
      code: 'validation_failed',
      message: 'Choose a category.',
    });
  });

  it('refuses a level outside the allow-list', async () => {
    const result = await authoring.createCourse(ACTOR, { ...validCourse, level: 'expert' });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toBe('Choose beginner, intermediate or advanced.');
  });

  it.each(['english', 'EN', 'en-US-extra', 'e'])('refuses language %j', async (language) => {
    const result = await authoring.createCourse(ACTOR, { ...validCourse, language });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toBe('Use a language code such as en or en-NG.');
  });

  it('accepts a regional language code', async () => {
    await authoring.createCourse(ACTOR, { ...validCourse, language: 'en-NG' });
    expect(createCourse).toHaveBeenCalledWith(ACTOR, expect.objectContaining({ language: 'en-NG' }));
  });

  it('answers not_found for a category the actor cannot see', async () => {
    categoryExists.mockResolvedValue(false);
    await expect(authoring.createCourse(ACTOR, validCourse)).resolves.toEqual({
      ok: false,
      code: 'not_found',
      message: 'That category does not exist.',
    });
    expect(createCourse).not.toHaveBeenCalled();
  });
});

describe('course patch rules (SN-FS-CM-F02)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    categoryExists.mockResolvedValue(true);
    updateCourse.mockResolvedValue({ ok: true, value: { id: COURSE } });
  });

  it('sends only the fields that were supplied', async () => {
    await authoring.updateCourse(ACTOR, COURSE, { subtitle: '  A short intro  ', outcomes: [' One ', ''] });
    expect(updateCourse).toHaveBeenCalledWith(ACTOR, COURSE, {
      subtitle: 'A short intro',
      outcomes: ['One'],
    });
  });

  it('clears an optional text field when it is blank', async () => {
    await authoring.updateCourse(ACTOR, COURSE, { subtitle: '   ', description: '' });
    expect(updateCourse).toHaveBeenCalledWith(ACTOR, COURSE, { subtitle: null, description: null });
  });

  it('refuses an over-long subtitle, description or outcome', async () => {
    expect((await authoring.updateCourse(ACTOR, COURSE, { subtitle: 'a'.repeat(161) })).ok).toBe(false);
    expect((await authoring.updateCourse(ACTOR, COURSE, { description: 'a'.repeat(5001) })).ok).toBe(false);
    expect((await authoring.updateCourse(ACTOR, COURSE, { outcomes: ['a'.repeat(121)] })).ok).toBe(false);
  });

  it('refuses more than twelve outcomes', async () => {
    const outcomes = Array.from({ length: 13 }, (_, index) => `Outcome ${index}`);
    const result = await authoring.updateCourse(ACTOR, COURSE, { outcomes });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toBe('Use at most 12 items.');
  });

  it('refuses a non-list where a list is expected', async () => {
    await expect(authoring.updateCourse(ACTOR, COURSE, { requirements: 'a line' })).resolves.toEqual({
      ok: false,
      code: 'validation_failed',
      message: 'Requirements must be a list of lines.',
    });
    expect((await authoring.updateCourse(ACTOR, COURSE, { outcomes: ['ok', 3] })).ok).toBe(false);
  });

  it('refuses a media link that is not https or is too long', async () => {
    expect((await authoring.updateCourse(ACTOR, COURSE, { thumbnailUrl: 'http://cdn.test/a.png' })).ok).toBe(false);
    expect(
      (await authoring.updateCourse(ACTOR, COURSE, { promoMediaUrl: `https://cdn.test/${'a'.repeat(500)}` })).ok,
    ).toBe(false);
  });

  it('accepts an https media link and clears it when blank', async () => {
    await authoring.updateCourse(ACTOR, COURSE, {
      thumbnailUrl: 'https://cdn.test/thumb.png',
      promoMediaUrl: '',
    });
    expect(updateCourse).toHaveBeenCalledWith(ACTOR, COURSE, {
      thumbnailUrl: 'https://cdn.test/thumb.png',
      promoMediaUrl: null,
    });
  });

  it('validates a changed category, level and language', async () => {
    expect((await authoring.updateCourse(ACTOR, COURSE, { categoryId: 'nope' })).ok).toBe(false);
    expect((await authoring.updateCourse(ACTOR, COURSE, { level: 'expert' })).ok).toBe(false);
    expect((await authoring.updateCourse(ACTOR, COURSE, { language: 'english' })).ok).toBe(false);

    categoryExists.mockResolvedValue(false);
    await expect(authoring.updateCourse(ACTOR, COURSE, { categoryId: CATEGORY })).resolves.toEqual({
      ok: false,
      code: 'not_found',
      message: 'That category does not exist.',
    });
  });

  it('reports a locked course as not editable', async () => {
    updateCourse.mockResolvedValue({ ok: false, code: 'not_editable' });
    await expect(authoring.updateCourse(ACTOR, COURSE, { title: 'A new title' })).resolves.toEqual({
      ok: false,
      code: 'not_editable',
      message: 'This course can no longer be edited.',
    });
  });

  it('reports a missing course as not found', async () => {
    updateCourse.mockResolvedValue({ ok: false, code: 'not_found' });
    await expect(authoring.updateCourse(ACTOR, COURSE, { title: 'A new title' })).resolves.toEqual({
      ok: false,
      code: 'not_found',
      message: 'That course does not exist.',
    });
  });
});

describe('curriculum structure (SN-FS-CM-F03)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    addChapter.mockResolvedValue({ ok: true, value: { id: CHAPTER } });
    moveChapter.mockResolvedValue({ ok: true, value: { id: CHAPTER } });
    deleteChapter.mockResolvedValue({ ok: false, code: 'not_editable' });
  });

  it('requires a chapter title of 2–120 characters', async () => {
    expect((await authoring.addChapter(ACTOR, COURSE, { title: ' x ' })).ok).toBe(false);
    expect((await authoring.addChapter(ACTOR, COURSE, { title: 'a'.repeat(121) })).ok).toBe(false);
    expect(addChapter).not.toHaveBeenCalled();
  });

  it('adds a chapter with a trimmed title', async () => {
    const result = await authoring.addChapter(ACTOR, COURSE, { title: '  Getting started  ' });
    expect(result).toEqual({ ok: true, value: { id: CHAPTER } });
    expect(addChapter).toHaveBeenCalledWith(ACTOR, COURSE, 'Getting started');
  });

  it('refuses a move direction other than up or down', async () => {
    await expect(authoring.moveChapter(ACTOR, COURSE, CHAPTER, { direction: 'left' })).resolves.toEqual({
      ok: false,
      code: 'validation_failed',
      message: 'Choose up or down.',
    });
    expect(moveChapter).not.toHaveBeenCalled();
  });

  it('passes a valid direction through', async () => {
    await authoring.moveChapter(ACTOR, COURSE, CHAPTER, { direction: 'down' });
    expect(moveChapter).toHaveBeenCalledWith(ACTOR, COURSE, CHAPTER, 'down');
  });

  it('states that only a draft can lose its chapters', async () => {
    await expect(authoring.deleteChapter(ACTOR, COURSE, CHAPTER)).resolves.toEqual({
      ok: false,
      code: 'not_editable',
      message: 'This course cannot lose a chapter right now.',
    });
  });
});

describe('lesson media rules (SN-FS-CM-F04, F05)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    addLesson.mockResolvedValue({ ok: true, value: { id: LESSON } });
    updateLesson.mockResolvedValue({ ok: true, value: { id: LESSON } });
  });

  it('accepts a bare 11-character YouTube id', async () => {
    await authoring.addLesson(ACTOR, COURSE, CHAPTER, {
      title: 'Welcome',
      type: 'video',
      mediaUrl: 'dQw4w9WgXcQ',
      durationSeconds: 90,
    });
    expect(addLesson).toHaveBeenCalledWith(
      ACTOR,
      COURSE,
      CHAPTER,
      expect.objectContaining({ youtubeId: 'dQw4w9WgXcQ', durationSeconds: 90 }),
    );
  });

  it.each([
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    'https://youtu.be/dQw4w9WgXcQ',
    'https://www.youtube.com/embed/dQw4w9WgXcQ',
    'https://www.youtube.com/shorts/dQw4w9WgXcQ',
  ])('extracts the id from %s', async (mediaUrl) => {
    await authoring.addLesson(ACTOR, COURSE, CHAPTER, { title: 'Welcome', type: 'video', mediaUrl });
    expect(addLesson).toHaveBeenCalledWith(
      ACTOR,
      COURSE,
      CHAPTER,
      expect.objectContaining({ youtubeId: 'dQw4w9WgXcQ' }),
    );
  });

  it('refuses a link that is not a YouTube video', async () => {
    const result = await authoring.addLesson(ACTOR, COURSE, CHAPTER, {
      title: 'Welcome',
      type: 'video',
      mediaUrl: 'https://vimeo.com/12345',
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toBe('Paste a YouTube link or the 11-character video id.');
  });

  it.each([0, -1, 10_801, 1.5, 'ninety'])('refuses duration %j', async (durationSeconds) => {
    const result = await authoring.addLesson(ACTOR, COURSE, CHAPTER, {
      title: 'Welcome',
      type: 'video',
      mediaUrl: 'dQw4w9WgXcQ',
      durationSeconds,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toBe('Duration must be whole seconds, up to 3 hours.');
  });

  it('leaves the duration null when it is omitted', async () => {
    await authoring.addLesson(ACTOR, COURSE, CHAPTER, { title: 'Welcome', type: 'video', mediaUrl: 'dQw4w9WgXcQ' });
    expect(addLesson).toHaveBeenCalledWith(
      ACTOR,
      COURSE,
      CHAPTER,
      expect.objectContaining({ durationSeconds: null }),
    );
  });

  it('requires non-empty text up to 20,000 characters', async () => {
    expect(
      (await authoring.addLesson(ACTOR, COURSE, CHAPTER, { title: 'Reading', type: 'text', body: '   ' })).ok,
    ).toBe(false);
    expect(
      (await authoring.addLesson(ACTOR, COURSE, CHAPTER, { title: 'Reading', type: 'text', body: 'a'.repeat(20_001) }))
        .ok,
    ).toBe(false);
    expect(
      (await authoring.addLesson(ACTOR, COURSE, CHAPTER, { title: 'Reading', type: 'text', body: 'Text' })).ok,
    ).toBe(true);
  });

  it('requires an https image of a supported type', async () => {
    expect(
      (
        await authoring.addLesson(ACTOR, COURSE, CHAPTER, {
          title: 'Diagram',
          type: 'image',
          imageUrl: 'https://cdn.test/diagram.gif',
        })
      ).ok,
    ).toBe(false);
    expect(
      (
        await authoring.addLesson(ACTOR, COURSE, CHAPTER, {
          title: 'Diagram',
          type: 'image',
          imageUrl: 'https://cdn.test/diagram.PNG?size=large',
        })
      ).ok,
    ).toBe(true);
  });

  it('requires an https resource link and a name', async () => {
    expect(
      (
        await authoring.addLesson(ACTOR, COURSE, CHAPTER, {
          title: 'Worksheet',
          type: 'resource',
          resourceUrl: 'http://cdn.test/file.pdf',
          resourceName: 'Worksheet',
        })
      ).ok,
    ).toBe(false);
    expect(
      (
        await authoring.addLesson(ACTOR, COURSE, CHAPTER, {
          title: 'Worksheet',
          type: 'resource',
          resourceUrl: 'https://cdn.test/file.pdf',
          resourceName: 'x',
        })
      ).ok,
    ).toBe(false);
    expect(
      (
        await authoring.addLesson(ACTOR, COURSE, CHAPTER, {
          title: 'Worksheet',
          type: 'resource',
          resourceUrl: 'https://cdn.test/file.pdf',
          resourceName: 'Worksheet',
        })
      ).ok,
    ).toBe(true);
  });

  it('refuses an unknown lesson type', async () => {
    const result = await authoring.addLesson(ACTOR, COURSE, CHAPTER, { title: 'Live', type: 'webinar' });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toBe('Choose video, text, image, resource or audio.');
  });

  it('refuses a lesson title outside 2–120 characters', async () => {
    const result = await authoring.addLesson(ACTOR, COURSE, CHAPTER, { title: ' x ', type: 'text', body: 'Body' });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toBe('Lesson title must be 2–120 characters.');
  });

  it('reports an unpublishable curriculum change', async () => {
    updateLesson.mockResolvedValue({ ok: false, code: 'not_editable' });
    await expect(
      authoring.updateLesson(ACTOR, COURSE, LESSON, { title: 'Welcome back', type: 'text', body: 'Hello' }),
    ).resolves.toEqual({
      ok: false,
      code: 'not_editable',
      message: 'An archived course cannot be edited.',
    });
  });
});

describe('authoring reads and structural deletions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns the editor payload for the actor', async () => {
    vi.mocked(repo.getCourse).mockResolvedValue(null);
    await expect(authoring.getAuthoringCourse(ACTOR, COURSE)).resolves.toBeNull();
    expect(repo.getCourse).toHaveBeenCalledWith(ACTOR, COURSE);
  });

  it('renames a chapter with a trimmed title', async () => {
    vi.mocked(repo.renameChapter).mockResolvedValue({ ok: true, value: { id: CHAPTER } });
    await expect(
      authoring.renameChapter(ACTOR, COURSE, CHAPTER, { title: '  Renamed  ' }),
    ).resolves.toEqual({ ok: true, value: { id: CHAPTER } });
    expect(repo.renameChapter).toHaveBeenCalledWith(ACTOR, COURSE, CHAPTER, 'Renamed');
  });

  it('refuses an invalid chapter title before renaming', async () => {
    await expect(authoring.renameChapter(ACTOR, COURSE, CHAPTER, { title: 'x' })).resolves.toEqual({
      ok: false,
      code: 'validation_failed',
      message: 'Chapter title must be 2–120 characters.',
    });
    expect(repo.renameChapter).not.toHaveBeenCalled();
  });

  it('deletes a lesson only while the course is a draft', async () => {
    vi.mocked(repo.deleteLesson).mockResolvedValue({ ok: false, code: 'not_editable' });
    await expect(authoring.deleteLesson(ACTOR, COURSE, LESSON)).resolves.toEqual({
      ok: false,
      code: 'not_editable',
      message: 'This course cannot lose a lesson right now.',
    });

    vi.mocked(repo.deleteLesson).mockResolvedValue({ ok: true, value: { id: LESSON } });
    await expect(authoring.deleteLesson(ACTOR, COURSE, LESSON)).resolves.toEqual({
      ok: true,
      value: { id: LESSON },
    });
  });

  it('reports a missing lesson as not found', async () => {
    vi.mocked(repo.deleteLesson).mockResolvedValue({ ok: false, code: 'not_found' });
    await expect(authoring.deleteLesson(ACTOR, COURSE, LESSON)).resolves.toEqual({
      ok: false,
      code: 'not_found',
      message: 'That lesson does not exist.',
    });
  });
});

describe('uploaded lesson media (SN-FS-CM-F05/F06, SN-UPL-001 §4.3)', () => {
  const ASSET = '77777777-7777-7777-7777-777777777777';

  beforeEach(() => {
    vi.clearAllMocks();
    addLesson.mockResolvedValue({ ok: true, value: { id: LESSON } });
  });

  it('confirms an image upload and stores its object path', async () => {
    confirmUpload.mockResolvedValue({ ok: true, value: { path: `${ACTOR}/${ASSET}.png`, sizeBytes: 2048 } });

    const result = await authoring.addLesson(ACTOR, COURSE, CHAPTER, {
      title: 'Diagram',
      type: 'image',
      imageAssetId: ASSET,
    });

    expect(result.ok).toBe(true);
    expect(confirmUpload).toHaveBeenCalledWith(ACTOR, ASSET, 'image');
    expect(addLesson).toHaveBeenCalledWith(
      ACTOR,
      COURSE,
      CHAPTER,
      expect.objectContaining({ type: 'image', imageUrl: `${ACTOR}/${ASSET}.png` }),
    );
  });

  it('confirms a resource upload and keeps the resource name', async () => {
    confirmUpload.mockResolvedValue({ ok: true, value: { path: `${ACTOR}/${ASSET}.pdf`, sizeBytes: 4096 } });

    await authoring.addLesson(ACTOR, COURSE, CHAPTER, {
      title: 'Worksheet',
      type: 'resource',
      resourceAssetId: ASSET,
      resourceName: 'Worksheet',
    });

    expect(confirmUpload).toHaveBeenCalledWith(ACTOR, ASSET, 'resource');
    expect(addLesson).toHaveBeenCalledWith(
      ACTOR,
      COURSE,
      CHAPTER,
      expect.objectContaining({
        resourceUrl: `${ACTOR}/${ASSET}.pdf`,
        resourceName: 'Worksheet',
        resourceSizeBytes: 4096,
      }),
    );
  });

  it('refuses the attach when the upload is rejected or foreign', async () => {
    confirmUpload.mockResolvedValue({
      ok: false,
      code: 'rejected',
      message: 'The upload did not arrive. Try again.',
    });

    const result = await authoring.addLesson(ACTOR, COURSE, CHAPTER, {
      title: 'Diagram',
      type: 'image',
      imageAssetId: ASSET,
    });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toBe('The upload did not arrive. Try again.');
    expect(addLesson).not.toHaveBeenCalled();
  });

  it('still accepts an https image and never confirms an upload for it', async () => {
    await authoring.addLesson(ACTOR, COURSE, CHAPTER, {
      title: 'Diagram',
      type: 'image',
      imageUrl: 'https://cdn.test/diagram.png',
    });

    expect(confirmUpload).not.toHaveBeenCalled();
  });

  it('confirms an audio upload and stores its protected path', async () => {
    confirmUpload.mockResolvedValue({ ok: true, value: { path: `${ACTOR}/${ASSET}.mp3`, sizeBytes: 4096 } });

    const result = await authoring.addLesson(ACTOR, COURSE, CHAPTER, {
      title: 'Listen first',
      type: 'audio',
      audioAssetId: ASSET,
    });

    expect(result.ok).toBe(true);
    expect(confirmUpload).toHaveBeenCalledWith(ACTOR, ASSET, 'audio');
    expect(addLesson).toHaveBeenCalledWith(
      ACTOR,
      COURSE,
      CHAPTER,
      expect.objectContaining({
        type: 'audio',
        youtubeId: `${ACTOR}/${ASSET}.mp3`,
        audioAssetId: ASSET,
      }),
    );
  });

  it.each([
    'http://cdn.test/lesson.mp3',
    'https://cdn.test/lesson.mp4',
    'https://cdn.test/lesson.html',
    '',
  ])('refuses an audio link that is not a playable https file: %s', async (audioUrl) => {
    const result = await authoring.addLesson(ACTOR, COURSE, CHAPTER, {
      title: 'Listen first',
      type: 'audio',
      audioUrl,
    });
    expect(result.ok).toBe(false);
    if (!result.ok)
      expect(result.message).toBe(
        'Upload an audio file, or use an https link to an MP3, M4A, AAC, Ogg or WAV file.',
      );
    expect(confirmUpload).not.toHaveBeenCalled();
    expect(addLesson).not.toHaveBeenCalled();
  });

  it('accepts an https audio link and never confirms an upload for it', async () => {
    await authoring.addLesson(ACTOR, COURSE, CHAPTER, {
      title: 'Listen first',
      type: 'audio',
      audioUrl: 'https://cdn.test/lesson.mp3',
    });

    expect(confirmUpload).not.toHaveBeenCalled();
    expect(addLesson).toHaveBeenCalledWith(
      ACTOR,
      COURSE,
      CHAPTER,
      expect.objectContaining({ type: 'audio', youtubeId: 'https://cdn.test/lesson.mp3' }),
    );
  });

  it.each([0, 10_801, 1.5])('refuses audio duration %j', async (durationSeconds) => {
    const result = await authoring.addLesson(ACTOR, COURSE, CHAPTER, {
      title: 'Listen first',
      type: 'audio',
      audioUrl: 'https://cdn.test/lesson.mp3',
      durationSeconds,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toBe('Duration must be whole seconds, up to 3 hours.');
    expect(addLesson).not.toHaveBeenCalled();
  });

  it('refuses the audio attach when the upload is rejected', async () => {
    confirmUpload.mockResolvedValue({
      ok: false,
      code: 'rejected',
      message: 'The upload did not arrive. Try again.',
    });

    const result = await authoring.addLesson(ACTOR, COURSE, CHAPTER, {
      title: 'Listen first',
      type: 'audio',
      audioAssetId: ASSET,
    });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toBe('The upload did not arrive. Try again.');
    expect(addLesson).not.toHaveBeenCalled();
  });
});
