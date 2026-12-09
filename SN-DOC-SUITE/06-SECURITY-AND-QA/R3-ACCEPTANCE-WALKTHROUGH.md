# R3 Acceptance Walkthrough — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-ACC-003 |
| Title | R3 Acceptance Walkthrough Run Sheet |
| Version | 1.0 |
| Status | **Run sheet issued 9 December 2026 — partial run.** The sheet is complete and executable. §11.1 records the HTTP and database probes, §11.2 a browser pass over every surface that needs no account, all against the live site and the hosted database on 9 December 2026. Every step that needs a paid course, a provider key, money, a signed-in account or a `finance` account is `BLOCKED`, with its reason named in §12. **No §4 criterion is `PASS`.** |
| Owner | Technical Lead |
| Classification | Internal — Confidential |
| Date | 9 December 2026 |
| Related | SN-REL-001 §5, SN-QG-001 §3.3/§3.9/§4/§5.1, SN-ORD-001, SN-ORD-002, SN-LED-001, SN-SET-001, SN-WDR-001, SN-RFD-001, SN-RCN-001, SN-FIN-001, SN-FHE-001, SN-ACC-002 |

---

## 1. PURPOSE

SN-REL-001 §5 gives Release 3 seven acceptance criteria for payments and financial management. Eight roadmap steps
built them — P11-1 orders, P11-2 webhook and fulfilment, P11-3 ledger, P11-4 settlement, P11-5 withdrawals, P11-6
refunds, P11-7 reconciliation and P11-8 hardening — and each closed with the same note: **no surface was opened in a
browser and no live charge was made**, because the cloud shell has none and the provider is not onboarded.

So the criteria are argued today from SQL suites, a concurrency harness and one signed financial assessment
(SN-QG-001 §3.9). This document turns them into observations: what to open, as whom, what to do, what must appear,
what to capture.

**Status rule.** A criterion becomes `PASS` only when every step under it is `PASS` or `N/A` with a recorded reason,
and §13 is filled. Until then it stays `NOT RUN` — not "probably fine". A money-moving step that cannot be run stays
`BLOCKED`; it is never marked `N/A` to tidy the sheet.

This file is the R3 sibling of [SN-ACC-001](ACCEPTANCE-EVIDENCE.md) (R1) and
[SN-ACC-002](R2-ACCEPTANCE-WALKTHROUGH.md) (R2). It follows their rules: one tester, recorded clock times, evidence
captured as you go, and a deviation recorded in §12 rather than smoothed over.

---

## 2. HOW TO RUN THIS

1. **One browser, six accounts, several sittings.** Flow A needs a buyer (B), Flow B a provider test mode or a
   sandbox delivery, Flow D an approved instructor with a paid course (I), Flow E the same instructor, Flow F the
   buyer, and Flows E–G a finance officer (F). The order is A → B → C → D → E → F → G → H: a sale creates the ledger
   set every later flow reads, and a refund (F) cannot run before a payout (E) if the balance is to be observed.
2. **Use a private window** and sign out between roles. A buyer and a finance officer must not share a cookie jar.
3. **Record for every step**: the clock time in UTC, the URL, the HTTP status, and the exact text seen. A screenshot
   must show the URL or the status in the same frame as the result it proves.
4. **Never mark `PASS` on a step you did not do**, or on text that differs but "looks fine".
5. **Granting a staff role is the Product Owner's instruction**, not the tester's convenience. Ask before any
   `/admin` step and record that it was given. The `finance` role is a new grant for this release.

### 2.1 Accounts and preconditions

| Needs | Why | Note on 9 December 2026 |
|---|---|---|
| Buyer (B), verified | Flows A, B, C, F | Three verified learners already exist on the hosted project |
| Instructor (I), approved, with a **paid** course and a verified bank account | Flows C, D, E, F | An approved instructor exists (A1 of SN-ACC-002), but **no paid course exists**: all nine live courses are `free` |
| Finance officer (F) | Flows E, F, G, H | **No `finance` account exists** — `identity.role_assignments` holds 2 `admin`, 1 `course_manager` and 1 `moderator`. A finance seat must be created on the Product Owner's instruction |
| Administrator (R) | Flow G and the console reads | Two `admin` accounts exist |
| Paystack **test** keys on the deployment, and a registered test webhook endpoint | Flow A's redirect and Flow B's signed deliveries | **Not present**: the webhook answers `503 webhook secret not configured` |
| `feature_payments` = `true` | Every surface below | **`false`** in `admin.settings`; the Buy control does not render |
| A paid course inside the price bounds | Flows A–F | The bounds are `min_price_minor` 100000 and `max_price_minor` 50000000; there is no paid course to price |

