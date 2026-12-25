import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { OpportunityApplyLink } from '@/components/opportunity/apply-link';
import { opportunitiesEnabled } from '@/lib/settings';
import { getOpportunity } from '@/modules/opportunity';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Apply on external site',
  description: 'External apply notice for a SkillNation opportunity listing.',
};

/**
 * `/opportunities/[slug]/apply` (SN-FS-OPP-001 §4.1, SN-FR-356). Intermediate notice before a
 * learner leaves the site: the trust notice is shown, the link is https-only with
 * `rel="noopener noreferrer nofollow"`, and a click is counted in the aggregate counter only.
 * An expired or unpublished listing has no apply link and answers 404.
 */
export default async function OpportunityApplyPage({ params }: { params: Promise<{ slug: string }> }) {
  if (!(await opportunitiesEnabled())) notFound();
  const { slug } = await params;
  const result = await getOpportunity(slug);
  if (!result.ok) notFound();
  const listing = result.value;
  if (listing.state !== 'published' || !listing.applyUrl) notFound();

  return (
    <div className="mx-auto max-w-xl px-4 py-10 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-accent">Before you leave</p>
      <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-ink-primary">{listing.title}</h1>
      <p className="mt-1 text-sm text-ink-secondary">{listing.organisation}</p>

      <div className="mt-5 rounded-xl border border-surface-line/60 bg-surface-raised p-4 text-sm leading-relaxed text-ink-secondary">
        <p className="font-semibold text-ink-primary">You are leaving SkillNation.</p>
        <p className="mt-1">
          SkillNation does not employ or receive payment for this opportunity. Never pay any fee to apply. Check the
          organisation and terms yourself.
        </p>
      </div>

      <p className="mt-4 break-all rounded-lg border border-line-strong bg-surface-raised px-3 py-2 text-xs text-ink-secondary">
        {listing.applyUrl}
      </p>

      <div className="mt-6 flex flex-wrap items-center gap-4">
        <OpportunityApplyLink slug={listing.slug} href={listing.applyUrl} />
        <Link href={`/opportunities/${encodeURIComponent(listing.slug)}`} className="text-xs font-semibold text-ink-secondary underline hover:text-ink-primary">
          Go back to the listing
        </Link>
      </div>
    </div>
  );
}
