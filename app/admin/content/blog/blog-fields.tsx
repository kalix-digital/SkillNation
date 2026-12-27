import type { AdminBlogPost, BlogTag } from '@/modules/blog';
import type { LibraryCategory } from '@/modules/library';

type CategoryOption = Pick<LibraryCategory, 'id' | 'name' | 'isActive'> | { id: string; name: string; isActive?: boolean };

function lines(values: string[] | undefined): string {
  return (values ?? []).join('\n');
}

/** Shared blog editor fields for create and edit (SN-FS-CH-001 F02/F03). Plain structured text only. */
export function BlogEditorFields({
  post,
  categories,
  tags,
  sectionSlots = 8,
}: {
  post?: AdminBlogPost;
  categories: CategoryOption[];
  tags: Pick<BlogTag, 'slug' | 'name'>[];
  sectionSlots?: number;
}) {
  const selectedTags = new Set(post?.tags.map((tag) => tag.slug) ?? []);
  const slots = Array.from({ length: sectionSlots }, (_, index) => index);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-xs">
          Title
          <input
            name="title"
            required
            minLength={5}
            maxLength={140}
            defaultValue={post?.title ?? ''}
            className="mt-1 w-full rounded-xl border border-white/10 bg-surface-base/60 px-2 py-1.5 text-sm placeholder:text-ink-muted"
          />
        </label>
        <label className="text-xs">
          Slug (lowercase words joined by hyphens{post?.publishedAt ? '; locked after first publish' : ''})
          <input
            name="slug"
            required
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            minLength={3}
            maxLength={100}
            defaultValue={post?.slug ?? ''}
            readOnly={Boolean(post?.publishedAt)}
            className="mt-1 w-full rounded-xl border border-white/10 bg-surface-base/60 px-2 py-1.5 text-sm placeholder:text-ink-muted"
          />
        </label>
        <label className="text-xs sm:col-span-2">
          Excerpt (20–320 characters, plain text)
          <textarea
            name="excerpt"
            required
            minLength={20}
            maxLength={320}
            rows={3}
            defaultValue={post?.excerpt ?? ''}
            className="mt-1 w-full rounded-xl border border-white/10 bg-surface-base/60 px-2 py-1.5 text-sm placeholder:text-ink-muted"
          />
        </label>
        <label className="text-xs">
          Category (active Library category; required to publish)
          <select
            name="categoryId"
            defaultValue={post?.category?.id ?? ''}
            className="mt-1 w-full rounded-xl border border-white/10 bg-surface-base/60 px-2 py-1.5 text-sm placeholder:text-ink-muted"
          >
            <option value="">No category yet</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
                {category.isActive === false ? ' (inactive)' : ''}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs">
          Author display name (required to publish)
          <input
            name="authorDisplayName"
            maxLength={80}
            defaultValue={post?.authorDisplayName ?? ''}
            className="mt-1 w-full rounded-xl border border-white/10 bg-surface-base/60 px-2 py-1.5 text-sm placeholder:text-ink-muted"
            placeholder="SkillNation Team"
          />
        </label>
        <label className="text-xs">
          Cover image (JPEG, PNG or WebP, up to 2 MB)
          <input
            name="cover"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="mt-1 w-full text-sm"
          />
          {post?.coverImagePath && (
            <span className="mt-1 block text-[11px] text-ink-muted">Current: {post.coverImagePath}</span>
          )}
        </label>
        <label className="text-xs">
          Cover alt text (required with the image)
          <input
            name="coverImageAlt"
            maxLength={300}
            defaultValue={post?.coverImageAlt ?? ''}
            className="mt-1 w-full rounded-xl border border-white/10 bg-surface-base/60 px-2 py-1.5 text-sm placeholder:text-ink-muted"
          />
        </label>
        <input type="hidden" name="coverImagePath" value={post?.coverImagePath ?? ''} />
        <label className="text-xs">
          SEO title (optional, up to 160)
          <input
            name="seoTitle"
            maxLength={160}
            defaultValue={post?.seoTitle ?? ''}
            className="mt-1 w-full rounded-xl border border-white/10 bg-surface-base/60 px-2 py-1.5 text-sm placeholder:text-ink-muted"
          />
        </label>
        <label className="text-xs">
          SEO description (optional, up to 160)
          <input
            name="seoDescription"
            maxLength={160}
            defaultValue={post?.seoDescription ?? ''}
            className="mt-1 w-full rounded-xl border border-white/10 bg-surface-base/60 px-2 py-1.5 text-sm placeholder:text-ink-muted"
          />
        </label>
      </div>

      <fieldset>
        <legend className="text-xs font-semibold">Tags (up to 8 active Library tags)</legend>
        {tags.length === 0 ? (
          <p className="mt-2 text-xs text-ink-muted">No active Library tags yet. Create them under Library first.</p>
        ) : (
          <div className="mt-2 flex flex-wrap gap-3">
            {tags.map((tag) => (
              <label key={tag.slug} className="inline-flex items-center gap-1.5 text-xs text-ink-secondary">
                <input type="checkbox" name="tags" value={tag.slug} defaultChecked={selectedTags.has(tag.slug)} />
                {tag.name}
              </label>
            ))}
          </div>
        )}
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="text-xs font-semibold">Body sections (plain text; headings, paragraphs and bullets)</legend>
        {slots.map((slot) => {
          const section = post?.bodySections[slot];
          return (
            <div key={slot} className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">Section {slot + 1}</p>
              <label className="mt-2 block text-xs">
                Heading (optional, up to 140)
                <input
                  name={`section-${slot}-heading`}
                  maxLength={140}
                  defaultValue={section?.heading ?? ''}
                  className="mt-1 w-full rounded-xl border border-white/10 bg-surface-base/60 px-2 py-1.5 text-sm placeholder:text-ink-muted"
                />
              </label>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                <label className="text-xs">
                  Paragraphs (one per line, up to 2,000 characters each)
                  <textarea
                    name={`section-${slot}-paragraphs`}
                    rows={3}
                    defaultValue={lines(section?.paragraphs)}
                    className="mt-1 w-full rounded-xl border border-white/10 bg-surface-base/60 px-2 py-1.5 text-sm placeholder:text-ink-muted"
                  />
                </label>
                <label className="text-xs">
                  Bullets (one per line, up to 300 characters each)
                  <textarea
                    name={`section-${slot}-bullets`}
                    rows={3}
                    defaultValue={lines(section?.bullets)}
                    className="mt-1 w-full rounded-xl border border-white/10 bg-surface-base/60 px-2 py-1.5 text-sm placeholder:text-ink-muted"
                  />
                </label>
              </div>
            </div>
          );
        })}
      </fieldset>
    </div>
  );
}
