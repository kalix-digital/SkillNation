# Instructor Application and Review Queue — P10-1 Implementation Plan

| Field | Value |
|---|---|
| Document ID | SN-IAP-001 |
| Title | P10-1 Instructor Application and Review Queue — Implementation Plan |
| Version | 0.1 |
| Status | Draft — awaiting Product Owner approval |
| Owner | Technical Lead |
| Classification | Internal — Confidential |
| Date | 21 November 2026 |
| Authority | [SN-MOD-006](../05-FUNCTIONAL-SPECIFICATIONS/INSTRUCTOR-MANAGEMENT.md) (SN-FS-IM-001), [SN-FS-CM-001](../05-FUNCTIONAL-SPECIFICATIONS/COURSE-MANAGEMENT.md), SN-API-001 §3.5/§5, SN-DBD-001 §5 |
| Related | SN-REL-001, SN-QG-001, SN-SEC-003, SN-DEC-REG-001, SN-DOD-001, SN-ADR-010 |

---

## 1. Purpose and entry condition

P10-1 delivers the R2 gate into the instructor marketplace: a verified user applies, a moderator or
administrator decides with a recorded reason, and every outcome notifies the applicant
(Roadmap P10-1, "Verified user applies, receives a decision"). Nothing in this plan grants a capability the
suite does not define; where the suite is silent, §13 records a decision instead of inventing behaviour.

**Entry condition.** R2 starts only when **R1 is stable in production** (RESUME-STATE §2). The release gate is
still open on §3.4 — the 500-concurrent lesson read answers `FAIL` on latency, and the PostgREST read path is
waiting on `LESSON_READ_PATH=postgrest` on the deployment (SN-QG-001 §3.4a cont.). **No code from this plan is
written until that row closes**; the plan exists so that the first commit can land the same day it does.

**Exit condition.** SN-MOD-006 §12 criteria 1–4 plus the F01–F06, F12 and F13 rows are demonstrable on the
deployment, with the security cases in §10 proven in `npm run db:verify` and the unit suite.

---

## 2. Authority map

| Requirement | Source | Slice |
|---|---|---|
| F01 apply: expertise ≥ 1, biography 80–2000, links ≤ 5, identity reference, agreement consent | SN-MOD-006 §4, §7 | B |
| F02 one open application, revisions increment | SN-MOD-006 §4, §6.1 | A, B |
| F03 status view: state, submission date, reviewer notes, expected response time | SN-MOD-006 §4 | B, E |
| F04 review queue: age, applicant summary, revision history, prior decisions | SN-MOD-006 §4 | C, E |
| F05 decision: approve / reject / request changes; reason mandatory except approval; reviewer recorded | SN-MOD-006 §4, §7 | A, C |
| F06 approval effects: profile created/activated, authoring granted, notification, public profile | SN-MOD-006 §4 | A, D, E |
| F07 public profile: headline, biography, expertise, published courses, aggregate learners | SN-MOD-006 §4 | E |
| F12 revocation with reason: unlists courses, blocks submissions, keeps learner access | SN-MOD-006 §4, SN-BR-206, SN-FS-CM-F16 | A, C |
| F13 reapply after the configured cooling period | SN-MOD-006 §4, §7 | A, B |
| Reasons 10–1000 chars; expertise cap 5; links are valid URLs | SN-MOD-006 §7 | A, B |
| Audit: actor, revision, decision, reason, timestamp, correlation ID | SN-MOD-006 §11 | A, C |
| Notifications: received, changes requested, approved, rejected, revoked | SN-MOD-006 §9, SN-FS-OTH-001 §7, SN-ADR-010 | D |
| Endpoints | SN-API-040/041/102/103/015 | B, C, E |
| Surfaces `/teach`, `/instructor/apply`, `/instructor`, `/admin/instructors` | SN-UIS-001 §7, SN-UJ-005, WIREFRAMES §8 | E |

---

## 3. What already exists (read from the repository on 21 November 2026)

