# R8 Community and Opportunities Acceptance and Release-Gate Evidence — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-ACC-006 |
| Title | R8 Community and Opportunities Acceptance and Release-Gate Evidence |
| Version | 1.0 |
| Status | Evidence complete for P17-5 (automated database and unit layer) — R8 gate assessed in SN-QG-001 §5.7, **NOT SIGNED**; SN-FS-COM-001 and SN-FS-OPP-001 remain Draft pending Product Owner approval; legal and child-safety review open; `feature_community` and `feature_opportunities` are false |
| Owner | Technical Lead |
| Classification | Internal — Confidential |
| Date | 25 December 2026 |
| Related | SN-QG-001 §5.7, SN-FS-COM-001, SN-FS-OPP-001, SN-LEG-006, SN-API-001 §3.13, SN-DBD-001 §15, SN-TC-001 §14, SN-ACC-005 |

---

## 1. PURPOSE

This file records the P17-5 evidence for Release 8 (Community and Opportunities, P17): abuse tests,
rate limits, audit rows, retention purge jobs, the acceptance assessment of SN-FS-COM-001 §12 and
SN-FS-OPP-001 §11, and the gate prerequisites. It does not sign the R8 gate for the Product Owner,
QA Lead or Legal Reviewer. `feature_community` and `feature_opportunities` stay false until
SN-QG-001 §5.7 is met and signed in §3.

---

## 2. HOSTED STATE (25 DECEMBER 2026)

| Item | Observed |
|---|---|
| Migration ledger | 97 migrations = 97 files, latest `20261226100000` (`r8_retention_purge`, P17-5) |
| P17-2 and P17-3 migrations | `20261224110000_community_moderator_role.sql` and `20261224120000_community_core.sql` applied to the hosted database during P17-2/P17-3; `20261225100000_community_viewer_state.sql` applied on 25 December 2026 in one transaction with its ledger row (ledger 95) and read back |
| P17-4 migration | Applied to the hosted database on 25 December 2026 in one transaction with its ledger row (95 → 96) and read back: five `opportunity` tables with forced RLS, `expire_due()` executable by `service_role` only, public reads and click counting by `anon` and `authenticated`, report filing by `authenticated` only, no PUBLIC execute |
| P17-5 migration | `20261226100000_r8_retention_purge.sql` is built and tested **locally only**: not applied to the hosted database (ledger stays 96) |
| Feature flags | `feature_community = false`, `feature_opportunities = false` — seeded by P17-2 and P17-4 and left false by every suite |
| Deployment | Nothing is deployed from P17-3, P17-4 or P17-5. No browser view was taken; accessibility and 320 px checks are **not performed** |

---

## 3. BUILD SUMMARY (P17-2…P17-5)

| Step | Delivered | Evidence |
|---|---|---|
| P17-2 | `community` schema (12 tables, forced RLS, closed direct writes), guarded functions, reports and three-reporter auto-hide, moderation actions, restrictions, appeals and rate limits (SN-DEC-056) | `supabase/migrations/20261224110000_community_moderator_role.sql`, `20261224120000_community_core.sql`; `supabase/tests/community_core.sql` |
| P17-3 | Community pages `/communities`, `/communities/[slug]`, post page, `/community-guidelines`, `/admin/community`; routes SN-API-186…201; `community.viewer_state` (SN-DEC-059) | `supabase/migrations/20261225100000_community_viewer_state.sql`; `supabase/tests/community_viewer_state.sql`; `tests/unit/community/community.test.ts` |
| P17-4 | `opportunity` schema (5 tables, forced RLS), verification, publish/unpublish/archive, expiry job, reports, aggregate clicks; routes SN-API-202…210; pages `/opportunities`, detail, apply notice and `/admin/opportunities` (SN-DEC-060) | `supabase/migrations/20261226090000_opportunity_core.sql`; `supabase/tests/opportunity_core.sql`; `tests/unit/opportunity/opportunity.test.ts` |
| P17-5 | Retention purge jobs `community.purge_due()` and `opportunity.purge_due()` (execute for `service_role` only; append-only trigger still refuses every client change); new abuse/rate-limit/audit/purge SQL suite; route-level and validation abuse unit suites; this record and §5.7 (SN-DEC-061) | `supabase/migrations/20261226100000_r8_retention_purge.sql`; `supabase/tests/r8_abuse_audit.sql`; `tests/unit/community/abuse.test.ts`; `tests/unit/opportunity/abuse.test.ts` |

