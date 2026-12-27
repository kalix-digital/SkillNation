import { redirect } from 'next/navigation';
import { AdminPageHeader } from '@/components/admin/admin-ui';
import { canManageOpportunities, canModerateOpportunities } from '@/lib/admin/guard';
import { getPageActor } from '@/lib/auth/page-actor';
import {
  OPPORTUNITY_REPORT_LABELS,
  OPPORTUNITY_STATE_LABELS,
  OPPORTUNITY_TYPES,
  OPPORTUNITY_VERIFICATION_LABELS,
  OPPORTUNITY_VERIFICATION_METHODS,
} from '@/lib/opportunity/options';
import {
  getOpportunityAdminOverview,
  type OpportunityAdminListing,
  type OpportunityAdminOverview,
} from '@/modules/opportunity';
import {
  archiveCategoryAction,
  archiveListingAction,
  moderateReportAction,
  publishListingAction,
  saveCategoryAction,
  saveListingAction,
  unpublishListingAction,
  verifyListingAction,
} from './actions';

export const metadata = { title: 'Opportunities · Admin' };
export const dynamic = 'force-dynamic';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const input = 'mt-1 w-full rounded-xl border border-white/10 bg-surface-base/60 px-2 py-1.5 text-sm placeholder:text-ink-muted';
const button = 'rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-ink-secondary transition-colors hover:border-white/25 hover:text-ink-primary';
const section = 'rounded-2xl border border-white/10 bg-surface-raised/80 p-5';
const th = 'px-3 py-2 text-left';
const td = 'px-3 py-2 align-top';

function day(iso: string | null): string {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
  }).format(new Date(iso));
}

function localInput(iso: string): string {
  return iso.slice(0, 16);
}

