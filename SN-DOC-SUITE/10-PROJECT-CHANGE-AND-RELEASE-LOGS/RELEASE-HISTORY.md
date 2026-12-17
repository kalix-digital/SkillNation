# Release History — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-REL-HIST-001 |
| Title | Release History |
| Version | 1.16 |
| Status | Approved by the Product Owner (20 November 2026); R5 candidate entry added 18 December 2026 (not approved) |
| Owner | Technical Lead |
| Classification | Internal — Confidential |
| Date | 18 December 2026 |
| Related | SN-REL-001, SN-CICD-001, SN-TP-001, SN-DOC-REG-001 |

---

## 1. PURPOSE

Record every documentation and software release: what changed, who approved it, what was verified, and what issues
remain. This is the audit trail for "what was live, when".

---

## 2. ENTRY FORMAT

| Field | Content |
|---|---|
| Release | Version and name |
| Date | Date and time (WAT) |
| Type | Documentation / Feature / Fix / Configuration |
| Contents | Summary of changes |
| Approver | Name and role |
| Verification | What was checked and by whom |
| Known issues | Open defects or limitations |
| Feature flags | State after release |
| Rollback | Whether a rollback occurred |
| Links | Change requests and decisions included |

---

## 3. DOCUMENTATION RELEASES

### DOC-1.0 — Initial documentation suite

| Field | Detail |
|---|---|
| Release | DOC-1.0 — SkillNation documentation suite |
| Date | 15 November 2026 |
| Type | Documentation |
| Contents | Complete suite across 10 folders: discovery, foundation, product and business, software engineering, UI/UX, functional specifications, security and QA, DevOps, legal and compliance, implementation roadmap, and governance registers (61 controlled documents plus the suite index) |
| Approver | Pending — this release is a draft for stakeholder review |
| Verification | Suite consistency audit pending (Stage 10) |
| Known issues | Superseded by DOC-1.1; legal documents still require counsel review; ADR-009 and ADR-010 pending |
| Feature flags | Not applicable |
| Rollback | Not applicable |

### DOC-1.1 — Decision baseline applied

| Field | Detail |
|---|---|
| Release | DOC-1.1 — Approved decision baseline |
| Date | 15 November 2026 |
| Type | Documentation |
| Contents | All 22 discovery-report questions (Groups A–G) approved and applied: commission 20%; settlement 7 days; minimum withdrawal ₦5,000 by bank transfer with finance approval; refunds 7 days / ≤30% consumption; referral threshold 5 with 2 preview chapters, admin-only control; all instructor applications and courses moderated; lifetime access; quizzes in R4 with assignments deferred; dark-mode-first English NGN launch; role-based administration with mandatory audit and financial approvals; support ticketing and instructor messaging deferred. 16 documents revised to version 1.1; Project Decision Register reissued at version 2.0 as Approved. |
| Approver | Project Sponsor (Kalix Digital Solutions) |
| Verification | Relative-link validation re-run across all 62 files: 0 broken links |
| Known issues | Legal wording review outstanding on four policies; ADR-009 (streaming), ADR-010 (jobs) and the payment provider selection were still open at this release — **all three resolved in DOC-1.2** |
| Feature flags | Not applicable |
| Rollback | Not applicable — documents only |

### DOC-1.2 — Commission, provider, streaming and jobs decisions applied

| Field | Detail |
|---|---|
| Release | DOC-1.2 — Architecture and commercial revisions |
| Date | 16 November 2026 |
| Type | Documentation |
| Contents | Commission raised from 20% to **25%** (instructor share 75%) across business case, PRD, module specs, UI copy, test design, instructor agreement and settings defaults. **Paystack** selected as primary payment provider (ADR-025); Flutterwave retained as contingency behind the same port. **ADR-009 accepted:** YouTube unlisted for free/preview and marketing, protected provider (default Cloudflare Stream) for paid lessons, TikTok for marketing only. **ADR-010 accepted:** Postgres outbox table plus scheduled worker with retries and dead-letter alerting. All remaining ADRs marked Accepted. |
| Approver | Project Sponsor |
| Verification | Link validation 0 broken; no stale percent values; version consistency between headers and register |
| Known issues | Legal wording review still outstanding; NDPA registration/DPO and tax treatment unresolved; paid streaming account and Paystack merchant onboarding are operational tasks before R3 |
| Feature flags | Not applicable |
| Rollback | Not applicable — documents only |

