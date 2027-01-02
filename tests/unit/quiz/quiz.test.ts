import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as quiz from '../../../modules/quiz/application/quiz';
import type { QuizRepository } from '../../../modules/quiz/ports/quiz-repository';
import type {
  QuizAttempt,
  QuizExportData,
  SaveQuestionInput,
  SaveQuizInput,
} from '../../../modules/quiz/domain/quiz';
import { buildQuizExport, exportContentType, isQuizExportFormat } from '../../../lib/quiz/export';
import { quizFailureResponse } from '../../../lib/quiz/failures';

const ACCOUNT = '00000000-0000-0000-0000-000000000001';
const COURSE = '11111111-1111-4111-8111-111111111111';
const QUIZ = '22222222-2222-4222-8222-222222222222';
const QUESTION = '33333333-3333-4333-8333-333333333333';
const ATTEMPT = '44444444-4444-4444-8444-444444444444';

function mockRepository() {
  return {
    courseQuizForAuthoring: vi.fn(),
    getQuizAuthoring: vi.fn(),
    saveQuiz: vi.fn(),
    saveQuestion: vi.fn(),
    deleteQuestion: vi.fn(),
    deleteQuiz: vi.fn(),
    listAttempts: vi.fn(),
    exportData: vi.fn(),
    courseQuizForStudent: vi.fn(),
    startAttempt: vi.fn(),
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
  courseId: COURSE,
  title: '  Phase One Quiz  ',
  passPercent: 70,
  attemptLimit: '2',
  timeLimitMinutes: '30',
  randomizeQuestions: true,
  randomizeOptions: true,
  proctoringEnabled: false,
  status: 'published',
};

const QUESTION_BODY: Record<string, unknown> = {
  prompt: '  Which one?  ',
  type: 'single_choice',
  points: 5,
  options: [
    { id: ' a ', text: ' Alpha ' },
    { id: 'b', text: 'Beta' },
  ],
  correctOptionIds: ['a'],
  explanation: '  Because.  ',
};

describe('quiz authoring use cases (SN-QZ-001 Phase 1)', () => {
  let repo: MockRepo;
  beforeEach(() => {
    repo = mockRepository();
    vi.clearAllMocks();
  });

  it('reads the course quiz and quiz authoring for valid ids only', async () => {
    await expect(quiz.getCourseQuizForAuthoring(ACCOUNT, 'bad', repo)).resolves.toBeNull();
    expect(repo.courseQuizForAuthoring).not.toHaveBeenCalled();
    repo.courseQuizForAuthoring.mockResolvedValue({ quizId: QUIZ });
    await expect(quiz.getCourseQuizForAuthoring(ACCOUNT, COURSE, repo)).resolves.toEqual({ quizId: QUIZ });

    await expect(quiz.getQuizAuthoring(ACCOUNT, 'bad', repo)).resolves.toBeNull();
    expect(repo.getQuizAuthoring).not.toHaveBeenCalled();
    repo.getQuizAuthoring.mockResolvedValue({ id: QUIZ });
    await expect(quiz.getQuizAuthoring(ACCOUNT, QUIZ, repo)).resolves.toEqual({ id: QUIZ });
  });

  it('validates and saves quiz settings', async () => {
    await expect(quiz.saveQuiz(ACCOUNT, { ...QUIZ_BODY, quizId: 'bad' }, repo)).resolves.toMatchObject({
      ok: false,
      code: 'invalid_input',
    });
    await expect(quiz.saveQuiz(ACCOUNT, { ...QUIZ_BODY, courseId: 'bad' }, repo)).resolves.toMatchObject({
      ok: false,
      code: 'invalid_input',
    });
    await expect(quiz.saveQuiz(ACCOUNT, { ...QUIZ_BODY, courseId: '' }, repo)).resolves.toMatchObject({
      ok: false,
      code: 'invalid_input',
    });
    await expect(quiz.saveQuiz(ACCOUNT, { ...QUIZ_BODY, title: 'x' }, repo)).resolves.toMatchObject({
      ok: false,
      code: 'invalid_title',
    });
    await expect(quiz.saveQuiz(ACCOUNT, { ...QUIZ_BODY, passPercent: 0 }, repo)).resolves.toMatchObject({
      ok: false,
      code: 'invalid_pass_percent',
    });
    await expect(quiz.saveQuiz(ACCOUNT, { ...QUIZ_BODY, passPercent: 'abc' }, repo)).resolves.toMatchObject({
      ok: false,
      code: 'invalid_pass_percent',
    });
    await expect(quiz.saveQuiz(ACCOUNT, { ...QUIZ_BODY, attemptLimit: 0 }, repo)).resolves.toMatchObject({
      ok: false,
      code: 'invalid_attempt_limit',
    });
    await expect(quiz.saveQuiz(ACCOUNT, { ...QUIZ_BODY, timeLimitMinutes: 601 }, repo)).resolves.toMatchObject({
      ok: false,
      code: 'invalid_time_limit',
    });
    await expect(quiz.saveQuiz(ACCOUNT, { ...QUIZ_BODY, status: 'live' }, repo)).resolves.toMatchObject({
      ok: false,
      code: 'invalid_status',
    });

    repo.saveQuiz.mockResolvedValue({ id: QUIZ });
    await expect(quiz.saveQuiz(ACCOUNT, QUIZ_BODY, repo)).resolves.toEqual({ ok: true, value: { id: QUIZ } });
    const payload = repo.saveQuiz.mock.calls[0]![1] as SaveQuizInput;
    expect(payload).toEqual({
      quizId: null,
      courseId: COURSE,
      title: 'Phase One Quiz',
      passPercent: 70,
      attemptLimit: 2,
      timeLimitMinutes: 30,
      randomizeQuestions: true,
      randomizeOptions: true,
      proctoringEnabled: false,
      status: 'published',
    });

    // Update path keeps the quiz id and accepts empty optionals as null.
    repo.saveQuiz.mockResolvedValue({ id: QUIZ });
    await expect(
      quiz.saveQuiz(
        ACCOUNT,
        { ...QUIZ_BODY, quizId: QUIZ, courseId: '', attemptLimit: '', timeLimitMinutes: null, randomizeQuestions: 'yes' },
        repo,
      ),
    ).resolves.toEqual({ ok: true, value: { id: QUIZ } });
    const updated = repo.saveQuiz.mock.calls[1]![1] as SaveQuizInput;
    expect(updated.quizId).toBe(QUIZ);
    expect(updated.courseId).toBeNull();
    expect(updated.attemptLimit).toBeNull();
    expect(updated.timeLimitMinutes).toBeNull();
    expect(updated.randomizeQuestions).toBe(false);
  });

  it('maps every database refusal from quiz saves', async () => {
    const cases: [string, string][] = [
      ['unauthenticated', 'unauthenticated'],
      ['forbidden', 'forbidden'],
      ['entitlement_required', 'entitlement_required'],
      ['attempt_limit_reached', 'attempt_limit_reached'],
      ['quiz_not_available', 'quiz_not_available'],
      ['quiz_empty', 'quiz_empty'],
      ['attempt_closed', 'attempt_closed'],
      ['attempt_not_found', 'attempt_not_found'],
      ['question_not_found', 'question_not_found'],
      ['quiz_not_found', 'not_found'],
      ['course_not_found', 'not_found'],
      ['something_else', 'invalid_input'],
    ];
    for (const [message, code] of cases) {
      repo.saveQuiz.mockRejectedValueOnce(new Error(message));
      await expect(quiz.saveQuiz(ACCOUNT, QUIZ_BODY, repo)).resolves.toMatchObject({ ok: false, code });
    }
    repo.saveQuiz.mockRejectedValueOnce('not an error object');
    await expect(quiz.saveQuiz(ACCOUNT, QUIZ_BODY, repo)).resolves.toMatchObject({ ok: false, code: 'invalid_input' });
  });

  it('validates and saves each question type', async () => {
    await expect(quiz.saveQuestion(ACCOUNT, 'bad', QUESTION_BODY, repo)).resolves.toMatchObject({
      ok: false,
      code: 'not_found',
    });
    await expect(
      quiz.saveQuestion(ACCOUNT, QUIZ, { ...QUESTION_BODY, questionId: 'bad' }, repo),
    ).resolves.toMatchObject({ ok: false, code: 'invalid_input' });
    await expect(
      quiz.saveQuestion(ACCOUNT, QUIZ, { ...QUESTION_BODY, prompt: 'x' }, repo),
    ).resolves.toMatchObject({ ok: false, code: 'invalid_prompt' });
    await expect(
      quiz.saveQuestion(ACCOUNT, QUIZ, { ...QUESTION_BODY, type: 'essay' }, repo),
    ).resolves.toMatchObject({ ok: false, code: 'invalid_question_type' });
    await expect(
      quiz.saveQuestion(ACCOUNT, QUIZ, { ...QUESTION_BODY, points: 0 }, repo),
    ).resolves.toMatchObject({ ok: false, code: 'invalid_points' });
    await expect(
      quiz.saveQuestion(ACCOUNT, QUIZ, { ...QUESTION_BODY, position: -1 }, repo),
    ).resolves.toMatchObject({ ok: false, code: 'invalid_position' });
    await expect(
      quiz.saveQuestion(ACCOUNT, QUIZ, { ...QUESTION_BODY, explanation: 'x'.repeat(2001) }, repo),
    ).resolves.toMatchObject({ ok: false, code: 'invalid_explanation' });

    // Choice options
    await expect(
      quiz.saveQuestion(ACCOUNT, QUIZ, { ...QUESTION_BODY, options: 'a' }, repo),
    ).resolves.toMatchObject({ ok: false, code: 'invalid_options' });
    await expect(
      quiz.saveQuestion(ACCOUNT, QUIZ, { ...QUESTION_BODY, options: [{ id: 'a', text: 'A' }] }, repo),
    ).resolves.toMatchObject({ ok: false, code: 'invalid_options' });
    await expect(
      quiz.saveQuestion(
        ACCOUNT,
        QUIZ,
        { ...QUESTION_BODY, options: [{ id: 'a', text: 'A' }, { id: 'a', text: 'B' }] },
        repo,
      ),
    ).resolves.toMatchObject({ ok: false, code: 'invalid_options' });
    await expect(
      quiz.saveQuestion(
        ACCOUNT,
        QUIZ,
        { ...QUESTION_BODY, options: [{ id: 'a', text: 'A' }, null] },
        repo,
      ),
    ).resolves.toMatchObject({ ok: false, code: 'invalid_options' });
    await expect(
      quiz.saveQuestion(
        ACCOUNT,
        QUIZ,
        { ...QUESTION_BODY, options: [{ id: '', text: 'A' }, { id: 'b', text: 'B' }] },
        repo,
      ),
    ).resolves.toMatchObject({ ok: false, code: 'invalid_options' });

    // Correct answers
    await expect(
      quiz.saveQuestion(ACCOUNT, QUIZ, { ...QUESTION_BODY, correctOptionIds: 'a' }, repo),
    ).resolves.toMatchObject({ ok: false, code: 'invalid_correct_answer' });
    await expect(
      quiz.saveQuestion(ACCOUNT, QUIZ, { ...QUESTION_BODY, correctOptionIds: ['zzz'] }, repo),
    ).resolves.toMatchObject({ ok: false, code: 'invalid_correct_answer' });
    await expect(
      quiz.saveQuestion(ACCOUNT, QUIZ, { ...QUESTION_BODY, correctOptionIds: ['a', 'b'] }, repo),
    ).resolves.toMatchObject({ ok: false, code: 'invalid_correct_answer' });
    await expect(
      quiz.saveQuestion(ACCOUNT, QUIZ, { ...QUESTION_BODY, correctOptionIds: [] }, repo),
    ).resolves.toMatchObject({ ok: false, code: 'invalid_correct_answer' });

    repo.saveQuestion.mockResolvedValue({ id: QUESTION });
    await expect(quiz.saveQuestion(ACCOUNT, QUIZ, QUESTION_BODY, repo)).resolves.toEqual({
      ok: true,
      value: { id: QUESTION },
    });
    const single = repo.saveQuestion.mock.calls[0]![1] as SaveQuestionInput;
    expect(single).toEqual({
      questionId: null,
      quizId: QUIZ,
      prompt: 'Which one?',
      type: 'single_choice',
      options: [
        { id: 'a', text: 'Alpha' },
        { id: 'b', text: 'Beta' },
      ],
      correctOptionIds: ['a'],
      explanation: 'Because.',
      points: 5,
      position: null,
    });

    // Multiple choice keeps its unique correct ids.
    repo.saveQuestion.mockResolvedValue({ id: QUESTION });
    await expect(
      quiz.saveQuestion(
        ACCOUNT,
        QUIZ,
        { ...QUESTION_BODY, questionId: QUESTION, type: 'multiple_choice', correctOptionIds: ['b', 'a', 'a'] },
        repo,
      ),
    ).resolves.toEqual({ ok: true, value: { id: QUESTION } });
    expect((repo.saveQuestion.mock.calls[1]![1] as SaveQuestionInput).correctOptionIds).toEqual(['b', 'a']);

    // True/false fixes its options and accepts one correct id.
    repo.saveQuestion.mockResolvedValue({ id: QUESTION });
    await expect(
      quiz.saveQuestion(
        ACCOUNT,
        QUIZ,
        { prompt: 'Sky is blue', type: 'true_false', correctOptionIds: ['true'] },
        repo,
      ),
    ).resolves.toEqual({ ok: true, value: { id: QUESTION } });
    const tf = repo.saveQuestion.mock.calls[2]![1] as SaveQuestionInput;
    expect(tf.options).toEqual([
      { id: 'true', text: 'True' },
      { id: 'false', text: 'False' },
    ]);
    expect(tf.points).toBe(1);
    expect(tf.explanation).toBeNull();
    await expect(
      quiz.saveQuestion(ACCOUNT, QUIZ, { prompt: 'Bad true false', type: 'true_false', correctOptionIds: ['true', 'false'] }, repo),
    ).resolves.toMatchObject({ ok: false, code: 'invalid_correct_answer' });

    // Short answer: options are empty, accepted answers are trimmed and de-duplicated.
    repo.saveQuestion.mockResolvedValue({ id: QUESTION });
    await expect(
      quiz.saveQuestion(
        ACCOUNT,
        QUIZ,
        {
          prompt: 'Name a city',
          type: 'short_answer',
          correctOptionIds: [' Lagos ', 'lagos', 'Eko'],
          options: [{ id: 'a', text: 'ignored' }],
          explanation: '   ',
          points: '',
          position: 0,
        },
        repo,
      ),
    ).resolves.toEqual({ ok: true, value: { id: QUESTION } });
    const short = repo.saveQuestion.mock.calls[3]![1] as SaveQuestionInput;
    expect(short.options).toEqual([]);
    expect(short.correctOptionIds).toEqual(['Lagos', 'Eko']);
    expect(short.explanation).toBeNull();
    expect(short.points).toBe(1);
    expect(short.position).toBe(0);

    await expect(
      quiz.saveQuestion(ACCOUNT, QUIZ, { prompt: 'Bad short', type: 'short_answer', correctOptionIds: [] }, repo),
    ).resolves.toMatchObject({ ok: false, code: 'invalid_correct_answer' });
    await expect(
      quiz.saveQuestion(ACCOUNT, QUIZ, { prompt: 'Bad short', type: 'short_answer', correctOptionIds: [1] }, repo),
    ).resolves.toMatchObject({ ok: false, code: 'invalid_correct_answer' });
    await expect(
      quiz.saveQuestion(ACCOUNT, QUIZ, { prompt: 'Bad short', type: 'short_answer', correctOptionIds: ['x'.repeat(201)] }, repo),
    ).resolves.toMatchObject({ ok: false, code: 'invalid_correct_answer' });
    const tooMany = Array.from({ length: 21 }, (_, i) => `answer ${i}`);
    await expect(
      quiz.saveQuestion(ACCOUNT, QUIZ, { prompt: 'Bad short', type: 'short_answer', correctOptionIds: tooMany }, repo),
    ).resolves.toMatchObject({ ok: false, code: 'invalid_correct_answer' });

    // Repository refusal maps through the same failure table.
    repo.saveQuestion.mockRejectedValueOnce(new Error('forbidden'));
    await expect(quiz.saveQuestion(ACCOUNT, QUIZ, QUESTION_BODY, repo)).resolves.toMatchObject({
      ok: false,
      code: 'forbidden',
    });
  });

  it('deletes a question and lists attempts and exports', async () => {
    await expect(quiz.deleteQuestion(ACCOUNT, 'bad', repo)).resolves.toMatchObject({
      ok: false,
      code: 'question_not_found',
    });
    repo.deleteQuestion.mockResolvedValue(true);
    await expect(quiz.deleteQuestion(ACCOUNT, QUESTION, repo)).resolves.toEqual({ ok: true, value: true });
    repo.deleteQuestion.mockRejectedValueOnce(new Error('question_not_found'));
    await expect(quiz.deleteQuestion(ACCOUNT, QUESTION, repo)).resolves.toMatchObject({
      ok: false,
      code: 'question_not_found',
    });

    await expect(quiz.listQuizAttempts(ACCOUNT, 'bad', repo)).resolves.toMatchObject({ ok: false, code: 'not_found' });
    repo.listAttempts.mockResolvedValue([{ attemptId: ATTEMPT }]);
    await expect(quiz.listQuizAttempts(ACCOUNT, QUIZ, repo)).resolves.toEqual({
      ok: true,
      value: [{ attemptId: ATTEMPT }],
    });
    repo.listAttempts.mockRejectedValueOnce(new Error('forbidden'));
    await expect(quiz.listQuizAttempts(ACCOUNT, QUIZ, repo)).resolves.toMatchObject({ ok: false, code: 'forbidden' });

    await expect(quiz.getQuizExport(ACCOUNT, 'bad', repo)).resolves.toMatchObject({ ok: false, code: 'not_found' });
    repo.exportData.mockResolvedValueOnce(null);
    await expect(quiz.getQuizExport(ACCOUNT, QUIZ, repo)).resolves.toMatchObject({ ok: false, code: 'not_found' });
    const data = { quizId: QUIZ } as QuizExportData;
    repo.exportData.mockResolvedValueOnce(data);
    await expect(quiz.getQuizExport(ACCOUNT, QUIZ, repo)).resolves.toEqual({ ok: true, value: data });
    repo.exportData.mockRejectedValueOnce(new Error('forbidden'));
    await expect(quiz.getQuizExport(ACCOUNT, QUIZ, repo)).resolves.toMatchObject({ ok: false, code: 'forbidden' });

    await expect(quiz.getQuizExportRange(ACCOUNT, 'bad', null, null, repo)).resolves.toMatchObject({ ok: false, code: 'not_found' });
    await expect(quiz.getQuizExportRange(ACCOUNT, QUIZ, 'nope', null, repo)).resolves.toMatchObject({ ok: false, code: 'invalid_input' });
    await expect(quiz.getQuizExportRange(ACCOUNT, QUIZ, null, 'nope', repo)).resolves.toMatchObject({ ok: false, code: 'invalid_input' });
    await expect(quiz.getQuizExportRange(ACCOUNT, QUIZ, '2027-01-02', '2027-01-01', repo)).resolves.toMatchObject({ ok: false, code: 'invalid_input' });
    repo.exportData.mockResolvedValueOnce(null);
    await expect(quiz.getQuizExportRange(ACCOUNT, QUIZ, '2027-01-01', '2027-01-02', repo)).resolves.toMatchObject({ ok: false, code: 'not_found' });
    repo.exportData.mockResolvedValueOnce(data);
    await expect(quiz.getQuizExportRange(ACCOUNT, QUIZ, '2027-01-01', '2027-01-02', repo)).resolves.toEqual({ ok: true, value: data });
    expect(repo.exportData).toHaveBeenLastCalledWith(ACCOUNT, QUIZ, '2027-01-01T00:00:00.000Z', '2027-01-02T00:00:00.000Z');

    await expect(quiz.deleteQuiz(ACCOUNT, 'bad', repo)).resolves.toMatchObject({ ok: false, code: 'not_found' });
    repo.deleteQuiz.mockResolvedValueOnce(true);
    await expect(quiz.deleteQuiz(ACCOUNT, QUIZ, repo)).resolves.toEqual({ ok: true, value: true });
    repo.deleteQuiz.mockRejectedValueOnce(new Error('quiz_has_attempts'));
    await expect(quiz.deleteQuiz(ACCOUNT, QUIZ, repo)).resolves.toMatchObject({ ok: false, code: 'quiz_has_attempts' });
    repo.deleteQuiz.mockRejectedValueOnce(new Error('quiz_has_orders'));
    await expect(quiz.deleteQuiz(ACCOUNT, QUIZ, repo)).resolves.toMatchObject({ ok: false, code: 'quiz_has_orders' });
  });
});

describe('quiz learner use cases (SN-QZ-001 Phase 1)', () => {
  let repo: MockRepo;
  beforeEach(() => {
    repo = mockRepository();
    vi.clearAllMocks();
  });

  it('reads the course quiz for valid course ids only', async () => {
    await expect(quiz.getCourseQuiz(ACCOUNT, 'bad', repo)).resolves.toBeNull();
    expect(repo.courseQuizForStudent).not.toHaveBeenCalled();
    repo.courseQuizForStudent.mockResolvedValue({ quizId: QUIZ });
    await expect(quiz.getCourseQuiz(ACCOUNT, COURSE, repo)).resolves.toEqual({ quizId: QUIZ });
  });

  it('starts an attempt and maps its refusals', async () => {
    await expect(quiz.startAttempt(ACCOUNT, 'bad', repo)).resolves.toMatchObject({ ok: false, code: 'not_found' });
    repo.startAttempt.mockResolvedValueOnce('');
    await expect(quiz.startAttempt(ACCOUNT, QUIZ, repo)).resolves.toMatchObject({
      ok: false,
      code: 'quiz_not_available',
    });
    repo.startAttempt.mockResolvedValueOnce(ATTEMPT);
    await expect(quiz.startAttempt(ACCOUNT, QUIZ, repo)).resolves.toEqual({ ok: true, value: ATTEMPT });
    repo.startAttempt.mockRejectedValueOnce(new Error('entitlement_required'));
    await expect(quiz.startAttempt(ACCOUNT, QUIZ, repo)).resolves.toMatchObject({
      ok: false,
      code: 'entitlement_required',
    });
    repo.startAttempt.mockRejectedValueOnce(new Error('attempt_limit_reached'));
    await expect(quiz.startAttempt(ACCOUNT, QUIZ, repo)).resolves.toMatchObject({
      ok: false,
      code: 'attempt_limit_reached',
    });
  });

  it('reads one attempt for valid ids', async () => {
    await expect(quiz.getAttempt(ACCOUNT, 'bad', repo)).resolves.toBeNull();
    expect(repo.getAttempt).not.toHaveBeenCalled();
    repo.getAttempt.mockResolvedValue({ attemptId: ATTEMPT });
    await expect(quiz.getAttempt(ACCOUNT, ATTEMPT, repo)).resolves.toEqual({ attemptId: ATTEMPT });
  });

  it('validates and saves answers', async () => {
    await expect(quiz.saveAnswer(ACCOUNT, 'bad', QUESTION, 'a', repo)).resolves.toMatchObject({
      ok: false,
      code: 'attempt_not_found',
    });
    await expect(quiz.saveAnswer(ACCOUNT, ATTEMPT, 'bad', 'a', repo)).resolves.toMatchObject({
      ok: false,
      code: 'question_not_found',
    });
    await expect(quiz.saveAnswer(ACCOUNT, ATTEMPT, QUESTION, 42, repo)).resolves.toMatchObject({
      ok: false,
      code: 'invalid_input',
    });
    await expect(quiz.saveAnswer(ACCOUNT, ATTEMPT, QUESTION, ['a', 2], repo)).resolves.toMatchObject({
      ok: false,
      code: 'invalid_input',
    });
    await expect(quiz.saveAnswer(ACCOUNT, ATTEMPT, QUESTION, { a: 1 }, repo)).resolves.toMatchObject({
      ok: false,
      code: 'invalid_input',
    });

    repo.saveAnswer.mockResolvedValue(true);
    await expect(quiz.saveAnswer(ACCOUNT, ATTEMPT, QUESTION, '  a  ', repo)).resolves.toEqual({
      ok: true,
      value: true,
    });
    expect(repo.saveAnswer).toHaveBeenCalledWith(ACCOUNT, ATTEMPT, QUESTION, 'a');

    repo.saveAnswer.mockResolvedValue(true);
    await expect(quiz.saveAnswer(ACCOUNT, ATTEMPT, QUESTION, [' a ', ' c '], repo)).resolves.toEqual({
      ok: true,
      value: true,
    });
    expect(repo.saveAnswer).toHaveBeenLastCalledWith(ACCOUNT, ATTEMPT, QUESTION, ['a', 'c']);

    repo.saveAnswer.mockResolvedValue(false);
    await expect(quiz.saveAnswer(ACCOUNT, ATTEMPT, QUESTION, null, repo)).resolves.toEqual({
      ok: true,
      value: false,
    });

    repo.saveAnswer.mockRejectedValueOnce(new Error('attempt_closed'));
    await expect(quiz.saveAnswer(ACCOUNT, ATTEMPT, QUESTION, 'a', repo)).resolves.toMatchObject({
      ok: false,
      code: 'attempt_closed',
    });
  });

  it('submits an attempt and lists results', async () => {
    await expect(quiz.submitAttempt(ACCOUNT, 'bad', repo)).resolves.toMatchObject({
      ok: false,
      code: 'attempt_not_found',
    });
    repo.submitAttempt.mockResolvedValueOnce(null as unknown as QuizAttempt);
    await expect(quiz.submitAttempt(ACCOUNT, ATTEMPT, repo)).resolves.toMatchObject({
      ok: false,
      code: 'attempt_not_found',
    });
    const attempt = { attemptId: ATTEMPT, status: 'submitted' } as QuizAttempt;
    repo.submitAttempt.mockResolvedValueOnce(attempt);
    await expect(quiz.submitAttempt(ACCOUNT, ATTEMPT, repo)).resolves.toEqual({ ok: true, value: attempt });
    repo.submitAttempt.mockRejectedValueOnce(new Error('attempt_not_found'));
    await expect(quiz.submitAttempt(ACCOUNT, ATTEMPT, repo)).resolves.toMatchObject({
      ok: false,
      code: 'attempt_not_found',
    });

    repo.listMyResults.mockResolvedValueOnce([{ attemptId: ATTEMPT }]);
    await expect(quiz.listMyQuizResults(ACCOUNT, repo)).resolves.toEqual({
      ok: true,
      value: [{ attemptId: ATTEMPT }],
    });
    repo.listMyResults.mockRejectedValueOnce(new Error('unauthenticated'));
    await expect(quiz.listMyQuizResults(ACCOUNT, repo)).resolves.toMatchObject({
      ok: false,
      code: 'unauthenticated',
    });
  });
});

describe('quiz export builders (SN-QZ-001 s7)', () => {
  const data: QuizExportData = {
    quizId: QUIZ,
    title: 'Phase One Quiz',
    scope: 'course',
    status: 'published',
    passPercent: 60,
    proctoringEnabled: false,
    behaviourAvailable: false,
    courseTitle: 'Course One',
    courseSlug: 'course-one',
    instructorName: 'Instructor A',
    generatedAt: '2027-01-01T10:00:00.000Z',
    dateFrom: null,
    dateTo: null,
    attempts: [
      {
        attemptId: ATTEMPT,
        studentName: 'Ada (Learner)',
        studentId: 'SN-AAAA-BBBB',
        email: 'ada@example.test',
        startedAt: '2027-01-01T09:00:00.000Z',
        submittedAt: '2027-01-01T09:05:00.000Z',
        durationSeconds: 300,
        status: 'submitted',
        scorePercent: 100,
        passed: true,
        answeredCount: 4,
        unansweredCount: 0,
        lookedAway: 2,
        noFace: 0,
        multipleFaces: 0,
        differentFace: 1,
        appSwitches: 3,
        screenMinimized: 0,
        screenshot: 1,
        tabSwitches: 4,
        windowBlurs: 1,
        fullscreenExits: 2,
        riskFlags: ['face_mismatch', 'tab_switches'],
      },
    ],
    questions: [
      {
        questionId: QUESTION,
        prompt: 'Which one? (a & b)',
        type: 'single_choice',
        position: 0,
        points: 2,
        attemptCount: 1,
        correctCount: 1,
        unansweredCount: 0,
      },
    ],
  };

  it('recognises formats and content types', () => {
    expect(isQuizExportFormat('docx')).toBe(true);
    expect(isQuizExportFormat('xlsx')).toBe(true);
    expect(isQuizExportFormat('pdf')).toBe(true);
    expect(isQuizExportFormat('csv')).toBe(false);
    expect(exportContentType('docx')).toContain('wordprocessingml');
    expect(exportContentType('xlsx')).toContain('spreadsheetml');
    expect(exportContentType('pdf')).toBe('application/pdf');
  });

  it('builds a DOCX ZIP container with the quiz content', () => {
    const file = buildQuizExport(data, 'docx');
    expect(file.filename).toBe('phase-one-quiz-results.docx');
    expect(file.body.subarray(0, 2).toString('latin1')).toBe('PK');
    const text = file.body.toString('utf8');
    expect(text).toContain('word/document.xml');
    expect(text).toContain('Phase One Quiz');
    expect(text).toContain('Ada (Learner)');
  });

  it('builds an XLSX workbook with three sheets', () => {
    const file = buildQuizExport(data, 'xlsx');
    expect(file.filename).toBe('phase-one-quiz-results.xlsx');
    expect(file.body.subarray(0, 2).toString('latin1')).toBe('PK');
    const text = file.body.toString('utf8');
    expect(text).toContain('xl/worksheets/sheet1.xml');
    expect(text).toContain('xl/worksheets/sheet3.xml');
    expect(text).toContain('Which one? (a &amp; b)');
  });

  it('builds a PDF with header and text', () => {
    const file = buildQuizExport(data, 'pdf');
    expect(file.filename).toBe('phase-one-quiz-results.pdf');
    const text = file.body.toString('latin1');
    expect(text.startsWith('%PDF-1.4')).toBe(true);
    expect(text).toContain('Phase One Quiz');
    expect(text).toContain('Instructor A');
    expect(text).toContain('startxref');
    expect(text.endsWith('%%EOF\n')).toBe(true);
  });

  it('handles an empty export with no attempts', () => {
    const empty = { ...data, attempts: [], questions: [] };
    for (const format of ['docx', 'xlsx', 'pdf'] as const) {
      const file = buildQuizExport(empty, format);
      expect(file.body.byteLength).toBeGreaterThan(0);
    }
  });

  it('includes the behaviour columns and the date range when proctoring data exists', () => {
    const proctored: QuizExportData = {
      ...data,
      proctoringEnabled: true,
      behaviourAvailable: true,
      dateFrom: '2027-01-01T09:00:00.000Z',
      dateTo: '2027-01-02T09:00:00.000Z',
    };
    const docx = buildQuizExport(proctored, 'docx').body.toString('utf8');
    expect(docx).toContain('Date range:');
    expect(docx).toContain('Look-away');
    expect(docx).toContain('App switches');
    expect(docx).toContain('face_mismatch, tab_switches');
    const xlsx = buildQuizExport(proctored, 'xlsx').body.toString('utf8');
    expect(xlsx).toContain('App switches');
    expect(xlsx).toContain('Risk flag');
    const pdf = buildQuizExport(proctored, 'pdf').body.toString('latin1');
    expect(pdf).toContain('Behaviour:');
    expect(pdf).toContain('face mismatches 1');
  });
});

describe('quiz failure responses', () => {
  it('maps validation, conflict, auth and missing codes to HTTP statuses', async () => {
    expect(quizFailureResponse({ code: 'invalid_title', message: 'Bad' }).status).toBe(422);
    expect(quizFailureResponse({ code: 'invalid_input', message: 'Bad', fields: { a: 'b' } }).status).toBe(422);
    expect(quizFailureResponse({ code: 'attempt_limit_reached', message: 'Limit' }).status).toBe(409);
    expect(quizFailureResponse({ code: 'attempt_closed', message: 'Closed' }).status).toBe(409);
    expect(quizFailureResponse({ code: 'quiz_empty', message: 'Empty' }).status).toBe(409);
    expect(quizFailureResponse({ code: 'reference_photo_required', message: 'Photo' }).status).toBe(409);
    expect(quizFailureResponse({ code: 'quiz_has_attempts', message: 'Attempts' }).status).toBe(409);
    expect(quizFailureResponse({ code: 'quiz_has_orders', message: 'Orders' }).status).toBe(409);
    expect(quizFailureResponse({ code: 'unauthenticated', message: 'Sign in' }).status).toBe(401);
    expect(quizFailureResponse({ code: 'forbidden', message: 'No' }).status).toBe(403);
    expect(quizFailureResponse({ code: 'entitlement_required', message: 'Enrol' }).status).toBe(403);
    expect(quizFailureResponse({ code: 'not_found', message: 'Missing' }).status).toBe(404);
    expect(quizFailureResponse({ code: 'attempt_not_found', message: 'Missing' }).status).toBe(404);
  });
});
