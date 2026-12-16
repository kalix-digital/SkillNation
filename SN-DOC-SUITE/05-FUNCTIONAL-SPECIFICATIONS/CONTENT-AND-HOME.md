# Functional Specification — Admin Blog and Homepage Hub (SN-MOD-018, SN-MOD-001)

| Field | Value |
|---|---|
| Document ID | SN-FS-CH-001 |
| Modules | SN-MOD-018 (CMS — blog extension), SN-MOD-001 (public website, homepage, navigation, search) |
| Version | 1.0 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Product Owner |
| Classification | Internal — Confidential |
| Date | 18 December 2026 |
| Release | R5 (P14-6) |
| Related | SN-CR-011, SN-SIP-001, SN-FS-ACA-001, SN-FS-TOOLS-001, SN-FS-LIB-001, SN-FS-OTH-001, SN-DBD-001 |

---

## 1. PURPOSE

Two connected changes in Release 5:

1. **Admin blog.** Move blog posts out of the compiled file `lib/content/posts.ts` into admin-managed content with
   drafts, preview, scheduling, version history and Category/Tag links shared with the Knowledge Library.
2. **Homepage and navigation hub.** Turn the homepage into a discovery hub and add a unified search across
   courses, tools, Library resources and articles. Sections appear only when real data exists. No fake counters,
   quotes, waitlists or forms that save nothing.

---

## 2. ACTORS

| Actor | Access |
|---|---|
| Visitor / learner | Read published posts, search, browse the homepage hub and navigation |
| Content Manager | Create, edit, preview, schedule, publish, unpublish and archive blog posts (`blog.manage`) |
| Administrator | Same as Content Manager plus settings and flags |
| Course Manager / Moderator | Read-only view of the blog admin list |
| Instructor | No blog administration; may have a public author byline |

---

## 3. DATA OWNED

- **Blog:** `content.blog_posts`, `content.blog_post_versions` (append-only), `content.blog_post_tags`. Blog post
  categories reference `library.categories`; tags reference `library.tags`, both owned by the Knowledge Library
  module (SN-DBD-001 §12.7).
- **Homepage/search:** no new source tables. The hub reads existing published projections; search reads published
  courses, active tools, published Library resources and published blog posts through their owning module services.

---

## PART A — ADMIN BLOG

## 4. FUNCTIONAL REQUIREMENTS (BLOG)

| ID | Function | Release |
|---|---|---|
| SN-FS-CH-F01 | Blog posts live in `content.blog_posts`; the public site no longer reads post copy from compiled TypeScript | R5 |
| SN-FS-CH-F02 | Content Manager creates and edits a post: title, slug, excerpt, cover image, cover alt text, body sections, category, tags, author display name, SEO title and description | R5 |
| SN-FS-CH-F03 | Post body uses the same structured text model as CMS pages (ordered sections with heading, paragraphs, bullets); raw HTML and scripts are never accepted or rendered | R5 |
| SN-FS-CH-F04 | Every save appends a version to `content.blog_post_versions`; rollback copies an old version forward as a new version | R5 |
| SN-FS-CH-F05 | Editor preview renders the post exactly as the public page before publish | R5 |
| SN-FS-CH-F06 | Post lifecycle: draft → published, optional scheduled `publish_at`, unpublish to draft, archive | R5 |
| SN-FS-CH-F07 | Scheduled posts publish automatically when `publish_at` is due; a draft is never publicly readable | R5 |
| SN-FS-CH-F08 | Public `/blog` lists published posts newest first with category filter, tag filter and search; pagination | R5 |
| SN-FS-CH-F09 | Public `/blog/[slug]` renders the post with real metadata, cover, author, date, body, category, tags, related published posts and related published Library resources | R5 |
| SN-FS-CH-F10 | Existing post slugs and content from `lib/content/posts.ts` are imported once into the database; existing URLs keep working and saved article bookmarks still resolve by slug | R5 |
| SN-FS-CH-F11 | Admin `/admin/content/blog` lists posts with status, category, author and dates; editor at `/admin/content/blog/[id]` | R5 |
| SN-FS-CH-F12 | Publish, schedule, unpublish, archive, delete-draft and rollback actions are validated, audited and restricted to `blog.manage` | R5 |
| SN-FS-CH-F13 | Public post pages emit canonical URL, Open Graph metadata and Article structured data; sitemap lists published posts only | R5 |
| SN-FS-CH-F14 | Related Library resources appear on a post only when published resources share its category or a tag; otherwise the block is hidden | R5 |

