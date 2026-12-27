import { redirect } from 'next/navigation';
import { AdminPageHeader } from '@/components/admin/admin-ui';
import { canManageStudio, canReadStudioAdmin } from '@/lib/admin/guard';
import { getPageActor } from '@/lib/auth/page-actor';
import { formatInstant } from '@/lib/time/format';
import { pageTimeZone } from '@/lib/time/server';
import {
  getAdminStudioOverview,
  listAdminStudioTemplates,
  starterTemplateDocument,
  type StudioAdminOverview,
  type StudioAdminTemplate,
} from '@/modules/studio';
import {
  moveTemplateAction,
  savePriceAction,
  saveTemplateAction,
  setFontEnabledAction,
  setStudioFeatureAction,
  setTemplateStatusAction,
} from './actions';

export const metadata = { title: 'Design Studio · Admin' };

/**
 * `/admin/studio` (P16-8, SN-FS-STU-001 §2, SN-UIS-001 §8, SN-API-184/185).
 *
 * Administrator manages the `feature_studio` switch, templates (create/edit/publish/archive/
 * reorder), the font registry enable switch and Studio prices; every write goes through an
 * audited database function. Finance Manager and Super Administrator read prices, queue and the
 * usage/cost report without any write control.
 */
export const dynamic = 'force-dynamic';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const input = 'mt-1 w-full rounded-xl border border-white/10 bg-surface-base/60 px-2 py-1.5 text-sm placeholder:text-ink-muted';
const button =
  'rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-ink-secondary transition-colors hover:border-white/25 hover:text-ink-primary';
const section = 'rounded-2xl border border-white/10 bg-surface-raised/80 p-5';
const th = 'px-3 py-2 text-left';
const td = 'px-3 py-2';