Environment: the deployed application at `https://skillnation-v1.vercel.app`, against the hosted database. The
hosted ledger read back on 9 December 2026 holds **64 migrations, latest `20261209140000`**, so every R3 migration is
present. Settings read back the same day: commission 2500 bps, settlement 7 days, minimum withdrawal 500000 minor
units, refund window 7 days, refund progress ceiling 30%.

**What this shell can and cannot do.** It has a headless browser but no account credentials, no Paystack key and no
`finance` account. It can and did: open every surface signed out and capture it (§11.2), call every route from the
page origin (§11.2), probe the live routes with `curl` (§11.1), read the hosted database back through the Management
API, and read privilege grants. It cannot sign in, take a charge, sign a delivery or approve a payout. Steps marked
`BLOCKED` in §11 need an account and the credentials in §2.1.

---

## 3. FLOW A — BUY (SN-ORD-001; criterion 1)

Surfaces: `/courses/{slug}` (the Buy control), `/checkout/{reference}`.
Endpoints: `POST /api/v1/orders` (SN-API-030), `POST /api/v1/orders/{reference}/pay` (SN-API-031),
`POST /api/v1/orders/{reference}/verify` (SN-API-033).

| ID | Do | Must observe | Capture |
|---|---|---|---|
| A.1 | Signed out, open a paid course's page | **Buy for ₦X** and nothing purchasable anonymously; the price equals the course's own row | Screenshot with the URL |
| A.2 | As B, click Buy | A `created` order with the server's amount and the copied commission; the handoff to `/checkout/{reference}` | URL and the order row |
| A.3 | As B, post a forged amount or price in the request body | The amount is not read from the body; the order carries the course's price (SN-BR-601) | Response body |
| A.4 | As B, choose **card**, pay with the provider's test card | Redirect back to `/checkout/{reference}`; verify answers `paid` then `fulfilled`; exactly one entitlement with `source = 'purchase'` and one ledger set | Response bodies and the database read-back |
| A.5 | Repeat A.4 with **bank transfer** | The same outcome once the provider reports success; entitlement only after verification (SN-BR-603) | Response bodies |
| A.6 | As B, open the course and the receipt | The course opens; `/dashboard/purchases` lists it; `/dashboard/purchases/{reference}` shows amount, method, paid time and the commission split | Screenshots |
| A.7 | As B, refresh the receipt after a failed verification | The provider's failed answer survives the reload (the receipt columns), and no entitlement exists | Screenshot and the database read-back |
| A.8 | As B, call verify on another buyer's reference | `404` — a reference the caller may not read is indistinguishable from a missing one | Response body |

**A.5 is a separate sale.** The provider's bank-transfer flow settles later; run it after A.4 finishes, not beside it,
so the first ledger set cannot be read as the second's.

---

## 4. FLOW B — FULFIL (SN-ORD-002; criterion 2)

Endpoint: `POST /api/v1/webhooks/payments` (SN-API-037). No session; a signed body.

| ID | Do | Must observe | Capture |
|---|---|---|---|
| B.1 | Deliver a signed `charge.success` for A.2's order | `200`; the order `fulfilled`; one entitlement, one earning, one commission entry, one net entry; one audit row | Response body and the row counts |
| B.2 | Replay the **same bytes** | `200` with `status: "duplicate"`; every count unchanged | Response body and the counts |
| B.3 | Send the same event with a tampered body and the old signature | `401`; nothing stored — the event store has the same row count | Response body and the counts |
| B.4 | Send an unsigned body, then a signed non-JSON body | `401`, then `400 invalid_json` | Response bodies |
| B.5 | Send a signed event whose amount or currency differs from the order | The order is not fulfilled; the refusal names the mismatch; no entitlement | Response body and the order row |
| B.6 | Send a signed charge for an unknown reference | `404 unknown_reference` and nothing written | Response body |
| B.7 | Deliver two copies **concurrently** against one order | One `fulfilled` and one `settled`, one earning, two entries, one entitlement, one audit row — the race the harness proves locally (`concurrent_fulfilment.py`) | Row counts after both return |
| B.8 | Point the provider call at an unreachable host for one delivery | `502 provider_unavailable`; the order stays payable and the delivery stays `received`, so the provider retries | Response body |

