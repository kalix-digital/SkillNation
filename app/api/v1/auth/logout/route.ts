import { NextResponse } from 'next/server';
import { getActor } from '@/lib/auth/actor';
import { signOut } from '@/lib/auth/supabase';
import { clearSessionCookies } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

/** POST /api/v1/auth/logout (SN-API-005). Always clears the cookies, even if revocation fails. */
export async function POST(request: Request): Promise<Response> {
  try {
    const actor = await getActor(request);
    if (actor) await signOut(actor.accessToken);
  } catch {
    // Revocation failure must not keep the caller signed in locally.
  }
  // Both halves go: SN-ADR-026 makes the session a pair, and a live `sn_at` left behind is a
  // bearer credential PostgREST would still accept.
  return clearSessionCookies(new NextResponse(null, { status: 204 }));
}
