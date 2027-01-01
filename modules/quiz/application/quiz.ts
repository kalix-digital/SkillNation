import type {
  CourseQuizSummary,
  QuizAttempt,
  QuizAttemptSummary,
  QuizAuthoring,
  QuizExportData,
  QuizFailureCode,
  QuizOption,
  QuizQuestionType,
  QuizResult,
  QuizResultRow,
  QuizStatus,
  SaveQuestionInput,
  SaveQuizInput,
  StudentQuiz,
} from '../domain/quiz';
import type { QuizRepository } from '../ports/quiz-repository';
import { postgresQuizRepository } from '../adapters/postgres-quiz-repository';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STATUSES: QuizStatus[] = ['draft', 'published', 'archived'];
const QUESTION_TYPES: QuizQuestionType[] = ['single_choice', 'multiple_choice', 'true_false', 'short_answer'];
const TRUE_FALSE_OPTIONS: QuizOption[] = [
  { id: 'true', text: 'True' },
  { id: 'false', text: 'False' },
];

function fail<T>(code: QuizFailureCode, message: string, fields?: Record<string, string>): QuizResult<T> {
  return fields ? { ok: false, code, message, fields } : { ok: false, code, message };
}

function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID.test(value);
}

function integerInRange(value: unknown, min: number, max: number): number | null {
  if (typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max) {
    return value;
  }
  if (typeof value === 'string' && /^-?\d+$/.test(value.trim())) {
    const parsed = Number(value.trim());
    if (Number.isInteger(parsed) && parsed >= min && parsed <= max) return parsed;
  }
  return null;
}

/** Maps a database refusal message to the user-facing quiz failure. */
function quizFailure(error: unknown): QuizResult<never> {
  const message = error instanceof Error ? error.message : '';
  if (message.includes('unauthenticated')) return fail('unauthenticated', 'Sign in to continue.');
  if (message.includes('forbidden')) return fail('forbidden', 'You cannot change this quiz.');
  if (message.includes('entitlement_required')) {
    return fail('entitlement_required', 'Enrol in the course before taking its quiz.');
  }
  if (message.includes('attempt_limit_reached')) {
    return fail('attempt_limit_reached', 'You have used all attempts for this quiz.');
  }
  if (message.includes('quiz_not_available')) {
    return fail('quiz_not_available', 'This quiz is not open yet.');
  }
  if (message.includes('quiz_empty')) return fail('quiz_empty', 'This quiz has no questions yet.');
  if (message.includes('attempt_closed')) {
    return fail('attempt_closed', 'This attempt is already submitted.');
  }
  if (message.includes('attempt_not_found')) return fail('attempt_not_found', 'That attempt was not found.');
  if (message.includes('question_not_found')) return fail('question_not_found', 'That question was not found.');
  if (message.includes('quiz_not_found') || message.includes('course_not_found')) {
    return fail('not_found', 'That quiz was not found.');
  }
  return fail('invalid_input', 'The quiz request could not be completed.');
}

function optionalUuid(value: unknown): { ok: true; value: string | null } | { ok: false } {
  if (value === undefined || value === null || value === '') return { ok: true, value: null };
  if (!isUuid(value)) return { ok: false };
  return { ok: true, value };
}

function optionalInteger(
  value: unknown,
  min: number,
  max: number,
): { ok: true; value: number | null } | { ok: false } {
  if (value === undefined || value === null || value === '') return { ok: true, value: null };
  const parsed = integerInRange(value, min, max);
  if (parsed === null) return { ok: false };
  return { ok: true, value: parsed };
}

/** The course's quiz summary for the instructor editor, or null. */
export async function getCourseQuizForAuthoring(
  accountId: string,
  courseId: string,
  repository: QuizRepository = postgresQuizRepository,
): Promise<CourseQuizSummary | null> {
  if (!isUuid(courseId)) return null;
  return repository.courseQuizForAuthoring(accountId, courseId);
}

