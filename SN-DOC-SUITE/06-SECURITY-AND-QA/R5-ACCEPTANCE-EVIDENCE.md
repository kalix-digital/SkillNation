# R5 Acceptance and Release-Gate Evidence — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-ACC-003 |
| Title | R5 Acceptance and Release-Gate Evidence |
| Version | 1.1 |
| Status | Evidence complete — release gate assessed, not signed; R5 Privacy Policy and Terms finalized and published to hosted CMS 17 December 2026 |
| Owner | Technical Lead |
| Classification | Internal — Confidential |
| Date | 18 December 2026 |
| Related | SN-REL-001 §Release 5, SN-QG-001 §3.10, SN-TP-001 §4.5, SN-TC-001 §11, SN-RTM-001 §4.9, SN-LEG-001, SN-LEG-002, SN-LEG-005 |

---

## 1. PURPOSE

This file records the acceptance evidence for Release 5 (Productivity, P14) against the five acceptance criteria in
SN-REL-001, the hosted seed-free check requested by P14-7, and the R5 privacy and legal review. P14-7 asks for
evidence and for no fake content. It does not sign the release gate for the Product Owner, Legal Reviewer or QA Lead.

---

## 2. HOSTED STATE AND SEED-FREE CHECK (17–18 DECEMBER 2026)

Read directly from the hosted database through the server connection (`DATABASE_URL`, values never printed):

| Item | Observed |
|---|---|
| Migration ledger | 73 migrations, latest `20261218100400` / `blog_home` |
| Feature flags | `feature_academies=true`, `feature_tools=true`, `feature_library=true`; `feature_payments=false`, `feature_ads=false`, `feature_certificates=false` |
| Academies | 7 of 7 active |
| Categories | 5 categories, 0 unmapped to an academy: Digital Marketing → business; Practical Learning → vocational; Product Design → creative; UI/UX Design → creative; Web Development → technology |
| Published courses | 4 real flagship courses: Digital Marketing 101; Practical Project Management; UI/UX Design Fundamentals; Web Development Essentials |
| Tools | 20 of 20 active, six categories: education 5, business 4, documents 3, career 2, technology 3, practical 3 |
| Library | 0 resources, 0 published, 0 categories, 0 tags — honest empty state |
| Blog | 3 published posts; 3 versions; 0 tags |
| Public CMS pages | about, contact, help, privacy, refunds, terms — all published |

**Public-surface defects found and corrected at the Product Owner's direction:**

1. **Public R2 walkthrough test course.** `r2-walkthrough-test-course-project-management-basics` was still in
   `catalogue.courses` with `lifecycle_state = published` and answered 200 on `/courses`, its course page, search
   and the catalogue API. The Product Owner chose **Archive it**. The course was moved to `archived` with
   `archived_at = 2026-12-17T11:45:01.397Z` through the existing audited lifecycle action as actor
   `b2ccf9c7-52f7-416b-b972-0fa2a6c55953`; audit row `0c86cd01-00b7-4a35-8794-ad03fa64c74b` records
   `course.archive` with reason `P14-7 release gate: remove public R2 walkthrough test course`. After the change,
   `/courses`, `/search?q=design` and `/sitemap.xml` contain no reference to the test course, and the course URL
   answers **404**.
2. **Fake public instructor profile.** `/instructors/isiaq` showed an approved profile whose biography was pasted
   AI-generated Saturday quotes. The Product Owner chose **Revoke ‘isiaq’ profile**. The profile was revoked with
   `instructor.revoke_instructor(...)` as the same Administrator at `2026-12-17T11:51:52.831Z`; the function
   unlisted 0 courses and wrote audit action `instructor.revoked` with reason recorded. `/instructors/isiaq` now
   answers **404**, and `/instructors` contains no Saturday-quote copy. The remaining approved profile
   `/instructors/isiaq-bolakale` has a real project-management biography and 0 published courses, so the homepage
   Featured Instructors section is now hidden (empty-section rule).

**Remaining non-public rows:** the archive retains 5 non-public course rows for admin history (two archived, one
unpublished, two draft/other test rows) and the `isiaq` account remains revoked, not deleted. They are not shown on
public pages, search or the sitemap. Of 11 hosted profiles, test accounts from earlier walkthroughs remain in the
account table; they are not public content. No other hosted data was changed.

**Public homepage check:** `/` returns 200 with the tagline `Learn. Create. Calculate. Discover. Grow.`, the `/search`
form, Featured academies, Popular Free Courses, Popular free tools, Latest articles and the Explore CTA. Featured
Instructors is hidden because no approved instructor currently has a published course. None of the following appears:
`Subscribe to Our Newsletter`, `Trusted by Learners Worldwide`, `Quote awaiting`, `Watch Video`.

