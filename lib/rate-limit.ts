import { createHash } from 'node:crypto';
import { getPool } from '@/lib/db';
import { rateLimited } from '@/lib/http/response';

/**
 * Fixed-window rate limiting (SN-API-001 s5, SN-SEC-005).
 *
 * Counters live in Postgres because serverless instances share no memory. Subjects are hashed, so the
 * table never holds an email address or an IP (SN-SEC-003: addresses are hashed for this purpose).
 * A limiter outage fails open and is logged: refusing every sign-in because the counter table is
 * unreachable would turn an infrastructure fault into a total authentication outage.
 */

export type RateLimitRule = { limit: number; windowSeconds: number };

export type RateLimitResult = { allowed: true } | { allowed: false; retryAfterSeconds: number };

export function limitBucket(namespace: string, subject: string): string {
  return `${namespace}:${createHash('sha256').update(subject.trim().toLowerCase()).digest('hex')}`;
}

export function clientAddress(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  const first = forwarded?.split(',')[0]?.trim();
  if (first) return first;
  return request.headers.get('x-real-ip')?.trim() || 'unknown';
}

export async function consumeRateLimit(bucket: string, rule: RateLimitRule): Promise<RateLimitResult> {
  const now = Date.now();
  const windowMs = rule.windowSeconds * 1000;
  const windowStart = new Date(Math.floor(now / windowMs) * windowMs);

  try {
    // Drop windows older than a day so the counter table stays bounded (max live window is 1 hour).
    await getPool().query(
      `delete from ops.rate_limit_counters where window_start < now() - interval '24 hours'`,
    );

    const result = await getPool().query<{ hits: number }>(
      `insert into ops.rate_limit_counters (bucket, window_start, hits)
       values ($1, $2, 1)
       on conflict (bucket, window_start) do update
         set hits = ops.rate_limit_counters.hits + 1
       returning hits`,
      [bucket, windowStart.toISOString()],
    );

    const hits = result.rows[0]?.hits ?? 1;
    if (hits > rule.limit) {
      const retryAfterSeconds = Math.max(1, Math.ceil((windowStart.getTime() + windowMs - now) / 1000));
      return { allowed: false, retryAfterSeconds };
    }
    return { allowed: true };
  } catch (error) {
    console.error('[rate-limit] counter unavailable:', error instanceof Error ? error.message : 'unknown error');
    return { allowed: true };
  }
}

/**
 * Applies the same rule to every supplied subject and answers the first refusal.
 * Returns null when the request may proceed.
 */
export async function enforceRateLimit(
  subjects: { namespace: string; subject: string }[],
  rule: RateLimitRule,
): Promise<Response | null> {
  const results = await Promise.all(
    subjects.map(({ namespace, subject }) => consumeRateLimit(limitBucket(namespace, subject), rule)),
  );

  for (const result of results) {
    if (!result.allowed) return rateLimited(result.retryAfterSeconds);
  }
  return null;
}

/** SN-API-001 s5: registration, login and password reset — 5 per 15 minutes per IP and per account. */
export const AUTH_RULE: RateLimitRule = { limit: 5, windowSeconds: 15 * 60 };

/** SN-API-001 s5: verification resend — 3 per hour per account. */
export const RESEND_RULE: RateLimitRule = { limit: 3, windowSeconds: 60 * 60 };

/**
 * SN-API-001 s5: lesson payload — 240 per minute per user. The same rule covers the lesson page and
 * the two progress writes so the gated payload cannot be scraped faster than it is specified
 * (SN-SEC-001 s8 scraping resistance).
 */
export const LESSON_RULE: RateLimitRule = { limit: 240, windowSeconds: 60 };

/** SN-API-001 §5, SN-SEC-001 §8: signed download links are rate limited like scraping attempts. */
export const RESOURCE_RULE: RateLimitRule = { limit: 60, windowSeconds: 60 };

/** SN-API-001 §5: order creation, handoff and verification — 20 per minute per account. */
export const PAYMENTS_RULE: RateLimitRule = { limit: 20, windowSeconds: 60 };

/** SN-API-001 s5: course search — 120 per minute per IP. */
export const COURSE_SEARCH_RULE: RateLimitRule = { limit: 120, windowSeconds: 60 };

/** SN-API-001 §5, SN-RFL-001 §4.3: referral clicks — 60 per hour per IP. */
export const REFERRAL_CLICK_RULE: RateLimitRule = { limit: 60, windowSeconds: 60 * 60 };

/** SN-API-001 §5.1, SN-FS-LIB-001 §8: Library listing/search — 60 per minute per IP. */
export const LIBRARY_LIST_RULE: RateLimitRule = { limit: 60, windowSeconds: 60 };