| Piece | Where | State |
|---|---|---|
| `instructor.instructor_profiles`, `instructor.applications`, `instructor.bank_accounts` | `supabase/migrations/20261116090003_instructor.sql` | Present; `applications` has no `decided_at`, `instructor_profiles` has `approved_at/by`, `revoked_at`, `revocation_reason` |
| Enums `instructor.application_state` (`submitted`, `changes_requested`, `approved`, `rejected`) and `instructor.instructor_status` (`pending`, `approved`, `rejected`, `revoked`) | `20261116090001_foundation.sql` | Present |
| Partial unique index: one open application per account | `uq_applications_open … where state in ('submitted','changes_requested')` | Present |
| RLS policies for all three instructor tables, `identity.owns_instructor_profile`, `identity.is_public_instructor` | `20261116090007_rls.sql` | Present — and **too permissive for applicants**, see G1/G2 |
| Capability `instructor.decide` for `moderator`, `course_manager`, `admin`; `instructor.revoke` for `admin`; `course.author_own` only when `instructorStatus === 'approved'` | `lib/auth/actor.ts` | Present and matches SN-MOD-006 §8 |
| Actor already carries `instructorStatus` and `emailVerified` | `lib/auth/actor.ts`, `app/api/v1/me/route.ts` | Present |
| Notification outbox + in-app records, versioned templates, worker | `20261116180000_notifications.sql`, `modules/notifications/**` | Present, but only one template exists (`enrolment_confirmed`) |
| Append-only audit log with `correlation_id`, `admin.record_audit` | `20261116090006_admin.sql`, `20261116150000_admin_console.sql` | Present; the function has no correlation-ID parameter yet |
| Platform settings key/value store | `admin.settings (key text pk, value jsonb)` | Present — usable for the cooling period and the response-time figure |
| Admin console shell, server-action mutation pattern, audit viewer | `app/admin/**`, `lib/admin/guard.ts` | Present; no `/admin/instructors` route yet |
| Catalogue joins the instructor slug and display name for course cards and detail | `modules/catalogue/adapters/postgres-catalogue-repository.ts` | Present |
| `ops.rate_limit_counters` | `20261116190000_identity_hardening.sql` | Present as a table; no shared consume function (the RPC inlines its own upsert) |

**Not present:** any `/api/v1/instructor/**` route, `/api/v1/admin/instructors/**` route, `/teach`,
`/instructor/apply`, `/instructor` or `/admin/instructors` page, an `instructor` module, or any notification
template for an application event.

---

## 4. Gaps between the suite and the code, and what closes them

| # | Gap | Evidence | Severity | Closed by |
|---|---|---|---|---|
| G1 | An applicant can approve themselves. `applications_self_update` is `for update using (account_id = auth.uid() and state = 'changes_requested') with check (account_id = auth.uid())` — column-agnostic, and `authenticated` holds `insert, update` on the table — so a resubmitting applicant may set `state = 'approved'`, `reviewer_id` and `decision_reason`. `applications_self_insert` also lets them choose `reviewer_id`/`decision_reason` on the first row. | `20261116090007_rls.sql:216-222`, `:356` | **Critical** | A1 |
| G2 | The same bypass on the profile: `instructor_profiles_self_update` checks only `account_id`, and `instructor_profiles_self_insert` only forces `state = 'pending'` at insert, so an account can insert a profile and then flip `status`, `approved_at` and `approved_by` to approved. `identity.is_public_instructor` then publishes it. | `20261116090007_rls.sql:207-213` | **Critical** | A1 |
| G3 | No revision increment. A resubmission would overwrite the open row, destroying the revision history F04 requires the reviewer to see and F02 requires to increment. | Schema has `revision` with no trigger or function | High | A2 |
| G4 | No notification path for any application event; `EmailTemplate` is the single-member union `'enrolment_confirmed'`, and nothing writes `notify.notifications` for an instructor event. | `modules/notifications/domain/notification.ts:9` | High | D |
| G5 | `admin.record_audit` takes no correlation ID even though `admin.audit_log.correlation_id` exists, so SN-MOD-006 §11's correlation requirement cannot be met as written. | `20261116150000_admin_console.sql:11-17` | Medium | A3 |
| G6 | No public profile read (SN-API-015) and no aggregate learner count. Anonymous callers can already `select` `instructor_profiles` (`20261116120000_public_instructor_grants.sql`), but enrolments are not readable by `anon`, so the F07 learner count needs a definer projection. | `grep -rn "api/v1/instructors" app` → none | Medium | E1 |
| G7 | There is no route guard for "verified user" on the apply path; `emailVerified` exists on the actor, so this is wiring, not schema. | `lib/auth/actor.ts` | Medium | B |
| G8 | No configured response time (F03) or cooling period (F13). `admin.settings` exists but has no instructor keys. | `admin.settings` empty for these keys | Low | A4 |
| G9 | No rate limit on application submission. The suite is silent (SN-SEC-005 covers authentication only). | `ops.rate_limit_counters` unused outside the lesson RPC | Low | §13 D4 |