**B.7 needs two connections.** Two sequential calls are not a concurrency test; that reading is why P11-8 slice C
exists.

---

## 5. FLOW C — COMMISSION AND LEDGER (SN-LED-001; criterion 3)

| ID | Do | Must observe | Capture |
|---|---|---|---|
| C.1 | Sell at the low bound (100000 minor) and read the receipt and the ledger | 25% = 25000; commission + net = gross exactly | The two entries |
| C.2 | Sell at the high bound (50000000 minor) | 12500000 commission; the split stays exact | The two entries |
| C.3 | Set a course's price to a value whose 25% rounds (choose one) and sell it | The commission rounds half up and the net takes the remainder; the sum is still exact | The two entries |
| C.4 | Set the commission to 0 bps, then 10000 bps, and sell once each | 0 and the whole gross; neither sale fails (the P11-8 zero-commission defect) | The two entries |
| C.5 | As the owning role and as a browser role, rewrite a posted entry and delete one | Both refused `42501`; the rows are unchanged | Response bodies and the read-back |
| C.6 | As B, `GET /api/v1/me/orders`; as `anon`, the same | B sees only its own orders; `anon` gets `401` | Response bodies |

---

## 6. FLOW D — EARN (SN-LED-001, SN-SET-001; feeds criteria 1, 3 and 5)

| ID | Do | Must observe | Capture |
|---|---|---|---|
| D.1 | As I, open `/instructor/earnings` after A.4 | The pending balance equals the net of the sale; the commission is not in it | Screenshot |
| D.2 | After 7 days, run the settlement job with `JOBS_SECRET` | `{ ok: true, promoted: n }`; earnings move from pending to available | Response body |
| D.3 | Run it again on the same day | `promoted: 0`; nothing moves twice | Response body |
| D.4 | Call the job with no bearer, and with a wrong one | `401` for both; `503` when `JOBS_SECRET` is unset | Response bodies |
| D.5 | As a learner or `anon`, read the earnings endpoint | `401` unauthenticated, `403 instructor_not_approved` as a learner | Response bodies |

---

## 7. FLOW E — WITHDRAW (SN-WDR-001; criterion 4)

Surfaces: `/instructor/withdrawals`, `/admin/withdrawals`.
Endpoints: `GET`/`POST /api/v1/instructor/withdrawals`, `/api/v1/instructor/bank-accounts`,
`POST /api/v1/admin/withdrawals/{id}/decision`.

| ID | Do | Must observe | Capture |
|---|---|---|---|
| E.1 | As I with no verified bank account, request a withdrawal | `403 bank_account_unverified`; no row | Response body |
| E.2 | As I, request 500000 minor with an approved account | One `requested` row; `reserved` rises by that amount; available falls by it and never below zero | Response body and the balance read |
| E.3 | As I, request the whole balance twice in a row | One row; the second answers `409 insufficient_balance` with the shortfall | Response bodies |
| E.4 | As I, request 499999 minor | `422 amount_below_minimum` naming 500000 | Response body |
| E.5 | As F, decide `approve` on the request | `approved`; no payout yet; the reservation is unchanged | Response body |
| E.6 | As F, try to decide it a second time | `invalid_state`; nothing changes | Response body |
| E.7 | As F, decide a second request `reject` with a 9-character reason, then a proper one | `422 validation_failed` with `fields.reason`, then `rejected` with the reason stored and the reservation released | Response bodies |
| E.8 | As F, record the payout with its reference and method | One debit entry carrying `withdrawal_id`; the oldest available earnings become `withdrawn`; the balance is unchanged from E.2 (the reservation becomes the payment) | The entry and the balance |
| E.9 | As F, record a **failure** on a third approved request with its reason | The reason is stored and the reservation released; no debit entry | Response body and the balance |
| E.10 | As I, decide its own request; as a moderator, decide any | `403 forbidden` for both — only `finance`, `admin` and `super_admin` decide (criterion 7) | Response bodies |

