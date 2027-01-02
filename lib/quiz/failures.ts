import { fail, type ApiErrorCode } from '@/lib/http/response';
import type { QuizFailureCode } from '@/modules/quiz';

/**
 * Maps quiz failures (SN-QZ-001 Phase 1) to the shared API error envelope (SN-API-001 s2.1).
 * Validation failures are 422; state conflicts (closed attempt, attempt limit, quiz not open,
 * empty quiz) are 409; entitlement and ownership refusals are 403; missing rows are 404.
 */
const VALIDATION: QuizFailureCode[] = [
  'invalid_input',
  'invalid_title',
  'invalid_pass_percent',
  'invalid_attempt_limit',
  'invalid_time_limit',
  'invalid_status',
  'invalid_prompt',
  'invalid_question_type',
  'invalid_points',
  'invalid_position',
  'invalid_options',
  'invalid_correct_answer',
  'invalid_explanation',
  'invalid_window',
  'invalid_price',
  'invalid_currency',
  'invalid_access_code',
  'invalid_event_type',
  'invalid_photo',
  'invalid_retention',
];

const CONFLICT: QuizFailureCode[] = [
  'quiz_not_available',
  'attempt_limit_reached',
  'attempt_closed',
  'quiz_empty',
  'quiz_not_open',
  'quiz_closed',
  'access_code_required',
  'payment_required',
  'proctoring_not_enabled',
  'consent_required',
  'reference_photo_required',
  'reference_exists',
  'proctoring_limit',
  'quiz_has_attempts',
  'quiz_has_orders',
];

export function quizFailureResponse(result: {
  code: QuizFailureCode;
  message: string;
  fields?: Record<string, string>;
}): Response {
  if (VALIDATION.includes(result.code)) {
    return fail(422, 'validation_failed', result.message, result.fields ?? {});
  }
  if (CONFLICT.includes(result.code)) {
    return fail(409, 'conflict', result.message, result.fields ?? {});
  }
  if (result.code === 'unauthenticated') {
    return fail(401, 'unauthenticated', result.message, result.fields ?? {});
  }
  if (result.code === 'forbidden') {
    return fail(403, 'forbidden', result.message, result.fields ?? {});
  }
  if (result.code === 'entitlement_required') {
    return fail(403, 'entitlement_required', result.message, result.fields ?? {});
  }
  if (result.code === 'invalid_access_code') {
    return fail(422, 'validation_failed', result.message, result.fields ?? {});
  }
  return fail(404, 'not_found', result.message, result.fields ?? {});
}

// Re-exported so route files can type the status code they use without importing two modules.
export type { ApiErrorCode };
