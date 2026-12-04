# Orders, Checkout Handoff and Pending States — P11-1 Implementation Plan

| Field | Value |
|---|---|
| Document ID | SN-ORD-001 |
| Title | P11-1 Orders, Checkout Handoff and Pending States — Implementation Plan |
| Version | 0.3 |
| Status | Delivered — all five slices A–E, 3–4 December 2026, with the five migrations applied to the hosted database on 4 December 2026 (ledger 42 = 42) |
| Owner | Technical Lead |
| Classification | Internal — Confidential |
| Date | 3 December 2026 |
| Authority | [SN-FS-PAY-001](../05-FUNCTIONAL-SPECIFICATIONS/PAYMENT-SYSTEM.md) §3, §4 F01–F03/F07/F08/F09/F11/F12, §7 SN-BR-601…614, §8, §10, §11, §12; SN-API-030…034; SN-SEC-003; SN-FR-072; SN-SDD-001 §10 |
| Related | SN-DBD-001 §4/§5, SN-SEC-001 §8, SN-DEC-REG-001 v3.0 (D1–D5, all approved 15 November 2026, D1 closed on Paystack 16 November 2026), SN-DEC-019 (paid courses move to R3), SN-QG-001 §3.3 |
| Predecessor | [SN-SPC-001](P10-6-STATIC-PAGE-CMS-PLAN.md) (P10-6, `DONE`) — the last closed R2 step |

---

## 1. Purpose and entry condition

P11-1 gives a learner a way to buy a paid course without the browser ever deciding what it costs: the
server resolves the price, records an order with the commission snapshotted, hands the learner to the
provider, and keeps every in-between state visible until a provider event (P11-2) settles it
(Roadmap P11-1, "Server sets amount; client cannot influence price").

**Entry condition — not met as written.** The release plan's R3 entry reads "R2 stable; provider onboarding
complete" ([SN-REL-001](../10-PROJECT-CHANGE-AND-RELEASE-LOGS/RELEASE-HISTORY.md) §2, `RELEASE-PLAN` §2). On
3 December 2026 neither half is true, and both are recorded rather than asserted:

- **R2 is not *accepted*.** Every R2 build row is closed (P10-1, P10-3, P10-4, P10-5 and P10-6 `DONE`;
  P10-2 `DONE`; P10-7 `CLOSED` as superseded), but [SN-ACC-002](../06-SECURITY-AND-QA/R2-ACCEPTANCE-WALKTHROUGH.md)
  is still a **partial run**: criteria 1, 2, 4 and 5 are `PARTIAL` (A.6/A.12 unrun, B.8's structural
  half and C.5/C.7–C.9 unrun, D.2 blocked). Criterion 4's earnings half and criterion 2's paid half are
  `N/A` **until R3**, so R2 could never have closed those two from its own sitting.
- **Provider onboarding is not complete.** Paystack is the primary provider (SN-DEC-REG-001 D1, closed
  16 November 2026). `.env.example` names `PAYSTACK_SECRET_KEY` and `NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY`, but no
  key is confirmed present in the deployment, no webhook endpoint is registered with the provider, and this
  shell cannot check either (`.env*` is never read here, and the deployment has no provider configuration
  read).

The Product Owner's instruction of 3 December 2026 ("move to the next phase") is what opens the step while
those two entry conditions are unmet; this document records them rather than restating them as satisfied. The
slice order below is chosen so the part that needs neither — price authority, order state and refusals in the
database and the module — lands first, and the provider call stays behind a port until onboarding is real.

**Exit condition.** `POST /api/v1/orders` (SN-API-030) resolves the price from the catalogue row and refuses
a client-supplied amount (SN-BR-602); a second identical create returns the same order inside its idempotency
window; an order for an unpaid or already-entitled course is refused with the spec's codes; an order expires
after 30 minutes and expires lazily without a cron job; `POST /api/v1/orders/{reference}/pay` (SN-API-031)
hands off through a provider port and records the initialised transaction; `POST
…/{reference}/verify` (SN-API-034) re-checks the provider server-side and never trusts a client claim;
`GET /api/v1/orders/{reference}` (SN-API-032) and `GET /api/v1/me/orders` (SN-API-033) show the pending and
failed states with their receipts and purchase history; and a SQL suite plus unit tests pin every refusal.

---

## 2. Authority map