**E.10 needs a real request.** The role guard answers before the id is validated, so a bogus id proves the guard,
not the row; record which one you observed.

---

## 8. FLOW F — REFUND (SN-RFD-001; criteria 5 and 7)

Endpoints: `POST /api/v1/orders/{reference}/refund-request`, the refund decision and reversal.

| ID | Do | Must observe | Capture |
|---|---|---|---|
| F.1 | As B, request a refund inside 7 days and under 30% progress | `201` with the state and the policy facts; no amount in the body is read | Response body |
| F.2 | As B, request it after the window, and again above the progress ceiling | `409` with the policy reason for each | Response bodies |
| F.3 | As B, request the same refund twice | The second answers its own refusal; one refund row | Response bodies |
| F.4 | As F, approve the refund | `approved`; the order becomes `refunded` | Response body |
| F.5 | Read the ledger and the instructor balance after F.4 | The reversal debits the commission and the net the sale wrote; commission + net = the refund; the instructor's available balance falls by the net | Entries and the balance |
| F.6 | As F, approve the same refund twice, and run `process_refund` twice | `invalid_state`, then no second debit — two debits, not four (the harness case) | Response bodies and the entries |
| F.7 | As a moderator and as the buyer, decide the refund | `403 forbidden` — deciding a refund needs `finance`, `admin` or `super_admin` (criterion 7) | Response bodies |
| F.8 | As B, open the receipt after the refund | The receipt states the refund; the entitlement follows the refund policy and is not left half-revoked | Screenshot |

---

## 9. FLOW G — RECONCILE (SN-RCN-001; criterion 6)

Surfaces: `/admin/ledger`. Endpoint: `/api/internal/jobs/reconciliation` with `JOBS_SECRET`.

| ID | Do | Must observe | Capture |
|---|---|---|---|
| G.1 | As R, open `/admin/ledger` after A.4 | The day's totals, the variance figure and the snapshot history | Screenshot |
| G.2 | Run the job for that UTC day | `{ ok: true, day, snapshots }`; one snapshot per currency | Response body |
| G.3 | Read the variance on the controlled dataset | **Zero** — each total equals the ledger's own recomputation | Screenshot and the snapshot row |
| G.4 | Run the job for a future day, and with `currency=xx` | `422` for each; no default is substituted | Response bodies |
| G.5 | Plant one order whose ledger set is short by its commission, then reconcile | The variance moves by exactly that amount, and the alert row names it | Screenshot and the variance figure |
| G.6 | As the owning role, edit and delete a snapshot | `42501` for both (the P11-8 guard) | Response bodies |

**G.3 is zero variance on a controlled day, not on the live book.** The live book holds no orders today, so the
controlled day is a fixture the tester builds and then removes.

---

## 10. FLOW H — ACCESS (criterion 7; §3.2)

| ID | Do | Must observe | Capture |
|---|---|---|---|
| H.1 | Call every order, withdrawal and refund route with no session | `401 unauthenticated` from each (except the webhook, which is signed, not sessioned) | Response bodies |
| H.2 | Call the withdrawal decision and the refund decision as a learner and as a moderator | `403 forbidden` — finance acts are finance, admin or super_admin only | Response bodies |
| H.3 | As `anon` and as an authenticated learner, select from the ledger and payment tables | Both refused: no grant on `ledger.*` or `payments.refunds`; `orders.orders` only through its own policy | Database probe |
| H.4 | As `anon`, execute the finance writers (`run_reconciliation`, `process_refund`, `promote_earnings`, `fulfil_order`) | All refused; only `orders.setting_bool` is open to `anon` | Database probe |
| H.5 | Read the lesson of the purchased course as an entitled buyer after a refund | Access follows the refund policy, and the catalogue and lesson gate are not weakened | Screenshot and a payload status |
| H.6 | Fetch the client bundle and search it for a provider key or `JOBS_SECRET` | Nothing found (the §3.2 bundle row) | Command output |