---

## 4. ABUSE TESTS AND RATE LIMITS (P17-5)

**New SQL suite — `supabase/tests/r8_abuse_audit.sql`** (wired into `verify_local.py` after
`opportunity_core.sql`; own accounts 221–234; leaves both flags false):

| Area | What the suite proves |
|---|---|
| Community rate limits | Post 5 per 10 minutes and 20 per UTC day, comment 15 per 10 minutes and 60 per UTC day, reaction 60 per 10 minutes, follow 60 per 10 minutes, report 20 per UTC day and guideline acceptance 10 per hour each raise `rate_limited:<seconds>` with a positive retry value |
| Community write gates | Under-18 account can report but is refused `community_adults_only` on posting; unverified account is refused `email_verification_required`; muted account is refused `community_restricted` until an Administrator ends the restriction; a moderator cannot warn their own account (`self_moderation`) |
| Least privilege | `community_moderator` cannot publish a group or save guidelines; Content Manager can edit a group but cannot publish it; Finance, Support Agent and generic Moderator cannot save categories or read the Community staff overview; Content Manager, Finance, Support Agent, generic Moderator and `community_moderator` cannot create or publish or archive opportunity listings; a `community_moderator` opens the Community and Opportunity staff overview in moderator view for report review |
| Audit rows | Category save/archive, group save/publish/archive, guideline publish, moderation actions (warn and mute), restriction end, opportunity category save/archive, listing save/verify/publish/unpublish/archive and report moderation all write `admin.audit_log` rows |
| Retention purge | Both purge jobs delete exactly the rows past each period, keep recent and active rows, return zero counts on a second run, refuse `authenticated` execute, and the append-only trigger still refuses update and delete without the purge setting |

**New unit suites** (19 tests, all passing):

- `tests/unit/community/abuse.test.ts` (10 tests) and `tests/unit/opportunity/abuse.test.ts`
  (9 tests): the edge rate-limit rule values match SN-FS-COM-001 §9 and SN-FS-OPP-001 §8;
  `limitBucket` hashes the subject so no account id, email or IP is stored in a bucket key; route
  failure mapping answers **429 with `Retry-After`** for `rate_limited` (and falls back to 60 when
  the wait is missing or invalid); write restrictions, privacy and moderation refusals map to the
  documented status codes; bad post, comment, report, reaction, apply-link, expiry, evidence and
  moderation inputs are refused before the database is called.

**Earlier SQL suites that stay part of the abuse evidence:** `community_core.sql` proves duplicate
post refusal inside 10 minutes, raw HTML refusal, the 30-minute edit window, no cross-group feed,
self-reaction refusal, one-level comments, reply and follower notifications, report idempotence,
three-reporter auto-hide, self-moderation refusal, different-Administrator appeals, append-only
moderation actions and post rate limiting; `opportunity_core.sql` proves the report daily limit,
one open report per account, three-reporter auto-hide with a system audit row, the organisation
block while under review, material-edit return to verified, read-time expiry, expiry job
idempotence and system audit row, and aggregate click counting.

---

## 5. RATE LIMITS

| Surface | Limit | Where enforced |
|---|---|---|
| Community post | 5 per 10 minutes; 20 per UTC day | Database `community.check_rate` and edge `COMMUNITY_POST_RULE` |
| Community comment | 15 per 10 minutes; 60 per UTC day | Database `community.check_rate` and edge `COMMUNITY_COMMENT_RULE` |
| Community reaction | 60 per 10 minutes | Database `community.check_rate` and edge `COMMUNITY_REACTION_RULE` |
| Community follow toggle | 60 per 10 minutes | Database `community.check_rate` and edge `COMMUNITY_FOLLOW_RULE` |
| Community report | 20 per UTC day | Database `community.check_rate` and edge `COMMUNITY_REPORT_RULE` |
| Guideline acceptance | 10 per hour | Database `community.check_rate` and edge `COMMUNITY_GUIDELINES_RULE` |
| Community public read / write / admin routes | 120 per minute per IP; 30 per minute per account; 60 per minute per staff account | Edge `COMMUNITY_READ_RULE`, `COMMUNITY_WRITE_RULE`, `COMMUNITY_ADMIN_RULE` |
| Opportunity report | 20 per UTC day | Database `opportunity.check_rate` and edge `OPPORTUNITY_REPORT_RULE` |
| Opportunity public read | 120 per minute per IP | Edge `OPPORTUNITY_READ_RULE` |
| Opportunity apply click | 60 per minute per IP | Edge `OPPORTUNITY_CLICK_RULE` |
| Opportunity staff writes | 120 per minute per staff account | Edge `OPPORTUNITY_ADMIN_RULE` |

