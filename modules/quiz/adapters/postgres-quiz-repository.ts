import type { PoolClient } from 'pg';
import { readAs } from '@/lib/db';
import type {
  CourseQuizSummary,
  FacePhotoResult,
  ProctorPhotoPath,
  ProctoringStatus,
  QuizProctoringSummary,
  QuizRetention,
  QuizAttempt,
  QuizAttemptSummary,
  QuizAuthoring,
  QuizExportData,
  QuizLink,
  QuizResultRow,
  SaveQuestionInput,
  SaveQuizInput,
  SaveQuizLinkInput,
  StandaloneQuizSummary,
  StudentQuiz,
  StudentQuizLink,
} from '../domain/quiz';
import type { QuizRepository } from '../ports/quiz-repository';

/**
 * The quiz functions (SN-QZ-001 Phase 1 and Phase 2) are security-definer in the `assessment`
 * schema. Database refusals arrive as an error message starting with the code (`forbidden`,
 * `payment_required`, `quiz_closed`, …); the application layer maps them to a usable result.
 */
function toLink(row: QuizLink): QuizLink {
  return {
    ...row,
    maxAttempts: row.maxAttempts === null ? null : Number(row.maxAttempts),
    priceMinor: row.priceMinor === null ? null : Number(row.priceMinor),
    attemptCount: Number(row.attemptCount),
  };
}

function toStudentLink(row: StudentQuizLink): StudentQuizLink {
  return {
    ...row,
    passPercent: Number(row.passPercent),
    questionCount: Number(row.questionCount),
    timeLimitMinutes: row.timeLimitMinutes === null ? null : Number(row.timeLimitMinutes),
    attemptLimit: row.attemptLimit === null ? null : Number(row.attemptLimit),
    maxAttempts: row.maxAttempts === null ? null : Number(row.maxAttempts),
    priceMinor: row.priceMinor === null ? null : Number(row.priceMinor),
    attemptsUsed: Number(row.attemptsUsed),
    bestPercent: row.bestPercent === null ? null : Number(row.bestPercent),
  };
}