---

## 11. RUN RECORD

### 11.1 Observed on 9 December 2026 — the parts this shell could run

Against `https://skillnation-v1.vercel.app` and the hosted database. These are anonymous and database probes, not
browser steps.

| Step | Clock | Observed | Evidence | Result |
|---|---|---|---|---|
| H.1 | 2026-12-09 | `POST /api/v1/orders`, `GET /api/v1/me/orders`, `GET /api/v1/orders/{id}`, `POST …/pay`, `POST …/refund-request`, `GET /api/v1/instructor/balance`, `/earnings`, `/withdrawals` (`GET` and `POST`), `GET /api/v1/admin/withdrawals`, `GET /api/v1/admin/ledger/summary`, `POST /api/v1/admin/withdrawals/{id}/decision` — every one answers **`401 unauthenticated`** with a correlation id | response bodies | PASS (anonymous refusal); the authenticated half is not run |
| H.1 | 2026-12-09 | `POST /api/v1/webhooks/payments` with `{}` answers **`503 {"error":"webhook secret not configured"}`** — no provider secret on the deployment, so B.2–B.8 cannot run | response body | BLOCKED (provider key absent) |
| D.4 | 2026-12-09 | `GET /api/internal/jobs/reconciliation` and `/settlement` answer **`401 {"error":"unauthorised"}`**, not `503`, so `JOBS_SECRET` is configured on the deployment; no scheduled run is evidenced | response bodies | PASS (auth half only) |
| H.3 | 2026-12-09 | Hosted grants: `anon` and `authenticated` hold **no** `SELECT` on `ledger.accounts`, `ledger.earnings`, `ledger.entries`, `ledger.withdrawals`, `ledger.reconciliation_snapshots` or `payments.refunds`; `orders.orders` is readable by `authenticated` only (its policy scopes rows); `payments.provider_events` is readable by `authenticated` (staff policy) | `has_table_privilege` read-back | PASS |
| H.4 | 2026-12-09 | Hosted functions: `run_reconciliation`, `promote_earnings`, `fulfil_order` and `reconciliation_totals` are executable by **neither** browser role; `order_events`, `process_refund`, `decide_withdrawal`, `record_payout`, `fail_payout`, `request_withdrawal`, `instructor_balance` and `request_refund` are executable by `authenticated` and **not** by `anon` (their own role guards run inside); `orders.setting_bool` is the only `anon`-executable function in the three schemas | `has_function_privilege` read-back | PASS |
| — | 2026-12-09 | Hosted data: **0** orders, **0** provider events, **0** refunds, **0** ledger accounts, **0** earnings, **0** entries, **0** withdrawals, **0** reconciliation snapshots; **7** entitlements of which **0** are `purchase`; **9** courses and all nine are `free` | row counts | Record — this is why no money step can run |
| — | 2026-12-09 | Hosted settings: `feature_payments` **false**, `commission_rate_bps` 2500, `settlement_days` 7, `min_withdrawal_minor` 500000, `refund_window_days` 7, `refund_max_progress_percent` 30 | `admin.settings` read-back | Record |
| — | 2026-12-09 | Hosted staff: **2** `admin`, **1** `course_manager`, **1** `moderator`, **no** `finance` and no `super_admin` | `identity.role_assignments` read-back | Record — Flow E/F/G lack their actor |

### 11.2 Browser run — 9 December 2026, 12:58–13:10 UTC

One signed-out headless Chromium session at `https://skillnation-v1.vercel.app`. Screenshots are written to
`artifacts/screens/` and the fetched chunks to `artifacts/bundle/`; `artifacts/` is git-ignored, so the capture files
stay local and only their names are recorded here.

