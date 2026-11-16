import { headers } from 'next/headers';
import { getActor, type Actor } from './actor';

/**
 * Server components cannot receive the incoming Request, so the header set is rebuilt for the
 * shared resolver. Keeping one code path means cookie parsing and token refresh stay identical
 * between pages and API routes.
 */
export async function getPageActor(): Promise<Actor | null> {
  const incoming = await headers();
  return getActor(new Request('http://internal.local/', { headers: new Headers(incoming) }));
}