---

## 5. Slices

Each slice is one commit with its roadmap evidence update, in this order. No slice ships a capability ahead of
its spec row.

### A. Schema hardening and the write path (one migration, `supabase/migrations/2026<date>_instructor_application_workflow.sql`)

1. **A1 — close G1/G2.** Drop `applications_self_insert`, `applications_self_update`,
   `instructor_profiles_self_insert` and `instructor_profiles_self_update`; `revoke insert, update` on both
   tables from `authenticated`; then grant **column-level** update only, so an approved instructor can edit their
   own presentation fields and nothing else:
   `grant update (headline, biography, expertise, portfolio_links) on instructor.instructor_profiles to authenticated;`
   with one replacement policy `instructor_profiles_self_edit` (`account_id = auth.uid() and status = 'approved'`).
   Profile rows are created only by the approval function (F06), so no applicant needs `insert`.
2. **A2 — the applicant write path.** `instructor.submit_application(p_payload jsonb)` and
   `instructor.resubmit_application(p_payload jsonb)`, both `security definer`, `set search_path = public, pg_temp`,
   `auth.uid()`-scoped, `execute` granted to `authenticated` only (revoke from `public` and `anon` — Supabase's
   default privileges granted `anon` EXECUTE on the PostgREST function last time; do the same guarded revoke):
   - refuse unverified accounts (`email_verification_required`), suspended accounts, and accounts with an open
     application (`application_open`);
   - validate §7 limits in SQL (expertise 1–5, biography 80–2000, ≤ 5 links, identity reference 3–100) and raise
     `validation_failed` with the field name;
   - `submit_application` inserts revision 1 when the account has no prior row and the cooling period has elapsed
     since the last `rejected` row (`cooling_period`, read from `admin.settings`);
   - `resubmit_application` **inserts a new row** with `revision = max(revision) + 1` and `state = 'submitted'`,
     leaving the previous row as history (F02/F04). It is the only way an applicant changes an application.
3. **A3 — audit correlation.** Add `p_correlation_id text default null` to `admin.record_audit` (defaulted, so all
   existing call sites are unchanged) and pass it through to the insert.
