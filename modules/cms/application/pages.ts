import { readAs } from '@/lib/db';
import { readSettingFlag } from '@/lib/settings';
import { postgresCmsRepository } from '../adapters/postgres-cms-repository';
import type {
  CmsPage,
  CmsResult,
  PageBody,
  PageSlug,
  PageSummary,
  PageVersion,
  PublicPage,
} from '../domain/page';
import type { CmsReply } from '../ports/cms-repository';

/** The six pages the application has a route for (SN-SPC-001 s5.1). */
const SLUGS: PageSlug[] = ['about', 'contact', 'help', 'terms', 'privacy', 'refunds'];

/**
 * One message per refusal. The body limits themselves live in `content.check_sections`,
 * `content.check_faqs` and `content.save_page` (s5.4), so this table names the field the database
 * refused rather than restating a rule the two could disagree about.
 */
const FIELD_MESSAGES: Record<string, string> = {
  slug: 'That is not one of the six static pages.',
  title: 'Title must be 1–120 characters.',
  description: 'Description must be 1–320 characters.',
  intro: 'Intro must be 600 characters or fewer.',
  sections:
    'Check the sections: at most 20, each with a heading, up to 12 paragraphs of 4,000 characters and up to 12 bullets of 500 characters.',
  faqs: 'Check the FAQs: at most 10 groups of 20 questions, each question 1–300 characters and each answer 1–2,000.',
  publishAt: 'Choose a valid publication date and time.',
  version: 'Choose a version from the history.',
};

const MESSAGES = {
  not_found: 'That page does not exist.',
  invalid_state: 'That page cannot make this change from where it is.',
  forbidden: 'Staff access only.',
  unauthenticated: 'Sign in to continue.',
} as const;

export function isPageSlug(value: string): value is PageSlug {
  return (SLUGS as string[]).includes(value);
}

type Refusal = { code: 'validation_failed' | 'not_found' | 'invalid_state'; field?: string };

function refuse<T>(refusal: Refusal): CmsResult<T> {
  if (refusal.code === 'validation_failed') {
    const field = refusal.field ?? 'body';
    return {
      ok: false,
      code: 'validation_failed',
      message: FIELD_MESSAGES[field] ?? 'Please correct the request.',
      field,
    };
  }
  return { ok: false, code: refusal.code, message: MESSAGES[refusal.code] };
}