| Step | Clock (UTC) | URL | Observed | Evidence | Result |
|---|---|---|---|---|---|
| A.1 (signed out) | 13:00 | `/courses/practical-project-management` | The page renders `Free`, `Free course · lifetime access`, `No payment required.` and a **Sign in to enrol** button. **No Buy control, no price and no checkout link** appear anywhere on the page or in the rendered tree. | `A1-course-page-free.png` | `BLOCKED` — this is the free branch, not A.1's paid branch. With `feature_payments` false and no paid course, the Buy control has nothing to render, so its price against the course row cannot be checked |
| A.2, A.6, D.1, E.1–E.9, G.1 (signed out) | 13:02–13:04 | `/checkout/SN-R3-TEST-0001`, `/dashboard/purchases`, `/instructor/earnings`, `/instructor/withdrawals`, `/admin/orders`, `/admin/withdrawals`, `/admin/ledger`, `/referrals` | Each answers `200` on `/login?next=…` and the sign-in form renders (Email, Password, **Sign in**, Forgot your password?, Create an account). The redirect keeps the full `next` path except for the three `/admin` pages, which collapse it to `next=/admin`. | `A2-checkout-anon.png`, `A6-purchases-anon.png`, `D1-instructor-earnings-anon.png`, `E-instructor-withdrawals-anon.png`, `E-admin-withdrawals-anon.png`, `H-admin-orders-anon.png`, `G1-admin-ledger-anon.png`, `H-login-redirect.png` | `PASS` for the signed-out guard on each surface; the signed-in step under each is still `BLOCKED` |
| H.1 (in-browser) | 13:06 | 13 routes called with `fetch(…, {credentials:'include'})` from the page origin | `POST /api/v1/orders` (forged `amountMinor` and `priceMinor` of 1), `GET /api/v1/me/orders`, `GET /api/v1/orders/{ref}`, `POST …/pay`, `POST …/refund-request`, `GET /api/v1/instructor/balance`, `/earnings`, `/withdrawals`, `POST /api/v1/instructor/withdrawals`, `GET /api/v1/admin/withdrawals`, `GET /api/v1/admin/ledger/summary`, `POST /api/v1/admin/withdrawals/{id}/decision` — every one answers **`401 unauthenticated`**, `"Sign in to continue."`, with its own correlation id. `POST /api/v1/webhooks/payments` answers **`503 {"error":"webhook secret not configured"}`**. | response bodies (13 of 13 recorded) | `PASS` for the anonymous refusal, including the forged-amount call being refused before the amount is read; the authenticated half of H.1 stays `BLOCKED` |
| H.6 | 13:08 | `/`, `/login`, `/courses`, `/signup` and their 12 `/_next/static/*.js` chunks | No match for `sk_test_…`, `sk_live_…`, `PAYSTACK_SECRET*`, `JOBS_SECRET`, `SUPABASE_SERVICE_ROLE*` or `sb_secret_…` in the HTML or any chunk. | `artifacts/bundle/` (`page-*.html`, `all-*.js`) | `PASS` for these four pages; routes behind a session serve their own chunks, which were not fetched |

**What the browser run did not reach.** No account was signed in, so no step that needs a session ran: the Buy
control's paid branch, checkout, the receipt, purchases, earnings, withdrawals, `/admin/ledger` and every finance
decision stay `BLOCKED`. The credentials in §2.1 are held by the Product Owner; this shell has none of them.

### 11.3 Not run

| Steps | Result | Why |
|---|---|---|
| A.1–A.8 | `BLOCKED` | `feature_payments` is false, and there is no paid course: all nine courses are `free`, so the Buy control has nothing to render even with the flag on |
| B.1–B.8 | `BLOCKED` | No Paystack secret on the deployment (the webhook answers `503`) and no order to fulfil |
| C.1–C.6, D.1–D.3, D.5 | `BLOCKED` | They need a sale; C.5 and D.5's refusal halves could run with a session, which this shell has none of |
| E.1–E.10 | `BLOCKED` | No earnings, no withdrawal, no `finance` account and no instructor session |
| F.1–F.8 | `BLOCKED` | No purchase and no refund to decide |
| G.1, G.3, G.5 | `BLOCKED` | No order, no snapshot and no admin session; G.2/G.4/G.6 need the job secret, which this shell does not hold |
| H.2, H.5 | `BLOCKED` | No staff session and no purchased course; H.6 ran in the browser pass (§11.2) |

---

## 12. BLOCKERS AND DEVIATIONS

- **B1 — no paid course exists.** Every one of the nine live courses is `free`. R3's PHP 100000–50000000 bounds mean a paid course must be authored and published first; no step in Flows A–F can run before that. This is a decision
  for the Product Owner (which course, and at what price), not a code change.
