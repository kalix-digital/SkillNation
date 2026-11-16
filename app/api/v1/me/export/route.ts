import { getActor } from '@/lib/auth/actor';
import { fail, rateLimited, serverError } from '@/lib/http/response';
import { exportAccountData } from '@/modules/account';

export const dynamic = 'force-dynamic';

/** GET /api/v1/me/export (SN-FS-SM-F13). One request per 24 hours, answered as a file download. */
export async function GET(request: Request): Promise<Response> {
  try {
    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');

    const outcome = await exportAccountData(actor.id, actor.email);
    if (!outcome.ok) return rateLimited(outcome.retryAfterSeconds);

    const filename = `skillnation-export-${outcome.data.exportedAt.slice(0, 10)}.json`;
    return new Response(JSON.stringify(outcome.data, null, 2), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
        // Personal data: never cached by a proxy or the browser (SN-SEC-API).
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return serverError();
  }
}
