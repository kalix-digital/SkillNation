import {
  refreshResolvedSession,
  resolveSession,
  type ResolvedSession,
} from '@/lib/auth/resolve-session';
import type { LessonPayload } from '../domain/lesson';
import { toLessonPayload, type LessonRow } from './lesson-payload';

/**
 * Lesson read over Supabase PostgREST (SN-QG-001 s3.4a cont., prototype).
 *
 * The pg path acquires a pooled connection four times per request and the serverless pool admits
 * one connection per instance, so a burst queues behind it. This path answers the whole request in
 * one stateless HTTP call to `public.lesson_read`, which applies the same gate, the same
 * per-account rate limit and the same payload query. PostgREST keeps its own warm connections, so
 * nothing is pooled per instance.
 *
 * Off by default: only `LESSON_READ_PATH=postgrest` selects it, so the deployed behaviour is
 * unchanged unless an operator opts in.
 */

export type StatelessLesson =
  | { status: 200; entitled: boolean; payload: LessonPayload }
  | { status: 401; code: 'unauthenticated' }
  | {
      status: 403;
      code: 'email_verification_required' | 'entitlement_required' | 'preview_not_available';
    }
  | { status: 404; code: 'lesson_not_found' }
  | { status: 429; code: 'rate_limited'; retryAfter: number };

/**
 * What the route must write back to the browser (SN-ADR-026 s3, s4): both cookies after a refresh,
 * or `sn_at` alone when a cached token was rejected and could not be replaced.
 */
export type SessionWrite =
  | { action: 'refresh'; value: ResolvedSession }
  | { action: 'clear-access' };

export type StatelessLessonRead = {
  result: StatelessLesson;
  /** `null` when nothing changed: a cached token that the function accepted. */
  session: SessionWrite | null;
};

export function statelessReadEnabled(): boolean {
  return process.env.LESSON_READ_PATH === 'postgrest';
}

function config(): { url: string; anonKey: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error('Supabase REST is not configured');
  }
  return { url: url.replace(/\/$/, ''), anonKey };
}

type RpcBody = {
  status?: number;
  code?: string;
  retryAfter?: number;
  entitled?: boolean;
  row?: LessonRow;
  navigation?: { previousLessonId?: string | null; nextLessonId?: string | null };
  progress?: { completed?: boolean; positionSeconds?: number };
};

const ATTEMPTS = 3;
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * PostgREST answers 503 when its own pool is saturated. That is the same transient condition the
 * pg path retries, so it is retried here with jitter; a 4xx is a decision and is returned as-is.
 */
async function callRpc(
  accessToken: string,
  courseId: string,
  lessonId: string,
): Promise<RpcBody> {
  const { url, anonKey } = config();

  for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
    const last = attempt === ATTEMPTS - 1;
    try {
      const response = await fetch(`${url}/rest/v1/rpc/lesson_read`, {
        method: 'POST',
        headers: {
          apikey: anonKey,
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ p_course: courseId, p_lesson: lessonId }),
        cache: 'no-store',
        signal: AbortSignal.timeout(8_000),
      });

      if (response.status >= 500) {
        if (last) throw new Error(`PostgREST answered ${response.status}`);
      } else {
        return (await response.json().catch(() => ({}))) as RpcBody;
      }
    } catch (error) {
      if (last) throw error;
    }

    const ceiling = Math.min(800, 100 * 2 ** attempt);
    await sleep(ceiling / 2 + Math.random() * (ceiling / 2));
  }

  // Unreachable: the loop returns or throws on its final iteration.
  throw new Error('lesson read failed after retries');
}

function toStatelessLesson(body: RpcBody): StatelessLesson {
  if (body.status === 200 && body.row) {
    return {
      status: 200,
      entitled: body.entitled === true,
      payload: toLessonPayload(
        body.row,
        {
          // Reading order is resolved in the function, next to the rows it is derived from.
          previousLessonId: body.navigation?.previousLessonId ?? null,
          nextLessonId: body.navigation?.nextLessonId ?? null,
        },
        {
          completed: body.progress?.completed === true,
          positionSeconds: body.progress?.positionSeconds ?? 0,
        },
      ),
    };
  }

  if (body.status === 429) {
    return {
      status: 429,
      code: 'rate_limited',
      retryAfter: Math.max(1, Math.floor(body.retryAfter ?? 1)),
    };
  }

  if (body.status === 403) {
    const code = body.code;
    if (code === 'email_verification_required' || code === 'preview_not_available') {
      return { status: 403, code };
    }
    return { status: 403, code: 'entitlement_required' };
  }

  if (body.status === 401) return { status: 401, code: 'unauthenticated' };

  return { status: 404, code: 'lesson_not_found' };
}

export async function readLessonStateless(
  request: Request,
  courseId: string,
  lessonId: string,
): Promise<StatelessLessonRead> {
  const session = await resolveSession(request);
  if (!session.ok) return { result: { status: 401, code: 'unauthenticated' }, session: null };

  let current = session.value;
  let body = await callRpc(current.accessToken, courseId, lessonId);

  // A refresh is always written back, rotated refresh token included (SN-ADR-026 s3).
  let write: SessionWrite | null = current.refreshed
    ? { action: 'refresh', value: current }
    : null;

  // A cached token has been verified by nobody, so a 401 here may mean "this token is stale"
  // rather than "this session is over": refresh once and retry once (SN-ADR-026 s4). A 401 on a
  // token the provider has just issued is a decision and is not retried.
  if (body.status === 401 && !current.refreshed) {
    const refreshed = await refreshResolvedSession(current.refreshToken);
    if (refreshed.ok) {
      current = refreshed.value;
      body = await callRpc(current.accessToken, courseId, lessonId);
      // Still refused after a fresh token: drop `sn_at` so the next request starts from the
      // refresh cookie instead of repeating a call that cannot succeed.
      write =
        body.status === 401 ? { action: 'clear-access' } : { action: 'refresh', value: current };
    } else {
      write = { action: 'clear-access' };
    }
  }

  return { result: toStatelessLesson(body), session: write };
}
