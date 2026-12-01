import type { PoolClient } from 'pg';
import { readAs } from '@/lib/db';
import type { CmsPage, PageBody, PageSlug, PageVersion, PublicPage } from '../domain/page';
import type { CmsRefusal, CmsReply, CmsRepository } from '../ports/cms-repository';

type Refusal = {
  code: string | undefined;
  message: string;
  detail: string;
};

function refusal(error: unknown): Refusal {
  const source = error as { code?: string; detail?: string };
  return {
    code: source?.code,
    message: error instanceof Error ? error.message : '',
    detail: source?.detail ?? '',
  };
}

/**
 * The answer of a `content` function turned back into a case, so no use case parses prose.
 *
 * `content.require_editor()` raises `42501` with the message naming the case — `unauthenticated`
 * for a caller with no subject and `forbidden` for a staff account without the role (D7). The body
 * rules raise `22023 validation_failed` with the refused field in the DETAIL, an unknown slug
 * raises `22023 invalid_state`, and a missing page or version is `P0002` (SN-SPC-001 s5.4).
 */
function staffRefusal(error: unknown): { ok: false } & CmsRefusal {
  const { code, message, detail } = refusal(error);

  if (message.includes('unauthenticated')) return { ok: false, code: 'unauthenticated' };
  if (message.includes('forbidden') || code === '42501') return { ok: false, code: 'forbidden' };
  if (message.includes('not_found') || code === 'P0002') return { ok: false, code: 'not_found' };
  if (message.includes('invalid_state')) return { ok: false, code: 'invalid_state' };
  if (message.includes('validation_failed') || code === '22023') {
    return { ok: false, code: 'validation_failed', field: detail || 'body' };
  }

  throw error;
}

async function staffCall<T>(
  actorId: string,
  run: (client: PoolClient) => Promise<T>,
): Promise<CmsReply<T>> {
  try {
    const value = await readAs('authenticated', run, actorId);
    return { ok: true, value };
  } catch (error) {
    return staffRefusal(error);
  }
}

/** jsonb arrives parsed; a null body is sent as SQL NULL rather than the JSON literal `null`. */
const json = (value: unknown): string => JSON.stringify(value);

/** Each of these functions either returns one row or raises; a missing row would be a bug. */
function only<T>(rows: { page: T }[], fn: string): T {
  const row = rows[0];
  if (!row) throw new Error(`content.${fn} returned no row`);
  return row.page;
}

export const postgresCmsRepository: CmsRepository = {
  listPages(actorId: string) {
    return staffCall(actorId, async (client) => {
      const result = await client.query<{ pages: CmsPage[] }>('select content.list_pages() as pages');
      return result.rows[0]?.pages ?? [];
    });
  },

  getPage(actorId: string, slug: PageSlug) {
    return staffCall(actorId, async (client) => {
      const result = await client.query<{ page: CmsPage }>(
        'select content.staff_page($1) as page',
        [slug],
      );
      return only(result.rows, 'staff_page');
    });
  },

  savePage(actorId: string, slug: PageSlug, body: PageBody, publish: boolean) {
    return staffCall(actorId, async (client) => {
      const result = await client.query<{ page: CmsPage }>(
        `select content.save_page($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7) as page`,
        [
          slug,
          body.title,
          body.description,
          body.intro,
          json(body.sections),
          body.faqs === null ? null : json(body.faqs),
          publish,
        ],
      );
      return only(result.rows, 'save_page');
    });
  },

  publishPage(actorId: string, slug: PageSlug, publishAt: string | null) {
    return staffCall(actorId, async (client) => {
      const result = await client.query<{ page: CmsPage }>(
        'select content.publish_page($1, $2::timestamptz) as page',
        [slug, publishAt],
      );
      return only(result.rows, 'publish_page');
    });
  },

  revertPage(actorId: string, slug: PageSlug, version: number) {
    return staffCall(actorId, async (client) => {
      const result = await client.query<{ page: CmsPage }>(
        'select content.revert_page($1, $2) as page',
        [slug, version],
      );
      return only(result.rows, 'revert_page');
    });
  },

  pageHistory(actorId: string, slug: PageSlug) {
    return staffCall(actorId, async (client) => {
      const result = await client.query<{ versions: PageVersion[] }>(
        'select content.page_history($1) as versions',
        [slug],
      );
      return result.rows[0]?.versions ?? [];
    });
  },

  async publicPage(slug: string) {
    try {
      return await readAs('anon', async (client) => {
        const result = await client.query<{ page: PublicPage }>(
          'select content.public_page($1) as page',
          [slug],
        );
        return result.rows[0]?.page ?? null;
      });
    } catch (error) {
      // A draft, a future schedule and an unknown slug are all `P0002`, so the answer cannot be
      // used to probe what staff are editing (S2, S3).
      const { code, message } = refusal(error);
      if (code === 'P0002' || message.includes('not_found')) return null;
      throw error;
    }
  },
};
