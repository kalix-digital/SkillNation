import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as quiz from '../../../modules/quiz/application/quiz';
import type { QuizRepository } from '../../../modules/quiz/ports/quiz-repository';
import type { SaveQuizInput, SaveQuizLinkInput } from '../../../modules/quiz/domain/quiz';
import { quizFailureResponse } from '../../../lib/quiz/failures';

const ACCOUNT = '00000000-0000-0000-0000-000000000001';
const QUIZ = '22222222-2222-4222-8222-222222222222';
const LINK = '55555555-5555-4555-8555-555555555555';
const TOKEN = 'abcdef0123456789abcdef0123456789';

function mockRepository() {
  return {
    courseQuizForAuthoring: vi.fn(),
    getQuizAuthoring: vi.fn(),
    saveQuiz: vi.fn(),
    saveStandaloneQuiz: vi.fn(),
    listInstructorQuizzes: vi.fn(),
    saveQuestion: vi.fn(),
    deleteQuestion: vi.fn(),
    deleteQuiz: vi.fn(),
    listAttempts: vi.fn(),
    exportData: vi.fn(),
    listQuizLinks: vi.fn(),
    saveQuizLink: vi.fn(),
    revokeQuizLink: vi.fn(),
    courseQuizForStudent: vi.fn(),
    quizLinkForStudent: vi.fn(),
    verifyQuizCode: vi.fn(),
    startAttempt: vi.fn(),
    startLinkAttempt: vi.fn(),
    getAttempt: vi.fn(),
    saveAnswer: vi.fn(),
    submitAttempt: vi.fn(),
    listMyResults: vi.fn(),
  } as unknown as QuizRepository & {
    [K in keyof QuizRepository]: ReturnType<typeof vi.fn>;
  };
}

type MockRepo = ReturnType<typeof mockRepository>;

const QUIZ_BODY: Record<string, unknown> = {
  title: '  Stand-alone Quiz  ',
  passPercent: 70,
  attemptLimit: '2',
  timeLimitMinutes: '30',
  randomizeQuestions: false,
  randomizeOptions: true,
  proctoringEnabled: false,
  status: 'published',
  scope: 'standalone',
};

const LINK_BODY: Record<string, unknown> = {
  opensAt: '2027-01-02T09:00:00.000Z',
  closesAt: '2027-01-02T11:00:00.000Z',
  maxAttempts: '3',
  accessCode: '  abc123  ',
  paymentRequired: true,
  priceMinor: 500000,
  currency: 'ngn',
};

describe('stand-alone quiz authoring use cases (SN-QZ-001 Phase 2)', () => {
  let repo: MockRepo;
  beforeEach(() => {
    repo = mockRepository();
    vi.clearAllMocks();
  });

  it('creates a stand-alone quiz through saveStandaloneQuiz and rejects a course id', async () => {
    repo.saveStandaloneQuiz.mockResolvedValue({ id: QUIZ });
    await expect(quiz.saveQuiz(ACCOUNT, QUIZ_BODY, repo)).resolves.toEqual({
      ok: true,
      value: { id: QUIZ },
    });
    const payload = repo.saveStandaloneQuiz.mock.calls[0]![1] as SaveQuizInput;
    expect(payload.courseId).toBeNull();
    expect(payload.title).toBe('Stand-alone Quiz');
    expect(repo.saveQuiz).not.toHaveBeenCalled();

    await expect(quiz.saveQuiz(ACCOUNT, { ...QUIZ_BODY, courseId: '11111111-1111-4111-8111-111111111111' }, repo)).resolves.toMatchObject({
      ok: false,
      code: 'invalid_input',
    });

    repo.saveStandaloneQuiz.mockRejectedValueOnce(new Error('forbidden'));
    await expect(quiz.saveQuiz(ACCOUNT, QUIZ_BODY, repo)).resolves.toMatchObject({ ok: false, code: 'forbidden' });
  });

  it('lists instructor quizzes and maps a refusal', async () => {
    repo.listInstructorQuizzes.mockResolvedValue([{ quizId: QUIZ }]);
    await expect(quiz.listInstructorQuizzes(ACCOUNT, repo)).resolves.toEqual({
      ok: true,
      value: [{ quizId: QUIZ }],
    });
    repo.listInstructorQuizzes.mockRejectedValueOnce(new Error('unauthenticated'));
    await expect(quiz.listInstructorQuizzes(ACCOUNT, repo)).resolves.toMatchObject({
      ok: false,
      code: 'unauthenticated',
    });
  });

  it('lists quiz links', async () => {
    await expect(quiz.listQuizLinks(ACCOUNT, 'bad', repo)).resolves.toMatchObject({ ok: false, code: 'not_found' });
    repo.listQuizLinks.mockResolvedValue([{ id: LINK }]);
    await expect(quiz.listQuizLinks(ACCOUNT, QUIZ, repo)).resolves.toEqual({ ok: true, value: [{ id: LINK }] });
    repo.listQuizLinks.mockRejectedValueOnce(new Error('forbidden'));
    await expect(quiz.listQuizLinks(ACCOUNT, QUIZ, repo)).resolves.toMatchObject({ ok: false, code: 'forbidden' });
  });
});

