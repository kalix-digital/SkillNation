# Referral Engine — P12-1 Implementation Plan

| Field | Value |
|---|---|
| Document ID | SN-RFL-001 |
| Title | P12-1 Referral Engine: codes, clicks, attribution, qualification and unlocks — Implementation Plan |
| Version | 1.0 |
| Status | **`DONE` — all seven slices, 9 December 2026.** A: the plan and R4’s step rows. B: the referral schema, its five tables, the code, the click and the three reads. C: the registration claim and qualification on the verification transition and on a daily job. D: the unlock writer with its entitlement, the preview authoring writer and the course page’s requirement card. E: the five admin writers, the fraud scan and `/admin/referrals`. F: the owner-only attribution the register action calls, the four learner endpoints, `?ref=` capture and the `/referrals` and `/unlocks` surfaces. G: this closure and the hosted application. All three of D–F’s migrations are applied to the hosted database (64, latest `20261209140000`). The six questions in §8 are answered; the answers are the recommendations. **Not done here and recorded in §9:** no browser has seen the three surfaces, no scheduled job has run and the four notice templates do not exist. `feature_referrals` was turned on in the hosted settings on 9 December 2026 at the Product Owner's instruction, and the live routes were probed from this shell: they answer `401` to a signed-out caller instead of `403 feature_disabled`, and the click route answers `503 hashing_unavailable` because `REFERRAL_HASH_SECRET` is not set on the deployment. |
| Owner | Technical Lead |
| Classification | Internal — Confidential |
| Date | 9 December 2026 |
| Authority | [SN-FS-REF-001](../05-FUNCTIONAL-SPECIFICATIONS/REFERRAL-SYSTEM.md) (SN-MOD-008) F01–F14, §6 qualification, §7 SN-BR-501…510, §8 state machine, §9 fraud controls, §10 notices, §11 endpoints, §12 acceptance; [PRD](../02-PRODUCT-AND-BUSINESS/PRD.md) SN-FR-100…108; [SN-DBD-001](../03-SOFTWARE-ENGINEERING/DATABASE-DESIGN.md) §9.1–§9.5, §12; [SN-API-001](../03-SOFTWARE-ENGINEERING/API-SPECIFICATION.md) §3.7 (SN-API-070…073), §4.8, §5's 60/hour click limit, SN-API-114; [SN-UIS-001](../04-UI-UX-DESIGN/UI-SPECIFICATION.md) §2.3's sidebar, §5.3 (`/referrals`, `/unlocks`); [SN-QG-001](../06-SECURITY-AND-QA/QUALITY-GATES.md) §5.2 (the referral capability gate) |
| Related | [SN-RDM-001](../02-PRODUCT-AND-BUSINESS/PRODUCT-ROADMAP.md) §5 (R4's scope and exit criteria), [SN-DEC-REG-001](../01-PROJECT-FOUNDATION/PL.md) v2.0's B1–B5 (approved 15 November 2026), [SN-FIN-001](P11-8-FINANCIAL-HARDENING-PLAN.md) (`DONE`) |
| Predecessor | [SN-FIN-001](P11-8-FINANCIAL-HARDENING-PLAN.md) (P11-8, `DONE`, 8 December 2026) |

---

## 1. Purpose and entry condition

R4 is "Engagement and Monetisation", and its first build step is the referral engine: the loop that converts a
visitor into a verified account and turns five of those into a permanent course unlock. Its done-when is the product
roadmap's own exit criterion — "a referral link converts a verified new account and unlocks the configured lessons".

Nothing of it exists. The foundation left three pieces in place and nothing else:

| In place | Where |
|---|---|
| `catalogue.course_access` already carries `free_referral` next to `free` and `paid` | `20261116090001_foundation.sql` |
| `catalogue.courses.referral_threshold` (nullable, the per-course override) and `catalogue.chapters.is_preview` | `20261116090004_catalogue.sql` |
| `enrolment.entitlement_source` / `enrolment_source` already carry `referral`; the seeds hold `referral_threshold` 5, `referral_preview_chapters` 2 and `feature_referrals` false | `20261116090001`, `20261116090008_seed.sql` |

Everything the spec describes below that line — codes, clicks, attributions, unlocks, fraud signals, the guarded
functions, the routes, the two learner surfaces and the admin controls — is absent. There is no `referral` schema in
`supabase/migrations` and no referral table, function, route, component or test.

**Entry condition, recorded as unmet rather than restated.** R4 follows R3, and R3 is not accepted: the financial gate
is signed (SN-QG-001 §3.9) but `feature_payments` is `false`, no live charge has ever been taken, and no R3
acceptance walkthrough exists. The referral engine does not depend on money — SN-BR-506 keeps paid courses out of it
entirely — so this step can be built and verified against the repository while R3's acceptance is outstanding. It
must not, however, read as if R3 were closed.

### 1.1 The step sequence R4 did not have

The roadmap's P12 section is a phase blurb with no `P12-n` rows, so the first act of this step is to give R4 one
(D1). The order follows the authorities and the dependencies:

| Step | Scope | Authority |
|---|---|---|
| **P12-1** (this plan) | Referral codes, clicks, attribution, qualification, thresholds, unlocks, preview access, fraud signals, admin controls | SN-FS-REF-001, SN-FR-100…108 |
| P12-2 | Reviews and ratings | SN-MOD-016, SN-FR-110…113 |
| P12-3 | Certificates with public verification | SN-MOD-014, SN-FR-120…124, SN-FR-006 |
| P12-4 | Quizzes with pass marks | SN-MOD-013, SN-FR-038 |
| P12-5 | Advertising placements in free areas | SN-MOD-012, SN-FR-007, SN-FR-147 |
| P12-6 | Notification preferences and centre | SN-MOD-015, SN-FR-133 |
| P12-7 | Advanced analytics extension | SN-MOD-019, SN-FR-151/152 |

**A correction this step makes:** the roadmap's P12 blurb cites "SN-FS-REF, SN-MOD-011…014". Referrals are
**SN-MOD-008** and the document is **SN-FS-REF-001**; 011–014 are ads, quizzes, certificates and reviews. The blurb
is corrected in slice A, because a step must cite the module it actually builds.

---

## 2. Authority map

| Authority | What it requires here | Where it lands |
|---|---|---|
| F01 issue code | 8 characters, unambiguous alphabet, immutable, created on first use | §4.1, slice B |
| F02 build link | `/{courseSlug}?ref={CODE}` or `/?ref={CODE}`, validated server-side | §4.2, slice F |
| F03 record click | code, course, context, hashed IP and UA, timestamp, `204` | §4.3, slice B |
| F04 attribute registration | valid code and no existing attribution → one `pending` row | §4.4, slices B–C |
| F05 qualify | evaluated on verification; `qualified` with its instant or left `pending` | §4.5, slice C |
| F06 count progress | qualified count per (referrer, course), threshold and remaining | §4.5, slice B's reads |
| F07 unlock at threshold | exactly one permanent entitlement, one unlock row, one notice | §4.6, slices D and E |
| F08 preview access | configured preview chapters plus the requirement card | §4.7, slices D and F |
| F09 referral dashboard | clicks, registrations, qualified, unlocks, remaining per course | §4.8, slice F |
| F10 threshold configuration | admin default and per-course; instructors cannot lower it | §4.9, slice E |
| F11 disable gating | course becomes plain free; existing previewers get entitlements | §4.9, slice E |
| F12 fraud signals | cluster, disposable domain, burst, no activity | §4.10, slice E |
| F13 review and revoke | disqualify attributions and revoke unlocks with reason and audit | §4.9, slices E–F |
| F14 alternative unlock | admin grants an entitlement manually | §4.9, slice E |
| SN-BR-501 | attribution written once, never reassigned | the unique index on the referred account, slice B |
| SN-BR-502 | qualification server-side on verification **and** on a daily job | §4.5, slice C |
| SN-BR-503/504 | one unlock per (referrer, course); permanent against later threshold rises | §4.6, slice D |
| SN-BR-505 | preview grants no downloadable resources or certificates | §4.7 |
| SN-BR-506 | referral gating only on `free_referral`; paid is never unlocked by referral | §4.7 |
| SN-BR-507 | instructors cannot lower thresholds, disable gating or unlock for others | §4.9 |
| SN-BR-508 | disqualification decrements counts; an unlock is removed only by explicit admin action | §4.6, §4.9 |
| SN-BR-509 | 12-month retention, hashed identifiers only | §4.3, §4.10 |
| SN-BR-510 | a suspended referrer accumulates no further qualified referrals | §4.5 |
| §6 | conditions 1–6 mandatory; 7–8 configurable and **off at launch** | §4.5 |
| §9 | the ten fraud controls, including network clustering ≥ 3 in 24 h | §4.10 |
| §10 | five notice events, their recipients and channels | §4.11 |
| §11 + §5 | the five endpoints and 60 clicks/hour per IP | §4.8, slice F |
| SN-QG-001 §5.2 | the capability gate: qualification tests green, cluster signals, revocation demonstrated, thresholds configured | §9 |

---

## 3. What is missing, recorded rather than assumed

- **G1 — R4 has no step rows.** The P12 section lists capability, not work. Slice A adds P12-1…P12-7 and opens P12-1.
- **G2 — the `referral` schema does not exist.** No codes, clicks, attributions, unlocks or fraud signals table
  anywhere in `supabase/migrations`, though SN-DBD-001 §9.1–§9.5 defines all five.
- **G3 — nothing attributes a registration.** The register path is Supabase auth plus `identity.provision_account`,
  and neither carries a code; there is no place a `?ref=` could survive into the account.
- **G4 — nothing evaluates qualification.** `identity.accounts.email_verified_at` is written by the provisioning
  trigger from `auth.users.email_confirmed_at`; no function reacts to that transition, and SN-BR-502's daily job
  does not exist.
- **G5 — `free_referral` has no usable path.** The database is ready and the authoring is not: no migration writes
  `catalogue.chapters.is_preview`, the seeded `referral_preview_chapters` (2) is read by nothing, and the course page
  special-cases only `paid` (`app/(public)/courses/[slug]/page.tsx`), so a `free_referral` course renders as an
  ordinary free course and its enrol action would be refused `entitlement_required` by `enrolment.enrol_free`, which
  already refuses any `access_type <> 'free'`. The requirement card UI-SPEC §88 asks for does not exist.
- **G6 — `feature_referrals` is unread.** No route or function gates the engine on it.
- **G7 — there is no secret for hashed identifiers.** SN-BR-509 needs a hash of IP and user agent; the only
  server-only secret of that kind is `BANK_ACCOUNT_ENCRYPTION_KEY` for a different purpose.
- **G8 — no fraud computation and no review surface.** §9's ten controls are unbuilt, and the admin page list in
  UI-SPEC's admin page table has no referrals row even though §9 asks for a one-click review list.
- **G9 — the five notices have no templates or senders.**
- **G10 — settings are read through `orders.setting_int` / `orders.setting_bool`.** Both live in the `orders` schema
  and are the only readers of `admin.settings`; a referral module calling `orders.*` would couple the two contexts.

---

## 4. Design

### 4.1 The schema (SN-DBD-001 §9, with its two additions)

A new `referral` schema with exactly the five tables §9 defines, plus what the spec's own rules need:

- `referral.codes` — `account_id` unique, `code` unique, `created_at`. Issued lazily by
  `referral.my_code()` on the first read of the dashboard (F01's "generated on first use"), 8 characters from
  Crockford's unambiguous alphabet (`23456789ABCDEFGHJKMNPQRSTVWXYZ`), uppercase, immutable: no update grant.
- `referral.clicks` — `code`, `course_id`, `context`, `ip_hash`, `user_agent_hash`, `created_at`; no account, because
  a click is anonymous by definition.
- `referral.attributions` — `code`, `referrer_account_id`, `referred_account_id` **unique** (SN-BR-501/505 and
  §9's duplicate control), `course_id`, `state` (`pending`, `qualified`, `disqualified`, `revoked`), `qualified_at`,
  `disqualification_reason`, `created_at`.
- `referral.unlocks` — `referrer_account_id`, `course_id`, `threshold`, `qualified_count`, `entitlement_id`,
  `created_at`, unique `(referrer_account_id, course_id)` (SN-BR-503).
- `referral.fraud_signals` — `attribution_id`, `signal`, `detail`, `reviewed_by`, `created_at`.

All five are forced-RLS with no browser policy and no browser grant, as `ledger` and `payments` are: every read goes
through a guarded function, so a code cannot be forged and a count cannot be edited (D2).

### 4.2 The code and the link (F01, F02)

`referral.my_code()` issues on first call and returns the existing one afterwards; it is the only writer of
`referral.codes`. The link is built in the module, not stored: `/{courseSlug}?ref={CODE}` or `/?ref={CODE}`. The
code is validated **server-side at registration**, never trusted from the query string (D3).

### 4.3 The click (F03)

`POST /api/v1/referrals/click` (SN-API-071) is public, answers `204`, and is rate-limited at 60/hour per IP
(API-SPEC §5). It validates the code shape and, where the course is given, that the course exists and is
`free_referral`; an unknown code answers `204` too, so the endpoint is not a code oracle. The IP and user agent are
hashed with HMAC-SHA256 under a new server-only `REFERRAL_HASH_SECRET` and never stored raw (SN-BR-509); with the
secret unset the route answers `503 referral_hashing_unavailable` rather than silently dropping the identifiers a
cluster signal depends on (D4, Q1).

### 4.4 Attribution (F04, SN-BR-501)

Registration is Supabase auth plus the provisioning trigger, so attribution is a **second call in the same server
action**: after the account exists, `referral.claim(code, course)` runs. It refuses an unknown or malformed code
(`P0002`), a self-referral (`42501`), an account that already holds an attribution (the unique index), and a code
whose owner is not active; it writes one `pending` attribution. A refusal never fails the registration — the account
is already created and attribution is best-effort by contract (D5).

### 4.5 Qualification (F05, §6, SN-BR-502, SN-BR-510)

One function, `referral.qualify()`, evaluates a `pending` attribution against §6:

1. the attribution exists and was made with the referrer's code;
2. no prior attribution for the referred account (the unique index);
3. the referred account's email is verified;
4. referred ≠ referrer;
5. the referrer is active at qualification time;
6. the referred account was created after the code existed;

with conditions 7 (completed ≥ 1 lesson) and 8 (different network) **configurable and off at launch**, read from
`admin.settings` (`referral_require_lesson`, `referral_block_same_network`). It is called from two places: a trigger
path when `identity.accounts.email_verified_at` moves from null, and `referral.qualify_pending(int)` on the daily job
(`/api/internal/jobs/referrals` behind `JOBS_SECRET`, an Actions schedule at `0 4 * * *`) for anything the trigger
missed — a suspended referrer becoming active again, or a condition turned on later (D6).

### 4.6 Counting and the unlock (F06, F07, SN-BR-503/504/508)

`referral.grant_unlocks()` runs after every qualification, in the same transaction: for each `free_referral` course,
`qualified` count for that (referrer, course) is compared with the effective threshold, which is
`coalesce(courses.referral_threshold, admin.settings.referral_threshold, 5)`. At or above it, one entitlement
(`source = 'referral'`, `granted_by` null, no expiry) and one `referral.unlocks` row are written, and the referrer is
notified. The unique index makes a second crossing a no-op, and the threshold is **snapshotted on the unlock row**, so
raising it later cannot revoke an unlock (SN-BR-504). A disqualification decrements counts because the count is
derived, never stored (SN-BR-508); an existing unlock is untouched until an admin revokes it explicitly.

### 4.7 Preview access and gating (F08, SN-BR-505/506)

The database already gates this correctly and this step proves it rather than reimplementing it: `enrolment.enrol_free`
refuses any `access_type <> 'free'`, and the lesson policies admit `has_entitlement(course) or chapter.is_preview` for
a published, approved course. What is missing is the authoring and the surface — so this step adds an
`instructor.set_chapter_preview(chapter, boolean)` writer (admins and the owning instructor, `free_referral` courses
only — the policy honours the flag for every access type, so a preview chapter on a paid course would publish its
content), the `referral.course_requirement(course)` read the card needs, and the course page's requirement card: a `free_referral` course renders its preview chapters, the threshold and the remaining referrals
rather than a "Free" badge with an enrol button that would fail (D8). Preview never grants a resource or a
certificate: downloads keep their entitlement check and certificates are P12-3's.

### 4.8 The reads and the surfaces (F09, SN-API-070/072/073)

Three guarded reads, all `SECURITY DEFINER` and granted to `authenticated` only:

- `referral.my_summary()` — the code, clicks, registrations, qualified total and unlocks total (SN-API-070);
- `referral.my_referrals(limit, before)` — the list with each attribution's state and instant (SN-API-072);
- `referral.my_unlocks()` — one row per `free_referral` course the caller could unlock, with its threshold,
  qualified count, remaining and unlock state (SN-API-073).

Two surfaces, as UI-SPEC §5.3 names them: `/referrals` (code, copy button, the four counts, the per-course progress)
and `/unlocks` (unlocked courses and remaining referrals), with the sidebar's **Referrals** entry, and the
`?ref=` capture on the course page and the register form (D9).

### 4.9 Admin controls (F10, F11, F13, F14, SN-BR-507)

Guarded by `admin`/`super_admin` and never by an instructor role:

- `referral.set_course_threshold(course, int)` — the per-course override, 1–1000, on a `free_referral` course only;
- `referral.set_gating(course, boolean)` — F11's conversion to plain free, **writing entitlements for learners who
  hold a preview** in the same transaction and hiding the card;
- `referral.disqualify(attribution, reason)` — SN-BR-508's decrement plus an audit row and a notice;
- `referral.revoke_unlock(unlock, reason)` — revokes the entitlement (reason `referral_revoked`), records the unlock
  as revoked and audits it — SN-API-114's action;
- `referral.grant(referrer_account, course, reason)` — F14's manual entitlement, `source = 'admin_grant'`.

A minimal `/admin/referrals` page carries the fraud signal list with one-click disqualify and revoke and the threshold
form. UI-SPEC's admin page list does not name it; §9's "one-click disqualify and revoke" requires it, so the page is
built and the specification gap is recorded (D10, Q3).

### 4.10 Fraud signals (F12, §9)

`referral.scan_signals()` (owner-only, called by the daily job) writes the signals §9 lists and nothing speculative:
same-network cluster (≥ 3 attributions sharing `ip_hash` within 24 hours), disposable email domain (a configurable
blocklist setting), burst signups (≥ 5 attributions for one code in an hour) and no lesson activity after a
configurable window (off at launch with condition 7). A signal is an observation, never an automatic punishment:
disqualification is an admin act (D11). Click rows are retained for 12 months in aggregate with hashed identifiers
only (SN-BR-509); pruning is a job decision recorded here, not a deletion at read time.

### 4.11 Notices (§10)

Four new templates, one per event that is not already covered: `referral_qualified@1` (in-app, batched daily),
`unlock_granted@1` (email + in-app), `unlock_revoked@1` (email with the reason and the support link) and
`attribution_disqualified@1` (in-app with the reason). The 50% milestone is an in-app notice with no template of its
own. They go through the existing outbox and `notify.notifications`, as every other notice does (D12).

### 4.12 What is never done here

No change to `enrolment.enrol_free`, `enrol_entitled`, the lesson policies or `has_entitlement` beyond what §4.7
needs and the suites prove; no paid course can be unlocked by referral; no referral data is readable by a browser
role; nothing is applied to the hosted database without the Product Owner's instruction; and no surface is claimed as
observed, because this shell has no browser.

---

## 5. Slices

| Slice | What lands | Verified by |
|---|---|---|
| **A** (this document) | The plan, the roadmap's P12 step rows and the resume state | Nothing — documentation only |
| B | `20261209100000_referral_core.sql`: the `referral` schema, its five tables, the state enum, `referral.my_code()`, `referral.record_click(...)`, and the three guarded reads, plus `supabase/tests/referral.sql` as the twenty-third suite | `verify_local.py` exit 0 over 59 migrations and twenty-three suites |
| C | `20261209110000_referral_qualification.sql`: `referral.claim(...)`, the verification hook, `referral.qualify()` / `referral.qualify_pending(...)`, the `/api/internal/jobs/referrals` route and its daily workflow | The suite's qualification cases (S5–S8), `tsc` 0 for the route and its job module |
| D | `20261209120000_referral_unlocks.sql`: `referral.grant_unlocks()` called from `qualify`, `instructor.set_chapter_preview(...)`, `referral.course_requirement(...)`, and the course page's requirement card | The suite's unlock and preview cases (S9–S11); `tsc` 0, `vitest`, `npm run build` 0 (this repo has no lint command) |
| E | `20261209130000_referral_admin.sql`: the five admin functions, SN-API-114, and `/admin/referrals` with its fraud list and threshold form | The suite's admin cases; `tsc`, lint, `vitest`, build |
| F | `modules/referrals` (domain, port, adapter, use cases), SN-API-070/071/072/073, `/referrals` and `/unlocks` with the sidebar entry and the `?ref=` capture | `tsc` 0, lint 0, `vitest`, `npm run build` 0 |
| G | The closure: the plan to v1.0, the roadmap row `DONE`, the resume state, the log, and the hosted application when instructed | Documentation only |

---

## 6. Decisions

| Ref | Decision | Reason |
|---|---|---|
| D1 | This step defines R4's sequence (P12-1…P12-7) and opens P12-1 | The phase had a scope and no rows, so no step could be marked `IN PROGRESS` without inventing the order; §1.1 records it once |
| D2 | The five §9 tables are forced-RLS with no browser policy, and every read is a guarded function | A referral count that a browser can edit is a free course; the ledger and payments chose the same shape |
| D3 | The code is 8 characters of Crockford's alphabet, issued on first read, and always validated server-side | F01 and §3 say so; excluding `I/L/O/U/0/1` is what makes a code readable aloud, and a query string is never trusted |
| D4 | Clicks hash IP and UA under a new `REFERRAL_HASH_SECRET`, and the route answers `503` without it | SN-BR-509 forbids raw identifiers, and a null hash silently disables the cluster signal; P11-5's bank key set the same precedent |
| D5 | Attribution is a second call in the registration action and never fails the registration | The account already exists by then; a referral that cannot be written must not cost the learner their account |
| D6 | Qualification runs on the verification transition **and** on a daily job | SN-BR-502 names both; the trigger catches the common case and the job catches a condition enabled later or a suspension lifted |
| D7 | The effective threshold is `coalesce(course override, setting, 5)`, read through one function, not through `orders.*` | Two contexts must not share a settings reader; one function keeps the precedence in one place |
| D8 | `free_referral` gating is proven, not rebuilt: `enrol_free` already refuses it and the lesson policy already honours `is_preview` | The database is correct; what is missing is the authoring writer and the course page's card |
| D9 | Two learner surfaces (`/referrals`, `/unlocks`) and no third | UI-SPEC §5.3 lists exactly these; an extra page would be an invented feature |
| D10 | A minimal `/admin/referrals` page is built even though the admin page list omits it | F13 and §9 require a one-click review list; the discrepancy is recorded rather than silently resolved in either direction |
| D11 | Fraud signals are observations; disqualification and revocation are admin acts with reasons | §8's state machine makes review an explicit transition, and an automatic revocation would punish honest learners |
| D12 | Four notice templates, through the existing outbox, with the 50% milestone in-app only | §10 names five events and four of them need a template; the milestone is a nudge, not a document |
| D13 | `feature_referrals` gates the engine: the click route answers `404` and the session routes `403 feature_disabled` while it is false | Other modules are flag-gated (§12's cross-module rule); a route that quietly works while its flag is off is worse than one that says so |

---

## 7. Security cases (for the suite)

| Ref | Case |
|---|---|
| S1 | A code is 8 characters of the allowed alphabet, unique, and the same on every read; a second account never receives the same code |
| S2 | The code and code tables are unreadable and unwritable by `authenticated` and `anon`; every read is the guarded function |
| S3 | A click with a valid code is stored once with hashed identifiers and null raw IP/UA; an unknown code answers `204` and stores nothing |
| S4 | A click on a paid course, or a course that does not exist, stores nothing and does not reveal which |
| S5 | A registration with a valid code writes one `pending` attribution; a second claim by the same account writes nothing and does not error |
| S6 | A claim is refused for an unknown code (`P0002`) and for the referrer's own account (`42501`), and the refusal leaves no row |
| S7 | A `pending` attribution becomes `qualified` exactly when the referred account verifies; an unverified one stays `pending` |
| S8 | A suspended referrer's new attribution stays `pending` (SN-BR-510); a self-referral and a duplicate are refused |
| S9 | Five qualified referrals on a `free_referral` course with the default threshold grant **one** entitlement (`source = 'referral'`) and **one** unlock row; a sixth grants nothing |
| S10 | Raising the course threshold afterwards leaves the unlock and the entitlement intact (SN-BR-504); a repeat grant call writes nothing |
| S11 | A learner without the entitlement reads a preview chapter and is refused a non-preview one; `enrol_free` refuses the `free_referral` course |
| S12 | Disabling gating converts existing preview learners to full access in the same transaction, removes the requirement card's source, and unlocks nothing else |
| S13 | An admin disqualifies an attribution (count falls by one, audit row, notice) and revokes an unlock (entitlement revoked with reason, audit row); an instructor is refused both |
| S14 | A manual grant writes an `admin_grant` entitlement, one audit row, and no unlock row; a second grant writes nothing |
| S15 | No referral table is readable by `authenticated` or `anon`; the three reads refuse an anonymous caller |

---

## 8. Questions for the Product Owner

All six were answered on 9 December 2026, each with the recommendation above. D1–D13 already carried the
reasoning, so an answer adds a date and a decision, not a new argument. None of them changed the design.

| Ref | Question | Plan's recommendation | Answer |
|---|---|---|---|
| Q1 | Should the click route require a new server-only `REFERRAL_HASH_SECRET`, answering `503` without it, or store clicks with null hashes? | Require it. A null hash makes SN-BR-509's clustering control impossible while the endpoint still reports success | | **Answered 9 December 2026 — the recommendation.** The click route requires `REFERRAL_HASH_SECRET` and answers `503 referral_hashing_unavailable` without it. A null hash would make §9's cluster control impossible while the endpoint still reported success. The database takes the digests as arguments, so the secret stays in the route and never in a migration. |
| Q2 | Does a referral made through a course-less link (`/?ref=CODE`) count toward any course's threshold? | No. Counting is per (referrer, course) and a course-less attribution has no course; it still records the registration and appears in the dashboard | | **Answered 9 December 2026 — the recommendation.** A course-less attribution counts toward no course's threshold. Counting is per (referrer, course); the registration is still recorded and appears on the dashboard, and `my_unlocks()` leaves it out of every course's progress. |
| Q3 | Should `/admin/referrals` be built, given UI-SPEC's admin page list omits it but §9 requires a one-click review? | Build it. F13 and §9 describe an interface, and a fraud control with no review surface is not a control | | **Answered 9 December 2026 — the recommendation.** `/admin/referrals` is built in slice E, while the UI specification's admin page list stays as it is. The discrepancy is recorded in §9 rather than quietly resolved either way. |
| Q4 | Are the optional qualification conditions (lesson activity, different network) off at launch? | Off, as §6 and the 15 November approval record; the settings exist so they can be switched on without a migration | | **Answered 9 December 2026 — the recommendation.** Conditions 7 and 8 are off at launch. The settings exist so they can be switched on without a migration, and slice C reads them. |
| Q5 | Is five qualified referrals still the default threshold, and is the per-course override 1–1000? | Yes to 5 (seeded and approved); the override is admin-only and bounded so a typo cannot make a course unreachable | | **Answered 9 December 2026 — the recommendation.** Five qualified referrals stays the default, and the per-course override is admin-only and bounded to 1–1000. A stored value outside the bounds falls back to the default rather than making a course unreachable, which is what `referral.effective_threshold` does in slice B. |
| Q6 | Does a suspended referrer keep an unlock already granted? | Yes. SN-BR-508 and SN-BR-504 make an unlock permanent until an admin revokes it; suspension stops accumulation, not what was earned | | **Answered 9 December 2026 — the recommendation.** A suspended referrer keeps an unlock already granted. SN-BR-504 and SN-BR-508 make an unlock permanent until an admin revokes it; suspension stops accumulation, not what was earned. |

---

## 9. What this step does not settle

- **R3's acceptance.** The financial gate is signed but no live charge exists and no R3 acceptance walkthrough has
  been run, so R4 starts with its predecessor unaccepted. The referral engine does not touch money.
- **A rendered surface.** No browser exists in this shell; `/referrals`, `/unlocks` and `/admin/referrals` are
  verified by `tsc`, lint, unit tests and `npm run build`, never by looking at them.
- **A scheduled run.** The qualification and signal jobs are written and their workflows committed; neither is
  observed running here (`JOBS_SECRET`).
- **Email delivery.** The four templates are queued through the outbox; no provider send is observed.
- **Fraud at scale.** The signals are computed and reviewable; whether they catch real abuse is a production question
  §9 and the risk register both keep open.
- **Certificate and review interplay.** Preview grants no certificate (SN-BR-505); what a certificate means for an
  unlocked course is P12-3's decision.

---

## 10. The slice record

| Slice | Commit | What it left behind |
|---|---|---|
| A | this commit | This plan (SN-RFL-001 v0.1), the roadmap's P12 step rows with P12-1 `IN PROGRESS`, and the resume state. **What it proves:** nothing — documentation only. |
| B | 9 December 2026 (pushed to main) | `20261209100000_referral_core.sql` (the `referral` schema, `referral.attribution_state`, the five §9 tables forced-RLS and closed to browser roles, `setting_int`/`effective_threshold`, `normalise_code`/`new_code`/`my_code`, `record_click`, `my_summary`/`my_referrals`/`my_unlocks`) and `supabase/tests/referral.sql` (the twenty-third suite, S1–S4 and S15's read half). **What it proves:** `verify_local.py` exit 0 over 59 migrations and twenty-three suites — the code's shape, length, stability and uniqueness; the tables' closure to `authenticated` and `anon`; that a click stores only hashed identifiers and that an unknown code, a malformed code, a paid course and a missing course all write nothing; and that the three reads report the figures the tables hold, with the override 3 and the default 5 both resolving. **What it found:** a generated code could lose a character — the alphabet has thirty characters, not the thirty-two the generator assumed — so `new_code()` now draws against `length()`, and the suite's shape assertion is what caught it. |
| C | 9 December 2026 (pushed to main; applied to the hosted database) | `20261209110000_referral_qualification.sql`: `referral.setting_bool`, `referral.claim` (one `pending` row, a retried claim answering its own row, `P0002` for an unknown code, `42501` for a self-referral, and a course that is not `free_referral` dropped to a course-less attribution), `referral.qualify` (§6's five mandatory conditions plus the two optional ones read from `admin.settings`), `referral.qualify_pending` (the job's sweep), the `trg_referral_on_account_verified` trigger on `identity.accounts` that qualifies in the verification transaction and warns rather than fails, `lib/jobs/referrals.ts`, `/api/internal/jobs/referrals` and the daily `referral-worker.yml`. The suite's slice-C section carries S5–S8. **What it proves:** `verify_local.py` exit 0 over 59 applied migrations and twenty-three suites — one attribution per registration and a second claim writing nothing; the unknown-code and self-referral refusals leaving no row; verification qualifying exactly one referral and leaving the unverified one pending; a suspended referrer's verified referral staying pending until the referrer is active and the sweep runs it; and the summary and `my_unlocks` reporting two qualified of three with one remaining. **What it does not prove:** the registration action's call to `claim` is not wired yet — slice F owns the module and the route — so no real signup has ever carried a code. Hosted: 61 migrations, latest `20261209110000`, the five tables, fourteen functions and the trigger read back, and the hosted data still holds 0 referrals. |
| D | 9 December 2026 (pushed to main) | `20261209120000_referral_unlocks.sql`: `referral.grant_unlocks` (one entitlement `source = 'referral'`, `granted_by` null, no expiry, and one unlock row with the threshold snapshotted), the grant call inside `referral.qualify` so the unlock lands in the qualification's transaction, `instructor.set_chapter_preview` (admins and the owning instructor, `free_referral` courses only, audited through `admin.record_course_audit`), `referral.course_requirement` (the public threshold plus the caller's own count), `modules/catalogue`'s `getReferralRequirement`, and the course page's card in place of an enrol button that would fail. The suite's slice-D section carries S9–S11 on accounts 60–65, an admin (58) and instructor 2's own course. **What it proves:** `verify_local.py` exit 0 over 60 applied migrations and twenty-three suites plus the 20-case concurrency harness; `tsc` 0, `vitest` **698/698 in 43 files**, `npm run build` 0 — four qualified referrals unlock nothing, the fifth writes exactly one entitlement and one unlock row with threshold 5, a sixth writes nothing, a rise to 10 leaves both intact and a repeat grant call returns 0, a learner with no entitlement reads the preview chapter and is refused the gated one, `enrol_free` refuses the course, an admin and the owning instructor can set a preview while a learner cannot, a paid course's chapter is refused, and only the unlocked learner passes `has_entitlement`/`enrol_entitled`. **What it does not prove:** no admin can revoke or disqualify yet (slice E), no surface except the course page's card exists, and the card was not opened in a browser. |
| E | 9 December 2026 (pushed to main) | `20261209130000_referral_admin.sql`: the five admin writers (`set_course_threshold` 1–1000 on a `free_referral` course only; `set_gating` converting a course to plain free and entitling the previewers the referral loop knows, one way; `disqualify` with the reason, the audit row and the referrer's notice; `revoke_unlock` revoking the entitlement with `referral_revoked`; `grant` writing an `admin_grant` entitlement with no unlock row), all guarded by `referral.require_admin()` (admin/super_admin, never an instructor); `referral.scan_signals()` with §9's four observations; the three console reads (`admin_signals`, `admin_courses`, `admin_unlocks`); the job now scans after its sweep; `modules/referrals` with its domain, port, adapter and use cases; and `/admin/referrals` with the threshold and gating forms, the fraud list's one-click disqualify and the revoke list (D10). The suite's slice-E section carries S12–S14 and the scan. **What it proves:** `verify_local.py` exit 0 over 61 applied migrations, 23 suites and the 20-case concurrency harness; `tsc` 0. **What it does not prove:** the page was never opened in a browser, and no scheduled scan has run (`JOBS_SECRET`). Two decisions are recorded in the file: D14 (a previewer is an account the course's referral loop knows, because nothing stores a preview view) and D15 (the notices are in-app only until the four templates exist). |
| F | 9 December 2026 (pushed to main) | `20261209140000_referral_attribution.sql`: `referral.attribute(account, code, course)`, the owner-only write the register action calls because a new account has no session yet (D5), answering null where `claim` raises; `modules/referrals`' learner use cases and the click's HMAC hashing; `GET /api/v1/me/referral` (SN-API-070), `POST /api/v1/referrals/click` (SN-API-071, 60/hour per IP, `404` while the flag is off, `503` without `REFERRAL_HASH_SECRET`), `GET /api/v1/me/referrals` (SN-API-072), `GET /api/v1/me/unlocks` (SN-API-073) and `POST /api/v1/admin/referrals/{id}/revoke` (SN-API-114); `/referrals` with its code, copy buttons, four counts and progress; `/unlocks`; the sidebar's Referrals entry; the `?ref=` capture on the course page and the code the register form carries. The suite's slice-F section proves the attribution write. **What it proves:** `verify_local.py` exit 0 over 62 applied migrations, 23 suites and the 20-case harness; `tsc` 0, `vitest` 698/698, `npm run build` 0 (no lint command exists). **What it does not prove:** neither page was opened in a browser, no click has been recorded by a real visit here, and no scheduled job ran. |
| G | 9 December 2026 (pushed to main; applied to the hosted database) | This closure: the plan to v1.0 `DONE`, the roadmap’s P12-1 row `DONE`, the resume state and the log, and `20261209120000`, `20261209130000` and `20261209140000` applied through the Management API and read back. **What it proves:** the hosted ledger holds 64 migrations with latest `20261209140000`, the five `referral` tables all force RLS, all twenty-seven functions exist, `anon` can execute only `record_click` and `course_requirement`, `instructor.set_chapter_preview` is executable by `authenticated`, the verification trigger is present and the referral tables are still empty. **What remains open:** the browser review, the scheduled run and the four templates (§9). Follow-up the same day: `feature_referrals` was set to `true` in `admin.settings` (updated 12:33:59 UTC) and read back through both helpers; probes of the live site then answered `401 unauthenticated` on the three `/api/v1/me/*` referral routes (previously `403 feature_disabled`), `204` on the click route with an unreadable body, `503 hashing_unavailable` with a well-formed body (no `REFERRAL_HASH_SECRET` on Vercel), and `307` to `/login?next=…` for `/referrals` and `/unlocks` when signed out. The signed-in pages and `/admin/referrals` were not viewed. |
