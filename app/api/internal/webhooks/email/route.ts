import { timingSafeEqual } from 'node:crypto';
import { recordProviderEvent } from '@/modules/notifications';
import type { ProviderEventKind } from '@/modules/notifications/adapters/postgres-notification-repository';

export const dynamic = 'force-dynamic';

/**
 * Email provider event intake (SN-MOD-015, SN-NFR-015, P7-6).
 *
 * Records hard bounces, complaints and delivery confirmations reported by the sending provider so
 * invalid addresses are suppressed after repeated hard bounces and no further sends are attempted.
 * Authenticated with `Authorization: Bearer $EMAIL_WEBHOOK_SECRET` (or the provider's svix
 * signature secret supplied as a bearer token in environments that cannot set custom headers). When
 * the secret is not configured the endpoint answers 503 so a misconfiguration is visible.
 */

function authorised(request: Request): boolean {
  const secret = process.env.EMAIL_WEBHOOK_SECRET;
  if (!secret) return false;
  const header = request.headers.get('authorization') ?? '';
  const provided = header.startsWith('Bearer ') ? header.slice(7) : '';
  const a = Buffer.from(provided);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function extractRecipients(data: Record<string, unknown>): string[] {
  const to = data.to;
  if (Array.isArray(to)) return to.filter((v): v is string => typeof v === 'string');
  if (typeof to === 'string') return [to];
  const email = data.email;
  if (typeof email === 'string') return [email];
  return [];
}

function classify(type: string, data: Record<string, unknown>): ProviderEventKind {
  const t = type.toLowerCase();
  if (t === 'email.complained' || t.endsWith('.complained') || t.includes('complaint')) return 'complaint';
  if (t === 'email.delivered' || t.endsWith('.delivered') || t === 'delivered') return 'delivered';
  if (t === 'email.bounced' || t.endsWith('.bounced') || t.includes('bounce')) {
    const bounce = (data.bounce ?? {}) as Record<string, unknown>;
    const bounceType = String(bounce.type ?? bounce.bounceType ?? data.bounce_type ?? '').toLowerCase();
    // Resend: Permanent hard bounces; Transient/Undetermined treated as soft.
    if (bounceType === 'permanent' || bounceType === 'hard' || bounceType === 'suppressed') return 'hard_bounce';
    if (bounceType === 'transient' || bounceType === 'soft' || bounceType === 'undetermined') return 'soft_bounce';
    // Fail safe for unknown bounce kinds: count as hard only when explicitly marked, else soft.
    return 'soft_bounce';
  }
  // Generic provider shapes.
  if (t === 'hard_bounce' || t === 'bounce' || t === 'bounced') return 'hard_bounce';
  if (t === 'soft_bounce') return 'soft_bounce';
  return 'other';
}

export async function POST(request: Request): Promise<Response> {
  if (!process.env.EMAIL_WEBHOOK_SECRET) {
    return Response.json({ error: 'webhook secret not configured' }, { status: 503 });
  }
  if (!authorised(request)) {
    return Response.json({ error: 'unauthorised' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'invalid_json' }, { status: 400 });
  }

  const payload = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const data = (payload.data && typeof payload.data === 'object' ? payload.data : payload) as Record<string, unknown>;
  const type = asString(payload.type) ?? asString(payload.event) ?? asString(data.type) ?? 'other';
  const providerMessageId =
    asString(data.email_id) ?? asString(data.message_id) ?? asString(data.provider_message_id) ?? asString(payload.email_id);
  const providerEventId =
    request.headers.get('svix-id') ??
    asString(payload.id) ??
    asString(payload.event_id) ??
    asString(data.id) ??
    null;
  const recipients = extractRecipients(data);
  const kind = classify(type, data);

  try {
    const result = await recordProviderEvent({
      providerEventId,
      providerMessageId,
      kind,
      recipientEmails: recipients,
      raw: body,
    });
    return Response.json({ ok: true, ...result, kind });
  } catch (error) {
    console.error(
      '[webhooks/email] failed to record provider event:',
      error instanceof Error ? error.message : 'unknown error',
    );
    return Response.json({ ok: false, error: 'record_failed' }, { status: 500 });
  }
}