describe('quiz link authoring use cases (SN-QZ-001 Phase 2)', () => {
  let repo: MockRepo;
  beforeEach(() => {
    repo = mockRepository();
    vi.clearAllMocks();
  });

  it('validates link settings before saving', async () => {
    const cases: [Record<string, unknown>, string][] = [
      [{ ...LINK_BODY, linkId: 'bad' }, 'invalid_input'],
      [{ ...LINK_BODY, opensAt: 'not-a-date' }, 'invalid_window'],
      [{ ...LINK_BODY, closesAt: 42 }, 'invalid_window'],
      [{ ...LINK_BODY, closesAt: '2027-01-01T00:00:00.000Z' }, 'invalid_window'],
      [{ ...LINK_BODY, maxAttempts: 0 }, 'invalid_attempt_limit'],
      [{ ...LINK_BODY, accessCode: 1234 }, 'invalid_access_code'],
      [{ ...LINK_BODY, accessCode: 'abc' }, 'invalid_access_code'],
      [{ ...LINK_BODY, accessCode: 'x'.repeat(33) }, 'invalid_access_code'],
      [{ ...LINK_BODY, priceMinor: 'free' }, 'invalid_price'],
      [{ ...LINK_BODY, currency: 'naira' }, 'invalid_currency'],
    ];
    for (const [body, code] of cases) {
      await expect(quiz.saveQuizLink(ACCOUNT, QUIZ, body, repo)).resolves.toMatchObject({ ok: false, code });
    }
    await expect(quiz.saveQuizLink(ACCOUNT, 'bad', LINK_BODY, repo)).resolves.toMatchObject({
      ok: false,
      code: 'not_found',
    });
    expect(repo.saveQuizLink).not.toHaveBeenCalled();
  });

  it('normalises and saves a paid link with a code', async () => {
    repo.saveQuizLink.mockResolvedValue({ id: LINK });
    await expect(quiz.saveQuizLink(ACCOUNT, QUIZ, LINK_BODY, repo)).resolves.toEqual({
      ok: true,
      value: { id: LINK },
    });
    const payload = repo.saveQuizLink.mock.calls[0]![1] as SaveQuizLinkInput;
    expect(payload).toEqual({
      linkId: null,
      quizId: QUIZ,
      opensAt: '2027-01-02T09:00:00.000Z',
      closesAt: '2027-01-02T11:00:00.000Z',
      maxAttempts: 3,
      accessCode: 'abc123',
      paymentRequired: true,
      priceMinor: 500000,
      currency: 'NGN',
    });
  });

  it('keeps a code when omitted, removes it on empty string and drops payment fields on a free link', async () => {
    repo.saveQuizLink.mockResolvedValue({ id: LINK });
    await expect(
      quiz.saveQuizLink(
        ACCOUNT,
        QUIZ,
        { linkId: LINK, opensAt: '', closesAt: null, maxAttempts: '', paymentRequired: false, priceMinor: 100, currency: 'USD' },
        repo,
      ),
    ).resolves.toEqual({ ok: true, value: { id: LINK } });
    const payload = repo.saveQuizLink.mock.calls[0]![1] as SaveQuizLinkInput;
    expect(payload).toMatchObject({
      linkId: LINK,
      opensAt: null,
      closesAt: null,
      maxAttempts: null,
      accessCode: null,
      paymentRequired: false,
      priceMinor: null,
      currency: null,
    });

    repo.saveQuizLink.mockResolvedValue({ id: LINK });
    await expect(
      quiz.saveQuizLink(ACCOUNT, QUIZ, { accessCode: '   ', paymentRequired: true, priceMinor: 100000 }, repo),
    ).resolves.toEqual({ ok: true, value: { id: LINK } });
    const second = repo.saveQuizLink.mock.calls[1]![1] as SaveQuizLinkInput;
    expect(second.accessCode).toBe('');
    expect(second.currency).toBe('NGN');

    repo.saveQuizLink.mockRejectedValueOnce(new Error('invalid_window'));
    await expect(quiz.saveQuizLink(ACCOUNT, QUIZ, LINK_BODY, repo)).resolves.toMatchObject({
      ok: false,
      code: 'invalid_window',
    });
  });

  it('revokes a link', async () => {
    await expect(quiz.revokeQuizLink(ACCOUNT, 'bad', repo)).resolves.toMatchObject({
      ok: false,
      code: 'link_not_found',
    });
    repo.revokeQuizLink.mockResolvedValue(true);
    await expect(quiz.revokeQuizLink(ACCOUNT, LINK, repo)).resolves.toEqual({ ok: true, value: true });
    repo.revokeQuizLink.mockRejectedValueOnce(new Error('link_not_found'));
    await expect(quiz.revokeQuizLink(ACCOUNT, LINK, repo)).resolves.toMatchObject({
      ok: false,
      code: 'link_not_found',
    });
  });
});