**Limit.** The edge limiter values and hash are unit-tested; the database limits are proven in
fresh PostgreSQL. No live HTTP request was sent against a deployed route, so a live 429 response
on the hosted URL is **not verified**.

---

## 6. AUDIT

Every staff change goes through a security-definer function that calls `admin.record_audit` or
inserts into `admin.audit_log`: Community category save/archive, group save/publish/archive,
guideline publish, report moderation, warning, mute, ban, restore, restriction end and appeal
decision; Opportunity category save/archive, listing save/verify/publish/unpublish/archive, report
moderation and the system rows for auto-hide and expiry. `admin.audit_log` is append-only; the
Community `moderation_actions` table is append-only with update and delete refused by trigger. The
P17-5 purge job is the only path that may delete old moderation actions, through a
transaction-local setting that only the security-definer purge function sets (SN-DEC-061).

---

## 7. RETENTION PURGE (P17-5)

`20261226100000_r8_retention_purge.sql` adds two idempotent security-definer jobs, executable by
`service_role` only and by no client role:

| Job | Deletes |
|---|---|
| `community.purge_due()` | Posts and comments soft-deleted or removed more than 90 days ago; moderation actions and reports more than 24 months old; guideline acceptances more than 12 months old whose account is not active (an active account keeps its acceptance) |
| `opportunity.purge_due()` | Expired listings 24 months after `expires_at`, archived listings 24 months after `archived_at` and unpublished listings 24 months after the last update, with their verification records, reports and click counters; reports on remaining listings more than 24 months old |

**Still open — retention:** the account deletion path does not anonymise display name and avatar
on posts, because no account deletion flow exists in this repository: `identity.accounts` links to
`auth.users` with cascade and deleting the auth user removes the account and its posts. This part
of SN-TEST-337 and SN-TEST-348 is recorded as an open gap, not as passing evidence. The schedule
for both purge jobs and for `opportunity.expire_due()` on the hosted database is an owner action.

---

## 8. TEST CASE ASSESSMENT (SN-TC-001 §14, SN-TEST-319…348)

