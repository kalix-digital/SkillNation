# Static Page CMS — P10-6 Implementation Plan

| Field | Value |
|---|---|
| Document ID | SN-SPC-001 |
| Title | P10-6 Static Page CMS — Implementation Plan |
| Version | 1.0 |
| Status | **Delivered — all six slices, 2026-12-01.** Slices A–E are built and verified (typecheck, lint, unit suite, build, and the migrations read back from the hosted database); slice F closes the step and is documentation only |
| Owner | Technical Lead |
| Classification | Internal — Confidential |
| Date | 1 December 2026 |
| Authority | [SN-FS-OTH-001](../05-FUNCTIONAL-SPECIFICATIONS/OTHER-MODULES.md) §9 SN-MOD-018, §2 SN-MOD-001; SN-FR-150; SN-DBD-001 §4 |
| Related | SN-API-001 §3 (no content endpoint exists — §5.8 proposes three), SN-SEC-003 §4, SN-UIS-001 §2.4 (staff shell) |
| Predecessor | [SN-CMS-001](P10-5-COURSE-MODERATION-PLAN.md) (P10-5, `DONE`) |

---

## 1. Purpose and entry condition

SN-FR-150 asks that static page content be editable **without a deployment**. Today it is the opposite:
the six policy and help pages are TypeScript records imported at module scope, so changing a paragraph
means editing `lib/content/static-pages.ts`, committing, and shipping a build. P10-6 replaces those
records with database rows that staff edit in the console, with a draft and a published state, a
"Last updated" line that comes from the record itself (SN-MOD-001), and a version history so a bad
edit can be rolled back.

**Entry condition.** P10-4 and P10-5 are `DONE` and R2 is in progress, so this is the next row in the
release. The roadmap row read `DEFERRED-R2`; the Product Owner asked on 30 November 2026 that P10-6 be
opened as the next R2 step, so slice A (this plan, the roadmap row at `IN PROGRESS`, the handoff and the
log) is this commit and **nothing else**. No code, migration, endpoint, surface or database change is
part of it.

**Exit condition (for the build).** A staff member edits `Terms of service` in the console, sees it in
a preview, publishes it, and the public `/terms` page shows the new text and today's date **without a
deployment**; an unpublished draft is invisible to the public and to a search engine; yesterday's text
is recoverable from the version list; and an `anon` caller cannot read a draft, write a page, or read
another page's history.

---

## 2. Authority map

| Requirement | Source | Slice |
|---|---|---|
| Edit static page content without deployment | SN-FR-150; SN-MOD-018 "Content types: static pages" | B, C, D, E |
| Draft and published states, preview before publish, scheduled publish | SN-MOD-018 "Editing" | B, C, D |
| Each save creates a version; rollback available | SN-MOD-018 "Versioning" | B, C, D |
| Content sanitised on save and on render; no arbitrary scripts | SN-MOD-018 "Rules" | B, C, D |
| Published content cached with tag invalidation | SN-MOD-018 "Rules" | E (deferred — D6) |
| Static pages read from CMS records; last-updated date from the record | SN-MOD-001 "Content source", "Rules" | E |
| FAQ entries are a content type | SN-MOD-018 "Content types" | B, D |
| Staff-only editing behind a role check | SN-FS-ADM-001 §2 (roles), SN-SEC-003 §4 | C, D |
| Every content write is audited | SN-FS-ADM-001 §6 (audit), `admin.record_audit` | B |
| Envelope, status and error shapes | SN-API-001 §2.1 | C |

**Not in this step.** Category descriptions are a catalogue column, and site notices are a
notification concern; SN-MOD-018 lists both as content types but neither is a static page, so both are
left where they are and are named as out of scope in §9 Q3 rather than moved.

---

## 3. What already exists (read from the repository on 30 November 2026)