---

## 4. SOFTWARE RELEASES

No software release has been approved or published. R1 is deployed to production as a **release candidate** and is
recorded below so the audit trail starts before approval; the entry stays a candidate until the approver signs it
(§9) and the open items in its **Known issues** field are closed or accepted.

Planned entries, to be completed at delivery time:

| Release | Planned contents | Status |
|---|---|---|
| R1 | Core learning platform | Release candidate drafted 19 Nov 2026 — approval pending (§4.1) |
| R2 | Instructor marketplace | Not started — its acceptance criterion 2 now reads as the free course, the paid course having been deferred to R3 by SN-DEC-019 (approved 2 Dec 2026) |
| R3 | Payments and financial management | Not started |
| R4 | Engagement and monetisation | Not started |
| R5 | Growth and expansion (candidates) | Not started |

### 4.1 — R1.0 Core Learning Platform (release candidate)

| Field | Detail |
|---|---|
| Release | R1.0 — Core Learning Platform (release candidate, not approved) |
| Date | 19 November 2026 (WAT) — candidate assembled; no release date approved |
| Type | Feature |
| Contents | Public site (home, catalogue with search/category/price filters and sort, course detail, about/contact/help/terms/privacy/refunds), auth and account lifecycle (register, email verification gate, login, password reset through Supabase Auth templates that hand `token_hash` to `/verify` and `/reset-password`), free enrolment with server-side entitlements, gated lessons with progress and resume, staff console (`/admin`: users, courses, taxonomy, publish/unpublish, audit log, reporting), notification outbox with in-app notices, versioned email templates, scheduled email worker, transactionally-recorded admin actions, security headers and rate limits, Resend bounce/complaint intake with suppression, CI (typecheck, lint, unit + coverage, dependency audit, gitleaks), and the four flagship courses published one per launch category |
| Approver | **Product Owner: Isiaq Mudathir Bolakale (Kalix Digital Solution), 2026-11-20** — reviewed the documentation suite and the R1 recommendation and approved both in writing. The Technical Lead rows in SN-QG-001 §8 remain unsigned |
| Verification | **Passing, recorded:** `tsc --noEmit` exit 0, `npm run lint` 0 errors / 5 pre-existing warnings, `npm run build` all routes, `npm test` 207/207 in 13 files at 98.10% statements / 94.94% branches / 97.18% functions, `npm audit --omit=dev --audit-level=high` 0 production vulnerabilities, gitleaks clean over 50 commits, RLS suite `verify_local.py` exit 0 (last full run 2026-11-17). **Live, measured 2026-11-19 from this shell:** production sends all six security headers (`content-security-policy` with `frame-ancestors 'none'`, `strict-transport-security`, `x-content-type-options`, `x-frame-options: DENY`, `referrer-policy`, `permissions-policy`) on `/` and `/courses`; catalogue p95 **0.551 s** over 20 sequential requests to `/courses?search=design&price=free&sort=newest` (median 0.492 s); `/courses` and all four course pages return 200. **Live, owner-evidenced:** confirmation and recovery mail delivered and completed end to end, contact submission routed to the support inbox, email worker endpoint answering 200 with `JOBS_SECRET`, webhook endpoint answering `401` not `503` (secret loaded), the bounce/complaint intake verified end to end — `401` for unsigned and wrongly-bearered posts, `400 invalid_json` for an authenticated malformed body, Resend's own send log showing real deliveries and two hard bounces to the test domain, and the resulting suppression (`hard_bounce_count = 2`, `suppressed_at 2026-11-19 14:18:32 UTC`, reason `hard_bounce`), four courses published with `course_publish` audit entries. **Walkthrough, 2026-11-20 (owner screenshots):** a signed-in learner's lesson showed **Completed** and `/dashboard` read *3 of 3 lessons, 100%* with **Review course**; an anonymous lesson URL redirected to `/login?next=/learn/…` and the payload API answered `401 unauthenticated` for a real and a fabricated lesson id; the un-enrolled gate and the enrolled positive control both rendered as specified, and an unverified address was refused at sign-in. **Not performed:** C4 (admin authoring/publish/audit), the authenticated `403` refusals, C6's keyboard pass and every C7 number except the catalogue one (see Known issues) |
**Cloud-browser sitting, 2026-11-20 (`kalix581@me.mail.co`, learner):** C1 ran end to end in one signed-in session — **Enrol for free** → three lessons **Completed** at 33/66/100% → dashboard **COMPLETED**, *3 of 3 lessons*, 100%; signed-out CTA **Sign in to enrol**, signed-in CTA **Continue learning**, dashboard **Resume lesson**; the un-enrolled payload answered `403 entitlement_required` with the recorded body; register, learner-shell and player tab orders were clean with 2 px rings; 360/768/1024 px showed the bottom tab bar, a 63 px rail and a 259 px rail with no horizontal scroll; Fast 3G + 4× CPU gave `/courses` LCP **1.71 s** and the lesson first frame **3.16 s**. Payload p95 read 2.06 s against a 1.345 s transport floor in the same browser, so it is not a server figure. Full detail in SN-ACC-001 §6.1. **Staff sitting, 2026-11-20 (`kalix581@me.mail.co` granted `admin` in `identity.role_assignments` on the Product Owner's instruction, read back from the database):** created *Acceptance Walkthrough Course* as a draft, added two chapters and three lessons and reordered them, edited a lesson body, saw an empty draft refused with `course_has_no_lessons`, published it with the banner **Course updated**, confirmed the public listing and detail page anonymously, confirmed the frozen published curriculum, and read the `course.publish` and `course.unpublish` audit rows with actor, timestamp and before → after JSON; C6.4, C6.6 and an axe-core 4.10.2 scan (0 violations on five pages) were recorded in the same sitting. **Lesson payload measured as a server figure, then made to pass:** the payload route reports its own duration in `Server-Timing` (committed `ca911fe`). The first reading, 20 sequential authenticated reads on 2026-11-20, was **p95 1 992 ms against the ≤ 300 ms target** — p50 1 594 ms, max 1 994 ms, all `200` — with the client total only ~50 ms above it, which withdraws the earlier "transport floor" reading. The cause was ~110 ms per round trip between `iad1` and the database in eu-west-1, taken about fourteen times per request. After the payload's three reads became one statement and `vercel.json` moved the functions to `dub1` (`0070bec`, confirmed in `x-vercel-id`), the same measurement gave **p50 108.4 ms, p95 127.5 ms, max 130.7 ms**, 2.4× inside the target, with the payload's content unchanged. Detail in SN-ACC-001 §6.3. **Load test run twice, and it still fails:** the first run (2026-11-20, three enrolled accounts, 167 reads each) answered **324 `200`, 110 `500 internal_error`, 66 `401 unauthenticated`**, server p95 3 425.6 ms, clean only to 60 concurrent. The second run, after pooling was reduced to one connection per instance, Fluid compute was enabled and the pooler was moved to transaction mode, answered **326 `200`, 36 `401`, 138 `500`** with a server p95 of 8 903 ms. The throwing statement is now attributed via a temporary diagnostic header: every failing read is `internal_error` wrapping Postgres `(EMAXCONN) max client connections reached, limit: 200` against the Supabase pooler — connection exhaustion from Vercel spinning more than 200 instances during the burst, not handler logic. Code-level mitigations are exhausted (the transaction-mode port rewrite had no effect, proving the connection count, not the pooler mode, is the binding constraint); the residual needs a Supabase tier upgrade or a PostgREST migration. A third run on 2026-11-21, after `EMAXCONN`/`ECONNREFUSED` were made retryable with jittered backoff (`2bae36f`), answered **485 `200`, 4 `401`, 11 `500`** — the 500s nearly disappear, but latency does not improve (server p95 13 543 ms, because the `max: 1` pool serialises and a retried request holds its queue place). Evidence in SN-QG-001 §3.4a and §3.4a (cont.). **The sitting also found one defect:** unpublishing removed the course from an *entitled* learner ("This lesson is not available yet"), against SN-FS-CM-F16. It was fixed in three places — `checkAccess` ordered the entitlement after the publication flag, and both `identity.can_view_course` and `identity.can_read_lesson` gated an entitled reader on the course being published — then **deployed and re-observed on 2026-11-20**: the learner opens the unpublished lesson with its iframe and the payload answers `200`, while an unentitled reader is still refused and the catalogue still hides the course. The migration `20261120120000_unpublish_keeps_entitlement.sql` was applied to the hosted database and is pinned by `supabase/tests/rls_smoke.sql`. Full detail in SN-ACC-001 §5.4a and §6.2.
| Known issues | **The acceptance walkthrough is complete** (SN-ACC-001 v0.10: every criterion `PASS` or a recorded `N/A`), and the lesson payload meets its target at **127.5 ms p95** against ≤ 300 ms after colocation and a single-statement read. **Blocking:** the 500-concurrent-session load test still **fails** — the third run answered 485 `200`, 4 `401`, 11 `500` with a server p95 of 13 543 ms: the retry removed almost all the errors but latency is far outside target; recorded in SN-QG-001 §3.4a (cont.). The fourth run (2026-11-21, `LESSON_READ_PATH=postgrest` live) answered **468 `200`, 32 `401`, zero `5xx`**, so the pooler failure is gone, but the server p95 was **10 648 ms**, with 500 reads over three shared sessions queueing in the auth provider's per-token refresh. The fifth run then minted **500 distinct sessions** (the provider's verification limit raised to 2000 for the exercise, then restored): **496 `200`, 4 `429 rate_limited`, zero `5xx`**, server p95 **15 801 ms** — the latency does not come from session sharing, because every read refreshes its session first and the provider sustains only ~25–30 refreshes/s while `public.lesson_read` costs ~7 ms of database time. Closing the row needs the session-model change now recorded as SN-ADR-026 (carry the access token, refresh near expiry; accepted 2026-11-21, not yet implemented), not another load-test run; the client-bundle inspection now **passes** (3 December 2026: no secret, no JWT-shaped token and no server-only variable name in the 119 client files of a production build); SN-RTM-001's re-check and SN-CR-005's legal review are open; the migration rehearsal is **`CONDITIONAL`** (a from-empty replay of 37 migrations and eleven suites, not a copy of staging); and the §3.6 operations rows and rollback rehearsal stay open, with **backup recency now `FAIL`** — the hosted project records `backups: []`, `physical_backup_data: {}` and `pitr_enabled: false`, so no restore point exists. **The one functional defect the walkthrough found is closed** — unpublish no longer drops entitled learners (fixed in `checkAccess` plus the two RLS helpers, migration `20261120120000_unpublish_keeps_entitlement.sql`, deployed and re-observed 2026-11-20). C1 in one session, C1.5/1.6/1.11, C2.1–2.5 (with C2.6/2.7 recorded `N/A` — no signed-in-but-unverified session is reachable), C4's other steps, C6.1–6.6 and the C7 paint numbers were recorded 2026-11-20. **Blocking and now measured (3 December 2026):** the hosted project has **no backup at all** (`backups: []`, `pitr_enabled: false`), so backup recency is `FAIL` and the restore drill has no restore point to start from. **Non-blocking but unresolved:** production monitoring/alerts are not evidenced; the client-bundle inspection is done (`PASS`); migrations were applied straight to the hosted database and the only rehearsal is a from-empty replay, not a copy of staging; SN-CR-005 (legal review of policies) is still open; the only remaining dependency advisory is dev-only (`GHSA-fc5q-39xc-vjpf`, unpatched upstream); flagship course thumbnails are still placeholders and each course's learning outcomes are a single line; `IMPLEMENTATION-PLAN.md` carries a permanent uncommitted edit |
| Feature flags | **None.** R1 has no feature-flag mechanism — no flag table, column or environment switch exists in `app/`, `lib/`, `modules/` or the migrations — so what is deployed is what is reachable. Course visibility is controlled by the lifecycle (`draft` → `published`/`unpublished`/`archived`) with audited `course_publish`/`course_unpublish` actions, not by a flag |
| Rollback | No rollback has occurred. The plan is documented in DEPLOYMENT-RUNBOOK §7 and BACKUP-AND-RECOVERY (forward-fix migration or restore, escalate to Technical Lead and Sponsor); it has not been rehearsed, and no previous build artefact retention has been confirmed |
| Links | SN-QG-001 §3.8 (gate assessment), SN-ACC-001 (acceptance run sheet), SN-WHK-001 (webhook runbook), SN-A11Y-001 (accessibility evidence), SN-CR-005 (open), ADR-009/ADR-010/ADR-025 (accepted), SN-IMP-001 §3 (1.9) |

