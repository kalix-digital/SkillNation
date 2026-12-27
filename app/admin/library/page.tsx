import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  addLibraryCategory,
  addLibraryResource,
  addLibraryTag,
  editLibraryCategory,
  editLibraryResource,
  editLibraryTag,
  setLibraryFeature,
  setLibraryStatus,
} from '../actions';
import { AdminPageHeader } from '@/components/admin/admin-ui';
import { canAccess, canSwitchLibraryVisibility, canWrite } from '@/lib/admin/guard';
import { getPageActor } from '@/lib/auth/page-actor';
import { libraryEnabled } from '@/lib/settings';
import { listAcademies } from '@/modules/admin';
import {
  RIGHTS_BASES,
  RESOURCE_TYPES,
  formatFileSize,
  listAdminCategories,
  listAdminResources,
  listAdminTags,
  missingPublishFields,
  resourceStatusLabel,
  resourceTypeLabel,
  rightsBasisLabel,
  type AdminResource,
} from '@/modules/library';

export const metadata = { title: 'Knowledge Library · Admin' };

/**
 * Knowledge Library console (P14-5, SN-FS-LIB-001 F01–F05, F12, F14, F18).
 *
 * Content Manager and Administrator create categories/tags, upload drafts, publish with a rights
 * attestation, archive, restore and take down with a reason. Course Manager and Moderator see the
 * read-only list. Every write goes through a guarded database function with an audit row.
 */
export const dynamic = 'force-dynamic';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function categoryOptions(categories: { id: string; name: string; isActive: boolean }[]) {
  return categories.map((category) => (
    <option key={category.id} value={category.id}>
      {category.name}
      {category.isActive ? '' : ' (inactive)'}
    </option>
  ));
}