---

## 3. AUTOMATED AND LIVE VERIFICATION

**Code and test checks run on 17–18 December 2026:**

| Check | Result |
|---|---|
| Focused R5 unit run: `npx vitest run tests/unit/tools/calculations.test.ts tests/unit/tools/registry.test.ts tests/unit/tools/tools.test.ts tests/unit/library/library.test.ts tests/unit/blog/blog.test.ts tests/unit/media/upload-pipeline.test.ts tests/unit/admin/admin.test.ts tests/unit/admin/guard.test.ts tests/unit/catalogue/catalogue.test.ts tests/unit/catalogue/course-search-limit.test.ts tests/unit/auth/actor.test.ts` | **242/242 passed**, 11 files |
| Prior full unit run in P14-4 | **798/798 passed**, 46 files (recorded in EXECUTION-LOG) |
| Prior local database suites for R5 | `academies.sql`, `tools.sql`, `library.sql` and `blog_home.sql` each passed in P14-2, P14-3, P14-5 and P14-6 local runs; the pre-existing `settlement.sql` boundary failure still stops the full local runner after those suites |
| Typecheck, lint, build | Last passed at P14-6 (`npm run typecheck` 0; `npm run lint` 0 errors / 7 baseline warnings; `npm run build` 0). P14-7 changes no application code, migration or test |

**Live HTTP checks on `https://skillnation-v1.vercel.app` (cache-busted, 17 December 2026 UTC):**

| Route | Status | Evidence |
|---|---|---|
| `/` | 200 | Tagline, search form and real-data sections present; no fake testimonial, newsletter or video copy |
| `/courses`, `/courses/ui-ux-design-fundamentals` | 200 | Real course pages open |
| `/courses/r2-walkthrough-test-course-project-management-basics` | 404 | Test course removed from public |
| `/academies`, `/academies/technology` | 200 | Active academies and courses render |
| `/tools`, `/tools/cgpa-calculator`, `/tools/word-counter` | 200 | Signed-out tool pages open; API `/api/v1/tools` returns 20 |
| `/library` | 200 | Honest empty state; `/api/v1/library` returns `{"data":[],"page":{"nextCursor":null,"hasMore":false}}` |
| `/blog`, `/blog/ai-tools-every-student-should-know` | 200 | Three posts in `/api/v1/blog` |
| `/search`, `/search?q=design` | 200 | Search page and API return real counts; `/api/v1/search?q=a` returns 422; test course absent |
| `/instructors`, `/instructors/isiaq-bolakale` | 200 | Only real profile remains |
| `/instructors/isiaq` | 404 | Fake profile removed from public |
| `/privacy`, `/terms` | 200 | Published R5 Privacy Policy and Terms of Service (CMS version 2, last updated 17 December 2026); live text contains Free Tools, Knowledge Library, copyright notice-and-action and Privacy request wording; no brace placeholders |
| `/sitemap.xml` | 200 | Lists live routes only; test course absent |
| `/admin/academies`, `/admin/tools`, `/admin/library`, `/admin/content/blog` | 307 | All redirect to `/login?next=/admin` for anonymous callers |
| `/api/v1/admin/academies`, `/api/v1/admin/tools`, `/api/v1/admin/blog`, `/api/v1/admin/library/resources`, `/api/v1/admin/library/categories`, `/api/v1/admin/library/tags` | 403 | Anonymous admin APIs refused |
| Security headers on `/` | present | `content-security-policy`, `strict-transport-security`, `x-content-type-options`, `x-frame-options`, `referrer-policy`, `permissions-policy` |

**Not performed:** no page was opened in a browser; no signed-in admin session was run; no browser network panel was
inspected for tool inputs; no live Library resource upload/download was run because the Library has no published
resource; the search 429 rate-limit response was not triggered live; no fresh client-bundle secret scan was run for
the R5 build; LCP and R5 accessibility scans were not measured. These are recorded as open gate items in SN-QG-001
§3.10, not as passing evidence.

---

## 4. RELEASE 5 ACCEPTANCE CRITERIA

