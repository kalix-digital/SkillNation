import { redirect } from 'next/navigation';
import {
  canEditCommunityGroups,
  canManageCommunity,
  canModerateCommunity,
} from '@/lib/admin/guard';
import { AdminPageHeader } from '@/components/admin/admin-ui';
import { getPageActor } from '@/lib/auth/page-actor';
import {
  COMMUNITY_MODERATION_ACTIONS,
  COMMUNITY_MUTE_HOURS,
  COMMUNITY_REASON_CATEGORIES,
  COMMUNITY_REPORT_LABELS,
} from '@/lib/community/options';
import { formatInstant } from '@/lib/time/format';
import { pageTimeZone } from '@/lib/time/server';
import { getCommunityAdminOverview, type CommunityAdminOverview } from '@/modules/community';
import {
  archiveCategoryAction,
  decideAppealAction,
  endRestrictionAction,
  moderateReportAction,
  publishGuidelinesAction,
  saveCategoryAction,
  saveGroupAction,
  setGroupStateAction,
} from './actions';

export const metadata = { title: 'Community · Admin' };
export const dynamic = 'force-dynamic';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const input = 'mt-1 w-full rounded-xl border border-white/10 bg-surface-base/60 px-2 py-1.5 text-sm placeholder:text-ink-muted';
const button =
  'rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-ink-secondary transition-colors hover:border-white/25 hover:text-ink-primary';
const section = 'rounded-2xl border border-white/10 bg-surface-raised/80 p-5';
const th = 'px-3 py-2 text-left';
const td = 'px-3 py-2 align-top';

