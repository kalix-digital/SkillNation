import { fail, ok, serverError } from '@/lib/http/response';
import { libraryEnabled } from '@/lib/settings';
import { findPublicBlogPost, listRelatedBlogPosts } from '@/modules/blog';
import { listRelatedResourcesForBlog } from '@/modules/library';

export const dynamic = 'force-dynamic';

/** GET /api/v1/blog/{slug} (SN-API-129, SN-FS-CH-001 F09/F14). */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
): Promise<Response> {
  const { slug } = await params;
  try {
    const post = await findPublicBlogPost(slug);
    if (!post) return fail(404, 'not_found', 'That blog post does not exist.');

    const [relatedPosts, relatedResources] = await Promise.all([
      listRelatedBlogPosts(post, 3).catch(() => []),
      (async () => {
        if (!(await libraryEnabled())) return [];
        return listRelatedResourcesForBlog(
          post.category?.slug ?? null,
          post.tags.map((tag) => tag.slug),
          4,
        ).catch(() => []);
      })(),
    ]);

    return ok({ post, relatedPosts, relatedResources });
  } catch {
    return serverError();
  }
}
