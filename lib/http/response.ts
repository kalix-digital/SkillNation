import { randomUUID } from 'node:crypto';

/** Response envelopes defined in SN-API-001 s1 and s2.1. */

export type PageInfo = { nextCursor: string | null; hasMore: boolean };

export type ApiErrorCode =
  | 'invalid_json'
  | 'validation_failed'
  | 'not_found'
  | 'conflict'
  | 'rate_limited'
  | 'forbidden'
  | 'unauthenticated'
  | 'internal_error';

export function ok<T>(data: T, page?: PageInfo, init?: ResponseInit): Response {
  const body = page ? { data, page } : { data };
  return Response.json(body, { status: 200, ...init });
}

export function fail(
  status: number,
  code: ApiErrorCode,
  message: string,
  fields: Record<string, string> = {},
): Response {
  return Response.json(
    { error: { code, message, fields, correlationId: randomUUID() } },
    { status },
  );
}

export function serverError(): Response {
  // Never leak internals (SN-SEC-API-06).
  return fail(500, 'internal_error', 'Something went wrong. Please try again.');
}