/** The full quiz with questions and correct answers for the instructor editor. */
export async function getQuizAuthoring(
  accountId: string,
  quizId: string,
  repository: QuizRepository = postgresQuizRepository,
): Promise<QuizAuthoring | null> {
  if (!isUuid(quizId)) return null;
  return repository.getQuizAuthoring(accountId, quizId);
}

/** Creates or updates the course quiz (SN-QZ-001 Phase 1). */
export async function saveQuiz(
  accountId: string,
  input: Record<string, unknown>,
  repository: QuizRepository = postgresQuizRepository,
): Promise<QuizResult<{ id: string }>> {
  const quizId = optionalUuid(input.quizId);
  const courseId = optionalUuid(input.courseId);
  if (!quizId.ok) return fail('invalid_input', 'Choose a valid quiz.', { quizId: 'Not a valid quiz.' });
  if (!courseId.ok) return fail('invalid_input', 'Choose a valid course.', { courseId: 'Not a valid course.' });
  if (!quizId.value && !courseId.value) {
    return fail('invalid_input', 'Choose a course for this quiz.', { courseId: 'A course is required.' });
  }

  const title = typeof input.title === 'string' ? input.title.trim() : '';
  if (title.length < 2 || title.length > 120) {
    return fail('invalid_title', 'Enter a quiz title of 2 to 120 characters.', { title: 'Enter a title.' });
  }
  const passPercent = integerInRange(input.passPercent, 1, 100);
  if (passPercent === null) {
    return fail('invalid_pass_percent', 'Enter a pass mark from 1 to 100.', {
      passPercent: 'Enter a number from 1 to 100.',
    });
  }
  const attemptLimit = optionalInteger(input.attemptLimit, 1, 1000);
  if (!attemptLimit.ok) {
    return fail('invalid_attempt_limit', 'Enter an attempt limit of 1 or more, or leave it empty.', {
      attemptLimit: 'Enter a number of 1 or more.',
    });
  }
  const timeLimitMinutes = optionalInteger(input.timeLimitMinutes, 1, 600);
  if (!timeLimitMinutes.ok) {
    return fail('invalid_time_limit', 'Enter a time limit from 1 to 600 minutes, or leave it empty.', {
      timeLimitMinutes: 'Enter a number from 1 to 600.',
    });
  }
  const status = STATUSES.find((value) => value === input.status);
  if (!status) {
    return fail('invalid_status', 'Choose draft, published or archived.', { status: 'Choose a status.' });
  }

  const payload: SaveQuizInput = {
    quizId: quizId.value,
    courseId: courseId.value,
    title,
    passPercent,
    attemptLimit: attemptLimit.value,
    timeLimitMinutes: timeLimitMinutes.value,
    randomizeQuestions: input.randomizeQuestions === true,
    randomizeOptions: input.randomizeOptions === true,
    proctoringEnabled: input.proctoringEnabled === true,
    status,
  };

  try {
    return { ok: true, value: await repository.saveQuiz(accountId, payload) };
  } catch (error) {
    return quizFailure(error);
  }
}

function normalizeChoiceOptions(value: unknown): { ok: true; value: QuizOption[] } | { ok: false } {
  if (!Array.isArray(value) || value.length < 2 || value.length > 10) return { ok: false };
  const options: QuizOption[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (typeof item !== 'object' || item === null) return { ok: false };
    const record = item as Record<string, unknown>;
    const id = typeof record.id === 'string' ? record.id.trim() : '';
    const text = typeof record.text === 'string' ? record.text.trim() : '';
    if (id.length < 1 || id.length > 60 || text.length < 1 || text.length > 500) return { ok: false };
    if (seen.has(id)) return { ok: false };
    seen.add(id);
    options.push({ id, text });
  }
  return { ok: true, value: options };
}

