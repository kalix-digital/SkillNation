import { NextResponse } from 'next/server';
import { getActor } from '@/lib/auth/actor';
import { clearSessionCookie } from '@/lib/auth/session';
import { signOut } from '@/lib/auth/supabase';
import { getPool } from '@/lib/db';
import { fail, serverError } from '@/lib/http/response';

/**
 * POST /api/v1/me/deactivate (SN-FS-SM-F12).
 *
 * A learner requests deactivation of their own account: status becomes deactivated, active enrolments
 * are cancelled, the session is revoked, and records are retained (SN-BR-105, SN-BR-106).
 */
export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, 'invalid_json', 'The request body is not valid JSON.');
  }

  const confirm = (body as { confirm?: unknown } | null)?.confirm;
  if (confirm !== true) {
    return fail(422, 'validation_failed', 'Confirm that you want to deactivate your account.', {
      confirm: 'Tick the box to confirm deactivation.',
    });
  }

  try {
    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');

    const pool = getPool();
    const client = await pool.connect();
    try {
      await client.query('begin');

      const account = await client.query<{ status: string }>(
        'select status::text as status from identity.accounts where id = $1 for update',
        [actor.id],
      );
      const beforeStatus = account.rows[0]?.status ?? null;

      if (beforeStatus && beforeStatus !== 'deactivated') {
        await client.query(
          `update identity.accounts
           set status = 'deactivated'::identity.account_status
           where id = $1`,
          [actor.id],
        );
        await client.query(
          `update enrolment.enrolments
           set status = 'cancelled'::enrolment.enrolment_status
           where account_id = $1 and status = 'active'`,
          [actor.id],
        );
        await client.query(
          `insert into admin.audit_log (actor_account_id, action, target_type, target_id, before, after)
           values ($1, 'account.deactivated', 'account', $1, $2::jsonb, $3::jsonb)`,
          [actor.id, JSON.stringify({ status: beforeStatus }), JSON.stringify({ status: 'deactivated', source: 'self' })],
        );
      }

      await client.query('commit');
    } catch (error) {
      await client.query('rollback');
      throw error;
    } finally {
      client.release();
    }

    await signOut(actor.accessToken).catch(() => {
      // Revocation is best effort: the cookie is cleared below and the deactivated status blocks reuse.
    });

    const response = NextResponse.json({ data: { deactivated: true } });
    clearSessionCookie(response);
    return response;
  } catch {
    return serverError();
  }
}