function reply<T>(outcome: CmsReply<T>): CmsResult<T> {
  if (outcome.ok) return { ok: true, value: outcome.value };
  if (outcome.code === 'validation_failed') return refuse({ code: 'validation_failed', field: outcome.field });
  return { ok: false, code: outcome.code, message: MESSAGES[outcome.code] };
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/**
 * The submitted body, normalised only at the top level: strings are trimmed and an empty intro
 * becomes null. `sections` and `faqs` are passed through as sent, so a malformed one is refused by
 * the database whole rather than quietly emptied here.
 */
function readBody(body: unknown): PageBody {
  const input = (body ?? {}) as Record<string, unknown>;
  const intro = text(input.intro);

  return {
    title: text(input.title),
    description: text(input.description),
    intro: intro === '' ? null : intro,
    sections: (input.sections ?? []) as PageBody['sections'],
    faqs: (input.faqs ?? null) as PageBody['faqs'],
  };
}

/** GET /api/v1/admin/pages (SN-API-115). */
export async function listPages(actorId: string): Promise<CmsResult<PageSummary[]>> {
  const outcome = await postgresCmsRepository.listPages(actorId);
  if (!outcome.ok) return reply(outcome);

  return {
    ok: true,
    value: outcome.value.map((page) => ({
      slug: page.slug,
      title: page.title,
      status: page.status,
      version: page.version,
      publishAt: page.publishAt,
      lastUpdated: page.lastUpdated,
      updatedBy: page.updatedBy,
      updatedAt: page.updatedAt,
    })),
  };
}

/** GET /api/v1/admin/pages/{slug} (SN-API-116): the page with its draft body. */
export async function getPage(actorId: string, slug: string): Promise<CmsResult<CmsPage>> {
  if (!isPageSlug(slug)) return refuse({ code: 'not_found' });
  return reply(await postgresCmsRepository.getPage(actorId, slug));
}

/**
 * PUT /api/v1/admin/pages/{slug} (SN-API-116). `publish: true` saves and publishes in one
 * transition, so a draft body can never be published half-written.
 */
export async function savePage(actorId: string, slug: string, body: unknown): Promise<CmsResult<CmsPage>> {
  if (!isPageSlug(slug)) return refuse({ code: 'validation_failed', field: 'slug' });

  const input = (body ?? {}) as Record<string, unknown>;
  const outcome = await postgresCmsRepository.savePage(actorId, slug, readBody(body), input.publish === true);
  return reply(outcome);
}

/**
 * Moves a draft to published, or reschedules a published page (s5.3). An absent `publishAt`
 * publishes now; a future instant simply is not due yet, so no scheduler is needed (D3).
 */
export async function publishPage(
  actorId: string,
  slug: string,
  body: unknown,
): Promise<CmsResult<CmsPage>> {
  if (!isPageSlug(slug)) return refuse({ code: 'not_found' });

  let publishAt: string | null = null;
  const raw = (body ?? {}) as Record<string, unknown>;
  if (raw.publishAt !== undefined && raw.publishAt !== null && raw.publishAt !== '') {
    const input = text(raw.publishAt);
    const at = new Date(input);
    if (input === '' || Number.isNaN(at.getTime())) {
      return refuse({ code: 'validation_failed', field: 'publishAt' });
    }
    publishAt = at.toISOString();
  }

  return reply(await postgresCmsRepository.publishPage(actorId, slug, publishAt));
}

/** POST /api/v1/admin/pages/{slug}/revert (SN-API-117): republish a version as a new one (D4). */
export async function revertPage(
  actorId: string,
  slug: string,
  body: unknown,
): Promise<CmsResult<CmsPage>> {
  if (!isPageSlug(slug)) return refuse({ code: 'not_found' });

  const input = (body ?? {}) as Record<string, unknown>;
  const version = Number(input.version);
  if (!Number.isInteger(version) || version < 1) {
    return refuse({ code: 'validation_failed', field: 'version' });
  }

  return reply(await postgresCmsRepository.revertPage(actorId, slug, version));
}

/** The versions panel's read, newest first (s5.3, S10/S11). */
export async function pageHistory(actorId: string, slug: string): Promise<CmsResult<PageVersion[]>> {
  if (!isPageSlug(slug)) return refuse({ code: 'not_found' });
  return reply(await postgresCmsRepository.pageHistory(actorId, slug));
}

/**
 * The public read the six pages and the sitemap will use (s5.5, slice E). `null` covers a draft, a
 * future schedule and an unknown slug, so a page cannot be probed through it.
 */
export async function getPublicPage(slug: string): Promise<PublicPage | null> {
  return postgresCmsRepository.publicPage(slug);
}

/**
 * Which About page the public sees (P8-13 follow-up, 12 December 2026).
 *
 * `/about` has two shapes: the designed marketing page the Product Owner supplied, and the written
 * record this CMS already holds. The choice is one platform setting, `about_page_written`, so an
 * editor can switch between them without a deployment and without a second page row.
 *
 * `false` — the design — is the fallback: a missing row, a database read that fails and a fresh
 * deployment all keep the page the public already knows. `orders.setting_bool` is the reader
 * `feature_payments` and `feature_referrals` use, and `anon` may execute it because `/about` is
 * public.
 */
export const ABOUT_SOURCE_KEY = 'about_page_written';

export function aboutSourceIsWritten(): Promise<boolean> {
  return readSettingFlag(ABOUT_SOURCE_KEY, false);
}

export type AboutSourceResult = { ok: true; written: boolean } | { ok: false; message: string };

/**
 * Flips the setting from the Pages console.
 *
 * The write is one transaction: the row and its audit entry, so a change of what the public sees is
 * never recorded without the value it replaced. The database owns the permission — `settings_admin_write`
 * admits the Administrator role only — and `admin.record_audit` records who made the change.
 */
export async function setAboutSource(actorId: string, written: boolean): Promise<AboutSourceResult> {
  try {
    await readAs(
      'authenticated',
      async (client) => {
        const before = await client.query<{ value: boolean }>(
          'select orders.setting_bool($1, false) as value',
          [ABOUT_SOURCE_KEY],
        );
        const previous = before.rows[0]?.value ?? false;

        await client.query(
          `insert into admin.settings (key, value, updated_by)
           values ($1, $2::jsonb, $3)
           on conflict (key) do update
             set value = excluded.value, updated_by = excluded.updated_by, updated_at = now()`,
          [ABOUT_SOURCE_KEY, JSON.stringify(written), actorId],
        );

        await client.query(
          'select admin.record_audit($1, $2, $3, $4::jsonb, $5::jsonb, $6)',
          [
            'content.about_source_change',
            'setting',
            ABOUT_SOURCE_KEY,
            JSON.stringify({ written: previous }),
            JSON.stringify({ written }),
            null,
          ],
        );
      },
      actorId,
    );
    return { ok: true, written };
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (message.includes('unauthenticated')) {
      return { ok: false, message: 'Sign in to continue.' };
    }
    if (message.includes('forbidden') || (error as { code?: string })?.code === '42501') {
      return { ok: false, message: 'Only an Administrator can change which About page shows.' };
    }
    console.error('[cms] about source write failed:', message || 'unknown error');
    return { ok: false, message: 'The About page setting could not be saved. Try again.' };
  }
}
