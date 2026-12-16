import { redirect } from 'next/navigation';
import { addCategory, toggleCategory } from '../actions';
import { canAccess } from '@/lib/admin/guard';
import { getPageActor } from '@/lib/auth/page-actor';
import { listAcademies, listCategories } from '@/modules/admin';

export const metadata = { title: 'Categories · Admin' };

/** Taxonomy (SN-FS-ADM-F33). Deactivation is refused by the catalogue UI, not by deleting rows. */
export const dynamic = 'force-dynamic';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminCategoriesPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const ok = Array.isArray(params.ok) ? params.ok[0] : params.ok;
  const error = Array.isArray(params.error) ? params.error[0] : params.error;

  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/admin/categories');
  // Taxonomy is Administrator and Course Manager work; the layout admits every staff role.
  if (!canAccess(actor, 'categories')) redirect('/admin?error=forbidden');

  const [categories, academies] = await Promise.all([listCategories(actor.id), listAcademies(actor.id)]);

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Categories</h1>

      {ok && <p className="mt-3 text-sm text-ember-from">{ok}</p>}
      {error && (
        <p role="alert" className="mt-3 text-sm text-ink-secondary">
          {error}
        </p>
      )}

      <form action={addCategory} className="mt-5 grid gap-3 sm:flex sm:flex-wrap sm:items-end">
        <label className="text-sm">
          <span className="block text-xs uppercase tracking-wide text-ink-muted">Slug</span>
          <input
            name="slug"
            required
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            placeholder="product-design"
            className="mt-1 w-full rounded border border-line-strong bg-surface-raised px-3 py-2 text-sm sm:w-auto"
          />
        </label>
        <label className="text-sm">
          <span className="block text-xs uppercase tracking-wide text-ink-muted">Name</span>
          <input
            name="name"
            required
            minLength={2}
            maxLength={60}
            placeholder="Product Design"
            className="mt-1 w-full rounded border border-line-strong bg-surface-raised px-3 py-2 text-sm sm:w-auto"
          />
        </label>
        <label className="text-sm">
          <span className="block text-xs uppercase tracking-wide text-ink-muted">Description</span>
          <input
            name="description"
            placeholder="Optional"
            className="mt-1 w-full rounded border border-line-strong bg-surface-raised px-3 py-2 text-sm sm:w-auto"
          />
        </label>
        <label className="text-sm">
          <span className="block text-xs uppercase tracking-wide text-ink-muted">Academy</span>
          <select
            name="academyId"
            required
            defaultValue=""
            className="mt-1 w-full rounded border border-line-strong bg-surface-raised px-3 py-2 text-sm sm:w-auto"
          >
            <option value="" disabled>
              Choose an academy
            </option>
            {academies.map((academy) => (
              <option key={academy.id} value={academy.id}>
                {academy.name}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="btn-primary !py-2.5 w-full sm:w-auto">
          Add category
        </button>
      </form>

      <div
        role="region"
        aria-label="Categories table"
        tabIndex={0}
        className="mt-6 overflow-x-auto rounded-card border border-surface-line"
      >
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Categories with slug, course count and active state</caption>
          <thead className="bg-surface-raised text-xs uppercase tracking-wide text-ink-muted">
            <tr>
              <th scope="col" className="px-4 py-3">Name</th>
              <th scope="col" className="px-4 py-3">Slug</th>
              <th scope="col" className="px-4 py-3">Academy</th>
              <th scope="col" className="px-4 py-3">Courses</th>
              <th scope="col" className="px-4 py-3">Active</th>
              <th scope="col" className="px-4 py-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-line">
            {categories.map((category) => (
              <tr key={category.id}>
                <td className="px-4 py-3 font-medium">{category.name}</td>
                <td className="px-4 py-3 text-xs text-ink-muted">{category.slug}</td>
                <td className="px-4 py-3">{category.academyName}</td>
                <td className="px-4 py-3">{category.courseCount}</td>
                <td className="px-4 py-3">{category.isActive ? 'Yes' : 'No'}</td>
                <td className="px-4 py-3">
                  <form action={toggleCategory}>
                    <input type="hidden" name="categoryId" value={category.id} />
                    <input type="hidden" name="isActive" value={category.isActive ? 'false' : 'true'} />
                    <button type="submit" className="btn-ghost !px-3 !py-1 text-xs">
                      {category.isActive ? 'Deactivate' : 'Reactivate'}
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
