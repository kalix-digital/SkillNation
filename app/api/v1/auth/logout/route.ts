import { NextResponse } from 'next/server';
import { getActor } from '@/lib/auth/actor';
import { isMobileClient } from '@/lib/auth/mobile';
import { signOut } from '@/lib/auth/supabase';
import { clearSessionCookies } from '@/lib/auth/session';
import { ok } from '@/lib/http/response';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/auth/logout (SN-API-005, SN-MOB-001 §6). Revokes the session at the provider even
 * if revocation fails. A browser gets its cookies cleared (204); a mobile client gets a JSON
 * answer and clears its own stored tokens.
 */
export async function POST(request: Request): Promise<Response> {
  try {
    const actor = await getActor(request);
    if (actor) await signOut(actor.accessToken);
  } catch {
    // Revocation failure must not keep the caller signed in locally.
  }
  if (isMobileClient(request)) return ok({ signedOut: true });
  // Both halves go: SN-ADR-026 makes the session a pair, and a live `sn_at` left behind is a
  // bearer credential PostgREST would still accept.
  return clearSessionCookies(new NextResponse(null, { status: 204 }));
}