| Requirement | Source | Slice |
|---|---|---|
| F01 create order: server price, access type, refusal if entitled or not purchasable, 30-minute expiry, idempotency key | SN-FS-PAY-001 §4 F01; §7 SN-BR-602/605 | B, C |
| F02 initialise payment: provider transaction with reference, amount, currency, learner email, callback URL | SN-FS-PAY-001 §4 F02; §8 | C, D |
| F03 checkout: redirect to the provider, methods per provider | SN-FS-PAY-001 §4 F03 | C, D |
| F07 client verification triggers a server re-check | SN-FS-PAY-001 §4 F07; SN-FR-072 | C |
| F08 receipt: reference, course, amount, method, timestamp | SN-FS-PAY-001 §4 F08 | D |
| F09 failure handling: reason where known, retry on the same order until expiry | SN-FS-PAY-001 §4 F09 | B, C |
| F11 purchase history: chronological orders with status and receipt link | SN-FS-PAY-001 §4 F11 | D |
| F12 provider events timeline (admin view) | SN-FS-PAY-001 §4 F12 | E (with P11-2) |
| Order states `created → pending → paid → fulfilled → refunded`, `→ expired / abandoned` | SN-FS-PAY-001 §10 | B |
| Amounts in minor units, server-computed | SN-FS-PAY-001 §3, §7 SN-BR-601/602 | B, C |
| Commission rate snapshotted at order creation | SN-FS-PAY-001 §7 SN-BR-605; §11 `commission_rate_bps` 2500 | B |
| Refusals and their codes (`409 course_not_published`, duplicate → existing order, `409 refund_not_eligible`) | SN-FS-PAY-001 §12 | B, C |
| Endpoints SN-API-030…034 | SN-API-001 §5; SN-FS-PAY-001 §4 | C |
| Webhook signature, tolerance and idempotency | SN-SEC-003; SN-FR-072 | **P11-2** (not this step) |
| Fulfilment: one transaction, entitlement plus ledger set | SN-FS-PAY-001 §8 F06; §7 SN-BR-604 | **P11-2/P11-3** |
| F20–F28 ledger, F30–F37 withdrawals | SN-FS-PAY-001 §5, §6 | **P11-3…P11-5** |

The roadmap row's Authority cell reads `SN-MOD-009, SN-API-030…034`, and this step implements exactly the
half of SN-MOD-009 that SN-FS-PAY-001 gives to orders, checkout handoff and pending states. Fulfilment,
the ledger, earnings, withdrawals and refunds are other steps of the same phase and are not built here; the
`refund_*` settings rows are read by P11-6 and not by this step.

---

## 3. What already exists (read from the repository on 3 December 2026)

| Piece | Where | State |
|---|---|---|
| `catalogue.course_access` (`free`/`paid`), `price_minor bigint`, `currency char(3) 'NGN'` | `20261116090004_catalogue.sql` | Present, with `courses_paid_needs_price` and `courses_free_has_no_price` |
| `enrolment.enrolment_source` / `enrolment.entitlement_source`, both `('free','purchase','referral','admin_grant')` | `20261116090001_foundation.sql` | Present — `purchase` already exists in both enums, unused |
| `enrolment.enrolments`, `enrolment.entitlements` | `20261116090005_enrolment.sql` | Present |
| Free enrolment: `enrolment.enrol_course` refuses anything not free | `20261116140000_enrolment_progress.sql` (`entitlement_required`, `42501`) | Present — the paid branch is refused today, by design |
| The same refusal in the verification gate | `20261117130000_email_verification_gate.sql` | Present |
| RLS: a self-insert of an enrolment requires `source = 'free'` and `access_type <> 'paid'` | `20261116090007_rls.sql` (`enrolments_self_insert`) | Present — a client cannot write its way into a paid course |
| Settings seeded: `commission_rate_bps` 2500, `settlement_days` 7, `min_withdrawal_minor` 500000, `refund_window_days` 7, `refund_max_progress_percent` 30, `min_price_minor` 100000, `max_price_minor` 50000000, `feature_payments` false | `20261116090008_seed.sql` | Present, staff-readable |
| `admin.settings` read through a guarded helper in a function | `20261123120000_instructor_application_workflow.sql` | Present — the pattern to reuse for `commission_rate_bps` |
| `notify` outbox, worker, in-app notices, provider-event intake for email (Svix signature, replay window, idempotent duplicate handling) | `20261116090009_notify.sql`, `20261117140000_email_bounce_handling.sql`, `app/api/internal/webhooks/email/route.ts` | Present — the shape P11-2's payment intake follows, not something this step reuses |
| Payments rate limit on the existing limiter | `lib/` rate-limit helpers; lesson and catalogue buckets exist | Present; no payments bucket yet |
| `orders`, ledger, withdrawals, receipts, purchase history | — | **Partially present 4 December 2026** — slice B's `orders` schema and slice C's module, port, Paystack/fake adapters and five routes exist; the ledger, withdrawals and the four surfaces are P11-2…P11-6 and slice D |
| Provider SDK | `package.json` — `next`, `pg`, `react`, `react-dom` only | **None** — the adapter will be a `fetch` client, as the Supabase and Resend adapters already are |