| Piece | Where | State |
|---|---|---|
| Six static page records — `about`, `contact`, `help`, `terms`, `privacy`, `refunds` | `lib/content/static-pages.ts` | Present, typed `StaticPageRecord` (`title`, `description`, `lastUpdated`, `intro`, `sections`, `faqs`), every record at `lastUpdated: '2026-11-16'` |
| Section renderer with headings, paragraphs and bullets, and FAQ `<details>` groups | `components/site/static-page.tsx` | Present; renders text nodes, so React escapes every string |
| Five pages that render a record | `app/(public)/{about,help,terms,privacy,refunds}/page.tsx` | Present, each `const page = getStaticPage('<slug>')` at module scope, with `metadata` derived from the same constant |
| Contact page that re-implements the renderer inline and appends the form | `app/(public)/contact/page.tsx` | Present; a second render path over the same record shape |
| Sitemap entries for the eight static routes with `lastModified: '2026-11-16'` | `app/sitemap.ts` | Present; the date is a literal, not the record's |
| Schema list | migrations | `identity`, `instructor`, `catalogue`, `enrolment`, `admin`, `notify`, `ops`, `media` — **no content schema and no page table** |
| Staff audit helper | `admin.record_audit(action, target_type, target_id, before, after)` | Present, `SECURITY DEFINER`, staff-guarded, `authenticated` holds EXECUTE |
| Staff shell with five areas | `app/admin/layout.tsx`, `components/admin/admin-nav.tsx`, `lib/admin/guard.ts` | Present; `AdminArea = 'users' \| 'courses' \| 'categories' \| 'audit' \| 'instructors'` — **no pages area** |
| Role helper for policies | `identity.is_staff(array[...])` | Present and used by the console policies |
| Rich text, an HTML sanitiser, a markdown parser | `package.json` | **Absent** — dependencies are `next`, `pg`, `react`, `react-dom` only |
| CMS endpoint in the API spec | SN-API-001 §3 | **Absent** — the admin block ends at SN-API-114 |
| CMS table, draft/published state, versions, console, public read | — | **Missing — this step** |

---

## 4. Gaps

| # | Gap | Why it matters |
|---|---|---|
| G1 | No table. Static content is a TypeScript module. | SN-FR-150 cannot be met at all; every policy edit is a deployment. |
| G2 | No endpoint, and SN-API-001 is silent. | The suite defines no CMS contract, so one has to be proposed (§9 Q4 rather than invented silently). |
| G3 | No console area, guard value or nav entry. | Staff have nowhere to edit, and `AdminArea` has no place for the permission. |
| G4 | Content is compiled in. Each page reads a module-scope constant and renders statically. | A table alone would not satisfy "without deployment": the pages must read at request time (D6, slice E). |
| G5 | No draft/published state, no versions, no rollback, no scheduling. | SN-MOD-018 requires all four; a single mutable row would lose the previous wording of a legal page. |
| G6 | The contact page duplicates the renderer. | Two render paths over one record shape drift; slice E must reduce them to one before the content comes from the database. |
| G7 | The sitemap hardcodes the six dates. | After the CMS, the sitemap's `lastModified` would be wrong for every page that changed. |
| G8 | SN-MOD-018 says "rich text with sanitisation"; the repository has no editor and no sanitiser. | Either a sanitiser becomes a new runtime dependency in the render path, or the structured model stays and the rule is satisfied by construction (D1). |

---

## 5. Design

### 5.1 The content model stays structured; no HTML enters the database (D1)

The R1 records already model a page as `title`, `description`, `intro`, an ordered list of sections
(heading, paragraphs, bullets) and optional FAQ groups. That is what the renderer draws, and every
string is a React text node, so it is escaped on render today.

D1 keeps that shape as the stored shape (`sections` and `faqs` as `jsonb` arrays with the same keys).
Nothing is stored that the renderer interprets as markup, which means:

- SN-MOD-018's "HTML sanitised on save and on render; no arbitrary scripts" holds by construction — no
  caller can store a tag, so no sanitiser can miss one, and no `dangerouslySetInnerHTML` is introduced.