/** SN-FS-LIB-001 §8: Library download/access — 15 per minute per IP per resource. */
export const LIBRARY_DOWNLOAD_RULE: RateLimitRule = { limit: 15, windowSeconds: 60 };

/** SN-FS-CH-001 §5.2, SN-API-001 §5: unified search — 30 per minute per IP. */
export const SEARCH_RULE: RateLimitRule = { limit: 30, windowSeconds: 60 };

/** SN-API-001 §5.2: public AI preset list and credit packages — 60 per minute per IP. */
export const AI_PUBLIC_RULE: RateLimitRule = { limit: 60, windowSeconds: 60 };

/** SN-API-001 §5.2: own AI reads — 120 per minute per account. */
export const AI_READ_RULE: RateLimitRule = { limit: 120, windowSeconds: 60 };

/** SN-API-001 §5.2 / SN-API-163: AI credit package purchase — 10 per hour per account. */
export const AI_PURCHASE_RULE: RateLimitRule = { limit: 10, windowSeconds: 60 * 60 };

/** SN-DSS-001 §10: Studio reads — 60 per minute per account. */
export const STUDIO_READ_RULE: RateLimitRule = { limit: 60, windowSeconds: 60 };

/** SN-DSS-001 §10: Studio document edits (create, rename, delete, save, restore) — 30 per minute. */
export const STUDIO_WRITE_RULE: RateLimitRule = { limit: 30, windowSeconds: 60 };

/** SN-DSS-001 §8: Studio uploads — 30 per hour per account. */
export const STUDIO_UPLOAD_RULE: RateLimitRule = { limit: 30, windowSeconds: 60 * 60 };

/** SN-DSS-001 §10, SN-FS-STU-001 F21: Studio Mode 1 generation — 10 per minute per account. */
export const STUDIO_GENERATE_RULE: RateLimitRule = { limit: 10, windowSeconds: 60 };

/** SN-FS-COM-001 §9: Community public reads — 120 per minute per IP. */
export const COMMUNITY_READ_RULE: RateLimitRule = { limit: 120, windowSeconds: 60 };

/** SN-FS-COM-001 §9: new post — 5 per 10 minutes per account (the UTC-day cap stays in the database). */
export const COMMUNITY_POST_RULE: RateLimitRule = { limit: 5, windowSeconds: 600 };

/** SN-FS-COM-001 §9: comment — 15 per 10 minutes per account. */
export const COMMUNITY_COMMENT_RULE: RateLimitRule = { limit: 15, windowSeconds: 600 };

/** SN-FS-COM-001 §9: reaction — 60 per 10 minutes per account. */
export const COMMUNITY_REACTION_RULE: RateLimitRule = { limit: 60, windowSeconds: 600 };

/** SN-FS-COM-001 §9: follow toggle — 60 per 10 minutes per account. */
export const COMMUNITY_FOLLOW_RULE: RateLimitRule = { limit: 60, windowSeconds: 600 };

/** SN-FS-COM-001 §9: report — 20 per UTC day per account. */
export const COMMUNITY_REPORT_RULE: RateLimitRule = { limit: 20, windowSeconds: 86400 };

/** SN-FS-COM-001 §9: guideline acceptance — 10 per hour per account. */
export const COMMUNITY_GUIDELINES_RULE: RateLimitRule = { limit: 10, windowSeconds: 3600 };

/** SN-API-001 §5: Community write routes in general — 30 per minute per account. */
export const COMMUNITY_WRITE_RULE: RateLimitRule = { limit: 30, windowSeconds: 60 };

/** SN-API-001 §5: Admin Community console actions — 60 per minute per account. */
export const COMMUNITY_ADMIN_RULE: RateLimitRule = { limit: 60, windowSeconds: 60 };

/** SN-API-001 §5.3, SN-FS-OPP-001 §8: Opportunities public reads — 120 per minute per IP. */
export const OPPORTUNITY_READ_RULE: RateLimitRule = { limit: 120, windowSeconds: 60 };

/** SN-FS-OPP-001 §8: report a listing — 20 per UTC day per account (also enforced in the database). */
export const OPPORTUNITY_REPORT_RULE: RateLimitRule = { limit: 20, windowSeconds: 86400 };

/** SN-FS-OPP-001 §5.5: apply-link click counter — 60 per minute per IP. */
export const OPPORTUNITY_CLICK_RULE: RateLimitRule = { limit: 60, windowSeconds: 60 };

/** SN-API-001 §5.3: staff opportunity writes — 120 per minute per staff account. */
export const OPPORTUNITY_ADMIN_RULE: RateLimitRule = { limit: 120, windowSeconds: 60 };
