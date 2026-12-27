import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { changeBlogPostStatus, revertBlogPost, saveBlogPost } from '@/app/admin/actions';
import { AdminPageHeader, badgeFor } from '@/components/admin/admin-ui';
import { BlogEditorFields } from '../blog-fields';
import { canAccess, canWrite } from '@/lib/admin/guard';
import { getPageActor } from '@/lib/auth/page-actor';
import {
  formatBlogDate,
  getAdminBlogPost,
  listBlogVersions,
  readingMinutes,
  signBlogCover,
} from '@/modules/blog';
import { listAdminCategories, listAdminTags } from '@/modules/library';

export const metadata = { title: 'Edit post · Admin' };
export const dynamic = 'force-dynamic';

type Params = Promise<{ id: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? '';
}

export default async function AdminBlogEditorPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  const actor = await getPageActor();
  if (!canAccess(actor, 'blog')) redirect('/admin?error=forbidden');
  const writable = canWrite(actor, 'blog');
  const { id } = await params;
  const query = await searchParams;
  const error = first(query.error);
  const ok = first(query.ok);
  const preview = first(query.preview) === '1';

  const post = await getAdminBlogPost(actor.id, id);
  if (!post) notFound();

  const [versions, categories, tags] = await Promise.all([
    listBlogVersions(actor.id, id),
    writable ? listAdminCategories(actor.id) : Promise.resolve([]),
    writable ? listAdminTags(actor.id) : Promise.resolve([]),
  ]);
  const activeCategories = categories.filter((category) => category.isActive);
  const activeTags = tags.filter((tag) => tag.isActive);
  const sectionSlots = Math.min(40, Math.max(8, post.bodySections.length + 2));
  const coverUrl = preview ? await signBlogCover(post.coverImagePath) : null;

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin/content/blog" className="text-xs text-ink-muted hover:text-ink-primary">← Blog</Link>
        <div className="mt-4">
          <AdminPageHeader
            eyebrow="Blog post"
            title={post.title}
            description={`/${post.slug} · version ${post.version} · updated ${formatBlogDate(post.updatedAt)}`}
            actions={
              <>
                <span className={`inline-flex rounded-full px-3 py-1 text-xs font-bold capitalize ${badgeFor(post.status)}`}>
                  {post.status}
                </span>
                {post.status === 'published' && post.publishedAt && post.publishedAt <= new Date().toISOString() && (
                  <Link href={`/blog/${post.slug}`} className="btn-ghost text-xs" target="_blank">View live</Link>
                )}
                <Link href={preview ? `/admin/content/blog/${id}` : `/admin/content/blog/${id}?preview=1`} className="btn-ghost text-xs">
                  {preview ? 'Close preview' : 'Preview'}
                </Link>
              </>
            }
          />
        </div>
      </div>

      {error && <p role="alert" className="rounded-xl border border-red-400/40 bg-red-400/10 p-3 text-sm text-red-200">{error}</p>}
      {ok && <p role="status" className="rounded-xl border border-emerald-400/40 bg-emerald-400/10 p-3 text-sm text-emerald-200">{ok}</p>}

      {preview && (
        <section aria-label="Post preview" className="rounded-2xl border border-violet-accent/40 bg-surface-raised p-6">
          <p className="text-xs font-semibold uppercase tracking-wide text-violet-accent">Preview</p>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight">{post.title}</h2>
          <p className="mt-2 text-xs text-ink-muted">
            {post.publishedAt ? formatBlogDate(post.publishedAt) : 'Not published'}
            {post.authorDisplayName && <> · {post.authorDisplayName}</>}
            {' '}· {readingMinutes(post.bodySections)} min read
          </p>
          {coverUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={coverUrl} alt={post.coverImageAlt ?? post.title} className="mt-4 h-auto w-full rounded-2xl border border-white/10 object-cover" />
          )}
          <p className="mt-4 text-base leading-relaxed text-ink-secondary">{post.excerpt}</p>
          {post.bodySections.map((section, index) => (
            <section key={section.heading ?? `preview-${index}`} className="mt-6">
              {section.heading && <h3 className="text-lg font-bold tracking-tight">{section.heading}</h3>}
              {section.paragraphs?.map((paragraph, pIndex) => (
                <p key={pIndex} className="mt-2 text-sm leading-relaxed text-ink-secondary">{paragraph}</p>
              ))}
              {section.bullets && section.bullets.length > 0 && (
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-secondary">
                  {section.bullets.map((item, bIndex) => <li key={bIndex}>{item}</li>)}
                </ul>
              )}
            </section>
          ))}
        </section>
      )}

      {writable ? (
        <>
          <form action={saveBlogPost} encType="multipart/form-data" className="space-y-4 rounded-2xl border border-white/10 bg-surface-raised/80 p-4">
            <input type="hidden" name="postId" value={post.id} />
            <BlogEditorFields post={post} categories={activeCategories} tags={activeTags} sectionSlots={sectionSlots} />
            <button type="submit" className="btn-primary">Save new version</button>
          </form>

          <section className="rounded-2xl border border-white/10 bg-surface-raised/80 p-4">
            <h2 className="text-sm font-bold">Lifecycle</h2>
            <div className="mt-3 flex flex-wrap items-end gap-3">
              {post.status === 'draft' && (
                <>
                  <form action={changeBlogPostStatus}>
                    <input type="hidden" name="postId" value={post.id} />
                    <input type="hidden" name="returnTo" value="editor" />
                    <input type="hidden" name="action" value="publish" />
                    <button type="submit" className="btn-primary text-xs">Publish now</button>
                  </form>
                  <form action={changeBlogPostStatus} className="flex flex-wrap items-end gap-2">
                    <input type="hidden" name="postId" value={post.id} />
                    <input type="hidden" name="returnTo" value="editor" />
                    <input type="hidden" name="action" value="schedule" />
                    <label className="text-xs">
                      Schedule for
                      <input type="datetime-local" name="publishAt" required className="ml-2 rounded-lg border border-white/10 bg-surface-base/60 px-2 py-1 text-sm" />
                    </label>
                    <button type="submit" className="btn-ghost text-xs">Schedule</button>
                  </form>
                  <form action={changeBlogPostStatus}>
                    <input type="hidden" name="postId" value={post.id} />
                    <input type="hidden" name="returnTo" value="editor" />
                    <input type="hidden" name="action" value="delete_draft" />
                    <button type="submit" className="rounded-full border border-red-400/40 px-3 py-1.5 text-xs text-red-300">Delete draft</button>
                  </form>
                </>
              )}
              {post.status === 'published' && (
                <>
                  <form action={changeBlogPostStatus}>
                    <input type="hidden" name="postId" value={post.id} />
                    <input type="hidden" name="returnTo" value="editor" />
                    <input type="hidden" name="action" value="unpublish" />
                    <button type="submit" className="btn-ghost text-xs">Unpublish to draft</button>
                  </form>
                  <form action={changeBlogPostStatus}>
                    <input type="hidden" name="postId" value={post.id} />
                    <input type="hidden" name="returnTo" value="editor" />
                    <input type="hidden" name="action" value="archive" />
                    <button type="submit" className="btn-ghost text-xs">Archive</button>
                  </form>
                </>
              )}
              {post.status === 'archived' && (
                <form action={changeBlogPostStatus}>
                  <input type="hidden" name="postId" value={post.id} />
                  <input type="hidden" name="returnTo" value="editor" />
                  <input type="hidden" name="action" value="restore" />
                  <button type="submit" className="btn-ghost text-xs">Restore to draft</button>
                </form>
              )}
            </div>
            <p className="mt-3 text-xs text-ink-muted">
              Publishing needs a category, cover image with alt text, author and at least one body section. Scheduled posts appear publicly when the time is due.
            </p>
          </section>
        </>
      ) : (
        <p className="rounded-xl border border-amber-400/40 bg-amber-400/10 p-3 text-sm text-amber-300">
          Read only — Content Manager or Administrator can edit this post.
        </p>
      )}

      <section className="rounded-2xl border border-white/10 bg-surface-raised/80 p-4">
        <h2 className="text-sm font-bold">Version history</h2>
        {versions.length === 0 ? (
          <p className="mt-2 text-xs text-ink-muted">No versions recorded.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {versions.map((version) => (
              <li key={version.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.02] p-3 text-xs">
                <span>
                  <strong>v{version.version}</strong> · {version.title} · {formatBlogDate(version.savedAt)}
                  {version.publishedAt ? ` · published ${formatBlogDate(version.publishedAt)}` : ''}
                </span>
                {writable && version.version < post.version && (
                  <form action={revertBlogPost}>
                    <input type="hidden" name="postId" value={post.id} />
                    <input type="hidden" name="version" value={version.version} />
                    <button type="submit" className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs">Roll back to v{version.version}</button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