- The rule is met without adding a sanitiser dependency to the public render path, which matters
  because a sanitiser bug on `/terms` is a script-injection bug on a page served to every visitor.

The deviation from "rich text" is recorded rather than hidden: bold and links are not expressible in
this model beyond what the record already carries. If marketing wants inline emphasis later, that is a
new decision about a sanitiser, not something slice B back-fills.

### 5.2 Schema: `content.pages` and `content.page_versions` (D2, D3, D4)

```
content.pages
  slug           text primary key        -- check against the six known slugs
  status         text not null           -- 'draft' | 'published'
  publish_at     timestamptz not null default now()
  title          text not null
  description    text not null
  intro          text
  sections       jsonb not null default '[]'
  faqs           jsonb
  last_updated   date not null           -- written by the transition, never by the client
  updated_by     uuid references identity.accounts
  updated_at     timestamptz not null default now()

content.page_versions
  id             uuid primary key
  slug           text not null references content.pages
  version        integer not null        -- 1-based, unique per slug
  title … faqs   (the same columns, as they were at that save)
  saved_by       uuid not null
  saved_at       timestamptz not null default now()
  published_at   timestamptz
  unique (slug, version)
```

- **Status and scheduling without a scheduler (D3).** `publish_at` is an instant; the public read is
  `status = 'published' and publish_at <= now()`. A page scheduled for tomorrow is simply not visible
  until then, and no cron job is needed. Draft is `status = 'draft'`.
- **Versions are append-only (D4).** Every save writes the new row state *and* appends a
  `page_versions` row in the same transaction. Rollback does not restore an old row in place; it
  republishes that version's content **as a new version**, so the history never rewrites and the
  published page always has a version number that matches what is live.
- **`last_updated` is derived (SN-MOD-001).** The transition sets it from the transaction's own
  `now()::date`; no client sends a date, so the "Last updated" line cannot be backdated or forgotten.
- **The seeded version 1 has no author (D11).** A fresh database is migrated before any staff
  account exists, so `page_versions.saved_by` is nullable and is null only on that seed row; every
  save, publish and revert records its own actor in `saved_by` and in the audit entry.

### 5.3 All writes go through guarded functions (D5)

Matching the pattern P10-1, P10-4 and P10-5 established, the two tables are closed to clients: RLS on,
no insert/update/delete policy, no table grants, and three `SECURITY DEFINER` functions that take the
actor from `auth.uid()`:

| Function | Caller | Behaviour |
|---|---|---|
| `content.save_page(slug, body…, publish boolean)` | Administrator, Course Manager | Validates the body (§7), writes `content.pages`, appends a version, records an audit entry; `publish = true` also stamps `publish_at` and `last_updated` |
| `content.publish_page(slug, publish_at)` | Administrator, Course Manager | Moves a draft to published (or reschedules), stamps `last_updated`, audits |
| `content.revert_page(slug, version)` | Administrator, Course Manager | Copies that version forward as a new version and publishes it, audits |
| `content.public_page(slug)` | `anon`, `authenticated` | Returns the published, due record only, with `last_updated`; raises `P0002 not_found` for a draft, a future schedule or an unknown slug |
| `content.page_history(slug)` | Administrator, Course Manager | Returns the versions newest first |
| `content.list_pages()` | Administrator, Course Manager | Returns the six pages with status, current version and `last_updated` (SN-API-115; added in slice C, D12) |
| `content.staff_page(slug)` | Administrator, Course Manager | Returns one page as stored, draft body included (SN-API-116's read; added in slice C, D12) |

`content.public_page` is the only function granted to `anon`, and it cannot return a draft. Every
other function refuses a caller without the staff role with `42501`, never with an empty result, so a
silent zero-row write cannot be mistaken for a save.

**The two staff reads arrive with slice C (D12).** Slice B's table stopped at the five functions the
writes and the public read needed, and both tables are closed to clients, so the console had no way
to answer SN-API-115's list or SN-API-116's page-with-draft-body. They are guarded
`SECURITY DEFINER` functions like the rest rather than a widened grant, and the SQL suite proves the
same refusals for `anon`, a learner and a moderator.

### 5.4 Validation lives in the function (G8, slice B)

The body rules are enforced in `content.save_page`, so the console and any future endpoint cannot
diverge from them:

| Field | Rule |
|---|---|
| slug | one of the six (§5.1); refused with `22023 invalid_state` otherwise |
| title | 1–120 characters |
| description | 1–320 characters (it is the meta description) |
| intro | 0–600 characters |
| sections | at most 20; each `heading` 0–120 characters; at most 12 paragraphs of 1–4,000 characters; at most 12 bullets of 1–500 characters; an empty section is refused |
| faqs | at most 10 groups; each at most 20 items; `question` 1–300, `answer` 1–2,000 |
| publish | a body that fails any rule above is refused whole, so a draft can never be published broken |

### 5.5 The public pages read at request time (G4, G7; slice E)

Each of the six pages becomes an async component that reads `content.public_page(slug)`, and the
contact page uses the same renderer instead of its own copy (G6). The six pages carry
`export const dynamic = 'force-dynamic'`, which is what every other data-backed route in this
repository already does.

**Caching (D6, a recorded deviation).** SN-MOD-018 asks for published content "cached with tag
invalidation". This plan reads the row per request instead: it is one indexed primary-key lookup, the
repository has no cache layer or tag invalidation to hook into, and a stale privacy policy is a
worse outcome than a millisecond. The next-build cache and ISR can be added when a cache exists to
invalidate; until then the rule is recorded as deliberately not implemented, with the reason, rather
than claimed.

The sitemap's six `lastModified` literals are replaced by the record's `last_updated` (G7), read
through the same function, so a published edit reaches the sitemap.

### 5.6 Endpoints (G2, D8; slice C)

SN-API-001 §3 defines no content endpoint. This plan proposes four, numbered after the block's last
entry (SN-API-114) and kept staff-only, with the public read served by the page rather than an
endpoint:

| ID (proposed) | Method | Path | Auth | Purpose |
|---|---|---|---|---|
| SN-API-115 | GET | `/api/v1/admin/pages` | Admin, Course Manager | List the six pages with status, `last_updated` and their current version |
| SN-API-116 | GET / PUT | `/api/v1/admin/pages/{slug}` | Admin, Course Manager | Read a page with its draft body; save a body as draft or published |
| SN-API-117 | POST | `/api/v1/admin/pages/{slug}/revert` | Admin, Course Manager | Republish a version as a new one |

They answer the house envelopes: `401` unauthenticated, `403 page_forbidden`, `404 page_not_found`,
`422 validation_failed` with the field names, `409 invalid_state` for a transition the row's status
does not admit. The console's server actions call the same use cases, so the API and the forms cannot
disagree. The versions panel reads `page_history` through the module rather than a fourth endpoint,
because it is console-only and no specification asks for it.

### 5.7 Surfaces (slice D)

- `/admin/pages` — the six rows with status, version and `last_updated`, and a "New draft" state for a
  page whose edits are unsaved.
- `/admin/pages/[slug]` — a form per field (title, description, intro, sections, FAQ groups) with the
  §5.4 counters, "Save draft", "Preview" (renders the draft through the **same** `StaticPage`
  component at `/admin/pages/[slug]/preview`) and "Publish".
- A versions panel listing each save with its author and instant, each with "Recover this version",
  which confirms first because it publishes immediately.
- The console nav gains **Pages**, and `AdminArea` gains `'pages'` with `canWrite` limited to
  Administrator and Course Manager (D7) — no moderator, matching who may review rather than who may
  publish a legal page.

### 5.8 Seeding, so nothing regresses (D9, slice B)

The migration seeds the six pages as **published version 1**, carrying the exact text the R1 records
hold, with `last_updated = '2026-11-16'`. The public pages therefore look identical the moment slice E
lands. `lib/content/static-pages.ts` survived slice B as the seed source and was deleted in slice E,
where its types moved into `modules/cms/domain`; the database is now the only source.

**Deployment order matters from slice E on.** The six public routes now read `content.public_page`, so the
application cannot be deployed before `20261130120000_static_page_cms.sql` and
`20261201090000_static_page_cms_reads.sql` are on the database: without the function, `/about`, `/contact`,
`/help`, `/terms`, `/privacy` and `/refunds` fail rather than render. The migrations must be applied first;
neither is on the hosted database yet.

---

## 6. Decisions

| # | Decision | Rationale |
|---|---|---|
| D1 | Structured text model, no HTML, no sanitiser | §5.1 — the rule is satisfied by construction and no sanitiser joins the render path. Deviation from "rich text" recorded |
| D2 | New `content` schema with `pages` and `page_versions`, closed to clients | §5.2 — matches the `media` schema's shape; no client privilege keeps every write guarded |
| D3 | Draft/published as `status` plus `publish_at`; public read is `published and publish_at <= now()` | §5.2 — scheduled publish without a scheduler |
| D4 | Versions are append-only; rollback republishes as a new version | §5.2 — the history of a legal page is never rewritten |
| D5 | Three guarded `SECURITY DEFINER` write functions; `public_page` the only `anon` grant | §5.3 — the P10-1/P10-5 pattern; refusals are `42501`, never zero rows |
| D6 | Public read at request time; no tag cache | §5.5 — no cache layer exists; a stale policy is worse than a lookup. SN-MOD-018's caching rule recorded as deferred with the reason |
| D7 | Edit and publish: Administrator and Course Manager only | Who may change a legal page is staff work, not moderation work; `moderator` reviews courses |
| D8 | Four endpoints proposed as SN-API-115…117 plus the list read; public read stays server-side | §5.6 — the suite is silent, so the contract is proposed for approval rather than invented in code alone |
| D9 | Migration seeds all six pages published at v1 with the R1 text; the TS module is deleted in slice E | §5.8 — no visual or content regression when the source switches |
| D10 | `last_updated` is written by the transition from `now()::date`; never a client field | SN-MOD-001 — the date on a policy page is a promise about the text, not an input |
| D11 | `page_versions.saved_by` is nullable, null only on the seeded version 1 | §5.2 — a fresh database has no staff account when the seed runs; every later version records its author and is covered by S11 |
| D12 | Two guarded staff reads — `content.list_pages()` and `content.staff_page(slug)` — join the five functions | Slice B's table omitted the reads SN-API-115/116 need and both tables are closed to clients; a guarded function keeps the refusal shape and the role check identical to the writes (D5), where a widened grant would open the tables |

---

## 7. Security cases (for `supabase/tests/static_page_cms.sql`)

| # | Case | Expected |
|---|---|---|
| S1 | `anon` reads a published, due page | The row, with its `last_updated` |
| S2 | `anon` reads a draft page | `P0002 not_found` — no existence leak |
| S3 | `anon` reads a page scheduled for tomorrow | `P0002 not_found`; the same page read "tomorrow" succeeds |
| S4 | `anon` or a learner calls `save_page`, `publish_page`, `revert_page` or `page_history` | `42501`, and no row changes |
| S5 | A moderator calls any write function | `42501` (D7) |
| S6 | Direct `insert`/`update`/`delete` on either table as `authenticated` | `42501`, rows untouched — the closed-table case |
| S7 | Administrator saves a draft | Row is `draft`, a version is appended, an audit entry exists, and `anon` still cannot read it |
| S8 | Administrator publishes | Public read succeeds with `last_updated` = today and a version whose `published_at` is set |
| S9 | A save with a title of 0 or 121 characters, 21 sections, a 4,001-character paragraph, or a 2,001-character FAQ answer | `22023` with the field named, and the page is unchanged |
| S10 | Revert to version 1 | Version 3 exists with version 1's text, version 2 is still in the history, and the public read shows the reverted text |
| S11 | Admin and Course Manager both edit; each save names its own actor in `saved_by` and the audit row | Correct actor recorded |
| S12 | The six seeded pages | All published at version 1, `about`'s first heading is `Our mission`, every body non-empty |

---

## 8. Slices

| Slice | Content | State |
|---|---|---|
| A | This plan; roadmap row to `IN PROGRESS`; `RESUME-STATE.md`; `EXECUTION-LOG.md` | **Delivered 2026-11-30** — documentation only |
| B | `20261130120000_static_page_cms.sql`: the `content` schema, both tables, the seed of the six pages, the five functions, and `supabase/tests/static_page_cms.sql` wired into `verify_local.py` | **Delivered 2026-11-30** — 35 migrations and eleven suites pass locally, and the seed was compared field by field against `lib/content/static-pages.ts`: identical |
| C | `modules/cms` (domain, port, Postgres adapter, use cases); the four endpoints; the `pages` area in `lib/admin/guard.ts` | **Delivered 2026-12-01** — `modules/cms/{domain,ports,adapters,application}` with the domain declarations, the port, the adapter over every guarded function and eight use cases (list, read, save, publish, revert, history, public read, slug check); `GET /api/v1/admin/pages`, `GET`/`PUT /api/v1/admin/pages/{slug}` and `POST …/{slug}/revert` (SN-API-115…117) behind the new `pages` area (Administrator and Course Manager only); migration 0036 adds `content.list_pages()` and `content.staff_page()` with their SQL cases; `failFor` carries a refused field into the envelope. 36 migrations and eleven suites, `tsc` 0, lint 0 errors, 31 files / 502 tests, build 0 |
| D | `/admin/pages`, the editor with preview, draft/publish and the versions panel; the console nav entry | **Delivered 2026-12-01** — `/admin/pages` lists the six pages with status, version and `last_updated`; `/admin/pages/[slug]` is the editor (title, description and intro with their §5.4 counters, one slot per section with paragraphs and bullets one per line, one slot per FAQ group and item) with **Save draft** and **Publish**, plus the versions panel whose **Recover this version** confirms first because it publishes; `/admin/pages/[slug]/preview` draws the saved body through the same `StaticPage` component the public pages use; the console nav gains **Pages**. The actions call the slice C use cases, so the console and SN-API-116 share every rule. `tsc` 0, lint 0 errors, 31 files / 502 tests, build 0 with the three routes in the table |
| E | The six public pages and the contact page read `content.public_page`; the sitemap takes `last_modified` from the record; `lib/content/static-pages.ts` is deleted and its types move to `modules/cms/domain` | **Delivered 2026-12-01** — each of the five pages plus `/contact` is an async component with `dynamic = 'force-dynamic'` reading `content.public_page` through one shared, request-scoped helper (`lib/content/public-page.ts`, `cache`-memoised so metadata and render share one query per D6); a draft, a future schedule and an unknown slug all reach `notFound()` (S2, S3), and the metadata title/description/canonical now come from the record too. `/contact` renders through the same `StaticPage` component, which gained a `children` slot for the help link and the form, so the second render path is gone (G6). The sitemap reads each page's `last_updated`, leaves out a page the public cannot see and carries on after a failed read (G7). `lib/content/static-pages.ts` is deleted; `StaticPage` is typed `PageView` from `modules/cms/domain`, which `PublicPage` extends, and the console preview passes its record straight in |
| F | Roadmap `DONE` with SHAs and evidence; this plan to `Delivered`; handoff and log | **Delivered 2026-12-01** — documentation only: the roadmap row is `DONE` with the six SHAs and the per-slice evidence, this plan is v1.0 `Delivered`, and `RESUME-STATE.md` plus `EXECUTION-LOG.md` carry the handoff. No command was run and none was needed |

Each slice is its own commit, and no slice is applied to the hosted database without the Product
Owner's instruction, per the working contract.

---

## 9. Product Owner questions

| # | Question | Recommendation |
|---|---|---|
| Q1 | Structured sections, as the R1 records model them, or true rich text with a sanitiser? | **Structured (D1).** It is what renders today, it cannot inject a script, and no sanitiser enters the render path. Rich text is a later decision with its own dependency |
| Q2 | Who may edit and publish a legal page — Administrator only, or Administrator and Course Manager? | **Both.** Course Manager already writes catalogue content; `moderator` is excluded (D7) |
| Q3 | Does this step also move category descriptions and site notices into the CMS, as SN-MOD-018's content-type list implies? | **No.** A category description is a `catalogue.categories` column and a site notice is a notification; moving either is a different change with its own authority. This step stays on the six static pages |
| Q4 | The API spec defines no content endpoint. May the four in §5.6 be added as SN-API-115…117? | **Yes** (D8). Without them the console would call functions directly and the contract would live only in code |
| Q5 | Is per-request reading acceptable for policy pages, or must the caching rule be built? | **Per-request (D6).** One primary-key read; tag invalidation has nothing to invalidate until a cache exists |

---

## 10. Environment and carried forward

| Item | State |
|---|---|
| Migration on the hosted database | **Applied 2026-12-01** at the Product Owner's instruction: `20261130120000_static_page_cms.sql` and `20261201090000_static_page_cms_reads.sql` went in as one `begin; … commit;` batch each with its ledger row (33 420 and 2 359 bytes), and the ledger read back at **36 = 36**, both versions recorded and nothing newer. The read-back, not the script's exit code, is the evidence: `content` holds `pages` and `page_versions`, RLS on both with no policy, the `trg_pages_updated` trigger, eleven functions of which seven are `SECURITY DEFINER` entry points, `anon` execute on `public_page` alone and `authenticated` on the six staff functions but not on `require_editor`, and six pages published at version 1 with six history rows. A rolled-back `anon` probe read `public_page('about')` → *About SkillNation* with `lastUpdated` `2026-11-16`, refused an unknown slug with `P0002`, and refused `staff_page`, `list_pages` and a direct `select` on `content.pages` with `42501`. The first attempt the same day was refused with `401 Invalid access token` and applied nothing |
| Slice F evidence (closure) | **Documentation only, 2026-12-01:** the roadmap row moved to `DONE` with the six SHAs and the per-slice evidence, this plan to v1.0 `Delivered`, and `RESUME-STATE.md` plus `EXECUTION-LOG.md` took the handoff. **No command was run and none was needed**, because no code, migration, test, database or surface changed in this slice; the evidence the row cites is the per-slice verification already recorded above and in `RESUME-STATE.md` §3 (36 migrations and eleven SQL suites, `npx tsc --noEmit`, lint at 0 errors with the same 7 warnings, 31 files / 502 tests, `npm run build` with all six content routes dynamic, and the hosted ledger read back at **36 = 36**). **Carried forward:** no browser in this shell, so no public page or console surface is claimed as observed; rich text stays a recorded deviation (D1) and the caching rule stays deliberately deferred (D6); and the empty hosted decision and content history means the editor, version and rollback paths rest on the local suites |
| Local harness | **36 migrations** and **eleven SQL suites**; the new suite runs last in `verify_local.py` |
| Browser check | **Not possible in the cloud shell**; no surface in this step will be claimed as observed |
| Caching rule (SN-MOD-018) | Recorded as deliberately not implemented (D6, §5.5) rather than claimed |
| Rich text (SN-MOD-018) | Recorded as a deviation (D1); Q1 asks the Product Owner to confirm it |
| Out of scope | Category descriptions and site notices (§9 Q3); per-page SEO overrides; localisation |