### 4.1 Post fields and validation

| Field | Rule |
|---|---|
| Title | 5–140 characters |
| Slug | Unique lowercase kebab-case, 3–100 characters, immutable after first publish |
| Excerpt | 20–320 characters |
| Cover image | Required for publish; JPEG/PNG/WebP, ≤ 2 MB; alt text required with the image |
| Body sections | 1–40 sections; each section has an optional heading and at least one paragraph or list; paragraph ≤ 2,000 characters; list items ≤ 300 characters each |
| Category | One active Library category (optional at draft, required to publish) |
| Tags | Up to 8 active Library tags (optional) |
| Author display name | Required for publish, 2–80 characters |
| SEO title / description | Optional; defaults to title and excerpt; description ≤ 160 characters |
| Lifecycle | `draft`, `published`, `archived`; `publish_at` optional for scheduled publication |

Rules:

- Slugs cannot change after first publish, so links and saved bookmarks stay valid.
- Only active Library categories and tags can be selected.
- Drafts, archived posts and future-scheduled posts are invisible to the public and excluded from search and
  sitemap.
- Existing saved article bookmarks must resolve to the migrated published post after migration; a post is imported
  as published only if it was publicly visible before.

---

## PART B — HOMEPAGE, NAVIGATION AND UNIFIED SEARCH

## 5. FUNCTIONAL REQUIREMENTS (HOMEPAGE, NAVIGATION, SEARCH)

| ID | Function | Release |
|---|---|---|
| SN-FS-CH-F15 | Homepage renders only sections with real data and a live feature; a section with no data is hidden, not filled with placeholders | R5 |
| SN-FS-CH-F16 | Hero carries the ecosystem tagline "Learn. Create. Calculate. Discover. Grow." and a search box that submits to `/search` | R5 |
| SN-FS-CH-F17 | Featured academies section shows active academies with real published course counts and links to `/academies/[slug]`; hidden when none or flag off | R5 |
| SN-FS-CH-F18 | Popular free courses section lists free published courses ordered by real enrolment count; hidden when none | R5 |
| SN-FS-CH-F19 | Popular free tools section shows active tools with real category labels; hidden when the tools hub is off or no tool is active | R5 |
| SN-FS-CH-F20 | Latest articles section lists published blog posts newest first; hidden when none | R5 |
| SN-FS-CH-F21 | Homepage omits sections for pillars not yet live (AI Design Studio, Daily Challenges, Opportunities, Community) unless the pillar is live and has real rows; no fake waitlist or counter | R5 |
| SN-FS-CH-F22 | Homepage omits the testimonials section unless real consented testimonials exist in a consented record; static or unconsented quotes are not rendered | R5 |
| SN-FS-CH-F23 | Homepage omits the newsletter form until a real email provider and consent record exist; no form that saves nothing is drawn | R5 |
| SN-FS-CH-F24 | Featured instructors section shows real approved instructors with published courses; hidden when none | R5 |
| SN-FS-CH-F25 | Marketing header and mobile navigation group only live destinations: Learn (Academies, Courses, Categories), Tools, Library, Blog, plus existing About/Help/Teach entries; hidden pillars are omitted until their release | R5 |
| SN-FS-CH-F26 | Unified search page `/search?q=&type=` searches published courses, active tools, published Library resources and published posts; grouped results with real counts and a type filter | R5 |
| SN-FS-CH-F27 | Search returns no drafts, unpublished items, hidden tools or gated lesson content; query and filters are validated and rate-limited | R5 |
| SN-FS-CH-F28 | Homepage stats and all displayed counts come from real rows at request time; no hardcoded counts, ratings or testimonials | R5 |
| SN-FS-CH-F29 | Homepage and search pages emit canonical URL, description, Open Graph metadata and WebSite SearchAction structured data; sitemap lists live public routes only | R5 |
| SN-FS-CH-F30 | Admin navigation adds the Content group (Academies, Categories, Blog, Library, Tools) visible only to roles with the matching permissions | R5 |

