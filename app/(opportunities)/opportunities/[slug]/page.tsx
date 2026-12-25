import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { OpportunityReportDialog } from '@/components/opportunity/report-dialog';
import { getPageActor } from '@/lib/auth/page-actor';
import { OPPORTUNITY_TYPE_LABELS } from '@/lib/opportunity/options';
import { opportunitiesEnabled } from '@/lib/settings';
import { getOpportunity } from '@/modules/opportunity';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Opportunity',
  description: 'A staff-verified opportunity listing from SkillNation Opportunities.',
};

function day(iso: string | null): string {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(iso),
  );
}

/**
 * `/opportunities/[slug]` (SN-FS-OPP-001 §4, §9). Full listing with organisation, location,
 * eligibility, deadline, verification date, the trust notice, the apply control and the report
 * link. A listing past its expiry date shows "Expired" and the apply button is removed; the
 * server re-checks expiry on every request, so a stale apply link is never shown.
 */
export default async function OpportunityDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  if (!(await opportunitiesEnabled())) notFound();
  const { slug } = await params;
  const result = await getOpportunity(slug);
  if (!result.ok) {
    if (result.code === 'not_found' || result.code === 'validation_failed') notFound();
    throw new Error(result.message);
  }
  const listing = result.value;
  const actor = await getPageActor();
  const expired = listing.state === 'expired';

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-accent">
        <Link href="/opportunities" className="hover:underline">Opportunities</Link> · {listing.categoryName} ·{' '}
        {OPPORTUNITY_TYPE_LABELS[listing.type] ?? listing.type}
      </p>
      <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-ink-primary sm:text-3xl">{listing.title}</h1>
      <p className="mt-1 text-base font-semibold text-ink-primary">{listing.organisation}</p>
      <p className="mt-1 text-sm text-ink-secondary">
        {listing.remote ? 'Remote' : listing.location ?? 'Location not given'} · Deadline {day(listing.expiresAt)}
      </p>

      {expired ? (
        <p role="status" className="mt-4 rounded-lg border border-line-strong bg-surface-raised px-3 py-2 text-sm font-semibold text-ink-primary">
          Expired. This listing is closed and has no apply link.
        </p>
      ) : (
        <div className="mt-4 rounded-lg border border-surface-line/60 bg-surface-raised px-3 py-2 text-xs leading-relaxed text-ink-secondary">
          You are leaving SkillNation. SkillNation does not employ or receive payment for this opportunity. Never pay
          any fee to apply. Check the organisation and terms yourself.
        </div>
      )}

      <div className="mt-5 whitespace-pre-line rounded-xl border border-surface-line/60 bg-surface-raised p-4 text-sm leading-relaxed text-ink-secondary">
        {listing.description}
      </div>

      <dl className="mt-5 grid gap-3 rounded-xl border border-surface-line/60 bg-surface-raised p-4 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-ink-secondary">Eligibility</dt>
          <dd className="mt-1 text-ink-primary">{listing.eligibility ?? 'Open. Check the organisation page for details.'}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-ink-secondary">Reward or pay</dt>
          <dd className="mt-1 text-ink-primary">{listing.rewardText ?? 'Not stated.'}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-ink-secondary">Verified</dt>
          <dd className="mt-1 text-ink-primary">{day(listing.verifiedAt)}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-ink-secondary">Published</dt>
          <dd className="mt-1 text-ink-primary">{day(listing.publishedAt)}</dd>
        </div>
      </dl>

      <div className="mt-6 flex flex-wrap items-center gap-4">
        {listing.applyUrl && !expired ? (
          <Link
            href={`/opportunities/${encodeURIComponent(listing.slug)}/apply`}
            className="inline-block rounded-full border border-violet-accent bg-violet-accent/15 px-5 py-2.5 text-sm font-semibold text-ink-primary hover:bg-violet-accent/25"
          >
            Apply on external site
          </Link>
        ) : null}
        {actor ? (
          <OpportunityReportDialog slug={listing.slug} />
        ) : (
          <Link
            href={`/login?next=/opportunities/${encodeURIComponent(listing.slug)}`}
            className="text-xs font-semibold text-ink-secondary underline hover:text-ink-primary"
          >
            Sign in to report this listing
          </Link>
        )}
      </div>

      <p className="mt-8 text-xs leading-relaxed text-ink-secondary">
        SkillNation never receives application fees and never asks you to send money, bank details or identity
        documents through SkillNation for an opportunity. Report anything that asks for a fee.
      </p>
    </div>
  );
}