| # | Criterion (SN-REL-001) | Assessment | Evidence and gaps |
|---|---|---|---|
| 1 | Current categories map into academy groups and every existing course still opens | **PASS** | 5 hosted categories, 0 unmapped; 7 active academies; four flagship course URLs and category/academy pages answer 200; public test course archived and answers 404 |
| 2 | The first 20 tools work without an account, match documented rules and pass unit tests | **PASS (automated)** | 20/20 tools active; 29 calculation tests plus registry/guard suites pass; live `/tools` and two tool pages answer 200 without login; code inspection finds no server fetch, analytics call or browser storage in `components/tools` / `modules/tools`. Browser network-panel check was not performed |
| 3 | Library resources are free and licensed/authored; search, tags and preview work; takedown path exists | **CONDITIONAL** | Schema, forced RLS, rights-attestation guard, signed-URL action, takedown and archive tests passed in the local `library.sql` suite; `/library` live shows the honest empty state. No hosted resource is published, so live search, preview, signed download and direct-bucket refusal were not exercised on production. No paid path or price control exists in the code |
| 4 | Admins manage academies, tools visibility, Library resources and blog posts without code changes | **CONDITIONAL** | Admin UI routes and APIs exist; anonymous redirects/refusals verified live; admin mutations and audit rows passed local SQL suites in P14-2, P14-3, P14-5 and P14-6. No signed-in browser admin pass was run in this cycle |
| 5 | Homepage sections disappear when they have no real data; no fake quotes, counters or forms | **PASS** | Homepage renders only real sections; empty/zero-data instructors hidden; no newsletter form, testimonial or video placeholder; fake R2 test course and fake instructor profile removed at the Product Owner's direction; remaining non-public test rows are not visible publicly |

---

## 5. PRIVACY AND LEGAL REVIEW

Reviewed against the R5 features: Free Tools, Knowledge Library, admin blog, unified search, homepage hub, lesson
resources and the Content Manager role. This is an operational review by the delivery team, not legal advice and
not a Legal Reviewer signature.

**Finalized updates and publication (17 December 2026 UTC):** contact placeholders were removed; all contact routes
use the live Contact page. The documents remain operational drafts for formal Legal Reviewer sign-off, but the
policy pages are now published.

| Document | Final version | R5 changes |
|---|---|---|
| SN-LEG-002 Privacy Policy | 1.2 | Free Tools process inputs/results only on the device and send nothing to the server, logs or analytics; Library download counters are aggregate and store no account, email or IP; blog bookmarks, content management audit and Library counters added to purposes and retention; cookies section confirms tools use no cookie/analytics payload for inputs; all placeholders removed and Contact page routes used |
| SN-LEG-001 Terms of Service | 1.2 | §5A covers Free Tools (planning estimates, no professional advice, outputs generated on device, user responsibility), Knowledge Library (free resources under the licence shown; no resale; report link) and copyright notice-and-action through the Contact page; definitions add Free Tools, Knowledge Library and Blog; IP and disclaimer clauses cover tool outputs and Library links; registration/contact placeholders removed |
| SN-LEG-005 Compliance Register | 1.4 | CMP-01 and CMP-10 updated for R5 publication; data processing inventory adds Free Tools (no collection), Library counters (aggregate, no identity) and blog bookmarks/audit; open actions updated; §10 records the hosted publication with audit rows |

**Hosted publication:** `content.save_page(... p_publish = true)` ran as Administrator
`b2ccf9c7-52f7-416b-b972-0fa2a6c55953` in one transaction. `content.pages` rows `privacy` and `terms` are `published`,
version **2**, last updated **17 December 2026**; audit rows `content.page_published` target `content.page` for both
slugs at `2026-12-17T12:36:30.376Z`. Live `/privacy` and `/terms` answer 200 and contain the R5 wording and no brace
placeholders.

**Open legal items (do not record as signed):**

1. Formal Legal Reviewer signature of SN-LEG-001 v1.2, SN-LEG-002 v1.2 and SN-LEG-005 v1.4 remains unsigned in the
   approval blocks. Publication is a product action, not counsel sign-off.
2. NDPA registration, DPO designation and provider data-processing inventory confirmation remain open in the
   Compliance Register.
3. Copyright notice-and-action wording is published in Terms §5A with the Contact page route; designated contact
   confirmation remains an open legal item.
4. Consent banner and analytics wording were not changed: R5 adds no analytics or advertising tracking, and Free
   Tools inputs stay on the device. Any later analytics or ads change needs a new privacy review.

---

## 6. RELEASE-GATE VERDICT

**P14-7 evidence is complete. The R5 release gate is not signed or passed.** SN-QG-001 §3.10 records each gate row:
functional, security, accessibility, performance, operations and documentation evidence has named gaps, and the
Legal Reviewer, QA Lead, Technical Lead and Product Owner sign-offs are unsigned. The Product Owner approved the two
hosted data corrections above; that approval is not a release-gate signature.

Remaining blockers or named gaps: legal sign-off and public policy republication; fresh R5 bundle inspection; R5
accessibility scan and manual keyboard pass; R5 marketing page LCP measurement; live search 429 check; live Library
download with a real published licensed resource; hosted backup/restore still unavailable; browser admin pass and
full browser walkthrough for R5.

---

## 7. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Product Owner | | |
| | Legal Reviewer | | |
| | QA Lead | | |
| | Technical Lead | | |
