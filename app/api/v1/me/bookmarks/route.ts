import { NextResponse } from 'next/server';
import { getActor } from '@/lib/auth/actor';
import { hasBookmark, listMyBookmarks, toggleMyBookmark } from '@/modules/bookmarks';

/**
 * Learner bookmarks (P8-48).
 *
 * GET  ?kind=&targetId=  → { bookmarked } for one target (used by the static blog post page)
 * GET                    → { items } the caller's saved items
 * POST { kind, targetId } → toggles the bookmark → { ok, bookmarked }
 *
 * Every call needs a signed-in learner; the repository runs under the caller's own RLS role.
 */
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const actor = await getActor(request);
  if (!actor) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });

  const url = new URL(request.url);
  const kind = url.searchParams.get('kind');
  const targetId = url.searchParams.get('targetId');
  if (kind && targetId) {
    return NextResponse.json({ bookmarked: await hasBookmark(actor.id, kind, targetId) });
  }

  const items = await listMyBookmarks(actor.id);
  return NextResponse.json({ items });
}

export async function POST(request: Request) {
  const actor = await getActor(request);
  if (!actor) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 });
  }

  const { kind, targetId } = (payload ?? {}) as { kind?: unknown; targetId?: unknown };
  const result = await toggleMyBookmark(actor.id, kind, targetId);
  if (!result.ok) {
    return NextResponse.json(result, { status: result.code === 'not_found' ? 404 : 400 });
  }
  return NextResponse.json(result);
}