function ResourceFields({
  resource,
  categories,
  academies,
}: {
  resource?: AdminResource;
  categories: { id: string; name: string; isActive: boolean }[];
  academies: { id: string; name: string; isActive: boolean }[];
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {!resource && (
        <label className="text-xs">
          Slug
          <input
            name="slug"
            required
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            minLength={3}
            maxLength={100}
            placeholder="study-timetable-guide"
            className="mt-1 w-full rounded-lg border border-white/10 bg-surface-base/60 px-2 py-1.5 text-sm"
          />
        </label>
      )}
      <label className="text-xs">
        Title
        <input
          name="title"
          required
          minLength={5}
          maxLength={140}
          defaultValue={resource?.title ?? ''}
          className="mt-1 w-full rounded-lg border border-white/10 bg-surface-base/60 px-2 py-1.5 text-sm"
        />
      </label>
      <label className="text-xs sm:col-span-2">
        Summary
        <textarea
          name="summary"
          required
          minLength={20}
          maxLength={320}
          rows={2}
          defaultValue={resource?.summary ?? ''}
          className="mt-1 w-full rounded-lg border border-white/10 bg-surface-base/60 px-2 py-1.5 text-sm"
        />
      </label>
      <label className="text-xs sm:col-span-2">
        Description (Markdown, shown as sanitised text)
        <textarea
          name="description"
          rows={5}
          maxLength={10000}
          defaultValue={resource?.description ?? ''}
          className="mt-1 w-full rounded-lg border border-white/10 bg-surface-base/60 px-2 py-1.5 text-sm"
        />
      </label>
      <label className="text-xs">
        Category
        <select
          name="categoryId"
          required
          defaultValue={resource?.categoryId ?? ''}
          className="mt-1 w-full rounded-lg border border-white/10 bg-surface-base/60 px-2 py-1.5 text-sm"
        >
          <option value="">Choose a category</option>
          {categoryOptions(categories)}
        </select>
      </label>
      <label className="text-xs">
        Academy (for related courses and filtering)
        <select
          name="academyId"
          defaultValue={resource?.academyId ?? ''}
          className="mt-1 w-full rounded-lg border border-white/10 bg-surface-base/60 px-2 py-1.5 text-sm"
        >
          <option value="">None</option>
          {academies.map((academy) => (
            <option key={academy.id} value={academy.id}>
              {academy.name}
              {academy.isActive ? '' : ' (inactive)'}
            </option>
          ))}
        </select>
      </label>
      <label className="text-xs">
        Resource type
        <select
          name="resourceType"
          required
          defaultValue={resource?.resourceType ?? 'pdf'}
          className="mt-1 w-full rounded-lg border border-white/10 bg-surface-base/60 px-2 py-1.5 text-sm"
        >
          {RESOURCE_TYPES.map((type) => (
            <option key={type} value={type}>
              {resourceTypeLabel(type)}
            </option>
          ))}
        </select>
      </label>
      <label className="text-xs">
        External https link (only for External link)
        <input
          name="externalUrl"
          type="url"
          defaultValue={resource?.externalUrl ?? ''}
          placeholder="https://"
          className="mt-1 w-full rounded-lg border border-white/10 bg-surface-base/60 px-2 py-1.5 text-sm"
        />
      </label>
      <label className="text-xs">
        Hosted file {resource ? '(optional replacement; PDF, DOCX, PPTX, XLSX, 25 MB)' : '(PDF, DOCX, PPTX, XLSX, 25 MB)'}
        <input
          name="file"
          type="file"
          accept=".pdf,.docx,.pptx,.xlsx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          className="mt-1 w-full rounded-lg border border-white/10 bg-surface-base/60 px-2 py-1.5 text-sm"
        />
        {resource?.fileName && (
          <span className="mt-1 block text-[11px] text-ink-muted">
            Current file: {resource.fileName}
            {resource.fileSizeBytes ? ` (${formatFileSize(resource.fileSizeBytes)})` : ''}
          </span>
        )}
      </label>
      <label className="text-xs">
        Cover image (JPEG, PNG or WebP, 2 MB; optional)
        <input
          name="cover"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="mt-1 w-full rounded-lg border border-white/10 bg-surface-base/60 px-2 py-1.5 text-sm"
        />
      </label>
      <label className="text-xs">
        Author
        <input
          name="authorName"
          required
          minLength={2}
          maxLength={120}
          defaultValue={resource?.authorName ?? ''}
          className="mt-1 w-full rounded-lg border border-white/10 bg-surface-base/60 px-2 py-1.5 text-sm"
        />
      </label>
      <label className="text-xs">
        Source
        <input
          name="sourceName"
          required
          minLength={2}
          maxLength={160}
          defaultValue={resource?.sourceName ?? ''}
          className="mt-1 w-full rounded-lg border border-white/10 bg-surface-base/60 px-2 py-1.5 text-sm"
        />
      </label>
      <label className="text-xs">
        Licence name
        <input
          name="licenceName"
          required
          minLength={2}
          maxLength={80}
          placeholder="CC BY 4.0"
          defaultValue={resource?.licenceName ?? ''}
          className="mt-1 w-full rounded-lg border border-white/10 bg-surface-base/60 px-2 py-1.5 text-sm"
        />
      </label>
      <label className="text-xs">
        Licence URL (https, optional)
        <input
          name="licenceUrl"
          type="url"
          defaultValue={resource?.licenceUrl ?? ''}
          placeholder="https://"
          className="mt-1 w-full rounded-lg border border-white/10 bg-surface-base/60 px-2 py-1.5 text-sm"
        />
      </label>
      <label className="text-xs">
        Rights basis
        <select
          name="rightsBasis"
          required
          defaultValue={resource?.rightsBasis ?? 'platform_authored'}
          className="mt-1 w-full rounded-lg border border-white/10 bg-surface-base/60 px-2 py-1.5 text-sm"
        >
          {RIGHTS_BASES.map((basis) => (
            <option key={basis} value={basis}>
              {rightsBasisLabel(basis)}
            </option>
          ))}
        </select>
      </label>
      <label className="text-xs">
        Tags (comma-separated slugs)
        <input
          name="tags"
          defaultValue={resource?.tags.map((tag) => tag.slug).join(', ') ?? ''}
          placeholder="study, exams"
          className="mt-1 w-full rounded-lg border border-white/10 bg-surface-base/60 px-2 py-1.5 text-sm"
        />
      </label>
      <label className="text-xs sm:col-span-2">
        Rights note (required at publish for Licensed or Permission granted)
        <textarea
          name="rightsNote"
          rows={3}
          maxLength={2000}
          defaultValue={resource?.rightsNote ?? ''}
          className="mt-1 w-full rounded-lg border border-white/10 bg-surface-base/60 px-2 py-1.5 text-sm"
        />
      </label>
      {resource && (
        <label className="flex items-start gap-2 text-xs sm:col-span-2">
          <input type="checkbox" name="confirmRights" value="true" className="mt-0.5" />
          <span>
            I confirm the rights basis again. This is required when the rights basis changes on a
            published resource.
          </span>
        </label>
      )}
    </div>
  );
}