function dateTime(iso: string, timeZone: string | null): string {
  return formatInstant(
    iso,
    { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' },
    'en-GB',
    timeZone,
  );
}

export default async function AdminStudioPage({ searchParams }: { searchParams: SearchParams }) {
  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/admin/studio');
  if (!canReadStudioAdmin(actor)) redirect('/admin?error=forbidden');
  const timeZone = await pageTimeZone();
  const manage = canManageStudio(actor);

  const params = await searchParams;
  const okMessage = typeof params.ok === 'string' ? params.ok : null;
  const errorMessage = typeof params.error === 'string' ? params.error : null;

  const [overviewResult, templatesResult] = await Promise.all([
    getAdminStudioOverview(actor.id),
    manage ? listAdminStudioTemplates(actor.id) : Promise.resolve(null),
  ]);
  const overview: StudioAdminOverview | null = overviewResult.ok ? overviewResult.value : null;
  const templates: StudioAdminTemplate[] =
    templatesResult && templatesResult.ok ? templatesResult.value : [];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Design"
        title="Design Studio"
        description="Studio switch, templates, approved fonts, prices, queue depth and usage. Credits are usage units only — there is no cash-out or transfer path."
        actions={
          !manage ? (
            <p className="rounded-full border border-amber-400/40 bg-amber-400/10 px-3 py-1 text-xs text-amber-300">
              Read-only view for Finance and Super Administrator
            </p>
          ) : null
        }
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
          The Studio overview could not be read.
        </p>
      ) : (
        <>
          <section className={section}>
            <h2 className="flex items-center gap-2 text-lg font-extrabold tracking-tight">
              <span aria-hidden="true" className="h-1.5 w-6 rounded-full bg-ember-gradient" />
              Studio switch
            </h2>
            <p className="mt-1 text-sm text-ink-secondary">
              <code>feature_studio</code> is currently <strong>{overview.featureStudio ? 'ON' : 'OFF'}</strong>.
              Every Studio route and page answers 404 while it is off. It stays off until the SN-QG-001 §5.6
              release gate is signed.
            </p>
            {manage && (
              <form action={setStudioFeatureAction} className="mt-3 flex flex-wrap items-end gap-2">
                <label className="text-xs">
                  Studio feature
                  <select name="enabled" className={input} defaultValue={overview.featureStudio ? 'true' : 'false'}>
                    <option value="false">Off</option>
                    <option value="true">On</option>
                  </select>
                </label>
                <button className={button} type="submit">
                  Save switch
                </button>
              </form>
            )}
          </section>

          <section className={section}>
            <h2 className="flex items-center gap-2 text-lg font-extrabold tracking-tight">
              <span aria-hidden="true" className="h-1.5 w-12 rounded-full bg-ember-gradient" />
              Templates
            </h2>
            <p className="mt-1 text-xs text-ink-muted">
              Published templates appear on `/studio/templates`. Using a template copies its document into a new
              project, so later template changes never alter existing projects. Every save is audited.
            </p>
            {templates.length === 0 ? (
              <p className="mt-3 text-sm text-ink-secondary">No templates exist yet.</p>
            ) : (
              <ul className="mt-3 space-y-4">
                {templates.map((template) => (
                  <li key={template.id} className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="text-sm font-semibold">{template.title}</p>
                      <p className="text-xs text-ink-muted">
                        {template.status} · position {template.position} · updated {dateTime(template.updatedAt, timeZone)}
                      </p>
                    </div>
                    {manage && (
                      <>
                        <form action={saveTemplateAction} className="mt-3 grid gap-2 sm:grid-cols-2">
                          <input type="hidden" name="id" value={template.id} />
                          <label className="text-xs">
                            Title
                            <input name="title" className={input} defaultValue={template.title} required maxLength={120} />
                          </label>
                          <label className="text-xs">
                            Slug
                            <input
                              name="slug"
                              className={input}
                              defaultValue={template.slug}
                              required
                              pattern="[a-z0-9][a-z0-9-]{1,78}[a-z0-9]"
                            />
                          </label>
                          <label className="text-xs">
                            Category
                            <input name="category" className={input} defaultValue={template.category} required maxLength={60} />
                          </label>
                          <label className="text-xs">
                            Position
                            <input
                              name="position"
                              type="number"
                              min={0}
                              max={100000}
                              className={input}
                              defaultValue={template.position}
                              required
                            />
                          </label>
                          <label className="text-xs sm:col-span-2">
                            Status
                            <select name="status" className={input} defaultValue={template.status}>
                              <option value="draft">Draft</option>
                              <option value="published">Published</option>
                              <option value="archived">Archived</option>
                            </select>
                          </label>
                          <label className="text-xs sm:col-span-2">
                            Document (schema v1 JSON; leave blank to keep the current document)
                            <textarea
                              name="document"
                              className={`${input} font-mono text-xs`}
                              rows={4}
                              defaultValue={JSON.stringify(template.document)}
                            />
                          </label>
                          <div className="sm:col-span-2">
                            <button className={button} type="submit">
                              Save template
                            </button>
                          </div>
                        </form>
                        <div className="mt-2 flex flex-wrap items-end gap-2">
                          {template.status !== 'published' && (
                            <form action={setTemplateStatusAction}>
                              <input type="hidden" name="id" value={template.id} />
                              <input type="hidden" name="status" value="published" />
                              <button className={button} type="submit">
                                Publish
                              </button>
                            </form>
                          )}
                          {template.status !== 'archived' && (
                            <form action={setTemplateStatusAction}>
                              <input type="hidden" name="id" value={template.id} />
                              <input type="hidden" name="status" value="archived" />
                              <button className={button} type="submit">
                                Archive
                              </button>
                            </form>
                          )}
                          <form action={moveTemplateAction}>
                            <input type="hidden" name="id" value={template.id} />
                            <input type="hidden" name="position" value={Math.max(0, template.position - 1)} />
                            <button className={button} type="submit" aria-label={`Move ${template.title} up`}>
                              Move up
                            </button>
                          </form>
                          <form action={moveTemplateAction}>
                            <input type="hidden" name="id" value={template.id} />
                            <input type="hidden" name="position" value={template.position + 1} />
                            <button className={button} type="submit" aria-label={`Move ${template.title} down`}>
                              Move down
                            </button>
                          </form>
                        </div>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {manage && (
              <details className="mt-4 rounded-xl border border-white/10 bg-white/[0.02] p-4">
                <summary className="cursor-pointer text-sm font-semibold">Create a template</summary>
                <form action={saveTemplateAction} className="mt-3 grid gap-2 sm:grid-cols-2">
                  <label className="text-xs">
                    Title
                    <input name="title" className={input} required maxLength={120} />
                  </label>
                  <label className="text-xs">
                    Slug
                    <input
                      name="slug"
                      className={input}
                      required
                      pattern="[a-z0-9][a-z0-9-]{1,78}[a-z0-9]"
                      placeholder="event-flyer-starter"
                    />
                  </label>
                  <label className="text-xs">
                    Category
                    <input name="category" className={input} required maxLength={60} placeholder="flyer" />
                  </label>
                  <label className="text-xs">
                    Position
                    <input name="position" type="number" min={0} max={100000} className={input} defaultValue={0} />
                  </label>
                  <label className="text-xs sm:col-span-2">
                    Status
                    <select name="status" className={input} defaultValue="draft">
                      <option value="draft">Draft</option>
                      <option value="published">Published</option>
                    </select>
                  </label>
                  <label className="text-xs sm:col-span-2">
                    Starter document (schema v1 JSON)
                    <textarea
                      name="document"
                      className={`${input} font-mono text-xs`}
                      rows={5}
                      defaultValue={JSON.stringify(starterTemplateDocument())}
                    />
                  </label>
                  <div className="sm:col-span-2">
                    <button className={button} type="submit">
                      Create template
                    </button>
                  </div>
                </form>
              </details>
            )}
          </section>

          <section className={section}>
            <h2 className="flex items-center gap-2 text-lg font-extrabold tracking-tight">
              <span aria-hidden="true" className="h-1.5 w-12 rounded-full bg-ember-gradient" />
              Font registry
            </h2>
            <p className="mt-1 text-xs text-ink-muted">
              Only self-hosted fonts with recorded licence evidence can be enabled. User font uploads do not exist
              in R7. Every change is audited.
            </p>
            <div className="mt-3 overflow-x-auto rounded-2xl border border-white/10 bg-surface-base/40">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="border-b border-white/10 bg-white/5 text-xs uppercase tracking-wide text-ink-muted">
                    <th className={th}>Font</th>
                    <th className={th}>Weight</th>
                    <th className={th}>Licence evidence</th>
                    <th className={th}>Enabled</th>
                    {manage && <th className={th}>Action</th>}
                  </tr>
                </thead>
                <tbody>
                  {overview.fonts.map((font) => (
                    <tr key={font.id} className="border-b border-white/10 last:border-0">
                      <td className={td}>
                        {font.family} <span className="text-xs text-ink-muted">({font.id})</span>
                      </td>
                      <td className={td}>{font.weight}</td>
                      <td className={td}>
                        {font.licence}
                        {font.licenceSourceUrl ? (
                          <>
                            {' · '}
                            <a
                              href={font.licenceSourceUrl}
                              className="underline hover:text-ink-primary"
                              rel="noreferrer noopener"
                              target="_blank"
                            >
                              source
                            </a>
                          </>
                        ) : (
                          ' · no source'
                        )}
                      </td>
                      <td className={td}>{font.isEnabled ? 'Yes' : 'No'}</td>
                      {manage && (
                        <td className={td}>
                          <form action={setFontEnabledAction} className="flex items-center gap-1">
                            <input type="hidden" name="fontId" value={font.id} />
                            <input type="hidden" name="enabled" value={font.isEnabled ? 'false' : 'true'} />
                            <button className={button} type="submit">
                              {font.isEnabled ? 'Disable' : 'Enable'}
                            </button>
                          </form>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className={section}>
            <h2 className="flex items-center gap-2 text-lg font-extrabold tracking-tight">
              <span aria-hidden="true" className="h-1.5 w-12 rounded-full bg-ember-gradient" />
              Studio prices
            </h2>
            <p className="mt-1 text-xs text-ink-muted">
              Prices come from the audited Studio rate table and apply to future holds only. A job needs its
              operation active with a price row; the seeded rows are inactive at zero cost.
            </p>
            <div className="mt-3 overflow-x-auto rounded-2xl border border-white/10 bg-surface-base/40">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="border-b border-white/10 bg-white/5 text-xs uppercase tracking-wide text-ink-muted">
                    <th className={th}>Operation</th>
                    <th className={th}>Credit cost</th>
                    <th className={th}>Active</th>
                    {manage && <th className={th}>Change</th>}
                  </tr>
                </thead>
                <tbody>
                  {overview.pricing.map((row) => (
                    <tr key={row.operation} className="border-b border-white/10 last:border-0">
                      <td className={td}>{row.operation}</td>
                      <td className={td}>{row.creditCost}</td>
                      <td className={td}>{row.isActive ? 'Yes' : 'No'}</td>
                      {manage && (
                        <td className={td}>
                          <form action={savePriceAction} className="flex flex-wrap items-end gap-2">
                            <input type="hidden" name="operation" value={row.operation} />
                            <label className="text-xs">
                              Credits
                              <input
                                name="creditCost"
                                type="number"
                                min={0}
                                max={100000}
                                className={`${input} w-24`}
                                defaultValue={row.creditCost}
                                required
                              />
                            </label>
                            <label className="text-xs">
                              Active
                              <select name="isActive" className={`${input} w-24`} defaultValue={row.isActive ? 'true' : 'false'}>
                                <option value="false">No</option>
                                <option value="true">Yes</option>
                              </select>
                            </label>
                            <button className={button} type="submit">
                              Save
                            </button>
                          </form>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className={section}>
            <h2 className="flex items-center gap-2 text-lg font-extrabold tracking-tight">
              <span aria-hidden="true" className="h-1.5 w-12 rounded-full bg-ember-gradient" />
              Queue and usage
            </h2>
            <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              {(
                [
                  ['Total jobs', overview.queue.total],
                  ['Queued', overview.queue.queued],
                  ['Running', overview.queue.running],
                  ['Failed', overview.queue.failed],
                  ['Succeeded', overview.queue.succeeded],
                  ['Cancelled', overview.queue.cancelled],
                  ['Credits held', overview.usage.creditsHeld],
                  ['Credits captured', overview.usage.creditsCaptured],
                ] as [string, number][]
              ).map(([label, value]) => (
                <div key={label} className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
                  <dt className="text-xs text-ink-muted">{label}</dt>
                  <dd className="mt-1 text-lg font-semibold">{value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-xs text-ink-muted">
              Credits released: {overview.usage.creditsReleased}. Provider cost and margin:{' '}
              <strong>not recorded</strong>. {overview.usage.costNote}
            </p>
            {overview.usage.jobsByKind.length > 0 && (
              <div className="mt-3 overflow-x-auto rounded-2xl border border-white/10 bg-surface-base/40">
                <table className="min-w-full text-sm">
                  <thead>
                    <tr className="border-b border-white/10 bg-white/5 text-xs uppercase tracking-wide text-ink-muted">
                      <th className={th}>Kind</th>
                      <th className={th}>Status</th>
                      <th className={th}>Jobs</th>
                    </tr>
                  </thead>
                  <tbody>
                    {overview.usage.jobsByKind.map((row) => (
                      <tr key={`${row.kind}-${row.status}`} className="border-b border-white/10 last:border-0">
                        <td className={td}>{row.kind}</td>
                        <td className={td}>{row.status}</td>
                        <td className={td}>{row.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
