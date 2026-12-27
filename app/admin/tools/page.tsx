import Link from 'next/link';
import { redirect } from 'next/navigation';
import { editTool, setToolsFeature, toggleTool } from '../actions';
import { AdminPageHeader } from '@/components/admin/admin-ui';
import { canAccess, canSwitchToolsVisibility, canWrite } from '@/lib/admin/guard';
import { getPageActor } from '@/lib/auth/page-actor';
import { toolsEnabled } from '@/lib/settings';
import { listCategories } from '@/modules/catalogue';
import { listAdminTools, toolCategoryLabel } from '@/modules/tools';

export const metadata = { title: 'Free Tools · Admin' };

/**
 * Free Tools registry (P14-3, SN-FS-TOOLS-001 F09–F13).
 *
 * The 20 tools are seeded inactive. Staff with `tool.manage` edit metadata, order and visibility;
 * a Moderator and Course Manager may read the list, but only managers see write controls. The
 * public hub flag is Administrator-only. Every write goes through a guarded database function
 * with an audit row (SN-BR-418).
 */
export const dynamic = 'force-dynamic';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminToolsPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const ok = Array.isArray(params.ok) ? params.ok[0] : params.ok;
  const error = Array.isArray(params.error) ? params.error[0] : params.error;

  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/admin/tools');
  if (!canAccess(actor, 'tools')) redirect('/admin?error=forbidden');

  const [tools, categories, publicOpen] = await Promise.all([
    listAdminTools(actor.id),
    listCategories().catch(() => []),
    toolsEnabled(),
  ]);
  const editable = canWrite(actor, 'tools');
  const canToggleVisibility = canSwitchToolsVisibility(actor);
  const activeCount = tools.filter((tool) => tool.isActive).length;

  return (
    <>
      <AdminPageHeader
        title="Free Tools"
        description="Manage tool descriptions, order, related course category and visibility. Tools are seeded inactive and open one at a time after verification."
        actions={
          publicOpen ? (
            <Link
              href="/tools"
              className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/10"
              target="_blank"
            >
              View public tools ↗
            </Link>
          ) : null
        }
      />

      {ok && (
        <p role="status" className="mt-4 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
          {ok}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-4 rounded-2xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {error}
        </p>
      )}

      <section className="mt-6 rounded-2xl border border-white/10 bg-surface-raised/80 p-5">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-violet-accent">Public hub</h2>
        <p className="mt-2 text-sm text-ink-secondary">
          {publicOpen
            ? `The hub is open. ${activeCount} of ${tools.length} tools are active and visible to visitors.`
            : `The hub is hidden. /tools returns 404 until an Administrator opens it (${activeCount} of ${tools.length} tools active).`}
        </p>
        {canToggleVisibility ? (
          <form action={setToolsFeature} className="mt-3">
            <input type="hidden" name="enabled" value={publicOpen ? 'false' : 'true'} />
            <button type="submit" className="btn-primary !py-2 text-xs">
              {publicOpen ? 'Hide Free Tools hub' : 'Open Free Tools hub'}
            </button>
          </form>
        ) : (
          <p className="mt-2 text-xs text-ink-muted">Only an Administrator can open or hide the hub.</p>
        )}
        {!editable && (
          <p className="mt-2 text-xs text-ink-muted">
            Your role has read-only access to the tool list.
          </p>
        )}
      </section>

      {tools.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-white/10 bg-surface-raised/80 p-8 text-center">
          <p className="text-base font-semibold">No tools in the registry yet</p>
          <p className="mt-2 text-sm text-ink-secondary">
            The migration seeds the first 20 tools. Run the tools migration to add them.
          </p>
        </div>
      ) : (
        <div
          role="region"
          aria-label="Free Tools table"
          tabIndex={0}
          className="mt-6 overflow-x-auto rounded-2xl border border-white/10 bg-surface-raised/80"
        >
          <table className="w-full text-left text-sm">
            <caption className="sr-only">
              Free Tools with category, order, related category, visibility and actions
            </caption>
            <thead className="bg-white/5 text-xs uppercase tracking-wide text-ink-muted">
              <tr>
                <th scope="col" className="px-4 py-3">Order</th>
                <th scope="col" className="px-4 py-3">Tool</th>
                <th scope="col" className="px-4 py-3">Category</th>
                <th scope="col" className="px-4 py-3">Related category</th>
                <th scope="col" className="px-4 py-3">Active</th>
                <th scope="col" className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {tools.map((tool) => (
                <tr key={tool.id} className="align-top">
                  <td className="px-4 py-3">{tool.position}</td>
                  <td className="px-4 py-3">
                    <p className="font-medium">{tool.name}</p>
                    <p className="text-xs text-ink-muted">{tool.slug}</p>
                    <p className="mt-1 max-w-xs text-xs text-ink-secondary">{tool.summary}</p>
                    {editable ? (
                      <details className="mt-2">
                        <summary className="cursor-pointer text-xs text-ink-secondary hover:text-ink-primary">
                          Edit metadata
                        </summary>
                        <form action={editTool} className="mt-2 grid min-w-[16rem] gap-2">
                          <input type="hidden" name="toolId" value={tool.id} />
                          <label className="text-xs">
                            Description
                            <textarea
                              name="description"
                              required
                              rows={5}
                              maxLength={4000}
                              defaultValue={tool.description}
                              className="mt-1 w-full rounded-lg border border-white/10 bg-surface-base/60 px-2 py-1.5 text-sm"
                            />
                          </label>
                          <label className="text-xs">
                            Related course category
                            <select
                              name="relatedCategorySlug"
                              defaultValue={tool.relatedCategorySlug ?? ''}
                              className="mt-1 w-full rounded-lg border border-white/10 bg-surface-base/60 px-2 py-1.5 text-sm"
                            >
                              <option value="">None</option>
                              {categories.map((category) => (
                                <option key={category.id} value={category.slug}>
                                  {category.name}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className="text-xs">
                            Order position
                            <input
                              name="position"
                              type="number"
                              required
                              min={0}
                              max={100000}
                              step={1}
                              defaultValue={tool.position}
                              className="mt-1 w-full rounded-lg border border-white/10 bg-surface-base/60 px-2 py-1.5 text-sm"
                            />
                          </label>
                          <button type="submit" className="btn-ghost !px-3 !py-1.5 text-xs">
                            Save changes
                          </button>
                        </form>
                      </details>
                    ) : (
                      <p className="mt-2 max-w-xs whitespace-pre-line text-xs text-ink-secondary">
                        {tool.description}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3">{toolCategoryLabel(tool.categoryKey)}</td>
                  <td className="px-4 py-3 text-xs text-ink-secondary">
                    {tool.relatedCategorySlug ?? '—'}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold ${tool.isActive ? 'bg-[#34D399]/20 text-[#6EE7B7]' : 'bg-white/10 text-ink-muted'}`}>
                      {tool.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-col items-start gap-2">
                      {editable && (
                        <form action={toggleTool}>
                          <input type="hidden" name="toolId" value={tool.id} />
                          <input type="hidden" name="isActive" value={tool.isActive ? 'false' : 'true'} />
                          <button type="submit" className="btn-ghost !px-3 !py-1 text-xs">
                            {tool.isActive ? 'Deactivate' : 'Activate'}
                          </button>
                        </form>
                      )}
                      {tool.isActive && publicOpen && (
                        <Link
                          href={`/tools/${tool.slug}`}
                          target="_blank"
                          className="text-xs font-semibold text-violet-accent hover:underline"
                        >
                          Open public tool ↗
                        </Link>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