- **B2 — `feature_payments` is `false`.** The Buy control is hidden and the release plan keeps the flag off until
  §5.1's four prerequisites hold. Two of the four are open: the reconciliation job is not evidenced *running*, and
  finance is not trained. Do not turn it on for a walkthrough alone.
- **B3 — no provider credentials on the deployment.** `POST /api/v1/webhooks/payments` answers `503 webhook secret not
  configured`, so the signed-delivery half of Flow B (`B.1`–`B.8`) cannot be exercised live. A Paystack test key also
  fixes `A.4`/`A.5`'s redirect.
- **B4 — no `finance` account.** `identity.role_assignments` holds no `finance` role. Flow E's decisions, Flow F's
  decisions and Flow G's read need one; the functions admit `admin` and `super_admin` too, so an admin can stand in,
  but then criterion 7's "non-finance staff cannot approve" must be measured with a **moderator** or a learner, not
  with the admin who approved.
- **B5 — no provider statement.** SN-QG-001 §3.9 names it: reconciliation compares the ledger with itself, not with
  a Paystack settlement statement. Zero variance in G.3 therefore cannot prove the provider agrees. Recorded, not
  fixed here.
- **B6 — the hosted project has no backup and no PITR** (SN-QG-001 §3.6, `FAIL`). A walkthrough that moves real money
  on an unrestorable database is a risk the Finance Controller must accept in writing before A.4 runs.
- **B7 — no account credentials in this shell.** A headless browser ran the signed-out pass (§11.2) and captured the
  nine surfaces it reached. Every step that needs a buyer, an instructor, a moderator, an admin or a finance officer
  still needs a password this shell does not hold. The accounts exist; the credentials are the Product Owner's. Until
  they are supplied, no signed-in screenshot in this sheet can be taken.

---

## 13. CRITERION AND GATE MAPPING

| SN-REL-001 §5 criterion | Steps | Gate row it feeds | Verdict on 9 December 2026 | Limit before the run |
|---|---|---|---|---|
| 1. Card and bank-transfer purchases fulfil; entitlement only after verification | A.1–A.8, B.1, B.5 | §3.1 functional, §3.3 financial | **NOT RUN** | No paid course, no provider key, flag off |
| 2. Replayed and concurrent webhooks produce one entitlement and one ledger set | B.2–B.7 | §3.3 financial | **NOT RUN** | The race is proven locally (`concurrent_fulfilment.py`), never live |
| 3. Commission split exact at boundaries; entries immutable | C.1–C.6, D.1 | §3.3 financial | **NOT RUN** | Proven in `financial_hardening.sql`; no live sale |
| 4. Withdrawal needs a verified account and finance approval; payout recorded | E.1–E.10 | §3.3 financial | **NOT RUN** | No earnings, no `finance` account |
| 5. Refund reverses the ledger and corrects the instructor balance | F.1–F.8 | §3.3 financial | **NOT RUN** | No purchase to refund |
| 6. Reconciliation shows zero variance on the controlled dataset | G.1–G.6 | §3.3 financial | **NOT RUN** | No snapshot; the job has never run live |
| 7. Non-finance staff cannot refund or approve payouts | H.1–H.4, E.10, F.7 | §3.2 security, §3.3 financial | **NOT RUN** | Anonymous half observed in the browser (§11.1, §11.2); no finance or moderator session |

**What this run did settle.** That the R3 routes refuse an anonymous caller in the browser as well as over `curl`,
that every protected surface redirects a signed-out visitor to `/login`, that the paid branch of the course page is not
rendered while `feature_payments` is false, that the public client bundle carries no provider key or job secret, that
the job endpoints are behind the
job secret, that the ledger and refund tables are closed to both browser roles, that the four finance writers are
owner-only, and that the hosted book is empty and the flags are off. It settles none of the seven criteria.

**What no run of this sheet can settle.** The signed financial assessment (SN-QG-001 §3.9) is an approval, not
evidence, and this sheet does not re-open it; the backup row, the 500-concurrency load row and the provider-statement
gap are named beside the criteria rather than measured here.