function normalizeCorrect(
  type: QuizQuestionType,
  value: unknown,
  options: QuizOption[],
): { ok: true; value: string[] } | { ok: false } {
  if (!Array.isArray(value)) return { ok: false };
  if (type === 'short_answer') {
    const accepted: string[] = [];
    const seen = new Set<string>();
    for (const item of value) {
      if (typeof item !== 'string') return { ok: false };
      const text = item.trim();
      if (text.length < 1 || text.length > 200) return { ok: false };
      const key = text.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        accepted.push(text);
      }
    }
    if (accepted.length < 1 || accepted.length > 20) return { ok: false };
    return { ok: true, value: accepted };
  }
  const optionIds = new Set(options.map((option) => option.id));
  const correct: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string' || !optionIds.has(item)) return { ok: false };
    if (!correct.includes(item)) correct.push(item);
  }
  if (correct.length < 1) return { ok: false };
  if (type !== 'multiple_choice' && correct.length !== 1) return { ok: false };
  return { ok: true, value: correct };
}

/** Adds or updates one question (SN-QZ-001 Phase 1). */
export async function saveQuestion(
  accountId: string,
  quizId: unknown,
  input: Record<string, unknown>,
  repository: QuizRepository = postgresQuizRepository,
): Promise<QuizResult<{ id: string }>> {
  if (!isUuid(quizId)) return fail('not_found', 'That quiz was not found.');
  const questionId = optionalUuid(input.questionId);
  if (!questionId.ok) {
    return fail('invalid_input', 'Choose a valid question.', { questionId: 'Not a valid question.' });
  }
  const prompt = typeof input.prompt === 'string' ? input.prompt.trim() : '';
  if (prompt.length < 2 || prompt.length > 1000) {
    return fail('invalid_prompt', 'Enter a question of 2 to 1000 characters.', {
      prompt: 'Enter a question.',
    });
  }
  const type = QUESTION_TYPES.find((value) => value === input.type);
  if (!type) {
    return fail('invalid_question_type', 'Choose a question type.', { type: 'Choose a question type.' });
  }
  const points = input.points === undefined || input.points === null || input.points === ''
    ? 1
    : integerInRange(input.points, 1, 100);
  if (points === null) {
    return fail('invalid_points', 'Enter points from 1 to 100.', { points: 'Enter a number from 1 to 100.' });
  }
  const position = optionalInteger(input.position, 0, 100000);
  if (!position.ok) {
    return fail('invalid_position', 'The position must be 0 or more.', {
      position: 'Enter a position of 0 or more.',
    });
  }

  let explanation: string | null = null;
  if (input.explanation !== undefined && input.explanation !== null && input.explanation !== '') {
    if (typeof input.explanation !== 'string' || input.explanation.trim().length > 2000) {
      return fail('invalid_explanation', 'Keep the explanation under 2000 characters.', {
        explanation: 'Too long.',
      });
    }
    explanation = input.explanation.trim() || null;
  }

  let options: QuizOption[];
  if (type === 'short_answer') {
    options = [];
  } else if (type === 'true_false') {
    options = TRUE_FALSE_OPTIONS;
  } else {
    const normalized = normalizeChoiceOptions(input.options);
    if (!normalized.ok) {
      return fail('invalid_options', 'Add 2 to 10 options with a name and text.', {
        options: 'Add 2 to 10 options.',
      });
    }
    options = normalized.value;
  }

  const correct = normalizeCorrect(type, input.correctOptionIds ?? input.correct, options);
  if (!correct.ok) {
    return fail('invalid_correct_answer', 'Choose the correct answer.', {
      correctOptionIds: 'Choose the correct answer.',
    });
  }

  const payload: SaveQuestionInput = {
    questionId: questionId.value,
    quizId,
    prompt,
    type,
    options,
    correctOptionIds: correct.value,
    explanation,
    points,
    position: position.value,
  };

  try {
    return { ok: true, value: await repository.saveQuestion(accountId, payload) };
  } catch (error) {
    return quizFailure(error);
  }
}

export async function deleteQuestion(
  accountId: string,
  questionId: string,
  repository: QuizRepository = postgresQuizRepository,
): Promise<QuizResult<boolean>> {
  if (!isUuid(questionId)) return fail('question_not_found', 'That question was not found.');
  try {
    return { ok: true, value: await repository.deleteQuestion(accountId, questionId) };
  } catch (error) {
    return quizFailure(error);
  }
}

