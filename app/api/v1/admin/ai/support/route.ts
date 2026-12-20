import { getActor } from '@/lib/auth/actor';
import { canReadAiSupport } from '@/lib/admin/guard';
import { fail, ok, serverError } from '@/lib/http/response';
import { getAiSupportDiagnostics } from '@/modules/ai';
import { aiFailure } from '../respond';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/admin/ai/support (P15-6 follow-up, SN-FS-AI-001 F20, SN-FS-AIC-001 F14, SN-TEST-279).
 *
 * Guarded, audited support diagnostics for a ticket: account balance, live lots, recent credit
 * entries and recent run status. Conversation content is omitted unless `includeContent=true`,
 * and that view writes its own audit row. Query: `accountId`, `ticket`, optional `includeContent`.
 */
export async function GET(request: Request): Promise<Response> {
  try {
    const actor = await getActor(request);
    if (!canReadAiSupport(actor)) {
      return fail(403, 'forbidden', 'Support Agent, Administrator or Super Administrator access only.');
    }
    const url = new URL(request.url);
    const result = await getAiSupportDiagnostics(actor.id, {
      accountId: url.searchParams.get('accountId') ?? '',
      ticket: url.searchParams.get('ticket') ?? '',
      includeContent: url.searchParams.get('includeContent') === 'true',
    });
    const failure = aiFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return ok(result.value, { nextCursor: null, hasMore: false });
  } catch {
    return serverError();
  }
}