export const postgresQuizRepository: QuizRepository = {
  async courseQuizForAuthoring(accountId, courseId) {
    return readAs(
      'authenticated',
      async (client: PoolClient) => {
        const result = await client.query<{ data: (CourseQuizSummary & { quizId: string }) | null }>(
          'select assessment.instructor_course_quiz($1) as data',
          [courseId],
        );
        const data = result.rows[0]?.data ?? null;
        return data;
      },
      accountId,
    );
  },

  async getQuizAuthoring(accountId, quizId) {
    return readAs(
      'authenticated',
      async (client: PoolClient) => {
        const result = await client.query<{ data: QuizAuthoring | null }>(
          'select assessment.instructor_get_quiz($1) as data',
          [quizId],
        );
        const data = result.rows[0]?.data ?? null;
        if (!data) return null;
        return {
          ...data,
          passPercent: Number(data.passPercent),
          attemptLimit: data.attemptLimit === null ? null : Number(data.attemptLimit),
          timeLimitMinutes: data.timeLimitMinutes === null ? null : Number(data.timeLimitMinutes),
          questions: (data.questions ?? []).map((question) => ({
            ...question,
            points: Number(question.points),
            position: Number(question.position),
            options: Array.isArray(question.options) ? question.options : [],
            correctOptionIds: Array.isArray(question.correctOptionIds) ? question.correctOptionIds : [],
          })),
        };
      },
      accountId,
    );
  },

  async saveQuiz(accountId, input: SaveQuizInput) {
    return readAs(
      'authenticated',
      async (client: PoolClient) => {
        const result = await client.query<{ id: string }>(
          `select assessment.save_quiz($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) as id`,
          [
            input.quizId,
            input.courseId,
            input.title,
            input.passPercent,
            input.attemptLimit,
            input.timeLimitMinutes,
            input.randomizeQuestions,
            input.randomizeOptions,
            input.proctoringEnabled,
            input.status,
          ],
        );
        return { id: result.rows[0]?.id ?? '' };
      },
      accountId,
    );
  },

  async saveStandaloneQuiz(accountId, input: SaveQuizInput) {
    return readAs(
      'authenticated',
      async (client: PoolClient) => {
        const result = await client.query<{ id: string }>(
          `select assessment.save_standalone_quiz($1, $2, $3, $4, $5, $6, $7, $8, $9) as id`,
          [
            input.quizId,
            input.title,
            input.passPercent,
            input.attemptLimit,
            input.timeLimitMinutes,
            input.randomizeQuestions,
            input.randomizeOptions,
            input.proctoringEnabled,
            input.status,
          ],
        );
        return { id: result.rows[0]?.id ?? '' };
      },
      accountId,
    );
  },

  async listInstructorQuizzes(accountId) {
    return readAs(
      'authenticated',
      async (client: PoolClient) => {
        const result = await client.query<{ data: StandaloneQuizSummary[] }>(
          'select assessment.instructor_list_quizzes() as data',
        );
        return (result.rows[0]?.data ?? []).map((row) => ({
          ...row,
          questionCount: Number(row.questionCount),
          attemptCount: Number(row.attemptCount),
          linkCount: Number(row.linkCount),
        }));
      },
      accountId,
    );
  },

  async saveQuestion(accountId, input: SaveQuestionInput) {
    return readAs(
      'authenticated',
      async (client: PoolClient) => {
        const result = await client.query<{ id: string }>(
          `select assessment.save_question($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7, $8, $9) as id`,
          [
            input.questionId,
            input.quizId,
            input.prompt,
            input.type,
            JSON.stringify(input.options),
            JSON.stringify(input.correctOptionIds),
            input.points,
            input.position,
            input.explanation,
          ],
        );
        return { id: result.rows[0]?.id ?? '' };
      },
      accountId,
    );
  },

  async deleteQuestion(accountId, questionId) {
    return readAs(
      'authenticated',
      async (client: PoolClient) => {
        const result = await client.query<{ ok: boolean }>(
          'select assessment.delete_question($1) as ok',
          [questionId],
        );
        return Boolean(result.rows[0]?.ok);
      },
      accountId,
    );
  },

  async listAttempts(accountId, quizId) {
    return readAs(
      'authenticated',
      async (client: PoolClient) => {
        const result = await client.query<{ data: QuizAttemptSummary[] }>(
          'select assessment.instructor_list_attempts($1) as data',
          [quizId],
        );
        return result.rows[0]?.data ?? [];
      },
      accountId,
    );
  },

  async exportData(accountId, quizId, from = null, to = null) {
    return readAs(
      'authenticated',
      async (client: PoolClient) => {
        const result = await client.query<{ data: QuizExportData | null }>(
          'select assessment.instructor_export_data($1, $2::timestamptz, $3::timestamptz) as data',
          [quizId, from, to],
        );
        return result.rows[0]?.data ?? null;
      },
      accountId,
    );
  },

  async deleteQuiz(accountId, quizId) {
    return readAs(
      'authenticated',
      async (client: PoolClient) => {
        const result = await client.query<{ ok: boolean }>(
          'select assessment.delete_quiz($1) as ok',
          [quizId],
        );
        return Boolean(result.rows[0]?.ok);
      },
      accountId,
    );
  },

  async listQuizLinks(accountId, quizId) {
    return readAs(
      'authenticated',
      async (client: PoolClient) => {
        const result = await client.query<{ data: QuizLink[] }>(
          'select assessment.instructor_list_quiz_links($1) as data',
          [quizId],
        );
        return (result.rows[0]?.data ?? []).map(toLink);
      },
      accountId,
    );
  },

  async saveQuizLink(accountId, input: SaveQuizLinkInput) {
    return readAs(
      'authenticated',
      async (client: PoolClient) => {
        const result = await client.query<{ id: string }>(
          'select assessment.save_quiz_link($1, $2, $3, $4, $5, $6, $7, $8, $9) as id',
          [
            input.linkId,
            input.quizId,
            input.opensAt,
            input.closesAt,
            input.maxAttempts,
            input.accessCode,
            input.paymentRequired,
            input.priceMinor,
            input.currency,
          ],
        );
        return { id: result.rows[0]?.id ?? '' };
      },
      accountId,
    );
  },

  async revokeQuizLink(accountId, linkId) {
    return readAs(
      'authenticated',
      async (client: PoolClient) => {
        const result = await client.query<{ ok: boolean }>(
          'select assessment.revoke_quiz_link($1) as ok',
          [linkId],
        );
        return Boolean(result.rows[0]?.ok);
      },
      accountId,
    );
  },

  async courseQuizForStudent(accountId, courseId) {
    return readAs(
      'authenticated',
      async (client: PoolClient) => {
        const result = await client.query<{ data: StudentQuiz | null }>(
          'select assessment.student_course_quiz($1) as data',
          [courseId],
        );
        return result.rows[0]?.data ?? null;
      },
      accountId,
    );
  },

  async quizLinkForStudent(accountId, token) {
    return readAs(
      'authenticated',
      async (client: PoolClient) => {
        const result = await client.query<{ data: StudentQuizLink | null }>(
          'select assessment.quiz_link_for_student($1) as data',
          [token],
        );
        const data = result.rows[0]?.data ?? null;
        return data ? toStudentLink(data) : null;
      },
      accountId,
    );
  },

  async verifyQuizCode(accountId, token, code) {
    return readAs(
      'authenticated',
      async (client: PoolClient) => {
        const result = await client.query<{ ok: boolean }>(
          'select assessment.student_verify_quiz_code($1, $2) as ok',
          [token, code],
        );
        return Boolean(result.rows[0]?.ok);
      },
      accountId,
    );
  },

  async startAttempt(accountId, quizId, client = 'web') {
    return readAs(
      'authenticated',
      async (clientDb: PoolClient) => {
        const result = await clientDb.query<{ id: string }>(
          'select assessment.student_start_attempt($1, $2) as id',
          [quizId, client],
        );
        return result.rows[0]?.id ?? '';
      },
      accountId,
    );
  },

  async startLinkAttempt(accountId, token, code, client = 'web') {
    return readAs(
      'authenticated',
      async (clientDb: PoolClient) => {
        const result = await clientDb.query<{ id: string }>(
          'select assessment.student_start_link_attempt($1, $2, $3) as id',
          [token, code, client],
        );
        return result.rows[0]?.id ?? '';
      },
      accountId,
    );
  },

  async getAttempt(accountId, attemptId) {
    return readAs(
      'authenticated',
      async (client: PoolClient) => {
        const result = await client.query<{ data: QuizAttempt | null }>(
          'select assessment.student_get_attempt($1) as data',
          [attemptId],
        );
        return result.rows[0]?.data ?? null;
      },
      accountId,
    );
  },

  async saveAnswer(accountId, attemptId, questionId, answer) {
    return readAs(
      'authenticated',
      async (client: PoolClient) => {
        const result = await client.query<{ ok: boolean }>(
          'select assessment.student_save_answer($1, $2, $3::jsonb) as ok',
          [attemptId, questionId, JSON.stringify(answer ?? null)],
        );
        return Boolean(result.rows[0]?.ok);
      },
      accountId,
    );
  },

  async submitAttempt(accountId, attemptId) {
    return readAs(
      'authenticated',
      async (client: PoolClient) => {
        const result = await client.query<{ data: QuizAttempt }>(
          'select assessment.student_submit_attempt($1) as data',
          [attemptId],
        );
        return result.rows[0]?.data as QuizAttempt;
      },
      accountId,
    );
  },

  async listMyResults(accountId) {
    return readAs(
      'authenticated',
      async (client: PoolClient) => {
        const result = await client.query<{ data: QuizResultRow[] }>(
          'select assessment.student_list_my_attempts() as data',
        );
        return result.rows[0]?.data ?? [];
      },
      accountId,
    );
  },

  async attemptProctoring(accountId, attemptId) {
    return readAs(
      'authenticated',
      async (client: PoolClient) => {
        const result = await client.query<{ data: ProctoringStatus | null }>(
          'select assessment.student_attempt_proctoring($1) as data',
          [attemptId],
        );
        return result.rows[0]?.data ?? null;
      },
      accountId,
    );
  },

  async recordConsent(accountId, attemptId) {
    return readAs(
      'authenticated',
      async (client: PoolClient) => {
        const result = await client.query<{ at: string }>(
          'select assessment.student_record_proctoring_consent($1) as at',
          [attemptId],
        );
        return result.rows[0]?.at ?? '';
      },
      accountId,
    );
  },

  async recordProctorEvent(accountId, attemptId, eventType, detail) {
    return readAs(
      'authenticated',
      async (client: PoolClient) => {
        const result = await client.query<{ id: string }>(
          'select assessment.student_record_proctor_event($1, $2, $3::jsonb) as id',
          [attemptId, eventType, JSON.stringify(detail)],
        );
        return result.rows[0]?.id ?? '';
      },
      accountId,
    );
  },

  async registerFacePhoto(accountId, attemptId, kind, storagePath) {
    return readAs(
      'authenticated',
      async (client: PoolClient) => {
        const result = await client.query<{ data: FacePhotoResult }>(
          'select assessment.student_register_face_photo($1, $2, $3) as data',
          [attemptId, kind, storagePath],
        );
        return result.rows[0]?.data as FacePhotoResult;
      },
      accountId,
    );
  },

  async proctoringSummary(accountId, quizId) {
    return readAs(
      'authenticated',
      async (client: PoolClient) => {
        const result = await client.query<{ data: QuizProctoringSummary }>(
          'select assessment.instructor_proctoring_summary($1) as data',
          [quizId],
        );
        return result.rows[0]?.data as QuizProctoringSummary;
      },
      accountId,
    );
  },

  async proctorPhoto(accountId, photoId) {
    return readAs(
      'authenticated',
      async (client: PoolClient) => {
        const result = await client.query<{ data: ProctorPhotoPath | null }>(
          'select assessment.instructor_proctor_photo($1) as data',
          [photoId],
        );
        return result.rows[0]?.data ?? null;
      },
      accountId,
    );
  },

  async flagFaceMismatch(accountId, attemptId) {
    return readAs(
      'authenticated',
      async (client: PoolClient) => {
        const result = await client.query<{ id: string }>(
          'select assessment.instructor_flag_face_mismatch($1) as id',
          [attemptId],
        );
        return result.rows[0]?.id ?? '';
      },
      accountId,
    );
  },

  async getRetention(accountId) {
    return readAs(
      'authenticated',
      async (client: PoolClient) => {
        const result = await client.query<{ data: QuizRetention }>(
          'select assessment.admin_get_quiz_retention() as data',
        );
        return result.rows[0]?.data as QuizRetention;
      },
      accountId,
    );
  },

  async setRetention(accountId, days) {
    return readAs(
      'authenticated',
      async (client: PoolClient) => {
        const result = await client.query<{ data: QuizRetention }>(
          'select assessment.admin_set_quiz_retention($1) as data',
          [days],
        );
        return result.rows[0]?.data as QuizRetention;
      },
      accountId,
    );
  },
};