4. **A4 — settings seed.** `instructor.reapply_cooling_days = 30`, `instructor.expected_response_days = 5`
   (recommended values; §13 D1/D2 need the Product Owner's confirmation before slice B merges).
5. **Approval, decision and revocation functions** (used by slices C/D, defined here so the SQL is reviewed once):
   - `instructor.decide_application(p_application uuid, p_decision text, p_reason text, p_correlation text)`
     — staff guard on `instructor.decide`; application must be `submitted` (`invalid_state`); **self-decision
     refused** (`forbidden`, §13 D3); reason 10–1000 chars unless `approve`; sets `state`, `reviewer_id`,
     `decision_reason`, `decided_at`; on `approve` inserts or reactivates `instructor_profiles` with
     `status = 'approved'`, `approved_at`, `approved_by` and a generated unique slug; writes the audit row, the
     in-app notice and the email outbox row **in the same transaction** (see D);
   - `instructor.revoke_instructor(p_account uuid, p_reason text, p_correlation text)` — `instructor.revoke` guard,
     sets `status = 'revoked'`, `revoked_at`, `revocation_reason`, unpublishes the instructor's published courses
     (entitlements retained — the 2026-11-20 fix and SN-BR-206), returns the affected course count for the audit
     `after` payload, and queues the revocation notice.
6. **A5 — public projection.** `instructor.public_profile(p_slug text)` `security definer`, `stable`, granted to
   `anon` and `authenticated`, returning approved profile fields plus published-course summaries (title, slug,
   lesson count) and `distinct learners` across those courses. Returns `null` for a non-approved slug.

### B. Application module and the applicant endpoints

New `modules/instructor/{domain,ports,adapters,application}` following the existing module shape.
`POST /api/v1/instructor/applications` (SN-API-040) and `GET /api/v1/instructor/applications/me` (SN-API-041):
`getActor` → `401`; `!emailVerified` → `403 email_verification_required`; already approved → `409` with the
profile slug; payload validated again in TypeScript before the RPC (the SQL remains the authority). The GET
returns state, revision, `submittedAt`, `decidedAt`, `decisionReason`, `expectedResponseDays` from settings, and
whether the cooling period blocks a new application. `revision history` is returned for the applicant's own
account only.

### C. Review queue and decisions (staff)

- `GET /api/v1/admin/instructors/applications` (SN-API-102, F04): capability `instructor.decide`; filters
  `state` (default open), `age` ordering; each row carries applicant display name and email domain (not the full
  address beyond what the moderator needs — the suite is silent, so show the address, which the queue's
  "applicant summary" implies), submission age in hours, revision, and prior decisions for the account.
- `POST /api/v1/admin/instructors/applications/{id}/decision` (SN-API-103, F05): body
  `{ decision: 'approve' | 'reject' | 'request_changes', reason?: string }`; `403` without the capability;
  `404` unknown id; `409 invalid_state` when already decided; `422 validation_failed` on a short or oversized
  reason; on success returns the new state and the revision.
- `POST /api/v1/admin/instructors/{accountId}/revoke` (F12) with a mandatory reason, `403` without
  `instructor.revoke`, returns `{ coursesUnlisted }`.
- Server actions in `app/admin/actions.ts` mirror the decision and revocation so the console uses the same use
  cases (the existing convention — see `changeUserStatus`).

### D. Notifications

Five templates added to `modules/notifications/application/templates.ts` and the `EmailTemplate` union, each
with a version: `instructor_application_received@1`, `instructor_changes_requested@1`, `instructor_approved@1`,
`instructor_rejected@1`, `instructor_revoked@1`. Every one writes both channels (in-app record and outbox row) in
the decision transaction, with `link_path` to `/instructor` (or `/instructor/apply` for changes requested).
Variables: `displayName`, `revision`, `reason` (where the spec requires it), `coolingDays` (rejection),
`expectedResponseDays` (acknowledgement), `profileUrl` (approval). Approval and rejection copy must state the
next step and the reapply policy respectively (SN-MOD-006 §9, SN-UJ-005).

### E. Surfaces

- `/teach` — value proposition, commission explanation, requirements, application CTA (SN-UIS-001 §7, UJ-005);
  linked from the marketing header's secondary nav, which already reserves "Teach on SkillNation".
- `/instructor/apply` — the form: expertise multi-select (controlled list plus free text, max 5), biography
  counter (80–2000), up to five portfolio links, identity reference (free text, **no upload** — SN-BR-207),
  consent to the Instructor Agreement (SN-LEG-003); on success redirect to `/instructor`.
- `/instructor` — for a non-approved account, the F03 status page: state, submission date, revision, reviewer
  note, expected response time, and the reapply date after a rejection. The instructor dashboard itself is P10-2,
  so an approved account is redirected there and the shell work waits.
- `/admin/instructors` — queue table (age, applicant, revision, prior decisions) and a decision dialog with
  decision, reason and a disabled-until-valid submit; revocation lives on the same page. Uses the existing admin
  shell and table/region accessibility conventions (`scope="col"`, labelled scroller, `FieldError` +
  `focusFirstInvalid`).
- `/instructors/[slug]` — public profile (F07) or a `/api/v1/instructors/{slug}` route behind it, reading
  `instructor.public_profile`.

### F. Tests

- `tests/unit/instructor/*` for validation, the state machine (`submitted → approved | rejected |
  changes_requested`, cooling period, revision), capability checks and error mapping, with the adapter mocked.
- `supabase/tests/instructor_application.sql`, wired into `supabase/tests/verify_local.py` (`npm run db:verify`)
  for the security cases in §10 — those cannot be proven in Vitest because they are RLS and function behaviour.
- `rls_smoke.sql` gains the two escalation regressions (G1/G2) so the hole cannot reopen silently.

### G. Evidence and handoff

Roadmap P10-1 → `DONE` with commit SHAs and a P10-1 evidence paragraph in EXECUTION-LOG; RESUME-STATE gains the
R2 position and the next step (P10-2); acceptance results go to a new §6.3 sitting in SN-ACC-001 only if the
owner wants a walkthrough recorded there.

---

## 6. API contract

| Endpoint | Auth | Success | Failures |
|---|---|---|---|
| `POST /api/v1/instructor/applications` | session + verified | `201 { data: { id, revision, state, submittedAt } }` | `401 unauthenticated`, `403 email_verification_required`, `409 application_open`, `422 validation_failed` (field), `403 cooling_period` after rejection |
| `GET /api/v1/instructor/applications/me` | session | `200 { data: { application, history[], expectedResponseDays, reapplyAfter } }` | `401`, `404 not_found` when the account never applied |
| `GET /api/v1/admin/instructors/applications` | `instructor.decide` | `200 { data: { applications[] } }` | `401`, `403 forbidden` |
| `POST /api/v1/admin/instructors/applications/{id}/decision` | `instructor.decide` | `200 { data: { id, state, revision, decidedAt } }` | `401`, `403 forbidden`, `404 not_found`, `409 invalid_state`, `422 validation_failed` |
| `POST /api/v1/admin/instructors/{accountId}/revoke` | `instructor.revoke` | `200 { data: { status, coursesUnlisted } }` | `401`, `403 forbidden`, `404 not_found`, `409 invalid_state` |
| `GET /api/v1/instructors/{slug}` | public | `200 { data: { profile, courses[] } }` | `404 not_found` |
| `GET /api/v1/instructor/applications/me` revision history | session | included above | — |

`403 cooling_period` reuses the API specification's `forbidden` family with a specific code, in the same way
`entitlement_required` and `instructor_not_approved` already narrow `403` (§2 of SN-API-001).

---

## 7. Database changes, stated once

One migration for the whole step (the step is one behaviour), containing A1–A5 above. It must be:
applied to the local harness first (`npm run db:verify`), then to the hosted database through the CLI so
`supabase_migrations.schema_migrations` stays at parity — the 2026-11-21 reconciliation showed what drift costs.
Any hosted application outside the CLI must insert the `(version, name)` row in the same sitting, after
verifying the objects exist.

No table is dropped and no column type changes; `decided_at` is the only new column
(`alter table instructor.applications add column decided_at timestamptz`), and it is nullable.

---

## 8. Notification matrix (SN-MOD-006 §9)

| Event | Template | In-app `kind` | Recipient | Required content |
|---|---|---|---|---|
| Application received | `instructor_application_received@1` | `instructor_application_received` | applicant | expected response time |
| Changes requested | `instructor_changes_requested@1` | `instructor_changes_requested` | applicant | the reviewer's reason, link to the form |
| Approved | `instructor_approved@1` | `instructor_approved` | applicant | next step, public profile URL, commission terms (SN-BR-205) |
| Rejected | `instructor_rejected@1` | `instructor_rejected` | applicant | reason, reapply date/policy |
| Revoked | `instructor_revoked@1` | `instructor_revoked` | instructor | reason, effect on courses and learner access |

The wireframe's "notify instructor" checkbox (§8) does not make notification optional: §9 lists the notice as
part of the event, so the dialog shows the outcome copy rather than a switch. Recorded here as an interpretation;
no toggle is built.

---

## 9. UI and copy constraints

- Errors use `components/forms/field-error.tsx` (`FieldError`, `fieldA11y`, `focusFirstInvalid`), as the A11Y
  fixes established; no hand-rolled error paragraphs.
- The queue table follows the admin table conventions already applied (caption, `scope="col"`, labelled
  scroller, `aria-current` on the active filter).
- Buttons and status rows must stack at 320–480 px following RWD-03/RWD-06; the decision dialog uses the shared
  dialog focus contract (`role="dialog" aria-modal="true" tabIndex={-1}`) via `components/shells/use-dialog-focus.ts`.
- The `/teach` page and the apply form are new surfaces: they need the standard page shell, reduced-motion-safe
  transitions (already global) and no new design tokens.

---

## 10. Security cases that must pass before the step is DONE

| Case | Expected |
|---|---|
| Applicant `update instructor.applications set state='approved'` | refused (no column privilege) |
| Applicant `update instructor.instructor_profiles set status='approved'` | refused; only `headline/biography/expertise/portfolio_links` are granted, and only while approved |
| Applicant `insert into instructor.instructor_profiles` | refused — profiles are created by approval only |
| Applicant resubmits twice | second call `application_open`; revision increments 1 → 2 → 3 across rows |
| Applicant resubmits after `approved` | refused; the open-application index and the function both reject |
| Non-staff reads the queue | `403 forbidden`; the RLS policy would show them nothing anyway |
| Moderator decides an application from their own account | refused (`forbidden`) |
| Decision without a reason for `reject`/`request_changes` | `422 validation_failed`; `approve` without a reason succeeds |
| Reason of 9 or 1001 characters | refused |
| Application payload: 0 or 6 expertise areas, 79-character biography, 6 links, 2-character identity reference, invalid URL | refused with the field name |
| Unverified account applies | `403 email_verification_required` |
| Reapply inside the cooling period | `403 cooling_period`; after it, a new submission at revision `n+1` |
| Approval | profile row `approved`, `approved_by` = reviewer, slug unique, `course.author_own` appears in `GET /api/v1/me`, public profile answers |
| Public profile for a pending/rejected/revoked account | `404`; catalogue cards show no instructor |
| Revocation | courses unlisted, entitled learners still open lessons (re-run the 2026-11-20 C4.8 case), new submission refused, notice queued, audit row carries the course count |
| Audit | one row per decision with actor, revision, reason, `correlation_id`, and before/after JSON |

---

## 11. Acceptance mapping (SN-MOD-006 §12)

| Criterion | Demonstrated by |
|---|---|
| 1. A learner applies and sees a clear pending state with expected response time | B + E, `/instructor` after submission |
| 2. A moderator requests changes with a reason and the applicant resubmits | C + D, revision visible in the queue |
| 3. Approval immediately enables the instructor dashboard and public profile | A5 + E; dashboard shell is P10-2, so "enables" is proven by `course.author_own` and the public profile until P10-2 lands |
| 4. An instructor cannot load another instructor's course list, students or earnings | ownership policies already exist; this step's queue endpoints additionally prove a non-staff caller is refused. Course/student surfaces are P10-2 |

Deferred within the module, by release: F08 profile editing (presentation columns only, this step; avatar upload
waits for P10-4), F09 analytics → P10-7, F10 student list → P10-2, F11 bank accounts → R3.

---

## 12. Order, effort and risk

| Slice | Effort | Notes |
|---|---|---|
| A | 2–3 days | The security fix and the functions; reviewed hardest because it is the only place that writes state |
| B | 1–2 days | Module + two endpoints; reuses the actor and response helpers |
| C | 1–2 days | Queue + decision + revoke; mirrors existing admin use cases |
| D | 1 day | Five templates and their payloads; worker needs no change |
| E | 2–3 days | Four surfaces plus the public profile; the largest slice |
| F | 1–2 days | Unit + SQL suites, including the escalation regressions |
| G | 0.5 day | Evidence and handoff |

Total ≈ 9–13 engineering days, consistent with the R2 estimate that put P10-1 in the first tranche.

Risks: (a) the migration is the first change to instructor tables since R1, so it must be rehearsed on the local
harness before the hosted database; (b) `/instructor` is a new shell surface and must not imply dashboard
features that arrive in P10-2; (c) public profiles expose an aggregate learner count — confirm the figure is
acceptable to the Product Owner under the privacy policy (§13 D5).

---

## 13. Decisions to record before slice B

| # | Question | Recommended | Why it needs a record |
|---|---|---|---|
| D1 | Expected response time shown to applicants (F03) | 5 business days, in `admin.settings` | The suite requires the figure but does not state it |
| D2 | Reapply cooling period (F13) | 30 days, in `admin.settings` | The suite says "proposed 30 days" |
| D3 | May a moderator decide their own application? | No — `forbidden` | SN-BR-209 bans self-review of courses; applications are silent |
| D4 | Rate limit on application submission | 5 per hour per account, reuse `ops.rate_limit_counters` | SN-SEC-005 covers authentication only |
| D5 | Public aggregate learner count (F07) | Show an integer ("1 240 learners"), not counts per course | Interaction with the privacy policy is not specified |
| D6 | Profile status on rejection | No profile row is created; the application row carries the rejection | The enum has `rejected`, but a rejected profile has no published surface and would need a lifecycle rule |

Each is a one-line entry in `admin.settings` or a constant with a comment, plus a row in SN-DEC-REG-001 when the
Product Owner confirms it. None blocks writing slice A, but D1–D3 block merging slice B.

---

## 14. Out of scope for P10-1

Instructor dashboard and ownership-scoped data (P10-2), authoring and autosave (P10-3), uploads and media
processing (P10-4), course submission and moderation (P10-5), CMS pages (P10-6), analytics (P10-7), bank accounts
and payouts (R3), messaging (beyond R4), and any change to the lesson read path or the §3.4 gate.
