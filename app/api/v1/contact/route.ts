import { NextResponse } from 'next/server';
import { fail, rateLimited, serverError } from '@/lib/http/response';
import { clientAddress, consumeRateLimit, limitBucket } from '@/lib/rate-limit';

const RULE = { limit: 5, windowSeconds: 15 * 60 };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function referenceId(): string {
  return `SUP-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

async function notifySupport(reference: string, payload: { name: string; email: string; subject: string; message: string }) {
  const apiKey = process.env.RESEND_API_KEY;
  const to = process.env.SUPPORT_EMAIL;
  const from = process.env.EMAIL_FROM || 'SkillNation <noreply@skillnation.ng>';
  if (!apiKey || !to) {
    console.info('[contact] submission received (no support inbox configured):', reference);
    return;
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from,
        to: [to],
        subject: `[${reference}] ${payload.subject}`,
        reply_to: payload.email,
        text: `Reference: ${reference}\nName: ${payload.name}\nEmail: ${payload.email}\nSubject: ${payload.subject}\n\n${payload.message}`,
      }),
    });
    if (!res.ok) {
      console.error('[contact] failed to notify support inbox:', reference, res.status);
    }
  } catch (error) {
    console.error('[contact] failed to notify support inbox:', reference, error instanceof Error ? error.message : 'unknown error');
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
