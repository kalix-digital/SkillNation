import { NextResponse } from 'next/server';
import { fail, rateLimited, serverError } from '@/lib/http/response';
import { clientAddress, consumeRateLimit, limitBucket } from '@/lib/rate-limit';
import { sendSupportRequest } from '@/modules/support';

const RULE = { limit: 5, windowSeconds: 15 * 60 };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function referenceId(): string {
  return `SUP-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

/** Routes the accepted submission to the shared inbox; a provider failure is logged, not surfaced. */
async function notifySupport(reference: string, payload: { name: string; email: string; subject: string; message: string }) {
  const inbox = process.env.SUPPORT_EMAIL;
  if (!inbox) {
    console.info('[contact] submission received (no support inbox configured):', reference);
    return;
  }

  try {
    const result = await sendSupportRequest({ reference, ...payload }, { inbox });
    if (!result.ok) {
      console.error('[contact] failed to notify support inbox:', reference, result.reason);
    }
  } catch (error) {
    console.error(
      '[contact] failed to notify support inbox:',
      reference,
      error instanceof Error ? error.message : 'unknown error',
    );
  }
}

/** Public contact form (SN-MOD-001, SN-MOD-020). Rate-limited and spam-protected. */
export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, 'invalid_json', 'The request body is not valid JSON.');
  }

  const input = (body ?? {}) as Record<string, unknown>;
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
  const subject = typeof input.subject === 'string' ? input.subject.trim() : '';
  const message = typeof input.message === 'string' ? input.message.trim() : '';
  const website = typeof input.website === 'string' ? input.website : '';

  // Honeypot: bots often fill hidden fields. Treat as accepted to avoid signalling detection.
  if (website) {
    return NextResponse.json({ data: { reference: referenceId() } }, { status: 201 });
  }

  const fields: Record<string, string> = {};
  if (name.length < 2 || name.length > 80) fields.name = 'Enter your name (2–80 characters).';
  if (!EMAIL_RE.test(email) || email.length > 254) fields.email = 'Enter a valid email address.';
  if (subject.length < 3 || subject.length > 120) fields.subject = 'Enter a subject (3–120 characters).';
  if (message.length < 10 || message.length > 2000) fields.message = 'Enter a message (10–2000 characters).';
  if (Object.keys(fields).length > 0) {
    return fail(422, 'validation_failed', 'Please correct the highlighted fields.', fields);
  }

  try {
    const limited = await consumeRateLimit(limitBucket('contact:ip', clientAddress(request)), RULE);
    if (!limited.allowed) return rateLimited(limited.retryAfterSeconds);

    const reference = referenceId();
    await notifySupport(reference, { name, email, subject, message });
    console.info('[contact] accepted', { reference, subject });
    return NextResponse.json({ data: { reference } }, { status: 201 });
  } catch {
    return serverError();
  }
}