function ListingFields({
  listing,
  categories,
}: {
  listing: OpportunityAdminListing | null;
  categories: OpportunityAdminOverview['categories'];
}) {
  return (
    <>
      <input type="hidden" name="id" value={listing?.id ?? ''} />
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-semibold text-ink-secondary">
          Title (5–120)
          <input name="title" required defaultValue={listing?.title ?? ''} className={input} />
        </label>
        <label className="text-xs font-semibold text-ink-secondary">
          Organisation (2–120)
          <input name="organisation" required defaultValue={listing?.organisation ?? ''} className={input} />
        </label>
        <label className="text-xs font-semibold text-ink-secondary">
          Category
          <select name="categorySlug" defaultValue={listing?.categorySlug ?? categories[0]?.slug ?? ''} className={input}>
            {categories.filter((item) => item.archivedAt === null).map((item) => (
              <option key={item.id} value={item.slug}>{item.name}</option>
            ))}
          </select>
        </label>
        <label className="text-xs font-semibold text-ink-secondary">
          Type
          <select name="type" defaultValue={listing?.type ?? 'full_time'} className={input}>
            {OPPORTUNITY_TYPES.map((item) => (
              <option key={item.value} value={item.value}>{item.label}</option>
            ))}
          </select>
        </label>
        <label className="text-xs font-semibold text-ink-secondary">
          Location (blank when remote)
          <input name="location" defaultValue={listing?.location ?? ''} className={input} />
        </label>
        <label className="flex items-end gap-2 pb-2 text-xs font-semibold text-ink-secondary">
          <input type="checkbox" name="remote" defaultChecked={listing?.remote ?? false} />
          Remote
        </label>
        <label className="text-xs font-semibold text-ink-secondary">
          Deadline (UTC, within 180 days)
          <input
            type="datetime-local"
            name="expiresAt"
            required
            defaultValue={localInput(listing?.expiresAt ?? new Date(Date.now() + 30 * 86400 * 1000).toISOString())}
            className={input}
          />
        </label>
        <label className="text-xs font-semibold text-ink-secondary">
          Apply link (https:// only, no shorteners)
          <input name="applyUrl" type="url" defaultValue={listing?.applyUrl ?? ''} className={input} />
        </label>
        <label className="text-xs font-semibold text-ink-secondary">
          Slug (optional)
          <input name="slug" defaultValue={listing?.slug ?? ''} className={input} />
        </label>
        <label className="text-xs font-semibold text-ink-secondary">
          Reward or pay text (optional)
          <input name="rewardText" defaultValue={listing?.rewardText ?? ''} className={input} />
        </label>
        <label className="text-xs font-semibold text-ink-secondary sm:col-span-2">
          Eligibility (optional, 1000 characters at most)
          <textarea name="eligibility" rows={2} defaultValue={listing?.eligibility ?? ''} className={input} />
        </label>
        <label className="text-xs font-semibold text-ink-secondary sm:col-span-2">
          Description (50–8000 characters, plain text)
          <textarea name="description" rows={4} required defaultValue={listing?.description ?? ''} className={input} />
        </label>
      </div>
      <button type="submit" className={`${button} mt-3`}>
        {listing ? 'Save listing' : 'Create draft'}
      </button>
    </>
  );
}

/**
 * `/admin/opportunities` (P17-4, SN-UIS-001 §8, SN-FS-OPP-001 §2, §3, §9). Listings by state,
 * report queue, create/edit form, verification panel, publish/unpublish/archive actions,
 * categories and recent audit rows. `community_moderator` handles reports only; only an
 * Administrator and Super Administrator create, verify, publish, edit, unpublish, restore or
 * archive a listing. Every write calls an audited database function.
 */
export default async function AdminOpportunitiesPage({ searchParams }: { searchParams: SearchParams }) {
  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/admin/opportunities');
  if (!canModerateOpportunities(actor)) redirect('/admin?error=forbidden');

  const params = await searchParams;
  const okMessage = typeof params.ok === 'string' ? params.ok : null;
  const errorMessage = typeof params.error === 'string' ? params.error : null;
  const canAdmin = canManageOpportunities(actor);

  const result = await getOpportunityAdminOverview(actor.id);
  const overview: OpportunityAdminOverview | null = result.ok ? result.value : null;

  if (!overview) {
    return (
      <div className="space-y-4">
        <AdminPageHeader title="Opportunities" />
        <p role="alert" className="rounded-2xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          The Opportunities console could not be read right now. Please try again shortly.
        </p>
      </div>
    );
  }

  const openReports = overview.reports.filter((item) => item.state === 'open');
  const closedReports = overview.reports.filter((item) => item.state !== 'open');

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Community"
        title="Opportunities"
        description="Staff-verified listing board. Staff create, verify and publish listings; moderators review reports. No applications, CVs or payments are collected. Every action writes the audit log."
        actions={
          <p className="rounded-full border border-white/20 bg-white/5 px-3 py-1 text-xs text-ink-secondary">
            Signed in as {overview.viewerRole === 'admin' ? 'Administrator' : 'Community Moderator (reports only)'}
          </p>
        }
      />

      <section aria-label="Listing figures" className="grid gap-3 sm:grid-cols-4">
        {[
          { label: 'Published', value: overview.counts.published, tone: 'bg-[linear-gradient(140deg,#34D399_0%,#0E9F5B_100%)]' },
          { label: 'Verified', value: overview.counts.verified, tone: 'bg-[linear-gradient(140deg,#38C6F4_0%,#0E7CC4_100%)]' },
          { label: 'Drafts', value: overview.counts.draft, tone: 'bg-[linear-gradient(140deg,#A855F7_0%,#6D28D9_100%)]' },
          { label: 'Open reports', value: overview.counts.openReports, tone: 'bg-[linear-gradient(140deg,#FB923C_0%,#EA580C_100%)]' },
        ].map((tile) => (
          <div key={tile.label} className="flex items-center gap-4 rounded-2xl border border-white/10 bg-surface-raised/80 p-4">
            <span className={`h-10 w-1.5 shrink-0 rounded-full ${tile.tone}`} />
            <span>
              <span className="block text-xs text-ink-secondary">{tile.label}</span>
              <span className="block text-2xl font-extrabold tracking-tight">{tile.value}</span>
            </span>
          </div>
        ))}
      </section>

      {okMessage && (
        <p role="status" className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">{okMessage}</p>
      )}
      {errorMessage && (
        <p role="alert" className="rounded-2xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">{errorMessage}</p>
      )}
      {!overview.featureEnabled && (
        <p className="rounded-2xl border border-amber-400/40 bg-amber-400/10 px-4 py-3 text-xs text-amber-200">
          `feature_opportunities` is off. The public pages and routes answer 404 until an Administrator opens the flag in the database.
        </p>
      )}

      <section className={section}>
        <h2 className="flex items-center gap-2 text-lg font-extrabold tracking-tight">
          <span aria-hidden="true" className="h-1.5 w-6 rounded-full bg-ember-gradient" />
          Report queue ({openReports.length} open)
        </h2>
        {openReports.length === 0 ? (
          <p className="mt-2 text-sm text-ink-secondary">No open reports.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/10 bg-white/5 text-xs uppercase tracking-wide text-ink-muted">
                  <th className={th}>Listing</th>
                  <th className={th}>Report</th>
                  <th className={th}>Reporter</th>
                  <th className={th}>Action</th>
                </tr>
              </thead>
              <tbody>
                {openReports.map((report) => (
                  <tr key={report.id} className="border-b border-white/10">
                    <td className={td}>
                      <p className="font-semibold">{report.listingTitle}</p>
                      <p className="text-xs text-ink-secondary">
                        {report.listingState} · {report.listingSlug}
                      </p>
                    </td>
                    <td className={td}>
                      <p>{OPPORTUNITY_REPORT_LABELS[report.category] ?? report.category}</p>
                      {report.detail && <p className="mt-1 text-xs text-ink-secondary">{report.detail}</p>}
                      <p className="mt-1 text-xs text-ink-secondary">{day(report.createdAt)}</p>
                    </td>
                    <td className={td}>{report.reporterName ?? 'Unknown'}</td>
                    <td className={td}>
                      <form action={moderateReportAction} className="space-y-2">
                        <input type="hidden" name="reportId" value={report.id} />
                        <select name="action" defaultValue="dismiss" aria-label="Report action" className={input}>
                          <option value="dismiss">Dismiss report (keep listing)</option>
                          <option value="hide">Keep hidden</option>
                          <option value="restore">Restore listing</option>
                          {canAdmin && <option value="remove">Remove listing</option>}
                        </select>
                        <input name="note" placeholder="Reason or note" aria-label="Reason or note" className={input} />
                        <button type="submit" className={button}>Apply</button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {closedReports.length > 0 && (
          <details className="mt-3">
            <summary className="cursor-pointer text-xs font-semibold text-ink-secondary">
              Resolved reports ({closedReports.length})
            </summary>
            <ul className="mt-2 space-y-1 text-xs text-ink-secondary">
              {closedReports.map((report) => (
                <li key={report.id}>
                  {report.listingTitle} · {OPPORTUNITY_REPORT_LABELS[report.category] ?? report.category} ·{' '}
                  {report.state} · {day(report.resolvedAt)}
                  {report.resolutionNote ? ` · ${report.resolutionNote}` : ''}
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>

      <section className={section}>
        <h2 className="flex items-center gap-2 text-lg font-extrabold tracking-tight">
          <span aria-hidden="true" className="h-1.5 w-6 rounded-full bg-ember-gradient" />
          Listings ({overview.listings.length})
        </h2>
        <div className="mt-3 space-y-4">
          {overview.listings.map((listing) => (
            <article key={listing.id} className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-ink-primary">{listing.title}</p>
                  <p className="text-xs text-ink-secondary">
                    {listing.organisation} · {listing.categoryName} · {listing.slug}
                  </p>
                  <p className="mt-1 text-xs text-ink-secondary">
                    State: <span className="font-semibold">{OPPORTUNITY_STATE_LABELS[listing.state] ?? listing.state}</span> · deadline{' '}
                    {day(listing.expiresAt)} · v{listing.contentVersion} · {listing.openReports} open report(s) ·{' '}
                    {listing.clickCount} apply-link click(s)
                  </p>
                  {listing.latestVerification ? (
                    <p className="mt-1 text-xs text-ink-secondary">
                      Last verification: {OPPORTUNITY_VERIFICATION_LABELS[listing.latestVerification.method] ?? listing.latestVerification.method} by{' '}
                      {listing.latestVerification.verifiedByName ?? 'staff'} on {day(listing.latestVerification.verifiedAt)} (content v
                      {listing.latestVerification.contentVersion}) — {listing.latestVerification.evidenceNote}
                    </p>
                  ) : (
                    <p className="mt-1 text-xs text-ink-secondary">No verification record yet.</p>
                  )}
                  {listing.unpublishedReason && (
                    <p className="mt-1 text-xs text-ink-secondary">Reason: {listing.unpublishedReason}</p>
                  )}
                </div>
                {canAdmin && listing.state !== 'archived' && (
                  <div className="flex flex-wrap gap-2">
                    {(listing.state === 'verified' || listing.state === 'unpublished' || listing.state === 'unpublished_pending_review') && (
                      <form action={publishListingAction}>
                        <input type="hidden" name="listingId" value={listing.id} />
                        <button type="submit" className={button}>Publish</button>
                      </form>
                    )}
                    {(listing.state === 'published' || listing.state === 'unpublished_pending_review') && (
                      <form action={archiveListingAction}>
                        <input type="hidden" name="listingId" value={listing.id} />
                        <button type="submit" className={button}>Archive</button>
                      </form>
                    )}
                  </div>
                )}
              </div>

              {canAdmin && listing.state !== 'archived' && (
                <div className="mt-3 grid gap-3 lg:grid-cols-2">
                  <form action={verifyListingAction} className="rounded-xl border border-white/10 bg-surface-base/40 p-3">
                    <input type="hidden" name="listingId" value={listing.id} />
                    <p className="text-xs font-semibold text-ink-primary">
                      Verification panel (current content v{listing.contentVersion}, required before publish)
                    </p>
                    <select name="method" aria-label="Verification method" defaultValue="organisation_website" className={input}>
                      {OPPORTUNITY_VERIFICATION_METHODS.map((item) => (
                        <option key={item.value} value={item.value}>{item.label}</option>
                      ))}
                    </select>
                    <textarea
                      name="evidence"
                      rows={2}
                      required
                      placeholder="Evidence note (10–1000 characters): what you checked and where"
                      aria-label="Evidence note"
                      className={input}
                    />
                    <button type="submit" className={`${button} mt-2`}>Save verification</button>
                  </form>
                  <form action={unpublishListingAction} className="rounded-xl border border-white/10 bg-surface-base/40 p-3">
                    <input type="hidden" name="listingId" value={listing.id} />
                    <p className="text-xs font-semibold text-ink-primary">Unpublish with a reason</p>
                    <textarea name="reason" rows={2} required placeholder="Reason (3–500 characters)" aria-label="Unpublish reason" className={input} />
                    <button type="submit" className={`${button} mt-2`}>Unpublish</button>
                  </form>
                </div>
              )}

              {canAdmin && listing.state !== 'archived' && (
                <details className="mt-3">
                  <summary className="cursor-pointer text-xs font-semibold text-ink-secondary">Edit listing</summary>
                  <form action={saveListingAction} className="mt-2">
                    <ListingFields listing={listing} categories={overview.categories} />
                  </form>
                </details>
              )}
            </article>
          ))}
          {overview.listings.length === 0 && (
            <p className="text-sm text-ink-secondary">No listings yet. Create the first draft below; no seed or fake listings exist.</p>
          )}
        </div>

        {canAdmin && (
          <details className="mt-4">
            <summary className="cursor-pointer text-sm font-semibold text-ink-primary">Create a new listing (draft)</summary>
            <form action={saveListingAction} className="mt-3">
              <ListingFields listing={null} categories={overview.categories} />
            </form>
          </details>
        )}
      </section>

      {canAdmin && (
        <section className={section}>
          <h2 className="flex items-center gap-2 text-lg font-extrabold tracking-tight">
            <span aria-hidden="true" className="h-1.5 w-6 rounded-full bg-ember-gradient" />
            Categories
          </h2>
          <ul className="mt-2 space-y-1 text-sm">
            {overview.categories.map((category) => (
              <li key={category.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 py-1">
                <span>
                  {category.name} (<code>{category.slug}</code>) · order {category.sortOrder}
                  {category.archivedAt ? ` · archived ${day(category.archivedAt)}` : ''}
                </span>
                {!category.archivedAt && (
                  <form action={archiveCategoryAction}>
                    <input type="hidden" name="categoryId" value={category.id} />
                    <button type="submit" className={button}>Archive</button>
                  </form>
                )}
              </li>
            ))}
          </ul>
          <details className="mt-3">
            <summary className="cursor-pointer text-sm font-semibold">Add or edit a category</summary>
            <form action={saveCategoryAction} className="mt-2 grid gap-2 sm:grid-cols-4">
              <input name="id" placeholder="Category id (blank for new)" aria-label="Category id" className={input} />
              <input name="name" required placeholder="Name" aria-label="Category name" className={input} />
              <input name="slug" required placeholder="Slug" aria-label="Category slug" className={input} />
              <input name="sortOrder" type="number" defaultValue={90} aria-label="Sort order" className={input} />
              <button type="submit" className={`${button} sm:col-span-4 sm:justify-self-start`}>Save category</button>
            </form>
          </details>
        </section>
      )}

      <section className={section}>
        <h2 className="flex items-center gap-2 text-lg font-extrabold tracking-tight">
          <span aria-hidden="true" className="h-1.5 w-6 rounded-full bg-ember-gradient" />
          Recent audit history
        </h2>
        {overview.audit.length === 0 ? (
          <p className="mt-2 text-sm text-ink-secondary">No opportunity actions recorded yet.</p>
        ) : (
          <ul className="mt-2 space-y-1 text-xs text-ink-secondary">
            {overview.audit.map((entry) => (
              <li key={entry.id}>
                {day(entry.createdAt)} · {entry.action} · {entry.targetType} {entry.targetId ?? ''} ·{' '}
                {entry.actorName ?? 'system'}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