export default async function AdminLibraryPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const ok = Array.isArray(params.ok) ? params.ok[0] : params.ok;
  const error = Array.isArray(params.error) ? params.error[0] : params.error;

  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/admin/library');
  if (!canAccess(actor, 'library')) redirect('/admin?error=forbidden');

  const [resources, categories, tags, academies, publicOpen] = await Promise.all([
    listAdminResources(actor.id),
    listAdminCategories(actor.id),
    listAdminTags(actor.id),
    listAcademies(actor.id).catch(() => []),
    libraryEnabled(),
  ]);
  const editable = canWrite(actor, 'library');
  const canToggleVisibility = canSwitchLibraryVisibility(actor);
  const publishedCount = resources.filter((resource) => resource.status === 'published').length;

  return (
    <>
      <AdminPageHeader
        title="Knowledge Library"
        description="Free licensed or SkillNation-authored resources only. Publishing requires author, source, licence, rights basis and a staff rights attestation. Files stay in private storage."
        actions={
          publicOpen ? (
            <Link
              href="/library"
              className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/10"
              target="_blank"
            >
              View public library ↗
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
        <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-muted">Public hub</h2>
        <p className="mt-2 text-sm text-ink-secondary">
          {publicOpen
            ? `The Library is open. ${publishedCount} published resource(s) are visible to visitors.`
            : `The Library is hidden. /library returns 404 until an Administrator opens it (${publishedCount} published resource(s) ready).`}
        </p>
        {canToggleVisibility ? (
          <form action={setLibraryFeature} className="mt-3">
            <input type="hidden" name="enabled" value={publicOpen ? 'false' : 'true'} />
            <button type="submit" className="btn-primary !py-2 text-xs">
              {publicOpen ? 'Hide Knowledge Library' : 'Open Knowledge Library'}
            </button>
          </form>
        ) : (
          <p className="mt-2 text-xs text-ink-muted">Only an Administrator can open or hide the Library.</p>
        )}
        {!editable && (
          <p className="mt-2 text-xs text-ink-muted">
            Your role has read-only access to the Library admin list.
          </p>
        )}
      </section>

      {editable && (
        <>
          <section className="mt-6 rounded-2xl border border-white/10 bg-surface-raised/80 p-5">
            <h2 className="text-base font-bold">Create draft resource</h2>
            <p className="mt-1 text-xs text-ink-muted">
              A draft is created only after the file upload succeeds. A failed upload leaves no resource row.
            </p>
            <form action={addLibraryResource} className="mt-4" encType="multipart/form-data">
              <ResourceFields categories={categories} academies={academies} />
              <button type="submit" className="btn-primary mt-4 !py-2.5 text-xs">
                Save draft
              </button>
            </form>
          </section>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <section className="rounded-2xl border border-white/10 bg-surface-raised/80 p-5">
              <h2 className="text-base font-bold">Categories</h2>
              <form action={addLibraryCategory} className="mt-3 grid gap-2 sm:grid-cols-3">
                <input
                  name="slug"
                  required
                  pattern="[a-z0-9]+(-[a-z0-9]+)*"
                  minLength={2}
                  maxLength={60}
                  placeholder="slug"
                  aria-label="Category slug"
                  className="rounded-lg border border-white/10 bg-surface-base/60 px-2 py-1.5 text-sm"
                />
                <input
                  name="name"
                  required
                  minLength={2}
                  maxLength={80}
                  placeholder="Name"
                  aria-label="Category name"
                  className="rounded-lg border border-white/10 bg-surface-base/60 px-2 py-1.5 text-sm"
                />
                <input
                  name="description"
                  maxLength={500}
                  placeholder="Description (optional)"
                  aria-label="Category description"
                  className="rounded-lg border border-white/10 bg-surface-base/60 px-2 py-1.5 text-sm"
                />
                <button type="submit" className="btn-ghost !px-3 !py-1.5 text-xs sm:col-span-3 sm:w-fit">
                  Add category
                </button>
              </form>
              {categories.length === 0 ? (
                <p className="mt-3 text-sm text-ink-secondary">No categories yet. Add the first one.</p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {categories.map((category) => (
                    <li key={category.id} className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
                      <p className="text-sm font-medium">
                        {category.name}{' '}
                        <span className="text-xs font-normal text-ink-muted">
                          ({category.slug}, {category.resourceCount ?? 0} resource(s))
                        </span>
                      </p>
                      <details className="mt-2">
                        <summary className="cursor-pointer text-xs text-ink-secondary hover:text-ink-primary">
                          Edit category
                        </summary>
                        <form action={editLibraryCategory} className="mt-2 grid gap-2">
                          <input type="hidden" name="categoryId" value={category.id} />
                          <input
                            name="name"
                            required
                            minLength={2}
                            maxLength={80}
                            defaultValue={category.name}
                            aria-label={`Name for ${category.name}`}
                            className="rounded-lg border border-white/10 bg-surface-base/60 px-2 py-1.5 text-sm"
                          />
                          <input
                            name="description"
                            maxLength={500}
                            defaultValue={category.description ?? ''}
                            placeholder="Description"
                            aria-label={`Description for ${category.name}`}
                            className="rounded-lg border border-white/10 bg-surface-base/60 px-2 py-1.5 text-sm"
                          />
                          <div className="flex gap-2">
                            <input
                              name="position"
                              type="number"
                              min={0}
                              step={1}
                              required
                              defaultValue={category.position}
                              aria-label={`Order for ${category.name}`}
                              className="w-20 rounded-lg border border-white/10 bg-surface-base/60 px-2 py-1.5 text-sm"
                            />
                            <select
                              name="isActive"
                              defaultValue={category.isActive ? 'true' : 'false'}
                              aria-label={`Active state for ${category.name}`}
                              className="rounded-lg border border-white/10 bg-surface-base/60 px-2 py-1.5 text-sm"
                            >
                              <option value="true">Active</option>
                              <option value="false">Inactive</option>
                            </select>
                          </div>
                          <button type="submit" className="btn-ghost !px-3 !py-1.5 text-xs">
                            Save category
                          </button>
                        </form>
                      </details>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-2xl border border-white/10 bg-surface-raised/80 p-5">
              <h2 className="text-base font-bold">Tags</h2>
              <form action={addLibraryTag} className="mt-3 grid gap-2 sm:grid-cols-3">
                <input
                  name="slug"
                  required
                  pattern="[a-z0-9]+(-[a-z0-9]+)*"
                  minLength={2}
                  maxLength={60}
                  placeholder="slug"
                  aria-label="Tag slug"
                  className="rounded-lg border border-white/10 bg-surface-base/60 px-2 py-1.5 text-sm"
                />
                <input
                  name="name"
                  required
                  minLength={2}
                  maxLength={40}
                  placeholder="Name"
                  aria-label="Tag name"
                  className="rounded-lg border border-white/10 bg-surface-base/60 px-2 py-1.5 text-sm"
                />
                <button type="submit" className="btn-ghost !px-3 !py-1.5 text-xs">
                  Add tag
                </button>
              </form>
              {tags.length === 0 ? (
                <p className="mt-3 text-sm text-ink-secondary">No tags yet. Add the first one.</p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {tags.map((tag) => (
                    <li key={tag.id} className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
                      <p className="text-sm font-medium">
                        {tag.name}{' '}
                        <span className="text-xs font-normal text-ink-muted">({tag.slug})</span>
                      </p>
                      <form action={editLibraryTag} className="mt-2 flex flex-wrap items-end gap-2">
                        <input type="hidden" name="tagId" value={tag.id} />
                        <label className="text-xs">
                          Name
                          <input
                            name="name"
                            required
                            minLength={2}
                            maxLength={40}
                            defaultValue={tag.name}
                            className="ml-2 rounded-lg border border-white/10 bg-surface-base/60 px-2 py-1.5 text-sm"
                          />
                        </label>
                        <label className="text-xs">
                          State
                          <select
                            name="isActive"
                            defaultValue={tag.isActive ? 'true' : 'false'}
                            className="ml-2 rounded-lg border border-white/10 bg-surface-base/60 px-2 py-1.5 text-sm"
                          >
                            <option value="true">Active</option>
                            <option value="false">Inactive</option>
                          </select>
                        </label>
                        <button type="submit" className="btn-ghost !px-3 !py-1.5 text-xs">
                          Save tag
                        </button>
                      </form>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}

      <h2 className="mt-8 flex items-center gap-2 text-2xl font-extrabold tracking-tight">
        <span aria-hidden="true" className="h-1.5 w-8 rounded-full bg-ember-gradient" />
        Resources
      </h2>
      {resources.length === 0 ? (
        <div className="mt-3 rounded-2xl border border-white/10 bg-surface-raised/80 p-8 text-center">
          <p className="text-base font-semibold">No resources yet</p>
          <p className="mt-2 text-sm text-ink-secondary">
            {editable
              ? 'Add a category, then create the first draft resource.'
              : 'No Library resources have been created yet.'}
          </p>
        </div>
      ) : (
        <div
          role="region"
          aria-label="Library resources table"
          tabIndex={0}
          className="mt-4 overflow-x-auto rounded-2xl border border-white/10 bg-surface-raised/80"
        >
          <table className="w-full text-left text-sm">
            <caption className="sr-only">
              Library resources with status, category, type, rights state and download count
            </caption>
            <thead className="bg-white/5 text-xs uppercase tracking-wide text-ink-muted">
              <tr>
                <th scope="col" className="px-4 py-3">Resource</th>
                <th scope="col" className="px-4 py-3">Status</th>
                <th scope="col" className="px-4 py-3">Category</th>
                <th scope="col" className="px-4 py-3">Type</th>
                <th scope="col" className="px-4 py-3">Rights</th>
                <th scope="col" className="px-4 py-3">Downloads</th>
                <th scope="col" className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {resources.map((resource) => {
                const missing = missingPublishFields(resource);
                return (
                  <tr key={resource.id} className="align-top">
                    <td className="px-4 py-3">
                      <p className="font-medium">{resource.title}</p>
                      <p className="text-xs text-ink-muted">{resource.slug}</p>
                      <p className="mt-1 max-w-sm text-xs text-ink-secondary">{resource.summary}</p>
                      {resource.status === 'published' && publicOpen && (
                        <Link
                          href={`/library/${resource.slug}`}
                          target="_blank"
                          className="mt-2 inline-block text-xs font-semibold text-violet-accent hover:underline"
                        >
                          Open public page ↗
                        </Link>
                      )}
                      {editable && (
                        <details className="mt-2">
                          <summary className="cursor-pointer text-xs text-ink-secondary hover:text-ink-primary">
                            Edit resource
                          </summary>
                          <form
                            action={editLibraryResource}
                            className="mt-2 min-w-[22rem] max-w-xl"
                            encType="multipart/form-data"
                          >
                            <input type="hidden" name="resourceId" value={resource.id} />
                            <ResourceFields
                              resource={resource}
                              categories={categories}
                              academies={academies}
                            />
                            <button type="submit" className="btn-ghost mt-3 !px-3 !py-1.5 text-xs">
                              Save changes
                            </button>
                          </form>
                        </details>
                      )}
                    </td>
                    <td className="px-4 py-3">{resourceStatusLabel(resource.status)}</td>
                    <td className="px-4 py-3">{resource.category.name}</td>
                    <td className="px-4 py-3">{resourceTypeLabel(resource.resourceType)}</td>
                    <td className="px-4 py-3">
                      <p>{rightsBasisLabel(resource.rightsBasis)}</p>
                      <p className="mt-1 text-xs text-ink-muted">
                        {resource.rightsConfirmedAt ? 'Attestation recorded' : 'Attestation missing'}
                      </p>
                      {resource.status === 'draft' && missing.length > 0 && (
                        <p className="mt-1 text-xs text-ink-secondary">
                          Missing: {missing.join(', ')}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3">{resource.downloadCount}</td>
                    <td className="px-4 py-3">
                      {editable ? (
                        <div className="flex min-w-[13rem] flex-col items-start gap-2">
                          {resource.status === 'draft' && (
                            <form action={setLibraryStatus} className="grid gap-1">
                              <input type="hidden" name="resourceId" value={resource.id} />
                              <input type="hidden" name="action" value="publish" />
                              <label className="flex items-start gap-1.5 text-[11px] text-ink-secondary">
                                <input type="checkbox" name="confirmRights" value="true" required className="mt-0.5" />
                                <span>I confirm I have the right to share this resource.</span>
                              </label>
                              <button type="submit" className="btn-primary !px-3 !py-1 text-xs">
                                Publish
                              </button>
                            </form>
                          )}
                          {resource.status === 'published' && (
                            <>
                              <form action={setLibraryStatus} className="grid gap-1">
                                <input type="hidden" name="resourceId" value={resource.id} />
                                <input type="hidden" name="action" value="archive" />
                                <input
                                  name="reason"
                                  required
                                  minLength={3}
                                  maxLength={500}
                                  placeholder="Archive reason"
                                  aria-label={`Archive reason for ${resource.title}`}
                                  className="w-full rounded-lg border border-white/10 bg-surface-base/60 px-2 py-1 text-xs"
                                />
                                <button type="submit" className="btn-ghost !px-3 !py-1 text-xs">
                                  Archive
                                </button>
                              </form>
                              <form action={setLibraryStatus} className="grid gap-1">
                                <input type="hidden" name="resourceId" value={resource.id} />
                                <input type="hidden" name="action" value="takedown" />
                                <input
                                  name="reason"
                                  required
                                  minLength={3}
                                  maxLength={500}
                                  placeholder="Takedown reason"
                                  aria-label={`Takedown reason for ${resource.title}`}
                                  className="w-full rounded-lg border border-white/10 bg-surface-base/60 px-2 py-1 text-xs"
                                />
                                <button type="submit" className="btn-ghost !px-3 !py-1 text-xs">
                                  Take down
                                </button>
                              </form>
                            </>
                          )}
                          {resource.status === 'archived' && (
                            <form action={setLibraryStatus} className="grid gap-1">
                              <input type="hidden" name="resourceId" value={resource.id} />
                              <input type="hidden" name="action" value="restore" />
                              <button type="submit" className="btn-ghost !px-3 !py-1 text-xs">
                                Restore to draft
                              </button>
                            </form>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-ink-muted">Read only</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
