import Link from 'next/link';
import { redirect } from 'next/navigation';
import { addBlogPost, changeBlogPostStatus } from '@/app/admin/actions';
import { BlogEditorFields } from './blog-fields';
import { canAccess, canWrite } from '@/lib/admin/guard';
import { getPageActor } from '@/lib/auth/page-actor';
import { formatBlogDate, listAdminBlogPosts } from '@/modules/blog';
import { listAdminCategories, listAdminTags } from '@/modules/library';

export const metadata = { title: 'Blog · Admin' };
export const dynamic = 'force-dynamic';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? '';
}

export default async function AdminBlogPage({ searchParams }: { searchParams: SearchParams }) {
  const actor = await getPageActor();
  if (!canAccess(actor, 'blog')) redirect('/admin?error=forbidden');
  const writable = canWrite(actor, 'blog');
  const params = await searchParams;
  const error = first(params.error);
  const ok = first(params.ok);

  const posts = await listAdminBlogPosts(actor.id);
  const categories = writable ? (await listAdminCategories(actor.id)).filter((category) => category.isActive) : [];
  const tags = writable ? (await listAdminTags(actor.id)).filter((tag) => tag.isActive) : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-ember-from">Content</p>
          <h1 className="text-2xl font-extrabold tracking-tight">Blog</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Draft, preview, schedule, publish, archive and roll back blog posts. Every save appends a version and an audit row.
          </p>
        </div>
        {!writable && (
          <p className="rounded-full border border-amber-400/40 bg-amber-400/10 px-3 py-1 text-xs text-amber-300">
            Read only — Content Manager or Administrator can edit posts
          </p>
        )}
      </div>

      {error && <p role="alert" className="rounded-xl border border-red-400/40 bg-red-400/10 p-3 text-sm text-red-200">{error}</p>}
      {ok && <p role="status" className="rounded-xl border border-emerald-400/40 bg-emerald-400/10 p-3 text-sm text-emerald-200">{ok}</p>}

      {posts.length === 0 ? (
        <div className="rounded-2xl border border-line-strong/70 bg-surface-raised p-6 text-sm text-ink-secondary">
          No blog posts yet.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-line-strong/70 bg-surface-raised">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-line-strong/70 text-xs uppercase tracking-wide text-ink-muted">
              <tr>
                <th className="px-4 py-3">Post</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Author</th>
                <th className="px-4 py-3">Published / scheduled</th>
                <th className="px-4 py-3">Updated</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {posts.map((post) => (
                <tr key={post.id} className="border-b border-line-strong/40 align-top">
                  <td className="px-4 py-3">
                    <Link href={`/admin/content/blog/${post.id}`} className="font-semibold text-ink-primary hover:text-ember-from">
                      {post.title}
                    </Link>
                    <p className="mt-0.5 text-xs text-ink-muted">/{post.slug} · v{post.version}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-surface-overlay px-2 py-0.5 text-xs capitalize">{post.status}</span>
                  </td>
                  <td className="px-4 py-3 text-ink-secondary">{post.category?.name ?? '—'}</td>
                  <td className="px-4 py-3 text-ink-secondary">{post.authorDisplayName ?? '—'}</td>
                  <td className="px-4 py-3 text-ink-secondary">
                    {post.status === 'published' && post.publishAt && post.publishAt > new Date().toISOString()
                      ? `Scheduled ${formatBlogDate(post.publishAt)}`
                      : post.publishedAt
                        ? formatBlogDate(post.publishedAt)
                        : post.publishAt
                          ? `Scheduled ${formatBlogDate(post.publishAt)}`
                          : '—'}
                  </td>
                  <td className="px-4 py-3 text-ink-secondary">{formatBlogDate(post.updatedAt)}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/admin/content/blog/${post.id}`} className="text-xs font-semibold text-ember-from">
                        {writable ? 'Edit' : 'View'}
                      </Link>
                      {writable && post.status === 'draft' && (
                        <>
                          <form action={changeBlogPostStatus}>
                            <input type="hidden" name="postId" value={post.id} />
                            <input type="hidden" name="action" value="publish" />
                            <button type="submit" className="rounded-full bg-ember-gradient px-3 py-1 text-xs font-semibold text-surface-base">Publish</button>
                          </form>
                          <form action={changeBlogPostStatus}>
                            <input type="hidden" name="postId" value={post.id} />
                            <input type="hidden" name="action" value="delete_draft" />
                            <button type="submit" className="rounded-full border border-red-400/40 px-3 py-1 text-xs text-red-300">Delete draft</button>
                          </form>
                        </>
                      )}
                      {writable && post.status === 'published' && (
                        <form action={changeBlogPostStatus}>
                          <input type="hidden" name="postId" value={post.id} />
                          <input type="hidden" name="action" value="unpublish" />
                          <button type="submit" className="rounded-full border border-line-strong px-3 py-1 text-xs">Unpublish</button>
                        </form>
                      )}
                      {writable && post.status === 'archived' && (
                        <form action={changeBlogPostStatus}>
                          <input type="hidden" name="postId" value={post.id} />
                          <input type="hidden" name="action" value="restore" />
                          <button type="submit" className="rounded-full border border-line-strong px-3 py-1 text-xs">Restore</button>
                        </form>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {writable && (
        <details className="rounded-2xl border border-line-strong/70 bg-surface-raised p-4" open={posts.length === 0}>
          <summary className="cursor-pointer text-sm font-bold">Create a draft post</summary>
          <form action={addBlogPost} encType="multipart/form-data" className="mt-4 space-y-4">
            <BlogEditorFields categories={categories} tags={tags} sectionSlots={4} />
            <button type="submit" className="btn-primary">Create draft</button>
          </form>
        </details>
      )}
    </div>
  );
}