### 4.2 — R5.0 Productivity (release candidate, not approved)

| Field | Detail |
|---|---|
| Release | R5.0 — Productivity (release candidate, not approved) |
| Date | 18 December 2026 (WAT) — candidate assembled; no release date approved |
| Type | Feature |
| Contents | Academy level above categories with admin management and public `/academies`; Free Tools framework and 20 signed-out device-only tools; Knowledge Library schema, admin console, public list/detail/search/tags/preview/download and takedown path; lesson downloadable resources with 5-minute signed URLs; admin blog with drafts, scheduling, versions, rollback and preserved slugs; real-data-only homepage hub and unified `/search`; sitemap, header/footer and SEO updates; R5 local SQL suites and unit tests |
| Approver | **Not approved.** Product Owner approved the two hosted content corrections during P14-7 (archive the R2 walkthrough test course; revoke the fake `isiaq` instructor profile). That is not release-gate sign-off |
| Verification | **Recorded in SN-ACC-003 (P14-7):** hosted ledger 73 migrations, latest `20261218100400`; flags `feature_academies`, `feature_tools` and `feature_library` true; 7/7 academies active; 5 categories mapped; 4 real published courses; 20/20 tools active; Library honest empty state; 3 published blog posts; focused R5 unit run 242/242 passed; local SQL suites for academies, tools, library and blog_home passed; live HTTP checks of public routes, APIs, admin guards, sitemap and security headers passed. **Still open:** no browser walkthrough or signed-in admin pass; no hosted Library resource to exercise live download; search 429 not triggered live; fresh R5 bundle inspection, accessibility scan, keyboard pass, 320 px pass and LCP measurement not done; R5 Privacy Policy and Terms finalized and published to hosted CMS 17 Dec 2026 (version 2), formal Legal Reviewer signature still pending; hosted backup row `FAIL` |
| Known issues | Imported blog posts have no category or tags until an admin assigns them (related posts empty); Library has no published resource yet; no real course-linked approved instructor exists, so homepage Featured Instructors is hidden; non-public walkthrough courses and test accounts remain in admin/account tables; R2 walkthrough test course archived and fake profile revoked in P14-7 with audit rows; pre-existing `settlement.sql` local suite failure and `library/domain/rules.ts` declarative-domain test failure remain |
| Feature flags | `feature_academies=true`, `feature_tools=true`, `feature_library=true`; `feature_payments=false`, `feature_ads=false`, `feature_certificates=false`, `feature_referrals=true` (pre-existing) |
| Rollback | No release rollback has occurred. Forward-fix migration and restore plan remain in DEPLOYMENT-RUNBOOK §7 and BACKUP-AND-RECOVERY; no R5 rollback was rehearsed. Turning `feature_academies`, `feature_tools` or `feature_library` off hides the public hubs (404) while admin screens stay reachable; blog/lesson-resource schema changes have no down migration |
| Links | SN-ACC-003 (R5 evidence), SN-QG-001 §3.10 (gate assessment, not signed), SN-LEG-001 v1.1, SN-LEG-002 v1.1, SN-LEG-005 v1.3, SN-FS-ACA-001, SN-FS-TOOLS-001, SN-FS-LIB-001, SN-FS-CH-001, SN-CR-011 |

