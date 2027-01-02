import type {
  CourseQuizSummary,
  FacePhotoResult,
  ProctorPhotoPath,
  ProctoringEventType,
  ProctoringStatus,
  QuizProctoringSummary,
  QuizRetention,
  QuizAttempt,
  QuizAttemptSummary,
  QuizAuthoring,
  QuizExportData,
  QuizFailureCode,
  QuizLink,
  QuizOption,
  QuizQuestionType,
  QuizResult,
  QuizResultRow,
  QuizStatus,
  SaveQuestionInput,
  SaveQuizInput,
  SaveQuizLinkInput,
  StandaloneQuizSummary,
  StudentQuiz,
  StudentQuizLink,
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
  if (message.includes('link_not_found')) return fail('link_not_found', 'That quiz link was not found.');
  if (message.includes('invalid_window')) {
    return fail('invalid_window', 'The closing time must be after the opening time.', {
      closesAt: 'Choose a later closing time.',
    });
  }
  if (message.includes('invalid_price')) {
    return fail('invalid_price', 'Enter a price within the allowed range.', { priceMinor: 'Check the price.' });
  }
  if (message.includes('invalid_currency')) {
    return fail('invalid_currency', 'Use a three-letter currency code.', { currency: 'Use three letters.' });
  }
  if (message.includes('invalid_access_code')) {
    return fail('invalid_access_code', 'That access code is not correct.', { code: 'Check the access code.' });
  }
  if (message.includes('access_code_required')) {
    return fail('access_code_required', 'Enter the access code to start this quiz.');
  }
  if (message.includes('payment_required')) {
    return fail('payment_required', 'Pay for this quiz before you start.');
  }
  if (message.includes('quiz_not_open')) return fail('quiz_not_open', 'This quiz is not open yet.');
  if (message.includes('quiz_closed')) return fail('quiz_closed', 'This quiz is closed.');
  if (message.includes('quiz_empty')) return fail('quiz_empty', 'This quiz has no questions yet.');
  if (message.includes('proctoring_not_enabled')) {
    return fail('proctoring_not_enabled', 'Proctoring is not enabled for this quiz.');
  }
  if (message.includes('consent_required')) {
    return fail('consent_required', 'Agree to proctoring before you continue.');
  }
  if (message.includes('reference_photo_required')) {
    return fail('reference_photo_required', 'Take the reference photo before you continue.');
  }
  if (message.includes('quiz_has_attempts')) {
    return fail('quiz_has_attempts', 'This quiz already has attempts and cannot be deleted.');
  }
  if (message.includes('quiz_has_orders')) {
    return fail('quiz_has_orders', 'This quiz has paid or pending orders and cannot be deleted.');
  }
  if (message.includes('invalid_event_type')) {
    return fail('invalid_event_type', 'That proctoring event is not valid.');
  }
  if (message.includes('invalid_photo')) {
    return fail('invalid_photo', 'That photo could not be recorded.');
  }
  if (message.includes('reference_exists')) {
    return fail('reference_exists', 'The reference photo is already recorded.');
  }
  if (message.includes('proctoring_limit')) {
    return fail('proctoring_limit', 'Too many proctoring records for this attempt.');
  }
  if (message.includes('invalid_retention')) {
    return fail('invalid_retention', 'Enter a retention of 1 to 3650 days.');
  }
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
  const standalone = input.scope === 'standalone';
  if (!quizId.ok) return fail('invalid_input', 'Choose a valid quiz.', { quizId: 'Not a valid quiz.' });
  if (!courseId.ok) return fail('invalid_input', 'Choose a valid course.', { courseId: 'Not a valid course.' });
  if (!quizId.value && !courseId.value && !standalone) {
    return fail('invalid_input', 'Choose a course for this quiz.', { courseId: 'A course is required.' });
  }
  if (standalone && courseId.value) {
    return fail('invalid_input', 'A stand-alone quiz has no course.', { courseId: 'Leave the course empty.' });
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
    courseId: standalone ? null : courseId.value,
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
    const saved = standalone
      ? await repository.saveStandaloneQuiz(accountId, payload)
      : await repository.saveQuiz(accountId, payload);
    return { ok: true, value: saved };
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

function parseRangeInstant(value: unknown): { ok: true; value: string | null } | { ok: false } {
  if (value === undefined || value === null || value === '') return { ok: true, value: null };
  if (typeof value !== 'string') return { ok: false };
  const time = Date.parse(value);
  if (!Number.isFinite(time)) return { ok: false };
  return { ok: true, value: new Date(time).toISOString() };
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

/** The export for one quiz, filtered to attempts started in [from, to) when given (SN-QZ-001 s7). */
export async function getQuizExportRange(
  accountId: string,
  quizId: string,
  from: unknown,
  to: unknown,
  repository: QuizRepository = postgresQuizRepository,
): Promise<QuizResult<QuizExportData>> {
  if (!isUuid(quizId)) return fail('not_found', 'That quiz was not found.');
  const fromParsed = parseRangeInstant(from);
  if (!fromParsed.ok) {
    return fail('invalid_input', 'Enter a valid start date for the export range.', {
      from: 'Enter a valid date.',
    });
  }
  const toParsed = parseRangeInstant(to);
  if (!toParsed.ok) {
    return fail('invalid_input', 'Enter a valid end date for the export range.', {
      to: 'Enter a valid date.',
    });
  }
  if (fromParsed.value && toParsed.value && Date.parse(toParsed.value) <= Date.parse(fromParsed.value)) {
    return fail('invalid_input', 'The export end date must be after the start date.', {
      to: 'Choose a later date.',
    });
  }
  try {
    const data = await repository.exportData(accountId, quizId, fromParsed.value, toParsed.value);
    if (!data) return fail('not_found', 'That quiz was not found.');
    return { ok: true, value: data };
  } catch (error) {
    return quizFailure(error);
  }
}

/** Deletes a quiz the caller authors when it has no attempts yet (SN-QZ-001 s4). */
export async function deleteQuiz(
  accountId: string,
  quizId: string,
  repository: QuizRepository = postgresQuizRepository,
): Promise<QuizResult<boolean>> {
  if (!isUuid(quizId)) return fail('not_found', 'That quiz was not found.');
  try {
    return { ok: true, value: await repository.deleteQuiz(accountId, quizId) };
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
  client: 'web' | 'mobile' = 'web',
): Promise<QuizResult<string>> {
  if (!isUuid(quizId)) return fail('not_found', 'That quiz was not found.');
  try {
    const id = client === 'mobile'
      ? await repository.startAttempt(accountId, quizId, 'mobile')
      : await repository.startAttempt(accountId, quizId);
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

// ---------------------------------------------------------------- Phase 2: stand-alone quiz links

const TOKEN = /^[a-z0-9]{20,64}$/;

function parseInstant(value: unknown): { ok: true; value: string | null } | { ok: false } {
  if (value === undefined || value === null || value === '') return { ok: true, value: null };
  if (typeof value !== 'string') return { ok: false };
  const time = Date.parse(value);
  if (!Number.isFinite(time)) return { ok: false };
  return { ok: true, value: new Date(time).toISOString() };
}

/** The instructor's quizzes (course and stand-alone) for the quiz list page. */
export async function listInstructorQuizzes(
  accountId: string,
  repository: QuizRepository = postgresQuizRepository,
): Promise<QuizResult<StandaloneQuizSummary[]>> {
  try {
    return { ok: true, value: await repository.listInstructorQuizzes(accountId) };
  } catch (error) {
    return quizFailure(error);
  }
}

export async function listQuizLinks(
  accountId: string,
  quizId: string,
  repository: QuizRepository = postgresQuizRepository,
): Promise<QuizResult<QuizLink[]>> {
  if (!isUuid(quizId)) return fail('not_found', 'That quiz was not found.');
  try {
    return { ok: true, value: await repository.listQuizLinks(accountId, quizId) };
  } catch (error) {
    return quizFailure(error);
  }
}

/** Creates or updates one stand-alone quiz link (SN-QZ-001 Phase 2 s5-s6). */
export async function saveQuizLink(
  accountId: string,
  quizId: string,
  input: Record<string, unknown>,
  repository: QuizRepository = postgresQuizRepository,
): Promise<QuizResult<{ id: string }>> {
  if (!isUuid(quizId)) return fail('not_found', 'That quiz was not found.');
  const linkId = optionalUuid(input.linkId);
  if (!linkId.ok) return fail('invalid_input', 'Choose a valid link.', { linkId: 'Not a valid link.' });

  const opensAt = parseInstant(input.opensAt);
  if (!opensAt.ok) {
    return fail('invalid_window', 'Enter a valid opening time.', { opensAt: 'Enter a valid date and time.' });
  }
  const closesAt = parseInstant(input.closesAt);
  if (!closesAt.ok) {
    return fail('invalid_window', 'Enter a valid closing time.', { closesAt: 'Enter a valid date and time.' });
  }
  if (opensAt.value && closesAt.value && Date.parse(closesAt.value) <= Date.parse(opensAt.value)) {
    return fail('invalid_window', 'The closing time must be after the opening time.', {
      closesAt: 'Choose a later closing time.',
    });
  }

  const maxAttempts = optionalInteger(input.maxAttempts, 1, 1000);
  if (!maxAttempts.ok) {
    return fail('invalid_attempt_limit', 'Enter an attempt limit of 1 or more, or leave it empty.', {
      maxAttempts: 'Enter a number of 1 or more.',
    });
  }

  let accessCode: string | null = null;
  if (input.accessCode !== undefined && input.accessCode !== null) {
    if (typeof input.accessCode !== 'string') {
      return fail('invalid_access_code', 'Enter an access code of 4 to 32 characters.', {
        accessCode: 'Use 4 to 32 characters.',
      });
    }
    accessCode = input.accessCode.trim();
    if (accessCode.length > 0 && (accessCode.length < 4 || accessCode.length > 32)) {
      return fail('invalid_access_code', 'Enter an access code of 4 to 32 characters.', {
        accessCode: 'Use 4 to 32 characters.',
      });
    }
  }

  const paymentRequired = input.paymentRequired === true;
  let priceMinor: number | null = null;
  let currency: string | null = null;
  if (paymentRequired) {
    const parsedPrice = integerInRange(input.priceMinor, 1, 500000000);
    if (parsedPrice === null) {
      return fail('invalid_price', 'Enter a price for the paid link.', { priceMinor: 'Enter a price.' });
    }
    priceMinor = parsedPrice;
    const rawCurrency = typeof input.currency === 'string' ? input.currency.trim().toUpperCase() : 'NGN';
    if (!/^[A-Z]{3}$/.test(rawCurrency)) {
      return fail('invalid_currency', 'Use a three-letter currency code.', { currency: 'Use three letters.' });
    }
    currency = rawCurrency;
  }

  const payload: SaveQuizLinkInput = {
    linkId: linkId.value,
    quizId,
    opensAt: opensAt.value,
    closesAt: closesAt.value,
    maxAttempts: maxAttempts.value,
    accessCode,
    paymentRequired,
    priceMinor,
    currency,
  };

  try {
    return { ok: true, value: await repository.saveQuizLink(accountId, payload) };
  } catch (error) {
    return quizFailure(error);
  }
}

export async function revokeQuizLink(
  accountId: string,
  linkId: string,
  repository: QuizRepository = postgresQuizRepository,
): Promise<QuizResult<boolean>> {
  if (!isUuid(linkId)) return fail('link_not_found', 'That quiz link was not found.');
  try {
    return { ok: true, value: await repository.revokeQuizLink(accountId, linkId) };
  } catch (error) {
    return quizFailure(error);
  }
}

/** The learner-facing read of one link token; null when the token is unknown or not open. */
export async function getQuizLinkForStudent(
  accountId: string,
  token: string,
  repository: QuizRepository = postgresQuizRepository,
): Promise<StudentQuizLink | null> {
  if (!TOKEN.test(token)) return null;
  return repository.quizLinkForStudent(accountId, token);
}

export async function verifyQuizCode(
  accountId: string,
  token: string,
  code: unknown,
  repository: QuizRepository = postgresQuizRepository,
): Promise<QuizResult<boolean>> {
  if (!TOKEN.test(token)) return fail('not_found', 'That quiz link was not found.');
  const trimmed = typeof code === 'string' ? code.trim() : '';
  if (trimmed.length < 1 || trimmed.length > 32) {
    return fail('invalid_access_code', 'Enter the access code.', { code: 'Enter the access code.' });
  }
  try {
    return { ok: true, value: await repository.verifyQuizCode(accountId, token, trimmed) };
  } catch (error) {
    return quizFailure(error);
  }
}

export async function startLinkAttempt(
  accountId: string,
  token: string,
  code: unknown,
  repository: QuizRepository = postgresQuizRepository,
  client: 'web' | 'mobile' = 'web',
): Promise<QuizResult<string>> {
  if (!TOKEN.test(token)) return fail('not_found', 'That quiz link was not found.');
  const trimmed = typeof code === 'string' ? code.trim() : '';
  try {
    const id = client === 'mobile'
      ? await repository.startLinkAttempt(accountId, token, trimmed === '' ? null : trimmed, 'mobile')
      : await repository.startLinkAttempt(accountId, token, trimmed === '' ? null : trimmed);
    if (!id) return fail('quiz_not_available', 'This quiz is not open yet.');
    return { ok: true, value: id };
  } catch (error) {
    return quizFailure(error);
  }
}

// ---------------------------------------------------------------- Phase 4: proctoring

const EVENT_TYPES: ProctoringEventType[] = [
  'no_face',
  'different_face',
  'multiple_faces',
  'looked_away',
  'app_background',
  'app_switch',
  'screen_minimized',
  'screenshot',
  'tab_switch',
  'window_blur',
  'fullscreen_exit',
];

function toCount(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

/** The proctoring state of the caller's own attempt, or null. */
export async function getAttemptProctoring(
  accountId: string,
  attemptId: string,
  repository: QuizRepository = postgresQuizRepository,
): Promise<ProctoringStatus | null> {
  if (!isUuid(attemptId)) return null;
  const status = await repository.attemptProctoring(accountId, attemptId);
  if (!status) return null;
  return {
    ...status,
    eventCount: toCount(status.eventCount),
    photoCount: toCount(status.photoCount),
    intervalSeconds: toCount(status.intervalSeconds) || 30,
    retentionDays: toCount(status.retentionDays) || 30,
  };
}

/** Records the learner's consent to proctoring before the quiz opens. */
export async function recordProctoringConsent(
  accountId: string,
  attemptId: string,
  repository: QuizRepository = postgresQuizRepository,
): Promise<QuizResult<string>> {
  if (!isUuid(attemptId)) return fail('attempt_not_found', 'That attempt was not found.');
  try {
    return { ok: true, value: await repository.recordConsent(accountId, attemptId) };
  } catch (error) {
    return quizFailure(error);
  }
}

/** Records one behaviour or face event (SN-QZ-001 Phase 4 s8). */
export async function recordProctorEvent(
  accountId: string,
  attemptId: string,
  input: Record<string, unknown>,
  repository: QuizRepository = postgresQuizRepository,
): Promise<QuizResult<{ eventId: string }>> {
  if (!isUuid(attemptId)) return fail('attempt_not_found', 'That attempt was not found.');
  const eventType = EVENT_TYPES.find((value) => value === input.eventType);
  if (!eventType) return fail('invalid_event_type', 'That proctoring event is not valid.');
  const rawDetail = input.detail ?? {};
  if (typeof rawDetail !== 'object' || rawDetail === null || Array.isArray(rawDetail)) {
    return fail('invalid_input', 'The event detail must be a JSON object.');
  }
  const detail = rawDetail as Record<string, unknown>;
  if (JSON.stringify(detail).length > 2000) return fail('invalid_input', 'The event detail is too large.');
  try {
    return { ok: true, value: { eventId: await repository.recordProctorEvent(accountId, attemptId, eventType, detail) } };
  } catch (error) {
    return quizFailure(error);
  }
}

/** Registers one face photo for the caller's attempt after the route uploaded its bytes. */
export async function registerFacePhoto(
  accountId: string,
  attemptId: string,
  input: Record<string, unknown>,
  repository: QuizRepository = postgresQuizRepository,
): Promise<QuizResult<FacePhotoResult>> {
  if (!isUuid(attemptId)) return fail('attempt_not_found', 'That attempt was not found.');
  const kind = input.kind === 'reference' || input.kind === 'capture' ? input.kind : null;
  if (!kind) return fail('invalid_photo', 'Choose a reference or capture photo.');
  const storagePath = typeof input.storagePath === 'string' ? input.storagePath.trim() : '';
  if (!storagePath) return fail('invalid_photo', 'That photo could not be recorded.');
  try {
    const result = await repository.registerFacePhoto(accountId, attemptId, kind, storagePath);
    return {
      ok: true,
      value: { ...result, capturedAt: String(result.capturedAt), deleteAfter: String(result.deleteAfter) },
    };
  } catch (error) {
    return quizFailure(error);
  }
}

/** The proctoring review for one quiz (author only). */
export async function getProctoringSummary(
  accountId: string,
  quizId: string,
  repository: QuizRepository = postgresQuizRepository,
): Promise<QuizResult<QuizProctoringSummary>> {
  if (!isUuid(quizId)) return fail('not_found', 'That quiz was not found.');
  try {
    return { ok: true, value: await repository.proctoringSummary(accountId, quizId) };
  } catch (error) {
    return quizFailure(error);
  }
}

/** The storage path of one proctoring photo for the route that signs it (author only). */
export async function getProctorPhotoPath(
  accountId: string,
  photoId: string,
  repository: QuizRepository = postgresQuizRepository,
): Promise<QuizResult<ProctorPhotoPath | null>> {
  if (!isUuid(photoId)) return { ok: true, value: null };
  try {
    return { ok: true, value: await repository.proctorPhoto(accountId, photoId) };
  } catch (error) {
    return quizFailure(error);
  }
}

/** Records a reviewer-observed face mismatch on an attempt (author only). */
export async function flagFaceMismatch(
  accountId: string,
  attemptId: string,
  repository: QuizRepository = postgresQuizRepository,
): Promise<QuizResult<{ eventId: string }>> {
  if (!isUuid(attemptId)) return fail('attempt_not_found', 'That attempt was not found.');
  try {
    return { ok: true, value: { eventId: await repository.flagFaceMismatch(accountId, attemptId) } };
  } catch (error) {
    return quizFailure(error);
  }
}

export async function getQuizRetention(
  accountId: string,
  repository: QuizRepository = postgresQuizRepository,
): Promise<QuizResult<QuizRetention>> {
  try {
    return { ok: true, value: await repository.getRetention(accountId) };
  } catch (error) {
    return quizFailure(error);
  }
}

export async function setQuizRetention(
  accountId: string,
  days: unknown,
  repository: QuizRepository = postgresQuizRepository,
): Promise<QuizResult<QuizRetention>> {
  const parsed = integerInRange(days, 1, 3650);
  if (parsed === null) {
    return fail('invalid_retention', 'Enter a retention of 1 to 3650 days.', {
      retentionDays: 'Enter a number from 1 to 3650.',
    });
  }
  try {
    return { ok: true, value: await repository.setRetention(accountId, parsed) };
  } catch (error) {
    return quizFailure(error);
  }
}