describe('stand-alone learner link use cases (SN-QZ-001 Phase 2)', () => {
  let repo: MockRepo;
  beforeEach(() => {
    repo = mockRepository();
    vi.clearAllMocks();
  });

  it('reads the link for a valid token only', async () => {
    await expect(quiz.getQuizLinkForStudent(ACCOUNT, 'bad token', repo)).resolves.toBeNull();
    expect(repo.quizLinkForStudent).not.toHaveBeenCalled();
    repo.quizLinkForStudent.mockResolvedValue({ quizId: QUIZ });
    await expect(quiz.getQuizLinkForStudent(ACCOUNT, TOKEN, repo)).resolves.toEqual({ quizId: QUIZ });
  });

  it('verifies an access code', async () => {
    await expect(quiz.verifyQuizCode(ACCOUNT, 'bad', 'code', repo)).resolves.toMatchObject({
      ok: false,
      code: 'not_found',
    });
    await expect(quiz.verifyQuizCode(ACCOUNT, TOKEN, '', repo)).resolves.toMatchObject({
      ok: false,
      code: 'invalid_access_code',
    });
    repo.verifyQuizCode.mockResolvedValue(true);
    await expect(quiz.verifyQuizCode(ACCOUNT, TOKEN, '  abc123  ', repo)).resolves.toEqual({
      ok: true,
      value: true,
    });
    expect(repo.verifyQuizCode).toHaveBeenCalledWith(ACCOUNT, TOKEN, 'abc123');
    repo.verifyQuizCode.mockRejectedValueOnce(new Error('invalid_access_code'));
    await expect(quiz.verifyQuizCode(ACCOUNT, TOKEN, 'wrong', repo)).resolves.toMatchObject({
      ok: false,
      code: 'invalid_access_code',
    });
  });

  it('starts a link attempt with an optional access code', async () => {
    await expect(quiz.startLinkAttempt(ACCOUNT, 'bad', null, repo)).resolves.toMatchObject({
      ok: false,
      code: 'not_found',
    });
    repo.startLinkAttempt.mockResolvedValueOnce('');
    await expect(quiz.startLinkAttempt(ACCOUNT, TOKEN, null, repo)).resolves.toMatchObject({
      ok: false,
      code: 'quiz_not_available',
    });
    repo.startLinkAttempt.mockResolvedValueOnce('attempt-id');
    await expect(quiz.startLinkAttempt(ACCOUNT, TOKEN, ' abc123 ', repo)).resolves.toEqual({
      ok: true,
      value: 'attempt-id',
    });
    expect(repo.startLinkAttempt).toHaveBeenLastCalledWith(ACCOUNT, TOKEN, 'abc123');
    repo.startLinkAttempt.mockResolvedValueOnce('attempt-id');
    await expect(quiz.startLinkAttempt(ACCOUNT, TOKEN, undefined, repo)).resolves.toEqual({
      ok: true,
      value: 'attempt-id',
    });
    expect(repo.startLinkAttempt).toHaveBeenLastCalledWith(ACCOUNT, TOKEN, null);
    repo.startLinkAttempt.mockRejectedValueOnce(new Error('payment_required'));
    await expect(quiz.startLinkAttempt(ACCOUNT, TOKEN, null, repo)).resolves.toMatchObject({
      ok: false,
      code: 'payment_required',
    });
  });
});

describe('phase 2 failure responses (SN-QZ-001 Phase 2)', () => {
  it('maps link validation, gating and missing codes to HTTP statuses', () => {
    expect(quizFailureResponse({ code: 'invalid_window', message: 'Bad' }).status).toBe(422);
    expect(quizFailureResponse({ code: 'invalid_price', message: 'Bad' }).status).toBe(422);
    expect(quizFailureResponse({ code: 'invalid_currency', message: 'Bad' }).status).toBe(422);
    expect(quizFailureResponse({ code: 'invalid_access_code', message: 'Bad' }).status).toBe(422);
    expect(quizFailureResponse({ code: 'access_code_required', message: 'Code' }).status).toBe(409);
    expect(quizFailureResponse({ code: 'payment_required', message: 'Pay' }).status).toBe(409);
    expect(quizFailureResponse({ code: 'quiz_not_open', message: 'Wait' }).status).toBe(409);
    expect(quizFailureResponse({ code: 'quiz_closed', message: 'Closed' }).status).toBe(409);
    expect(quizFailureResponse({ code: 'link_not_found', message: 'Missing' }).status).toBe(404);
  });
});