**Two facts that decide the design.** First, the paid refusal is already three layers deep (`enrol_course`,
the verification gate and `enrolments_self_insert`), so R3 must *replace* those refusals along one named path
rather than delete them, or a learner still cannot enter a paid course after paying. Second, `purchase` already
exists in both source enums, so a paid entitlement does not need a new enum value — only a writer.

---

## 4. Design

### 4.1 One price, computed once

```
client → POST /api/v1/orders { courseId, idempotencyKey }
server → read catalogue.courses (published, approved, access_type = 'paid', price_minor > 0)
         commission_bps := admin.settings.commission_rate_bps  (2500 today)
         insert order(reference, account, course, amount_minor = price_minor, currency,
                      commission_bps, expires_at = now() + 30 min, idempotency_key)
         → { reference, amountMinor, currency, expiresAt }
```

The request body carries a course id and an idempotency key, never an amount, a currency or a commission
rate. A supplied `amountMinor` is ignored rather than honoured, and the SQL suite pins that the stored amount
equals the catalogue row's price at creation even when the client sends a different one (SN-BR-602).

### 4.2 Reference and idempotency

`reference` is generated server-side (`ord_` + a random ULID-style string), unique per order, and is the only
thing the client hands back. The idempotency key is scoped to the account: the same key returns the same order
row — `200` with the existing body — for as long as the order has not expired; the same key after expiry
creates a new order, because the learner is consciously retrying. This is SN-FS-PAY-001 §12's "duplicate order
within idempotency window" rule, and it is what makes a double-click harmless without a client lock.

### 4.3 State machine, and expiry without a cron job

```
created ──initialise──▶ pending ──settled (P11-2)──▶ paid ──▶ fulfilled ──▶ refunded (P11-6)
   │                        └──abandon──▶ abandoned
   └──expire──▶ expired ◀──expire──┘
```

`expires_at` is written at creation. A read (`GET` order, `GET` purchase history, or the verify call) treats an
order whose `expires_at` has passed as `expired` and stores that state on the way out, so no scheduler is needed
for the R3 default; the settings' `settlement_days` remains P11-4's job. A `settled` transition is **not** in
this step: `paid` and `fulfilled` are written by P11-2's fulfilment transaction, and this step only leaves the
order `created`/`pending`/`abandoned`/`expired`.

### 4.4 The provider sits behind a port

`modules/orders/ports/payment-provider.ts` exposes three operations and nothing else:
`initialise({ reference, amountMinor, currency, email, callbackUrl }) → { checkoutUrl, providerReference }`,
`lookup(reference) → { status, amountMinor, currency, method, paidAt }`, and (P11-6) `refund`. The Paystack
adapter is a `fetch` client using `PAYSTACK_SECRET_KEY`; a fake adapter backs the unit tests, so every refusal
and every state is tested without a network call. Nothing in the application imports the adapter directly — the
use cases take the port, which is what lets the hosted project run before onboarding completes.

### 4.5 Checkout handoff, and what the client is allowed to see

`POST …/{reference}/pay` returns `{ checkoutUrl }` for the provider's hosted page and records the initialised
provider reference on the order. The learner leaves the app; the return path is the provider's callback URL, which
carries the reference to `/checkout/{reference}` — a status page that reads the order and, when it is still
`pending`, calls `POST …/{reference}/verify` once. `verify` asks the provider (authoritative lookup) and, if the
provider says paid, hands the order to P11-2's fulfilment function; in this step the provider's answer is recorded
and the order moves to `pending` (or stays there) with an honest "payment is being verified" message. **No client
claim of success moves any state** (SN-FS-PAY-001 F07).

### 4.6 Refusals, in the order they are checked

