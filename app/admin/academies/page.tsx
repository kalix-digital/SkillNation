import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  addAcademy,
  editAcademy,
  mapCategoryAcademy,
  moveAcademy,
  setAcademiesFeature,
  toggleAcademy,
} from '../actions';
import { AdminPageHeader } from '@/components/admin/admin-ui';
import { canAccess, canSwitchAcademyVisibility } from '@/lib/admin/guard';
import { getPageActor } from '@/lib/auth/page-actor';
import { academiesEnabled } from '@/lib/settings';
import { listAcademies, listCategories } from '@/modules/admin';

export const metadata = { title: 'Academies · Admin' };

/**
 * Academy taxonomy (P14-2, SN-FS-ACA-001 F01–F04, F10).
 *
 * Academies sit above categories. Every mutation goes through a guarded database function that
 * checks the staff role and writes an audit entry in the same transaction (SN-BR-410). There is no
 * delete control: an academy with categories can only be deactivated (SN-BR-404).
 */
export const dynamic = 'force-dynamic';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminAcademiesPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const ok = Array.isArray(params.ok) ? params.ok[0] : params.ok;
  const error = Array.isArray(params.error) ? params.error[0] : params.error;

  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/admin/academies');
  if (!canAccess(actor, 'academies')) redirect('/admin?error=forbidden');

  const [academies, categories, publicOpen] = await Promise.all([
    listAcademies(actor.id),
    listCategories(actor.id),
    academiesEnabled(),
  ]);
  const canToggleVisibility = canSwitchAcademyVisibility(actor);

  return (
    <>
      <AdminPageHeader
        title="Academies"
        description="Academies group categories. Every category belongs to one academy; deactivating an academy hides it publicly without changing courses or entitlements."
        actions={
          publicOpen ? (
            <Link
              href="/academies"
              className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/10"
              target="_blank"
            >
              View public academies ↗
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
            ? 'The academy hub is open. Public pages list only active academies and published courses.'
            : 'The academy hub is hidden. /academies returns 404 until an Administrator opens it.'}
        </p>
        {canToggleVisibility ? (
          <form action={setAcademiesFeature} className="mt-3">
            <input type="hidden" name="enabled" value={publicOpen ? 'false' : 'true'} />
            <button type="submit" className="btn-primary !py-2 text-xs">
              {publicOpen ? 'Hide academy hub' : 'Open academy hub'}
            </button>
          </form>
        ) : (
          <p className="mt-2 text-xs text-ink-muted">Only an Administrator can open or hide the hub.</p>
        )}
      </section>

      <form action={addAcademy} className="mt-6 grid gap-3 rounded-2xl border border-white/10 bg-surface-raised/80 p-5 sm:flex sm:flex-wrap sm:items-end">
        <label className="text-sm">
          <span className="block text-xs uppercase tracking-wide text-ink-muted">Slug</span>
          <input
            name="slug"
            required
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            minLength={2}
            maxLength={60}
            placeholder="agriculture"
            className="mt-1 w-full rounded-xl border border-white/10 bg-surface-base/60 px-3 py-2 text-sm placeholder:text-ink-muted sm:w-auto"
          />
        </label>
        <label className="text-sm">
          <span className="block text-xs uppercase tracking-wide text-ink-muted">Name</span>
          <input
            name="name"
            required
            minLength={2}
            maxLength={80}
            placeholder="Agriculture Academy"
            className="mt-1 w-full rounded-xl border border-white/10 bg-surface-base/60 px-3 py-2 text-sm placeholder:text-ink-muted sm:w-auto"
          />
        </label>
        <label className="text-sm">
          <span className="block text-xs uppercase tracking-wide text-ink-muted">Tagline</span>
          <input
            name="tagline"
            maxLength={120}
            placeholder="Optional"
            className="mt-1 w-full rounded-xl border border-white/10 bg-surface-base/60 px-3 py-2 text-sm placeholder:text-ink-muted sm:w-auto"
          />
        </label>
        <label className="text-sm">
          <span className="block text-xs uppercase tracking-wide text-ink-muted">Description</span>
          <input
            name="description"
            maxLength={2000}
            placeholder="Optional"
            className="mt-1 w-full rounded-xl border border-white/10 bg-surface-base/60 px-3 py-2 text-sm placeholder:text-ink-muted sm:w-auto"
          />
        </label>
        <button type="submit" className="btn-primary !py-2.5 w-full sm:w-auto">
          Add academy
        </button>
      </form>

      <div
        role="region"
        aria-label="Academies table"
        tabIndex={0}
        className="mt-6 overflow-x-auto rounded-2xl border border-white/10 bg-surface-raised/80"
      >
        <table className="w-full text-left text-sm">
          <caption className="sr-only">
            Academies with order, categories, published courses and active state
          </caption>
          <thead className="bg-white/5 text-xs uppercase tracking-wide text-ink-muted">
            <tr>
              <th scope="col" className="px-4 py-3">Order</th>
              <th scope="col" className="px-4 py-3">Name</th>
              <th scope="col" className="px-4 py-3">Categories</th>
              <th scope="col" className="px-4 py-3">Published courses</th>
              <th scope="col" className="px-4 py-3">Active</th>
              <th scope="col" className="px-4 py-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {academies.map((academy, index) => (
              <tr key={academy.id} className="align-top">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-1">
                    <form action={moveAcademy}>
                      <input type="hidden" name="academyId" value={academy.id} />
                      <input type="hidden" name="direction" value="up" />
                      <button
                        type="submit"
                        disabled={index === 0}
                        aria-label={`Move ${academy.name} up`}
                        className="rounded-lg border border-white/10 bg-surface-base/60 px-2 py-1 text-xs disabled:opacity-40"
                      >
                        ↑
                      </button>
                    </form>
                    <form action={moveAcademy}>
                      <input type="hidden" name="academyId" value={academy.id} />
                      <input type="hidden" name="direction" value="down" />
                      <button
                        type="submit"
                        disabled={index === academies.length - 1}
                        aria-label={`Move ${academy.name} down`}
                        className="rounded-lg border border-white/10 bg-surface-base/60 px-2 py-1 text-xs disabled:opacity-40"
                      >
                        ↓
                      </button>
                    </form>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <p className="font-medium">{academy.name}</p>
                  <p className="text-xs text-ink-muted">{academy.slug}</p>
                  {!academy.isActive && (
                    <span className="mt-1 inline-block rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] uppercase tracking-wide text-ink-muted">
                      Inactive
                    </span>
                  )}
                  <details className="mt-2">
                    <summary className="cursor-pointer text-xs text-ink-secondary hover:text-ink-primary">
                      Edit details
                    </summary>
                    <form action={editAcademy} className="mt-2 grid gap-2">
                      <input type="hidden" name="academyId" value={academy.id} />
                      <label className="text-xs">
                        Name
                        <input
                          name="name"
                          required
                          minLength={2}
                          maxLength={80}
                          defaultValue={academy.name}
                          className="mt-1 w-full rounded-lg border border-white/10 bg-surface-base/60 px-2 py-1.5 text-sm"
                        />
                      </label>
                      <label className="text-xs">
                        Tagline
                        <input
                          name="tagline"
                          maxLength={120}
                          defaultValue={academy.tagline ?? ''}
                          className="mt-1 w-full rounded-lg border border-white/10 bg-surface-base/60 px-2 py-1.5 text-sm"
                        />
                      </label>
                      <label className="text-xs">
                        Description
                        <textarea
                          name="description"
                          rows={3}
                          maxLength={2000}
                          defaultValue={academy.description ?? ''}
                          className="mt-1 w-full rounded-lg border border-white/10 bg-surface-base/60 px-2 py-1.5 text-sm"
                        />
                      </label>
                      <button type="submit" className="btn-ghost !px-3 !py-1.5 text-xs">
                        Save changes
                      </button>
                    </form>
                  </details>
                </td>
                <td className="px-4 py-3">{academy.categoryCount}</td>
                <td className="px-4 py-3">{academy.publishedCourseCount}</td>
                <td className="px-4 py-3">{academy.isActive ? 'Yes' : 'No'}</td>
                <td className="px-4 py-3">
                  <form action={toggleAcademy}>
                    <input type="hidden" name="academyId" value={academy.id} />
                    <input type="hidden" name="isActive" value={academy.isActive ? 'false' : 'true'} />
                    <button type="submit" className="btn-ghost !px-3 !py-1 text-xs">
                      {academy.isActive ? 'Deactivate' : 'Reactivate'}
                    </button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="mt-8 flex items-center gap-2 text-2xl font-extrabold tracking-tight">
        <span aria-hidden="true" className="h-1.5 w-8 rounded-full bg-ember-gradient" />
        Category mapping
      </h2>
      <p className="mt-1 text-sm text-ink-secondary">
        Each category belongs to exactly one academy. Moving a category does not move or hide its courses.
      </p>

      <div className="mt-4 overflow-x-auto rounded-2xl border border-white/10 bg-surface-raised/80">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Categories and their academy</caption>
          <thead className="bg-white/5 text-xs uppercase tracking-wide text-ink-muted">
            <tr>
              <th scope="col" className="px-4 py-3">Category</th>
              <th scope="col" className="px-4 py-3">Courses</th>
              <th scope="col" className="px-4 py-3">Academy</th>
              <th scope="col" className="px-4 py-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {categories.map((category) => (
              <tr key={category.id}>
                <td className="px-4 py-3">
                  <p className="font-medium">{category.name}</p>
                  <p className="text-xs text-ink-muted">{category.slug}</p>
                </td>
                <td className="px-4 py-3">{category.courseCount}</td>
                <td className="px-4 py-3">
                  <label className="sr-only" htmlFor={`academy-${category.id}`}>
                    Academy for {category.name}
                  </label>
                  <select
                    id={`academy-${category.id}`}
                    name="academyId"
                    form={`map-${category.id}`}
                    defaultValue={category.academyId}
                    className="rounded-lg border border-white/10 bg-surface-base/60 px-2 py-1.5 text-sm"
                  >
                    {academies.map((academy) => (
                      <option key={academy.id} value={academy.id}>
                        {academy.name}
                        {academy.isActive ? '' : ' (inactive)'}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-4 py-3">
                  <form id={`map-${category.id}`} action={mapCategoryAcademy}>
                    <input type="hidden" name="categoryId" value={category.id} />
                    <button type="submit" className="btn-ghost !px-3 !py-1 text-xs">
                      Save mapping
                    </button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