| Case | Status | Evidence or gap |
|---|---|---|
| SN-TEST-319 | PASS (automated) | Flag-off 404 and public reads proven in `community_core.sql`, `opportunity_core.sql` and the route guards; no live route checked |
| SN-TEST-320 | PASS (automated) | Signed-out, unverified and restricted accounts refused in `community_core.sql` and `r8_abuse_audit.sql` |
| SN-TEST-321 | PASS (automated) | Under-18 read and report allowed; post refused `community_adults_only`; no composer rendered is covered by the built page, not viewed in a browser |
| SN-TEST-322 | PASS (automated) | No cross-group feed function exists; `list_posts` requires one group; the P17-5 suite confirms no feed function in `opportunity` |
| SN-TEST-323 | PASS (automated) | Content Manager edits but cannot publish; Administrator creates, publishes and archives with audit; archived group hides posts and refuses writes |
| SN-TEST-324 | PASS (automated) | Length limits, raw HTML refusal, 30-minute edit window and soft delete proven in `community_core.sql` and unit tests; no upload endpoint exists |
| SN-TEST-325 | PASS (automated) | Comment length, one-level reply, parent on same post and soft delete proven in `community_core.sql` and unit tests |
| SN-TEST-326 | PASS (automated) | Helpful toggle, real count and self-reaction refusal proven in `community_core.sql`; duplicate toggle keeps one row |
| SN-TEST-327 | PASS (automated) | Follow toggle, real count, in-app follower notification and unfollow stop proven in `community_core.sql` |
| SN-TEST-328 | PASS (automated) | Guidelines acceptance by version, refusal before acceptance and new-version requirement proven in `community_core.sql` |
| SN-TEST-329 | PASS (automated) | Report from an under-18 verified account, one open report per account, third distinct reporter auto-hide proven in `community_core.sql` and `r8_abuse_audit.sql` |
| SN-TEST-330 | PASS (automated) | Queue order, required reasons and notes for each action, moderation action and audit rows proven in `community_core.sql` |
| SN-TEST-331 | PASS (automated) | Self-moderation and own-report refusal proven in `community_core.sql` and `r8_abuse_audit.sql` |
| SN-TEST-332 | PASS (automated) | Reply, decision and outcome notifications proven in `community_core.sql`; reporter identity and notes stay out of author responses |
| SN-TEST-333 | PASS (automated) | One appeal within 14 days, original decision maker refused, another Administrator decides; original decision stays in force until then |
| SN-TEST-334 | PASS (automated) | All six Community limits refuse with a positive retry value and duplicate post is refused; edge rule values and 429 `Retry-After` mapping unit-tested; no live HTTP 429 checked |
| SN-TEST-335 | PASS (automated) | `community_moderator` can moderate reports; denied publish/archive, guidelines, categories and opportunity listing edits; other staff roles denied in `r8_abuse_audit.sql` |
| SN-TEST-336 | PASS (automated) | Forced RLS, closed direct writes, owner isolation and staff-only reads proven in `community_core.sql` |
| SN-TEST-337 | PARTIAL | 90-day content purge, 24-month reports/moderation actions and 12-month inactive-account acceptances proven in `r8_abuse_audit.sql`; account-deletion anonymisation is **open** (no account deletion flow exists) |
| SN-TEST-338 | PASS (automated, clarified by SN-DEC-061) | All staff changes write audit rows and the overview shows real counts; the overview is shared by `community_moderator` and Administrator per SN-API-198 and SN-FS-COM-001 §7.1, while appeal decisions, guideline changes and group publish/archive stay Administrator-only |
| SN-TEST-339 | PARTIAL | No write path to entitlements, grades, certificates, account status, roles, credits or courses is proven by closed direct writes and the guarded function set; keyboard-only and 320 px checks **not performed** |
| SN-TEST-340 | PASS (automated) | Flag-off 404, published unexpired list, real counts, empty state and detail proven in `opportunity_core.sql` and unit tests; no live browser view |
| SN-TEST-341 | PASS (automated) | Administrator-only create/edit/publish/unpublish/archive with audit rows proven in `opportunity_core.sql` and `r8_abuse_audit.sql`; other staff denied |
| SN-TEST-342 | PASS (automated) | Publish without current verification refused; verification allows publish; material edit returns to verified and hides it |
| SN-TEST-343 | PASS (automated) | Past and more-than-180-day expiry refused; expired listing shows state `expired`, no apply link and leaves the board even before the job runs |
| SN-TEST-344 | PASS (automated) | Expiry job moves due listings to `expired` with actor `system` audit; second run changes nothing; read-time expiry proven |
| SN-TEST-345 | PASS (automated) | Non-https, script, data and shortener links refused; notice page and trust notice exist in the built pages and unit rules; browser view not performed |
| SN-TEST-346 | PASS (automated) | Category, type, remote and closing-soon filters return real results; no promoted, sponsored or recommended field exists in the schema or API |
| SN-TEST-347 | PASS (automated) | Report with category and optional detail, one open report, three-reporter auto-hide, outcome-only notice, `community_moderator` hide/restore and Administrator-only removal proven |
| SN-TEST-348 | PARTIAL | Aggregate-only clicks, forced RLS, staff-only reports/verification, 24-month purge and no write path proven in `opportunity_core.sql` and `r8_abuse_audit.sql`; keyboard-only and 320 px checks **not performed** |

---

## 9. ACCEPTANCE CRITERIA

### 9.1 SN-FS-COM-001 §12

| # | Criterion | Assessment | Evidence or gap |
|---|---|---|---|
| 1 | Signed-out visitor reads a published group and its posts, sees a sign-in prompt on write controls | PASS (automated) / browser not viewed | Public read functions and flag gate in `community_core.sql`; pages built and server-guarded |
| 2 | Signed-in 18+ learner accepts guidelines, posts, comments, gets a reply notice; another account reports and a moderator sees it | PASS (automated) | `community_core.sql` covers the whole flow including notifications and the staff queue |
| 3 | Three accounts report a post; it hides pending review and the author sees a notice | PASS (automated) | `community_core.sql` three-reporter auto-hide and author notice |
| 4 | Moderator removes with a reason; author notified with reason and appeal route; audit holds actor, item, reason and state change | PASS (automated) | `community_core.sql` removal, notification and audit; `r8_abuse_audit.sql` moderation audit rows |
| 5 | Under-18 account reads but every write returns `community_adults_only` and no composer appears | PASS (automated) | `community_core.sql`, `r8_abuse_audit.sql`; composer rendering not viewed |
| 6 | No page or API returns a global feed; all queries are scoped to one group | PASS (automated) | No feed function exists; `list_posts` requires a group ID |
| 7 | Muted account cannot post or comment until the mute ends and can still read | PASS (automated) | `community_core.sql` and `r8_abuse_audit.sql` mute, refusal and end restriction |
| 8 | RLS and function tests show another account cannot read reports, notes or draft groups, and no direct write | PASS (automated) | `community_core.sql` RLS posture and owner isolation |
| 9 | Works with keyboard only and from 320 px with no horizontal scroll | NOT PERFORMED | No browser is available in this environment; human accessibility review remains open |

