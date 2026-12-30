import { ok, serverError } from '@/lib/http/response';
import {
  aiEnabled,
  communityEnabled,
  opportunitiesEnabled,
  studioEnabled,
} from '@/lib/settings';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/config (SN-MOB-001 §7). Public feature flags so the mobile app hides disabled
 * sections. A flag that fails to read returns false, the same safe value the web pages use.
 */
export async function GET(): Promise<Response> {
  try {
    const [ai, studio, community, opportunities] = await Promise.all([
      aiEnabled(),
      studioEnabled(),
      communityEnabled(),
      opportunitiesEnabled(),
    ]);
    return ok({ features: { ai, studio, community, opportunities } });
  } catch {
    return serverError();
  }
}