function dateTime(iso: string | null, timeZone: string | null): string {
  if (!iso) return '—';
  return formatInstant(
    iso,
    { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' },
    'en-GB',
    timeZone,
  );
}

/**
 * `/admin/community` (P17-3, SN-UIS-001 §8, SN-FS-COM-001 §3, §7). Queue, moderation actions,
 * restrictions, appeals, groups, categories and guideline versions. `community_moderator` sees
 * the queue and acts on reports; Administrator and Content Manager edit groups and categories;
 * only an Administrator publishes or archives a group, decides an appeal, publishes guidelines or
 * ends a ban. Every write calls an audited database function.
 */
export default async function AdminCommunityPage({ searchParams }: { searchParams: SearchParams }) {
  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/admin/community');
  if (!canModerateCommunity(actor)) redirect('/admin?error=forbidden');

  const timeZone = await pageTimeZone();
  const params = await searchParams;
  const okMessage = typeof params.ok === 'string' ? params.ok : null;
  const errorMessage = typeof params.error === 'string' ? params.error : null;

  const canEditGroups = canEditCommunityGroups(actor);
  const canAdmin = canManageCommunity(actor);

  const result = await getCommunityAdminOverview(actor.id);
  const overview: CommunityAdminOverview | null = result.ok ? result.value : null;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Community"
        title="Community"
        description="Moderation queue, actions, restrictions, appeals, groups, purpose categories and guideline versions. Every action records a reason and writes the audit log."
      />

      {okMessage && (
        <p role="status" className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
          {okMessage}
        </p>
      )}
      {errorMessage && (
        <p role="alert" className="rounded-2xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {errorMessage}
        </p>
      )}

      {!overview ? (
        <p role="alert" className="rounded-2xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          The Community overview could not be read.
        </p>
      ) : (
        <>
          {!overview.featureEnabled && (
            <p className="rounded-2xl border border-amber-400/40 bg-amber-400/10 px-4 py-3 text-sm text-amber-200">
              Community is switched off (<code>feature_community = false</code>). The public pages and
              API routes answer 404 until an Administrator opens the setting in the database.
            </p>
          )}

          <section className={section}>
            <h2 className="text-lg font-extrabold tracking-tight">Overview</h2>
            <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3 lg:grid-cols-6">
              {[
                ['Open reports', overview.counts.openReports],
                ['Urgent reports', overview.counts.urgentReports],
                ['Published groups', overview.counts.publishedGroups],
                ['Draft groups', overview.counts.draftGroups],
                ['Active restrictions', overview.counts.activeRestrictions],
                ['Open appeals', overview.counts.openAppeals],
              ].map(([label, value]) => (
                <div key={String(label)} className="rounded-xl border border-white/10 bg-white/[0.02] p-2">
                  <dt className="text-xs text-ink-muted">{label}</dt>
                  <dd className="text-lg font-bold">{String(value)}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-2 text-xs text-ink-muted">Your role view: {overview.viewerRole}.</p>
          </section>

          <section className={section}>
            <h2 className="text-lg font-extrabold tracking-tight">Report queue</h2>
            <p className="mt-1 text-xs text-ink-muted">
              Open reports come first, urgent first. Reporter identity is shown to staff only.
            </p>
            {overview.reports.length === 0 ? (
              <p className="mt-3 text-sm text-ink-secondary">No reports.</p>
            ) : (
              <ul className="mt-3 space-y-4">
                {overview.reports.map((report) => (
                  <li key={report.id} className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={`rounded-full border px-2 py-0.5 font-semibold ${
                          report.urgent
                            ? 'border-ember-from text-ember-from'
                            : 'border-white/20 text-ink-secondary'
                        }`}
                      >
                        {report.urgent ? 'Urgent' : report.state}
                      </span>
                      <span className="font-semibold uppercase">
                        {report.targetType} · {COMMUNITY_REPORT_LABELS[report.category] ?? report.category}
                      </span>
                      <span className="text-ink-muted">
                        Reporter: {report.reporterName ?? report.reporterId.slice(0, 8)} ·{' '}
                        {dateTime(report.createdAt, timeZone)}
                      </span>
                    </div>
                    {report.item && (
                      <div className="mt-2 rounded-lg border border-white/10 bg-surface-base/60 p-2 text-sm">
                        <p className="text-xs text-ink-muted">
                          {report.item.groupSlug ? `Group: ${report.item.groupSlug}` : 'Group unknown'} ·
                          Author: {report.item.authorName ?? 'Deleted account'}
                          {report.item.hiddenAt ? ' · hidden' : ''}
                          {report.item.removedAt ? ' · removed' : ''}
                          {report.item.deletedAt ? ' · deleted by author' : ''}
                        </p>
                        {report.item.title && <p className="font-semibold">{report.item.title}</p>}
                        <p className="mt-1 whitespace-pre-line text-ink-secondary">{report.item.body}</p>
                      </div>
                    )}
                    {report.detail && (
                      <p className="mt-2 text-xs text-ink-secondary">Report detail: {report.detail}</p>
                    )}
                    {report.state === 'open' ? (
                      <form action={moderateReportAction} className="mt-3 grid gap-2 sm:grid-cols-2">
                        <input type="hidden" name="reportId" value={report.id} />
                        <label className="text-xs font-semibold">
                          Action
                          <select name="action" required className={input} defaultValue="hide">
                            {COMMUNITY_MODERATION_ACTIONS.map((item) => (
                              <option key={item.value} value={item.value}>
                                {item.label}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="text-xs font-semibold">
                          Reason category
                          <select name="reasonCategory" required className={input} defaultValue="other">
                            {COMMUNITY_REASON_CATEGORIES.map((item) => (
                              <option key={item.value} value={item.value}>
                                {item.label}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="text-xs font-semibold sm:col-span-2">
                          Internal note (1–500 characters)
                          <input name="note" required maxLength={500} className={input} />
                        </label>
                        <label className="text-xs font-semibold">
                          Mute period (for Mute)
                          <select name="muteHours" className={input} defaultValue="24">
                            {COMMUNITY_MUTE_HOURS.map((hours) => (
                              <option key={hours} value={hours}>
                                {hours === 24 ? '24 hours' : hours === 168 ? '7 days' : '30 days'}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="text-xs font-semibold">
                          Outcome (for Resolve)
                          <select name="outcome" className={input} defaultValue="actioned">
                            <option value="actioned">actioned</option>
                            <option value="dismissed">dismissed</option>
                          </select>
                        </label>
                        <label className="flex items-center gap-2 text-xs sm:col-span-2">
                          <input type="checkbox" name="confirmed" />
                          Second reviewer confirmation (needed for a non-Administrator ban)
                        </label>
                        <div className="sm:col-span-2">
                          <button type="submit" className={button}>
                            Record action
                          </button>
                        </div>
                      </form>
                    ) : (
                      <p className="mt-2 text-xs text-ink-muted">
                        Closed {dateTime(report.resolvedAt, timeZone)}.
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className={section}>
            <h2 className="text-lg font-extrabold tracking-tight">Appeals</h2>
            {overview.appeals.length === 0 ? (
              <p className="mt-2 text-sm text-ink-secondary">No appeals.</p>
            ) : (
              <ul className="mt-3 space-y-3">
                {overview.appeals.map((appeal) => (
                  <li key={appeal.id} className="rounded-xl border border-white/10 bg-white/[0.02] p-3 text-sm">
                    <p className="font-semibold">
                      {appeal.accountName ?? appeal.accountId.slice(0, 8)} · {appeal.state}
                    </p>
                    <p className="mt-1 whitespace-pre-line text-ink-secondary">{appeal.reason}</p>
                    <p className="mt-1 text-xs text-ink-muted">
                      Opened {dateTime(appeal.createdAt, timeZone)}
                    </p>
                    {appeal.state === 'open' && canAdmin && (
                      <form action={decideAppealAction} className="mt-2 flex flex-wrap items-end gap-2">
                        <input type="hidden" name="appealId" value={appeal.id} />
                        <label className="text-xs font-semibold">
                          Outcome
                          <select name="outcome" className={input} defaultValue="overturned">
                            <option value="upheld">upheld</option>
                            <option value="overturned">overturned</option>
                          </select>
                        </label>
                        <label className="text-xs font-semibold">
                          Note
                          <input name="note" required maxLength={500} className={input} />
                        </label>
                        <button type="submit" className={button}>
                          Decide appeal
                        </button>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {!canAdmin && (
              <p className="mt-2 text-xs text-ink-muted">Only an Administrator decides an appeal.</p>
            )}
          </section>

          <section className={section}>
            <h2 className="text-lg font-extrabold tracking-tight">Restrictions</h2>
            {overview.restrictions.length === 0 ? (
              <p className="mt-2 text-sm text-ink-secondary">No restrictions.</p>
            ) : (
              <table className="mt-3 w-full text-sm">
                <thead>
                  <tr className="border-b border-white/10 bg-white/5 text-xs uppercase tracking-wide text-ink-muted">
                    <th className={th}>Account</th>
                    <th className={th}>Kind</th>
                    <th className={th}>Reason</th>
                    <th className={th}>Starts</th>
                    <th className={th}>Ends</th>
                    <th className={th}>Ended</th>
                    <th className={th}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {overview.restrictions.map((restriction) => (
                    <tr key={restriction.id} className="border-b border-white/10">
                      <td className={td}>{restriction.accountName ?? restriction.accountId.slice(0, 8)}</td>
                      <td className={td}>{restriction.kind}</td>
                      <td className={td}>{restriction.reason}</td>
                      <td className={td}>{dateTime(restriction.startsAt, timeZone)}</td>
                      <td className={td}>{restriction.endsAt ? dateTime(restriction.endsAt, timeZone) : 'Until restored'}</td>
                      <td className={td}>{restriction.endedAt ? dateTime(restriction.endedAt, timeZone) : '—'}</td>
                      <td className={td}>
                        {canAdmin && !restriction.endedAt && (
                          <form action={endRestrictionAction} className="flex items-end gap-1">
                            <input type="hidden" name="id" value={restriction.id} />
                            <input name="note" placeholder="Note" className={input} />
                            <button type="submit" className={button}>
                              End
                            </button>
                          </form>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <section className={section}>
            <h2 className="text-lg font-extrabold tracking-tight">Groups</h2>
            <p className="mt-1 text-xs text-ink-muted">
              Draft groups stay staff-only. Only an Administrator publishes or archives a group.
            </p>
            <ul className="mt-3 space-y-3">
              {overview.groups.map((group) => (
                <li key={group.id} className="rounded-xl border border-white/10 bg-white/[0.02] p-3 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{group.title}</span>
                    <span className="text-xs text-ink-muted">
                      /{group.slug} · {group.categoryName} · {group.state} · {group.memberCount} members ·{' '}
                      {group.postCount} posts
                    </span>
                    {canAdmin && group.state !== 'archived' && (
                      <form action={setGroupStateAction} className="ml-auto flex gap-2">
                        <input type="hidden" name="id" value={group.id} />
                        <input
                          type="hidden"
                          name="state"
                          value={group.state === 'published' ? 'archived' : 'published'}
                        />
                        <button type="submit" className={button}>
                          {group.state === 'published' ? 'Archive' : 'Publish'}
                        </button>
                      </form>
                    )}
                  </div>
                  {group.description && <p className="mt-1 text-ink-secondary">{group.description}</p>}
                  {canEditGroups && group.state !== 'archived' && (
                    <details className="mt-2">
                      <summary className="cursor-pointer text-xs font-semibold text-ink-secondary">Edit group</summary>
                      <form action={saveGroupAction} className="mt-2 grid gap-2 sm:grid-cols-2">
                        <input type="hidden" name="id" value={group.id} />
                        <label className="text-xs font-semibold">
                          Slug
                          <input name="slug" defaultValue={group.slug} required className={input} />
                        </label>
                        <label className="text-xs font-semibold">
                          Title
                          <input name="title" defaultValue={group.title} required maxLength={80} className={input} />
                        </label>
                        <label className="text-xs font-semibold">
                          Category
                          <select name="categoryId" defaultValue={group.categoryId} className={input}>
                            {overview.categories
                              .filter((category) => category.archivedAt === null || category.id === group.categoryId)
                              .map((category) => (
                                <option key={category.id} value={category.id}>
                                  {category.name}
                                </option>
                              ))}
                          </select>
                        </label>
                        <label className="text-xs font-semibold">
                          Description (≤ 300)
                          <input name="description" defaultValue={group.description} required maxLength={300} className={input} />
                        </label>
                        <label className="text-xs font-semibold sm:col-span-2">
                          Purpose (10–5000)
                          <textarea name="purpose" required rows={3} maxLength={5000} className={input} />
                        </label>
                        <label className="text-xs font-semibold sm:col-span-2">
                          Rules (optional, ≤ 4000)
                          <textarea name="rules" rows={2} maxLength={4000} className={input} />
                        </label>
                        <div className="sm:col-span-2">
                          <button type="submit" className={button}>
                            Save group
                          </button>
                        </div>
                      </form>
                    </details>
                  )}
                </li>
              ))}
            </ul>
            {canEditGroups && overview.categories.length > 0 && (
              <details className="mt-4">
                <summary className="cursor-pointer text-sm font-semibold">Create a group</summary>
                <form action={saveGroupAction} className="mt-2 grid gap-2 sm:grid-cols-2">
                  <label className="text-xs font-semibold">
                    Slug
                    <input name="slug" required className={input} placeholder="study-group-name" />
                  </label>
                  <label className="text-xs font-semibold">
                    Title
                    <input name="title" required maxLength={80} className={input} />
                  </label>
                  <label className="text-xs font-semibold">
                    Category
                    <select name="categoryId" className={input}>
                      {overview.categories
                        .filter((category) => category.archivedAt === null)
                        .map((category) => (
                          <option key={category.id} value={category.id}>
                            {category.name}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label className="text-xs font-semibold">
                    Description (≤ 300)
                    <input name="description" required maxLength={300} className={input} />
                  </label>
                  <label className="text-xs font-semibold sm:col-span-2">
                    Purpose (10–5000)
                    <textarea name="purpose" required rows={3} maxLength={5000} className={input} />
                  </label>
                  <label className="text-xs font-semibold sm:col-span-2">
                    Rules (optional)
                    <textarea name="rules" rows={2} maxLength={4000} className={input} />
                  </label>
                  <div className="sm:col-span-2">
                    <button type="submit" className={button}>
                      Create draft group
                    </button>
                  </div>
                </form>
              </details>
            )}
          </section>

          <section className={section}>
            <h2 className="text-lg font-extrabold tracking-tight">Purpose categories</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {overview.categories.map((category) => (
                <li key={category.id} className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{category.name}</span>
                  <span className="text-xs text-ink-muted">
                    /{category.slug} · order {category.sortOrder}
                    {category.archivedAt ? ' · archived' : ''}
                  </span>
                  {canEditGroups && !category.archivedAt && (
                    <form action={archiveCategoryAction} className="ml-auto">
                      <input type="hidden" name="id" value={category.id} />
                      <button type="submit" className={button}>
                        Archive
                      </button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
            {canEditGroups && (
              <details className="mt-3">
                <summary className="cursor-pointer text-sm font-semibold">Add a category</summary>
                <form action={saveCategoryAction} className="mt-2 grid gap-2 sm:grid-cols-3">
                  <label className="text-xs font-semibold">
                    Name
                    <input name="name" required maxLength={60} className={input} />
                  </label>
                  <label className="text-xs font-semibold">
                    Slug
                    <input name="slug" required className={input} />
                  </label>
                  <label className="text-xs font-semibold">
                    Sort order
                    <input name="sortOrder" type="number" min={0} max={100000} defaultValue={0} className={input} />
                  </label>
                  <div className="sm:col-span-3">
                    <button type="submit" className={button}>
                      Save category
                    </button>
                  </div>
                </form>
              </details>
            )}
          </section>

          <section className={section}>
            <h2 className="text-lg font-extrabold tracking-tight">Guideline versions</h2>
            <ul className="mt-3 space-y-1 text-sm">
              {overview.guidelines.length === 0 ? (
                <li className="text-ink-secondary">No guideline version is published yet.</li>
              ) : (
                overview.guidelines.map((guideline) => (
                  <li key={guideline.id} className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{guideline.title}</span>
                    <span className="text-xs text-ink-muted">
                      version {guideline.version}
                      {guideline.isCurrent ? ' · current' : ''} · {dateTime(guideline.publishedAt, timeZone)}
                    </span>
                  </li>
                ))
              )}
            </ul>
            {canAdmin && (
              <details className="mt-3">
                <summary className="cursor-pointer text-sm font-semibold">Publish a new version</summary>
                <p className="mt-1 text-xs text-ink-muted">
                  A new version needs a new acceptance from each learner before their next write.
                </p>
                <form action={publishGuidelinesAction} className="mt-2 grid gap-2">
                  <label className="text-xs font-semibold">
                    Version
                    <input name="version" required maxLength={40} className={input} placeholder="1.1" />
                  </label>
                  <label className="text-xs font-semibold">
                    Title
                    <input name="title" required maxLength={120} className={input} />
                  </label>
                  <label className="text-xs font-semibold">
                    Body (Markdown, 20–20000 characters)
                    <textarea name="bodyMd" required rows={6} maxLength={20000} className={input} />
                  </label>
                  <div>
                    <button type="submit" className={button}>
                      Publish version
                    </button>
                  </div>
                </form>
              </details>
            )}
            {!canAdmin && (
              <p className="mt-2 text-xs text-ink-muted">Only an Administrator publishes guidelines.</p>
            )}
          </section>
        </>
      )}
    </div>
  );
}