export async function listQuizAttempts(
  accountId: string,
  quizId: string,
  repository: QuizRepository = postgresQuizRepository,
): Promise<QuizResult<QuizAttemptSummary[]>> {
  if (!isUuid(quizId)) return fail('not_found', 'That quiz was not found.');
  try {
    return { ok: true, value: await repository.listAttempts(accountId, quizId) };
  } catch (error) {
    return quizFailure(error);
  }
}

export async function getQuizExport(
  accountId: string,
  quizId: string,
  repository: QuizRepository = postgresQuizRepository,
): Promise<QuizResult<QuizExportData>> {
  if (!isUuid(quizId)) return fail('not_found', 'That quiz was not found.');
  try {
    const data = await repository.exportData(accountId, quizId);
    if (!data) return fail('not_found', 'That quiz was not found.');
    return { ok: true, value: data };
  } catch (error) {
    return quizFailure(error);
  }
}

/** The published course quiz for an enrolled learner, or null. */
export async function getCourseQuiz(
  accountId: string,
  courseId: string,
  repository: QuizRepository = postgresQuizRepository,
): Promise<StudentQuiz | null> {
  if (!isUuid(courseId)) return null;
  return repository.courseQuizForStudent(accountId, courseId);
}

export async function startAttempt(
  accountId: string,
  quizId: string,
  repository: QuizRepository = postgresQuizRepository,
): Promise<QuizResult<string>> {
  if (!isUuid(quizId)) return fail('not_found', 'That quiz was not found.');
  try {
    const id = await repository.startAttempt(accountId, quizId);
    if (!id) return fail('quiz_not_available', 'This quiz is not open yet.');
    return { ok: true, value: id };
  } catch (error) {
    return quizFailure(error);
  }
}

export async function getAttempt(
  accountId: string,
  attemptId: string,
  repository: QuizRepository = postgresQuizRepository,
): Promise<QuizAttempt | null> {
  if (!isUuid(attemptId)) return null;
  return repository.getAttempt(accountId, attemptId);
}

function normalizeAnswer(value: unknown): { ok: true; value: unknown } | { ok: false } {
  if (value === undefined || value === null) return { ok: true, value: null };
  if (typeof value === 'string') return { ok: true, value: value.trim() };
  if (Array.isArray(value)) {
    const items: string[] = [];
    for (const item of value) {
      if (typeof item !== 'string') return { ok: false };
      items.push(item.trim());
    }
    return { ok: true, value: items };
  }
  return { ok: false };
}

export async function saveAnswer(
  accountId: string,
  attemptId: string,
  questionId: string,
  answer: unknown,
  repository: QuizRepository = postgresQuizRepository,
): Promise<QuizResult<boolean>> {
  if (!isUuid(attemptId)) return fail('attempt_not_found', 'That attempt was not found.');
  if (!isUuid(questionId)) return fail('question_not_found', 'That question was not found.');
  const normalized = normalizeAnswer(answer);
  if (!normalized.ok) return fail('invalid_input', 'That answer is not valid.');

  try {
    return { ok: true, value: await repository.saveAnswer(accountId, attemptId, questionId, normalized.value) };
  } catch (error) {
    return quizFailure(error);
  }
}

export async function submitAttempt(
  accountId: string,
  attemptId: string,
  repository: QuizRepository = postgresQuizRepository,
): Promise<QuizResult<QuizAttempt>> {
  if (!isUuid(attemptId)) return fail('attempt_not_found', 'That attempt was not found.');
  try {
    const result = await repository.submitAttempt(accountId, attemptId);
    if (!result) return fail('attempt_not_found', 'That attempt was not found.');
    return { ok: true, value: result };
  } catch (error) {
    return quizFailure(error);
  }
}

export async function listMyQuizResults(
  accountId: string,
  repository: QuizRepository = postgresQuizRepository,
): Promise<QuizResult<QuizResultRow[]>> {
  try {
    return { ok: true, value: await repository.listMyResults(accountId) };
  } catch (error) {
    return quizFailure(error);
  }
}