### 9.2 SN-FS-OPP-001 §11

| # | Criterion | Assessment | Evidence or gap |
|---|---|---|---|
| 1 | Signed-out visitor browses `/opportunities`, reads a published listing with the trust notice; apply control leads to the external notice and https link | PASS (automated) / browser not viewed | `opportunity_core.sql` public reads and flag gate; pages built; no browser view |
| 2 | Listing cannot publish without verification, valid future expiry and valid https link | PASS (automated) | `opportunity_core.sql`, `tests/unit/opportunity/opportunity.test.ts` and `abuse.test.ts` |
| 3 | Past-expiry listing shows Expired, no apply button and leaves the board before the job | PASS (automated) | `opportunity_core.sql` read-time expiry and detail `applyUrl` null |
| 4 | After the expiry job, state is `expired` and audit row with actor "system" exists | PASS (automated) | `opportunity_core.sql` job and audit; `r8_abuse_audit.sql` re-confirms the purge separation |
| 5 | Three accounts report a listing; it hides pending review and a moderator or Administrator can restore or keep hidden | PASS (automated) | `opportunity_core.sql` and `r8_abuse_audit.sql` hide and restore |
| 6 | Content Manager, Finance, Support or generic Moderator cannot create or publish a listing | PASS (automated) | `r8_abuse_audit.sql` role refusals for all four roles and `community_moderator` |
| 7 | No public page exposes reporter identity, verification notes or draft or archived listings | PASS (automated) | Public functions return no reporter or verification note; archived and hidden listings read as not found |
| 8 | Pages work with keyboard only and from 320 px with no horizontal scroll | NOT PERFORMED | No browser is available; human accessibility review remains open |

---

## 10. R8 GATE ASSESSMENT SUMMARY (SN-QG-001 §5.7)

The full row-by-row assessment is recorded in SN-QG-001 §5.7. **Overall verdict: NOT SIGNED.**
The automated abuse, rate-limit, audit and retention evidence is complete. Open items:

- Product Owner approval of SN-FS-COM-001 and SN-FS-OPP-001 (both remain Draft);
- legal review and child-safety review recorded;
- hosted apply of `20261226100000_r8_retention_purge.sql` (hosted ledger currently 96);
- hosted schedule for `opportunity.expire_due()` (15 minutes) and for both purge jobs
  (`community.purge_due()`, `opportunity.purge_due()`);
- deployment of the P17-3…P17-5 builds and a browser pass of the Community and Opportunities
  pages (keyboard-only, 320 px, contrast) — **not performed**;
- account-deletion anonymisation path for Community posts (SN-TEST-337 gap);
- hosted backup passing (last measured `FAIL`, 22 December 2026).

`feature_community` and `feature_opportunities` stay **false**. The pages and routes answer 404
until an Administrator opens each flag after the gate is signed.

---

## 11. CHECKS RUN (P17-5)

| Check | Result |
|---|---|
| Fresh local PostgreSQL harness (`/tmp/pgdata-r8`): local shim, every migration (2 contrib skips), `rls_smoke.sql`, `community_core.sql`, `community_viewer_state.sql`, `opportunity_core.sql`, `r8_abuse_audit.sql` | **ALL OK (101 files)** |
| `npx tsc --noEmit` | **0** |
| `npx vitest run tests/unit/community/abuse.test.ts tests/unit/opportunity/abuse.test.ts` | **19/19** |
| Full `verify_local.py` | Still stops at the pre-existing date-sensitive `settlement.sql` failure before these suites |
| Lint | No lint command exists in this repository; not reported as passing |
| Browser / accessibility | Not performed |

The P17-5 migration is local only; nothing is committed, pushed, deployed or applied to the hosted
database by this evidence record.
