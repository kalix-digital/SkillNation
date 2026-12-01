import { describe, expect, it } from 'vitest';
import { fail, failFor, ok, rateLimited, serverError } from '@/lib/http/response';

describe('response envelopes (SN-API-001 s1, s2.1)', () => {
  it('wraps data without a page', async () => {
    const response = ok({ id: 'course-1' });
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ data: { id: 'course-1' } });
  });

  it('wraps data with page info when paging', async () => {
    const response = ok([1], { nextCursor: 'abc', hasMore: true });
    await expect(response.json()).resolves.toEqual({
      data: [1],
      page: { nextCursor: 'abc', hasMore: true },
    });
  });

  it('carries status, code, message, empty fields and a correlation id on failure', async () => {
    const response = fail(422, 'validation_failed', 'Correct the request.', { title: 'Too short.' });
    expect(response.status).toBe(422);
    const body = (await response.json()) as {
      error: { code: string; message: string; fields: Record<string, string>; correlationId: string };
    };
    expect(body.error.code).toBe('validation_failed');
    expect(body.error.message).toBe('Correct the request.');
    expect(body.error.fields).toEqual({ title: 'Too short.' });
    expect(body.error.correlationId).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('never discloses internals on a server error (SN-SEC-009)', async () => {
    const response = serverError();
    expect(response.status).toBe(500);
    const body = (await response.json()) as { error: { code: string; message: string } };
    expect(body.error.code).toBe('internal_error');
    expect(body.error.message).not.toMatch(/postgres|stack|at\s/i);
  });

  it('answers 429 with Retry-After, rounded up to whole seconds', async () => {
    const response = rateLimited(12.2);
    expect(response.status).toBe(429);
    expect(response.headers.get('Retry-After')).toBe('13');
    const body = (await response.json()) as { error: { code: string; message: string } };
    expect(body.error.code).toBe('rate_limited');
    expect(body.error.message).toContain('minute');
  });

  it('never emits a Retry-After below one second', async () => {
    expect(rateLimited(0).headers.get('Retry-After')).toBe('1');
    expect(rateLimited(-5).headers.get('Retry-After')).toBe('1');
  });

  it('describes long waits in hours', async () => {
    const body = (await rateLimited(7200).json()) as { error: { message: string } };
    expect(body.error.message).toContain('hour');
  });
});

describe('failFor mapping (SN-API-001 s2.1)', () => {
  it('maps not_found to 404', () => {
    expect(failFor({ code: 'not_found', message: 'Gone.' }).status).toBe(404);
  });

  it('maps conflict and not_editable to 409', () => {
    expect(failFor({ code: 'conflict' }).status).toBe(409);
    expect(failFor({ code: 'not_editable' }).status).toBe(409);
  });

  it('maps anything else to 422 with a default message', async () => {
    const response = failFor({ code: 'validation_failed' });
    expect(response.status).toBe(422);
    const body = (await response.json()) as { error: { message: string } };
    expect(body.error.message).toBe('Please correct the request.');
  });

  it('maps invalid_state to 409, forbidden to 403 and unauthenticated to 401', async () => {
    expect(failFor({ code: 'invalid_state', message: 'Not from here.' }).status).toBe(409);
    expect(failFor({ code: 'forbidden' }).status).toBe(403);
    expect(failFor({ code: 'unauthenticated' }).status).toBe(401);
    const body = (await failFor({ code: 'invalid_state', message: 'Not from here.' }).json()) as {
      error: { code: string };
    };
    expect(body.error.code).toBe('invalid_state');
  });

  it('turns a refused field into the fields map', async () => {
    const body = (await failFor({
      code: 'validation_failed',
      message: 'Title must be 1–120 characters.',
      field: 'title',
    }).json()) as { error: { fields: Record<string, string> } };
    expect(body.error.fields).toEqual({ title: 'Title must be 1–120 characters.' });
  });
});