### 5.1 Homepage section order and visibility

| Order | Section | Live condition |
|---|---|---|
| 1 | Hero with search | Always; search box shown only when at least one searchable type is live |
| 2 | Featured academies | `feature_academies` on and ≥ 1 active academy |
| 3 | Popular free courses | ≥ 1 published free course |
| 4 | Popular free tools | `feature_tools` on and ≥ 1 active tool |
| 5 | Latest articles | ≥ 1 published blog post |
| 6 | Featured instructors | ≥ 1 approved instructor with a published course |
| 7 | Explore CTA strip | Existing "Start Learning" / "Teach on SkillNation" actions, both linking to live routes |

Sections for AI Design Studio, Daily Challenges, Opportunities, Community, testimonials and newsletter are **not
rendered in R5**. Each returns in its own release only when backed by real data.

### 5.2 Unified search behaviour

| Aspect | Rule |
|---|---|
| Route | `/search?q=<term>&type=all\|courses\|tools\|library\|articles` |
| Matching | Case-insensitive; trigram/substring match on titles and summaries; courses include published-only, tools active-only, library published-only, posts published-only |
| Results per type | Up to 20 per type on `type=all` (count shown is the true matching count); pagination on a single type filter |
| Empty query | Show guidance and live category shortcuts; no empty fake results |
| No matches | Clear empty state with links to live sections |
| Privacy | No personalisation, no profiling, no storing query history |
| Limits | 30 search requests per minute per IP; 429 with `Retry-After` |
| Data | Searches call each owning module's read service; no direct cross-module table reads |

---

## 6. BUSINESS RULES

| ID | Rule |
|---|---|
| SN-BR-431 | The blog is admin-managed content; no post copy ships in compiled source after migration |
| SN-BR-432 | Post slugs never change after first publish; existing blog URLs and saved bookmarks keep working |
| SN-BR-433 | Blog content accepts structured text only; scripts and raw HTML are rejected by construction |
| SN-BR-434 | Only Content Manager and Administrator (or roles with `blog.manage`) can publish or schedule posts |
| SN-BR-435 | A section without real data is hidden; no placeholder cards, fake counts, quotes, waitlists or forms are shown |
| SN-BR-436 | Testimonials render only from real consented records; newsletter renders only with a real provider and consent |
| SN-BR-437 | Navigation shows only live destinations for the enabled flags; no dead links |
| SN-BR-438 | Search returns only public content and never exposes drafts, inactive tools, gated lessons or personal data |
| SN-BR-439 | Shared categories and tags belong to the Knowledge Library taxonomy; blog selects active entries only |
| SN-BR-440 | All admin blog actions and Category/Tag association changes are audited |

---

## 7. ACCEPTANCE CRITERIA

1. The Content Manager writes a post, previews it, schedules it and publishes it; it appears on `/blog` and in
   search only after its publish time.
2. Editing a published post creates a new version; rollback shows the older content as a new version without
   losing history.
3. The four existing posts keep their slugs and open from `/blog/[slug]`; saved article bookmarks still resolve.
4. A post can select a Library category and tag; a published Library resource in the same category appears in the
   related panel, and a post appears on the resource detail page.
5. The homepage hides every section with no real data; it renders no testimonials, newsletter form, AI Studio,
   challenge, opportunity or community section in R5.
6. Header and mobile menu contain only live links; every link returns a working page.
7. `/search?q=design` groups real matches across live content types and returns no drafts or inactive rows.
8. A learner or instructor calling an admin blog route gets 403; RLS tests prove closed writes on blog tables.

---

## 8. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Product Owner | | |
| | Technical Lead | | |