| Case | Response |
|---|---|
| No session | `401 unauthenticated` |
| Course not found, not published, not approved | `404 not_found` |
| Already entitled (free enrolment, purchase, admin grant) | `409 already_entitled` with the entitlement's source |
| Course free (not purchasable) | `409 course_is_free` |
| Price zero or outside `min_price_minor`/`max_price_minor` | `409 not_purchasable` |
| Instructor buying their own course | `403 self_purchase` (SN-BR-209's shape, reused) |
| Withdrawn / outside `refund_window_days` (verify path only) | per §12 |
| Provider initialise fails | `502 provider_unavailable`; the order stays `created` and is retried with the same idempotency key |
| Order expired | `409 order_expired` with `expiresAt` |

Every one of these leaves the order row untouched or in a state the row explains, and each is in the SQL suite as a
case rather than a paragraph.

### 4.7 Surfaces

- `/courses/{slug}` gains a **Buy for ₦X** control for a paid course in place of **Enrol**, which posts through a
  server action calling the same use case SN-API-030 calls.
- `/checkout/{reference}` is the handoff and status page: the amount, the course, **Pay now** (the provider
  redirect), the pending state with **Check again**, the failed state with its reason and **Retry**, and the expired
  state with **Start a new order**.
- `/dashboard/purchases` is the purchase history (SN-API-033): chronological rows with status, amount, date and a
  receipt link.
- `/dashboard/purchases/{reference}` is the receipt (F08) — reference, course, amount, method, timestamp — and is
  reachable only by its owner.
- `/admin/orders` lists orders by state with their references for staff, and is where P11-2's event timeline (F12)
  will sit; this step renders the list only.

`feature_payments` stays `false` until the R3 gate, so the Buy control is rendered only when the flag is on; with
the flag off the course detail keeps its read-only price and the existing free path. The flag is read through
`orders.setting_bool` (slice D's only SQL), because `admin.settings` is staff-readable and the course page is
public: the helper is executable as `anon`, and `anon` needs `USAGE` on the `orders` schema, which slice B had
granted to `authenticated` only — the SQL suite found that and the same migration grants it.

---

## 5. Slices

| Slice | What lands | Verified by |
|---|---|---|
| **A** (this document) | The plan, the roadmap row and the resume state | Nothing — documentation only |
| B | `orders` schema: `orders.orders` (closed table), the `created → pending → paid → fulfilled → refunded / expired / abandoned` state column, `commission_bps`, `expires_at`, the idempotency unique index and `orders.create_order`/`order_for_verify`/`list_orders`, with a `SQL` suite for the price and refusal cases | `npm run db:verify` — **delivered**: `20261204120000_orders_orders.sql`, `20261204130000_orders_checkout.sql` and `supabase/tests/orders.sql`, exit 0 over 39 migrations and twelve suites |
| C | `modules/orders` (domain, port, Paystack `fetch` adapter, fake adapter, `createOrder`/`initialisePayment`/`verifyPayment`/`readOrder` use cases), the five routes SN-API-030…034 and the payments rate-limit bucket | `npx tsc --noEmit`, `npm run lint`, `npx vitest run` — **delivered**: 0, 0 and 529/529 (27 of them the orders use cases and the fake provider) |
| D | The four surfaces and the server actions; `feature_payments` read through the settings helper | `npm run build`; route table — **delivered**: `/courses/{slug}` (the Buy control posting through a server action), `/checkout/{reference}`, `/dashboard/purchases`, `/dashboard/purchases/{reference}` and `/admin/orders`, with `getOrderView`/`listMyOrderViews`/`listAllOrderViews` and `20261204140000_orders_feature_flag.sql` (`orders.setting_bool`); build 0 with the four routes, 534/534 unit tests, 40 migrations and twelve SQL suites (exit 0) |
| E | The purchase-history and receipt reads, the access path for a paid entitlement, and the documentation closure | `npm run db:verify`, `npm run build` — **delivered**: `20261204150000_orders_receipt.sql` puts `provider_status`, `method` and `paid_at` on the order and stores them in `record_verification`, so the receipt names the method and the paid time (F08); `20261204160000_paid_access.sql` adds `enrolment.enrol_entitled`, which admits a learner holding a live entitlement and copies its source onto the enrolment, and widens `enrolments_self_insert` to a `purchase` source only when `identity.has_entitlement` is true; `hasEntitlement` keeps the Buy control away from an entitled learner and gives the course page **Start course**. `npm run db:verify` **exit 0** over **42 migrations** and twelve suites, `npm run build` **0**, `npx vitest run` **536/536** |

Slice E's "access path" is deliberately in this step and not in P11-2: after a purchase exists, the three
refusals listed in §3 must admit an entitled learner, and that change touches `enrol_course`, the verification
gate and `enrolments_self_insert` together. It is named here so the step does not ship a checkout that cannot be
used, and it stays behind P11-2's fulfilment because no order becomes `fulfilled` until then.

---

## 6. Decisions

| Ref | Decision | Reason |
|---|---|---|
| D1 | Order creation reads `catalogue.courses` under the caller's own RLS and refuses a course the caller cannot see | The same visibility rule as the free path, so a hidden course cannot leak its price through an order |
| D2 | `amount_minor` is copied, not referenced | SN-BR-605: a price change after the order must not change what was charged |
| D3 | `commission_bps` is copied at creation | SN-BR-605/606: the split of an existing order cannot move when the setting changes |
| D4 | Idempotency key is required, not optional | A double-click is the normal case; making it required removes a class of duplicate order without a client lock |
| D5 | Expiry is lazy (evaluated on read) for R3 | The project has no scheduler for this and the spec does not require a job; `expires_at` plus a read is enough, and a job is P11-4's shape |
| D6 | The provider is a port with a fake adapter | Paystack onboarding is unfinished; the port is what lets the step be verified now without claiming a live charge |
| D7 | The Buy control is rendered only when `feature_payments` is on | The flag exists and is `false`; hiding a payment control behind it is what the flag is for |
| D8 | The receipt is a page, not a PDF | SN-FS-PAY-001 F08 says "downloadable"; a printable page is the R3 default and a PDF asset is recorded as deferred rather than silently dropped |
| D9 | No wallet, no balance in this step | SN-BR-601: the platform never holds learner funds; balances are P11-3's |
| D10 | A `purchase` entitlement is written by P11-2's fulfilment function, never by this step's verify call | SN-BR-604: the entitlement and the ledger set are one transaction, and placing either half here would split it |

---

## 7. Security cases (for slice B's suite)

| Case | Expected |
|---|---|
| S1 | A client-supplied `amountMinor`, `currency` or `commissionBps` is ignored; the stored values come from the course row and the settings |
| S2 | A learner who already holds an entitlement gets `409 already_entitled` and no second order |
| S3 | A free course cannot be ordered (`409 course_is_free`) and a paid course with `price_minor = 0` is refused by the table constraint |
| S4 | An order for a draft, rejected, unpublished or deleted course is `404`, not `409`, so the order cannot be used to probe lifecycle |
| S5 | Two concurrent creates with the same idempotency key produce one order row (unique index, not a read-then-write) |
| S6 | Another learner cannot read the order (`0` rows), verify it (`404`) or see it in their purchase history |
| S7 | `anon` is refused every order route with `401`, and the table is closed to `authenticated` direct DML |
| S8 | An order past `expires_at` reads as `expired`, and a verify on it answers `409 order_expired` |
| S9 | A learner cannot set `state = 'paid'` or `'fulfilled'` from the client; only the guarded transition can |
| S10 | An instructor's own course is refused at order creation (`403 self_purchase`) |
| S11 | Staff read orders through their own policy; no staff role inherits the learner's write path |
| S12 | An audit row is written for creation and every transition, with the actor, correlation id and before/after state |

---

## 8. Questions for the Product Owner

| Ref | Question | Plan's recommendation |
|---|---|---|
| Q1 | Is one order per learner and course, or may a learner hold several live orders for the same course? | One live order: a second create returns the existing row inside its window, and an `expired` one is replaced |
| Q2 | Does an abandoned order (learner navigates away without a provider initialise) block a new one? | No — only `pending` blocks; a `created` order past its expiry can be replaced |
| Q3 | Should the Buy control appear on a paid course while `feature_payments` is `false` as a "coming soon" state? | Yes, as a disabled control with "Purchases open soon", since the price is already public and a missing control reads as a defect |
| Q4 | Does a learner who has never been enrolled get a `pending` order experience on `/dashboard/purchases`, or only completed purchases? | Pending orders too, with the status — SN-FS-PAY-001 F11 says "chronological orders with status" |
| Q5 | Is the provider callback URL the app's own `/checkout/{reference}`, or the provider's page until verification? | The app's own page, so the learner never sees a raw provider confirmation without the app's status |

---

## 9. What this step will not settle

- A live charge: Paystack onboarding is unfinished, so slices B–E are verified against the fake adapter and
  against SQL only; a real transaction is a post-onboarding check and is not claimed here.
- Fulfilment, the ledger, earnings, withdrawals, refunds and reconciliation: P11-2…P11-7.
- The R3 gate's own rows (SN-QG-001 §3.3): a Finance Controller signature is a human step.
- R2's partial acceptance rows: they are SN-ACC-002's business and do not become `PASS` because R3 opened.