---

## 5. CONFIGURATION CHANGES

| Date | Change | Reason | Operator | Verified |
|---|---|---|---|---|
| 2026-11-17 | Application deployed to Vercel at `https://skillnation-v1.vercel.app`; hosted migrations applied through `20261117140000_email_bounce_handling.sql` | Bring R1 to production | Repository owner | Owner-reported. Production headers were later measured directly (2026-11-19); hosted schema state not independently inspected |
| 2026-11-18 | Supabase Auth SMTP switched to Resend; Resend integration linked to the Vercel project (supplies `RESEND_API_KEY`) | Auth mail delivery | Repository owner | Confirmation and recovery mail delivered end to end and completed on the live origin (owner screenshots) |
| 2026-11-18 | Auth confirmation/recovery templates applied to the hosted project via `supabase/email-templates/apply.mjs`; `site_url` corrected from `https://skillnation-v1-kalix-digital.vercel.app/` to `https://skillnation-v1.vercel.app` | Default `{{ .ConfirmationURL }}` landed on Supabase's own verify route, and the trailing slash would have produced `//verify` | Agent, using an owner-supplied token sourced into the process | Management-API read-back matched all four fields byte for byte |
| 2026-11-18 | `EMAIL_WEBHOOK_SECRET` set in the production environment | Enable Svix signature verification on the bounce/complaint intake | Repository owner | Endpoint answers `401` rather than `503` (2026-11-18), so a secret is loaded. The provider-side webhook registration and a genuine signed delivery are **not** yet verified. Owner runs on 2026-11-18/19 exercised the endpoint end to end except that round trip: `401` for bad credentials, `400` for an authenticated malformed body, `200 recorded: true` on the bearer path, and suppression after two hard bounces |
| 2026-11-18 | `SUPPORT_EMAIL` set and contact submissions routed to the support inbox | Close P2-5 | Repository owner | A `/contact` submission answered `SUP-A2E3E729` and reached the inbox with the reference in the subject (owner screenshots) |
| 2026-11-18 | Email worker schedule (`*/5 * * * *`, GitHub Actions) running against the production endpoint with `JOBS_SECRET` | Deliver queued notifications | Repository owner | Endpoint returns HTTP 200 with the deployed secret; the run log and per-run counters were not observed here |
| 2026-12-18 | Hosted migrations `20261218100000`…`20261218100400` applied (ledger 68 → 73); `feature_academies`, `feature_tools` and `feature_library` opened; all 20 tools activated | R5 Productivity delivery (P14-2…P14-6) | Agent, at the Product Owner's instruction, through server connection/Management API | Ledger and hosted read-backs recorded in EXECUTION-LOG; live route checks in SN-ACC-003 |
| 2026-12-18 | Archived `r2-walkthrough-test-course-project-management-basics` and revoked instructor profile `isiaq` on hosted | P14-7 seed-free gate: remove public test/fake content | Agent, at the Product Owner's instruction, as Administrator `b2ccf9c7-52f7-416b-b972-0fa2a6c55953` | Course and profile lifecycle/audit rows read back; both public URLs now 404 (SN-ACC-003 §2) |
| 2026-12-17 | Published R5 Privacy Policy and Terms of Service to hosted CMS as version 2 (`content.save_page` with `publish=true`); removed draft placeholders and moved contact routes to the Contact page | Finalize and publish R5 legal policies | Agent, at the Product Owner's instruction, as Administrator `b2ccf9c7-52f7-416b-b972-0fa2a6c55953` | `content.pages` privacy/terms version 2, last_updated 2026-12-17; audit `content.page_published` for both slugs at `2026-12-17T12:36:30.376Z`; live `/privacy` and `/terms` answer 200 with R5 wording |

Configuration changes that must be logged here: domain/DNS changes, provider plan changes, feature-flag changes,
secret rotations, policy settings changes affecting money, and webhook URL changes.

---

## 6. MAINTENANCE WINDOWS

| Date | Window | Purpose | Outcome |
|---|---|---|---|
| — | None scheduled | — | — |

---

## 7. INCIDENTS

| ID | Date | Severity | Summary | Resolution | Follow-up |
|---|---|---|---|---|---|
| — | — | — | No incidents recorded | — | — |

A failed CI run or a rejected deploy is not an incident. Record one here when a learner, staff member or the money
path is affected in production.

---

## 8. HOW TO RECORD A RELEASE

1. Copy the entry format into the appropriate section.
2. Complete every field; "none" is a valid value, blank is not.
3. Link change requests and decisions by ID.
4. Attach the test summary reference.
5. Have the Technical Lead or Product Owner confirm the entry.

---

## 9. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Technical Lead | | |
| Isiaq Mudathir Bolakale | Product Owner, Kalix Digital Solution | Approved the documentation suite and the R1 release recommendation in writing | 2026-11-20 |
