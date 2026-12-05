# Webhook Intake, Verification and Fulfilment — P11-2 Implementation Plan

| Field | Value |
|---|---|
| Document ID | SN-ORD-002 |
| Title | P11-2 Payment Webhook Intake, Signature Verification and Fulfilment — Implementation Plan |
| Version | 1.1 |
| Status | Delivered (4 December 2026) — all five slices delivered (the plan, the intake, the fulfilment with its ledger core, the admin timeline with its notices, and the documentation closure); the step is `DONE` on the roadmap, and on 5 December 2026 slices B, C and D were applied to the hosted database (ledger 42 → 45, read back); the Product Owner also answered Q1 the same day (D16), so the ledger core goes first and P11-3 derives from it |
| Owner | Technical Lead |
| Classification | Internal — Confidential |
| Date | 4 December 2026 |
| Authority | [SN-FS-PAY-001](../05-FUNCTIONAL-SPECIFICATIONS/PAYMENT-SYSTEM.md) §4 F04–F06/F12, §7 SN-BR-603/604/606/613, §8 (fulfilment algorithm, normative), §9.1, §10, §12, §14; [SN-SEC-003](../06-SECURITY-AND-QA/SECURITY-ARCHITECTURE.md) §7; SN-FR-072…075; SN-API-037; SN-DBD-001 §7.2/§7.3/§8; SN-FS-ADM-F41; SN-CICD-001 §5 |
| Related | [SN-ORD-001](P11-1-ORDERS-CHECKOUT-PLAN.md) (`DONE`, the order schema this builds on), SN-DEC-REG-001 D1 (Paystack), SN-QG-001 §3.3, SN-WHK-001 (the email intake runbook this pattern follows) |
| Predecessor | [SN-ORD-001](P11-1-ORDERS-CHECKOUT-PLAN.md) (P11-1, `DONE`) |

---

## 1. Purpose and entry condition

P11-2 closes the gap P11-1 deliberately left open: a learner pays on the provider's page, and until a
signed provider event is verified and fulfilled, the order stays `pending` and no entitlement exists
(SN-ORD-001 D10). This step adds the intake, the authoritative lookup, and the one transaction that
marks the order paid and fulfilled, grants the purchase entitlement and appends the ledger set
(SN-FS-PAY-001 §8 F06).

**Entry condition — not met as written.** R3's entry reads "R2 stable; provider onboarding complete"
([SN-REL-001](../10-PROJECT-CHANGE-AND-RELEASE-LOGS/RELEASE-HISTORY.md) §2). On 4 December 2026 neither
half holds: R2's acceptance sheet is a complete run but measures behaviour rather than stability, and no
Paystack webhook endpoint or signing secret is confirmed on the deployment (`.env*` is never read here).
The Product Owner's instruction of 4 December 2026 ("plan P11-2") opens the step while that condition is
unmet; this document records it rather than restating it as satisfied.

What P11-2 can be verified without a live endpoint: the signature verifier, the event store, the
fulfilment function against SQL, and the whole intake through a fake provider adapter — the same split
P11-1 used. A real signed delivery from Paystack is a post-onboarding check and is not claimed here.

**Exit condition.** `POST /api/v1/webhooks/payments` (SN-API-037) verifies the provider signature over
the raw body, persists the event with its payload hash and signature status, answers `200` for a
duplicate, `401` for an invalid signature and `404` for an unknown reference; the order is re-checked
against the provider (F05) and the amount and currency must match exactly; a success fulfils the order
`pending → paid → fulfilled`, writes one `purchase` entitlement and one balanced ledger set in the same
transaction; replaying the same event five times, or delivering two events concurrently, produces one
entitlement, one ledger set and one `fulfilled` order; a mismatch or a failure leaves the order payable
with its reason recorded; and the admin timeline (F12) lists every event with its signature validity and
outcome.

---

## 2. Authority map

| Requirement | Source | Slice |
|---|---|---|
| F04 webhook intake: verify signature and timestamp, persist raw event with hash, `200` for duplicates | SN-FS-PAY-001 §4 F04; SN-API-037; SN-API-001 §4.6 | B |
| F05 authoritative verification: server lookup, provider status is final | SN-FS-PAY-001 §4 F05; §8 | C |
| F06 fulfilment: one transaction — paid, entitlement, ledger set, fulfilled | SN-FS-PAY-001 §4 F06; §8 (normative) | C |
| F12 provider events timeline (admin) | SN-FS-PAY-001 §4 F12; SN-FS-ADM-F41 | D |
| Signature, replay resistance ±5 minutes, payload-hash uniqueness, separate secret | SN-SEC-003 §7; SN-CICD-001 §5 | B, C |
| One provider reference → one order and one fulfilment | SN-BR-603 | B, C |
| Entitlement only inside the ledger's transaction | SN-BR-604 | C |
| Commission exact, split sums to gross, platform-owned course = 100% platform | SN-BR-606; SN-FS-PAY-F21 | C |
| Failed payments create no ledger entries | SN-BR-613 | C |
| Provider events persisted with signature status, hash and outcome; retained 2 years | SN-FR-075; SN-FS-PAY-001 §14 | B, D |
| Webhook secret and provider secret server-only, never in the client bundle | SN-SEC-003 §7 | B |
| Fulfilment alerts: amount mismatch, signature failures, anomalies | SN-SEC-003 §7 | C, D |
| Refunds and reversals | SN-FS-PAY-F10, §8 F25 | **P11-6** (not this step) |

---

## 3. What already exists (read from the repository on 4 December 2026)

| Piece | Where | State |
|---|---|---|
| `orders.orders` — reference, account, course, state, `amount_minor`, `currency`, `commission_bps`, `provider_reference`, `checkout_url`, `provider_status`, `method`, `paid_at`, `expires_at` | `20261204120000_orders_orders.sql`, `20261204150000_orders_receipt.sql` | Present, closed to browser DML, RLS self/staff read |
| `orders.record_initialised` / `record_verification` | `20261204130000_orders_checkout.sql`, `20261204150000_orders_receipt.sql` | Present — they record what the provider said and never write `paid`/`fulfilled` (D10) |
| `enrolment.entitlements` (`source` includes `purchase`, `order_id` column) and the one-active-unique index | `20261116090005_enrolment.sql` | Present; `order_id` has no foreign key yet |
| `enrolment.enrol_entitled` and the widened `enrolments_self_insert` | `20261204160000_paid_access.sql` | Present — a live entitlement opens the paid course |
| Provider port `initialise` / `lookup`, Paystack `fetch` adapter, fake adapter | `modules/orders` | Present; the webhook needs `lookup` only |
| Email webhook intake: raw body, Svix HMAC, replay window, idempotent event table, raw payload stored | `app/api/internal/webhooks/email/route.ts`, `lib/webhooks/svix.ts`, `notify.email_provider_events` | Present — the shape this intake follows, not something it reuses |
| Notification outbox, worker, in-app notices, `@1` templates | `notify` schema, `modules/notifications` | Present; no purchase-receipt or sale-notice template exists |
| Staff guard areas and the `/admin/orders` list | `lib/admin/guard.ts`, `app/admin/orders/page.tsx` | Present; the timeline (F12) has no read and no surface |
| **No** `payments` schema, `payments.provider_events`, `payments.payments` or `payments.refunds` | — | Absent |
| **No** `ledger` schema, entries, earnings or balance view | — | Absent |
| **No** unique index on `orders.orders.provider_reference` | `20261204120000_orders_orders.sql` | Absent — SN-BR-603 is not yet enforced |
| **No** `PAYSTACK_WEBHOOK_SECRET` in `.env.example` (only `PAYSTACK_SECRET_KEY`, `NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY`, `EMAIL_WEBHOOK_SECRET`) | `.env.example` | Absent — SN-SEC-003's "webhook secret separate" is unconfigured |
| **No** alerting channel for signature failures or amount mismatches | — | Absent; `admin.audit_log` is the only record |

---

## 4. Design

### 4.1 One route, verified before parsing (SN-API-037, F04)

`POST /api/v1/webhooks/payments` is a signed, sessionless route under `app/api/v1/webhooks/payments/`
— the `/api/v1` shape SN-API-037 names, not the internal email intake's path. It reads the **raw body
once**, verifies the signature over those exact bytes, then parses. Paystack signs with
`x-paystack-signature`: a hex HMAC-SHA512 of the raw body keyed by the provider secret. The secret is
`PAYSTACK_WEBHOOK_SECRET` when set (SN-SEC-003: "webhook secret separate"), otherwise
`PAYSTACK_SECRET_KEY` with a one-line warning, because Paystack's dashboard signs with the secret key and
an unconfigured separate secret must not silently refuse every delivery. A missing key answers `503`, as
the email intake does, so a misconfiguration is visible rather than looking like an empty queue. There is
**no bearer escape hatch**: unlike the email intake, this route moves money.

Comparison is `timingSafeEqual` over equal-length buffers, and the header is required — there is no
"unsigned but otherwise fine" path.

**Timestamp tolerance is the one place the spec and the provider disagree.** SN-SEC-003 requires ±5
minutes, but Paystack's signature covers the body only and no timestamp header is sent. The route
therefore applies the tolerance to the event's own `data.paid_at`/`event` instant when the body carries
one (a delivery for a payment made 40 minutes ago is not stale — it is late), and replay resistance rests
on the payload hash's uniqueness plus the authoritative lookup. This is recorded as a decision and a
Product Owner question rather than claimed as the spec's ±5 minutes.

### 4.2 The event store (F04, SN-FR-075, SN-DBD-001 §7.3)

A new `payments` schema holds `payments.provider_events` exactly as SN-DBD-001 §7.3 describes: provider,
`event_type`, `provider_reference`, `payload jsonb`, `payload_hash text`, `signature_valid boolean`,
`received_at`, `processed_at`, `outcome`, with `unique (provider, payload_hash, event_type)`. The row is
written **before** processing and its `processed_at`/`outcome` filled after, so a crash leaves a
`received` row rather than a loose delivery. An invalid signature is not trusted enough to write a
payload: the route logs the attempt (provider, hash, header presence — never the body) and answers `401`;
that keeps an attacker from filling the table.

The table is closed to `authenticated` and `anon` in every direction but staff read, same posture as
`orders.orders`.

### 4.3 Reference, order lookup and the authoritative answer (F05, §8)

The event's reference is read from the provider's payload (`data.reference`, falling back to
`data.transaction_reference`). `payments.fulfil_from_provider` looks the order up by reference, then
**re-asks the provider** through the existing `PaymentProvider.lookup` port — the webhook body is a hint,
the lookup is the fact (SN-FR-072). The provider's status mapping stays the one slice C wrote
(`success`/`failed`/`pending`/`abandoned`/`unknown`).

An unknown reference: the event is stored with outcome `unknown_reference` and the route answers `404`
(API §4.6 "4xx only for invalid signatures or unknown resources"). A non-success status records the
answer on the order (`provider_status`, and `method`/`paid_at` when given), leaves it payable and
answers `200` — a `failed` event must not stop a retry on the same order (F09).

### 4.4 The fulfilment transaction (F06, §8, SN-BR-603/604/606/613)

One `SECURITY DEFINER` function, `payments.fulfil_order(p_event …)`, owns the whole transition:

1. `select … from orders.orders where reference = … for update` — the row lock serialises concurrent
   deliveries of the same order.
2. Already `paid`/`fulfilled`/`refunded` → return the settled outcome; **no second entitlement, no second
   ledger set** (idempotency).
3. Provider status not `success` → record the answer on the order and stop.
4. Provider amount or currency ≠ the order's exact values → record `amount_mismatch` on the event and the
   order, raise the anomaly (audit + log), and stop **without** fulfilling (SN-SEC-003, §12).
5. `paid` → insert the entitlement (`source = 'purchase'`, `order_id`, `on conflict` on the active
   unique index does nothing) → append the ledger set → `fulfilled`.

**The ledger set is part of this transaction, which is why the ledger core lands here.** SN-BR-604 does
not permit an entitlement without the ledger entries, and the roadmap's done-when for P11-2 is "replayed
and concurrent webhooks produce one entitlement", so the entitlement cannot be deferred to P11-3. P11-2
therefore adds the minimum that makes the set valid — `ledger.accounts`, the append-only `ledger.entries`
and `ledger.earnings` per SN-DBD-001 §8.1–§8.3 — and writes §9.1's three entries: platform commission to
`platform_revenue`, the instructor share to `instructor_payable` (or 100% platform for a platform-owned
course, F21), and one `pending` earning with `gross = commission + net` (SN-BR-606). P11-3 remains the
step that derives balances, enforces immutability at the grant level, and produces statements and
reconciliation.

Concurrency is defended three times over, so no single one has to be perfect: the order row lock,
`unique (provider, payload_hash, event_type)` on the event, and a unique index on
`orders.orders.provider_reference` (added here, closing the SN-BR-603 gap) plus the entitlement's
existing one-active-row index and a unique `(order_id, instructor_profile_id)` on earnings.

### 4.5 Commission and the split

`commission_minor = round(gross × commission_bps / 10000)` computed once in SQL from the order's own
snapshot; `net_minor = gross − commission_minor` by subtraction, never by a second rounding, so the two
always sum to the gross at every boundary amount (SN-BR-606). A platform-owned course records the full
gross as platform revenue and writes no earning row, which is what F21 says.

### 4.6 What the learner sees

Nothing new is needed for the learner's read: slice E's receipt and the purchase history already read the
order, and `enrol_entitled` already opens the course for a held entitlement. Once fulfilment lands, the
checkout page's stored `providerStatus` and state say `fulfilled` and the receipt shows the method and
the paid instant. No surface change is planned here beyond that.

### 4.7 The admin timeline (F12, SN-FS-ADM-F41)

`payments.list_provider_events(p_order …)` (staff-only, matching the `orders` guard area) returns the
events for one reference newest first: `received_at`, `event_type`, `signature_valid`, `outcome`,
`processed_at`. `/admin/orders/{reference}` is added as the order detail page — or the timeline is
rendered under the existing list when a reference is selected — with the ledger set beside it
(SN-FS-ADM-F41 asks for both). No edit affordance: the events and entries are append-only.

### 4.8 Receipt and sale notice

§8's algorithm ends with `enqueue(receiptEmail, instructorNotice)`. The `notify` outbox, worker and
in-app notices already exist; no purchase-receipt or sale-notice template does. The plan records two
choices rather than inventing copy: the **in-app** notice is added for both parties from the same
transaction (the pattern every other module uses), and the **email** copy is a Product Owner question —
it needs the receipt's final wording and the provider's own receipt mail may already cover the learner.

---

## 5. Slices

| Slice | What lands | Verified by |
|---|---|---|
| **A** (this document) | The plan, the roadmap row and the resume state | Nothing — documentation only |
| B (**delivered 4 December 2026**) | `20261204170000_payments_provider_events.sql` (schema, table, hash unique index, `provider_reference` unique index, staff read policy and grants), `lib/webhooks/paystack.ts`, `modules/payments/{domain,ports,adapters,application}` and `app/api/v1/webhooks/payments/route.ts`; the `orders.sql` cases for the hash, SN-BR-603, anon and learner access and the staff read; `tests/unit/lib/paystack.test.ts` and `tests/unit/payments/record-payment-event.test.ts` | `npx tsc --noEmit`, `npm run lint`, `npx vitest run` (554), `SN_PGDATA=… npm run db:verify` (43 migrations, 11 suites) — all green. **Applied to the hosted database 5 December 2026**, where it had never been |
| C (**delivered 4 December 2026**) | `20261204180000_ledger_core.sql` (`ledger.accounts`/`entries`/`earnings`, the append-only trigger, the closed grants, the entitlement's order FK and `ledger.account`), `payments.fulfil_order` (lock, settled check, provider answer, amount match, entitlement, ledger set, paid→fulfilled, audit), `fulfilPaymentEvent` and the route's call into it; the `orders.sql` cases for fulfilment, replay, the second delivery, mismatch, failure, the platform-owned course and the closed ledger | `npx tsc --noEmit`, `npm run lint`, `npx vitest run` (559), `npm run db:verify` (44 migrations, 11 suites), `npm run build` — all green. **Applied to the hosted database 5 December 2026**, where it had never been |
| D (**delivered 4 December 2026**) | `20261204190000_admin_order_timeline.sql` (`orders.admin_read`, `payments.order_events` and `ledger.order_entries`, each guarded by the four `orders` staff roles, plus the two in-app notices inside `payments.fulfil_order`), `getAnyOrderView`, `getOrderTimeline`, `readAny` on the orders port, and `/admin/orders/{reference}` linked from the list; the `orders.sql` cases for the order read, the timeline, the ledger set, both notices and every refusal | `npx tsc --noEmit`, `npm run lint`, `npx vitest run` (559), `npm run db:verify` (45 migrations, 11 suites), `npm run build` — all green. **Applied to the hosted database 5 December 2026**, where it had never been |
| E (**delivered 4 December 2026**) | Documentation closure: this plan to v1.0 `Delivered`, the roadmap's P11-2 row to `DONE` with its evidence, `RESUME-STATE.md` and an `EXECUTION-LOG` entry | Nothing — documentation only; no code, schema, config or test changed, so no check was re-run for this slice |

---

## 6. Decisions

| Ref | Decision | Reason |
|---|---|---|
| D1 | P11-2 carries the minimal ledger core; P11-3 derives balances, enforces immutability and writes statements | SN-BR-604 forbids an entitlement without the ledger entries in the same transaction, and P11-2's done-when needs the entitlement |
| D2 | `orders.orders` stays the order table; `payments.payments` is not created | The transaction (provider reference, method, paid instant) already lives on the order from slices C and E; adding a second transaction table would leave two truths. Recorded as a deviation from SN-DBD-001 §7.2 |
| D3 | Provider events go in a new `payments` schema, per SN-DBD-001 §7.3 | Keeps the closed-books tables together and the timeline's read simple |
| D4 | A unique index on `orders.orders.provider_reference` is added here | SN-BR-603 is unenforced today; the webhook is the path that would break it |
| D5 | Signature is HMAC-SHA512 hex over the raw body; `PAYSTACK_WEBHOOK_SECRET` preferred, `PAYSTACK_SECRET_KEY` accepted with a warning; no bearer path | SN-SEC-003 asks for a separate secret; Paystack signs with the secret key; this route moves money |
| D6 | The ±5-minute tolerance is applied to the event's own instant when the body carries one; replay resistance is the payload hash plus the authoritative lookup | Paystack sends no signed timestamp; claiming the spec's window would be a fiction |
| D7 | Unknown reference: store the event with `unknown_reference` and answer `404` | API §4.6 and §8 say `4xx` for unknown resources |
| D8 | Amount mismatch: record it on the event and the order, alert through the audit row and the log, keep the order payable, answer `200` | §12 and SN-SEC-003; never fulfil a mismatched amount |
| D9 | One balanced set: commission to platform revenue, net to instructor payable (or 100% platform for a platform-owned course), one pending earning | §9.1, SN-BR-606, F21 |
| D10 | An empty or unknown event type is stored with outcome `ignored` and answers `200` | Providers send more event types than we consume; refusing them would cause retries |
| D11 | `feature_payments` does not gate the intake | An order can only exist because the flag was on when it was created; turning the flag off must not strand a payment already taken |
| D12 | Refund events are stored and marked `refund_not_handled`; no reversal is written | Refunds and reversals are P11-6 (F10/F25) |
| D14 | The F41 reads are three `SECURITY DEFINER` functions guarded by the four `orders` staff roles, not policy reads | Every one of those tables is forced-RLS and closed to `authenticated`, and `authenticated` holds no `USAGE` on `ledger`: a policy would either open the ledger to every browser role or leave a definer reader returning nothing |
| D15 | The notices are in-app only, and the ledger set needs `grant usage on schema ledger` for the call alone | Q4 keeps the email copy open, the provider already sends its own receipt, and schema `USAGE` without a table grant still leaves `ledger.entries` unreadable to a browser role |
| D16 | Q1 answered by the Product Owner: the ledger core goes to the hosted database first and P11-3 derives from it, so the roadmap's done-when stays where it is | The core is now live on the hosted database (ledger 45 = 45, slice C among the three applied on 5 December 2026) while P11-3 has not started; moving the done-when would leave a live schema with nothing deriving from it |

---

## 7. Security cases (for slice B/C's suites)

| Case | Expected |
|---|---|
| S1 | A body signed with a different key answers `401` and writes no event row |
| S2 | A missing signature header answers `401`, and `503` when no secret is configured |
| S3 | The signature is verified over the raw bytes: a re-serialised body fails |
| S4 | The same payload delivered five times writes one event row, one entitlement, one ledger set and one `fulfilled` order |
| S5 | Two concurrent deliveries of one order serialise on the row lock and produce one entitlement and one ledger set |
| S6 | A second order claims no provider reference already used by another (SN-BR-603) |
| S7 | A provider amount or currency differing from the order stores `amount_mismatch`, fulfils nothing and writes no ledger entry |
| S8 | A `failed` event leaves the order payable, records the reason and writes no ledger entry (SN-BR-613) |
| S9 | An unknown reference stores `unknown_reference` and answers `404`, and writes no order, entitlement or entry |
| S10 | `anon` and `authenticated` cannot read or write `payments.provider_events` or any `ledger` table; staff read the events; no role updates or deletes a ledger row |
| S11 | A webhook cannot set the amount: the order's own `amount_minor` is what the provider is compared against |
| S12 | Every state change writes an audit row with the actor (null for the provider), correlation id and before/after state |

---

## 8. Questions for the Product Owner

| Ref | Question | Plan's recommendation |
|---|---|---|
| Q1 | Does P11-2 carry the ledger core (D1), or should the roadmap's done-when move so P11-3 lands first? | **Answered 5 December 2026 — the plan's recommendation, recorded as D16.** Carry the minimum here; SN-BR-604 leaves no alternative that keeps the entitlement real. The core is now live on the hosted database (slice C, ledger 45 = 45) while P11-3 has not started, so the roadmap's done-when stays as it is and P11-3 lands after this step |
| Q2 | Is `PAYSTACK_WEBHOOK_SECRET` provisioned as its own secret, or is the secret key acceptable? | Its own secret, as SN-SEC-003 says; the fallback exists only so a missing separate value does not stop every delivery |
| Q3 | With no signed timestamp from Paystack, is payload-hash uniqueness plus the authoritative lookup an acceptable reading of "±5 minutes"? | Yes, and the plan records it; the alternative is a fiction |
| Q4 | Does the learner receive an email receipt in this step, and with what copy? | In-app notices now; email deferred until the copy is approved, since the provider may already send its own |
| Q5 | For an unknown reference, `404` (spec) causes provider retries; is `200` with `unknown_reference` preferred? | Follow the spec (`404`); retries are bounded and the row records each one |

---

## 8a. Implementation record — slice B (4 December 2026)

| Landed | Where |
|---|---|
| `payments` schema, `payments.provider_events` (`payload jsonb`, `payload_hash` hex check, `signature_valid`, `outcome` seven-state check, `received_at`/`processed_at`), `unique (provider, payload_hash, event_type)`, `provider_reference` index | `supabase/migrations/20261204170000_payments_provider_events.sql` |
| SN-BR-603's unique index on `orders.orders (provider_reference)` (partial, nulls allowed) | same migration |
| RLS forced, one staff read policy, no write policy; `usage`+`select` to `authenticated`, `anon` revoked | same migration |
| `verifyPaystackSignature` (hex HMAC-SHA512, timing-safe, missing vs invalid, requires 64-byte hex) and `paystackWebhookSecret` (dedicated secret preferred, secret key fallback flagged, null when neither) | `lib/webhooks/paystack.ts` |
| `PaystackEventOutcome`/`RecordPaymentEventResult` declarations; `PaymentEventRepository` port | `modules/payments/domain/provider-event.ts`, `modules/payments/ports/payment-event-repository.ts` |
| `postgresPaymentEventRepository`: insert `on conflict do nothing returning id`, duplicate answered from the existing row, `markOutcome`, `orderExists` — all on the server connection, no actor | `modules/payments/adapters/postgres-payment-event-repository.ts` |
| `recordPaymentEvent`: SHA-256 payload hash, `event`/`data.reference` extraction with `transaction_reference` fallback, duplicate → `200`, non-charge or reference-less → `ignored`, unknown order → `unknown_reference` (`404`), otherwise `received` | `modules/payments/application/record-payment-event.ts` |
| `POST /api/v1/webhooks/payments`: `503` no secret, `401` bad signature (logs the reason, never the body), `400` invalid JSON, `404` unknown reference, `200` for received/ignored/duplicate, `500` on a store failure | `app/api/v1/webhooks/payments/route.ts` |
| Suites: 10 verifier cases and 8 use-case cases (18 new) | `tests/unit/lib/paystack.test.ts`, `tests/unit/payments/record-payment-event.test.ts` |
| SQL cases: the hash unique, SN-BR-603, `anon` denied, a learner sees and writes nothing, staff read | `supabase/tests/orders.sql` (P11-2 slice B block) |

Verified on 4 December 2026: `npx tsc --noEmit` 0, `npm run lint` 0 (7 pre-existing warnings),
`npx vitest run` **554/554** in 36 files, `SN_PGDATA=… npm run db:verify` exit 0 over **43 migrations**
and eleven suites, `npm run build` 0.

Still open in slice B's own terms: no real Paystack delivery reached the route (onboarding is unfinished),
so the signature check is proven against the fake provider and the SQL suite, not against a live delivery.

---

## 8b. Implementation record — slice C (4 December 2026)

| Landed | Where |
|---|---|
| `ledger` schema: `account_kind`, `entry_type`, `entry_direction`, `earning_state`; `ledger.accounts` with two partial unique indexes (a platform account has no owner, and `unique` treats two nulls as distinct); `ledger.earnings` (`gross = commission + net`, unique `(order_id, instructor_profile_id)`); `ledger.entries` (monotonic `sequence`, `reverses_entry_id`) | `supabase/migrations/20261204180000_ledger_core.sql` |
| An append-only trigger that raises on every update and delete, forced RLS with no policy, and `authenticated`/`anon` revoked from all three tables | same migration |
| `enrolment.entitlements`' `order_id` foreign key to `orders.orders` (`on delete set null`), the FK 0005 promised to the R3 migration that creates the orders table | same migration |
| `ledger.account(kind, owner, currency)`: first use creates the account, one `on conflict` per partial index | same migration |
| `payments.fulfil_order(eventId, status, amount, currency, method, paidAt)` returns `unknown_event`/`unknown_reference`/`settled`/`not_success`/`amount_mismatch`/`fulfilled`: it locks the event then the order, returns `settled` before writing anything, records a non-success answer and a mismatch without fulfilling, computes the split once (`round(amount × bps / 10000)`, net by subtraction), writes paid → entitlement → earning → two entries → fulfilled → audit, and marks the event's outcome | same migration |
| `ProviderAnswer`/`FulfilmentOutcome` declarations; the port gains `event` and `fulfil`; the adapter calls `payments.fulfil_order` in its transaction and reads the delivery's reference | `modules/payments/{domain,ports,adapters}` |
| `fulfilPaymentEvent(eventId, repository, provider)`: asks the provider for the stored reference, maps its answer and hands the one transaction to the repository; a lookup failure propagates untouched | `modules/payments/application/fulfil-payment-event.ts` |
| The route fulfils after `recordPaymentEvent`'s `received`, answers `200` with the outcome, `404` for `unknown_reference` and `502 provider_unavailable` when the provider cannot be reached (API §4.6's retry) | `app/api/v1/webhooks/payments/route.ts` |
| Five use-case cases with a fake provider and repository | `tests/unit/payments/fulfil-payment-event.test.ts` |
| SQL cases: a matching success fulfils with one entitlement, one pending earning (25000 + 75000 = 100000) and two credit entries; the replay and a second delivery answer `settled` with no extra row; a mismatch and a failed answer write nothing; a platform-owned course writes one 200000 platform entry and no earning; a client role reaches neither the ledger nor the function; the entries refuse an update | `supabase/tests/orders.sql` |

Verified on 4 December 2026: `npx tsc --noEmit` 0, `npm run lint` 0 (7 pre-existing warnings),
`npx vitest run` **559/559** in 37 files, `SN_PGDATA=/tmp/pgdata-p112c npm run db:verify` exit 0 over
**44 migrations** and eleven suites, `npm run build` 0.

Three things the slice settled, recorded rather than assumed:

- **D13 — the mismatch is not written to `orders.orders.provider_status`.** That column's check
  (20261204150000) carries the provider's own five-state answer, not our anomaly. The mismatch is stored on
  the event's `outcome` and in the audit row (`order.amount_mismatch`), and the order is left payable and
  unmarked. The plan's §4.3 wording is read this way; D8's "record it on the order" becomes "record it beside
  the order".
- **§8.1's unique key is two partial indexes**, because `unique (kind, owner_account_id, currency)` would
  admit several platform accounts per currency: two nulls are distinct in a unique index.
- **A failed provider answer keeps the order payable**, so a successful retry on the same order can still
  fulfil; the answer is recorded on the order and the delivery stays `received` (SN-BR-613).

Still open: no live Paystack charge or delivery, so all of the above is proven against the fake provider and
the SQL suite, and refunds remain P11-6.

---

## 8c. Implementation record — slice D (4 December 2026)

| Landed | Where |
|---|---|
| `orders.admin_read(reference)` — the console's one-order read, guarded by the four `orders` roles and answering `not_found` for an unknown reference; it stores no lazy expiry, so looking at an order never changes it | `supabase/migrations/20261204190000_admin_order_timeline.sql` |
| `payments.order_events(reference)` — every delivery for the order newest first (received, type, signature validity, outcome, processed), joined on `orders.reference` because a delivery carries the reference we generated | same migration |
| `ledger.order_entries(reference)` — the set in append order with the account kind each entry lands in, and `grant usage on schema ledger` for the call alone (the tables stay closed) | same migration |
| `payments.fulfil_order` re-created with §8's closing step: one learner receipt notice and, for an instructor-owned course, one instructor sale notice, in the same transaction as the fulfilment | same migration |
| `OrderTimeline`, `ProviderEventTimelineRow` and `LedgerEntryRow` declarations; `timeline(accountId, reference)` on the payments port; the adapter's two staff reads with `int8`/bigint read as numbers | `modules/payments/{domain,ports,adapters}` |
| `getOrderTimeline` (payments) and `getAnyOrderView` plus `readAny` on the orders port | `modules/payments/application/read-order-timeline.ts`, `modules/orders/application/read-order.ts`, `modules/orders/adapters/postgres-order-repository.ts` |
| `/admin/orders/{reference}` — the order, its provider events and its ledger entries, with the list's references now links; no edit affordance anywhere | `app/admin/orders/[reference]/page.tsx`, `app/admin/orders/page.tsx` |
| SQL cases: the console order read, the three deliveries for one reference with two fulfilled, the mismatched order's own delivery, the two entries naming both accounts and summing to the gross, one receipt and one sale notice (and none for the platform course), a learner and an anonymous caller refused by all three reads, and an unknown reference answering `not_found` | `supabase/tests/orders.sql` |

Verified on 4 December 2026: `npx tsc --noEmit` 0, `npm run lint` 0 (7 pre-existing warnings),
`npx vitest run` **559/559** in 37 files, `SN_PGDATA=/tmp/pgdata-p112d npm run db:verify` exit 0 over
**45 migrations** and eleven suites, `npm run build` 0 with `/admin/orders/[reference]` in the route table.

Three things the slice settled, recorded rather than assumed:

- **D14** — three guarded functions rather than policies. Every table here is forced-RLS and closed to
  `authenticated`, so a definer reader must bypass it the same way `payments.fulfil_order` already does,
  and a policy would have handed the whole ledger to every browser role instead.
- **The event join is `orders.reference`.** A delivery carries the reference we generated for the order,
  which is what `fulfil_order` resolves it by; joining on `orders.provider_reference` matched nothing.
- **`grant usage on schema ledger`** is needed to call `ledger.order_entries` at all, and it is not a table
  grant: `select count(*) from ledger.entries` as a learner still raises `42501`.

Still open: no surface was opened in a browser, so the timeline and the ledger table are the markup
contract rather than something seen rendered. The migration itself is now applied to the hosted database
(§8e); nothing has been observed running against hosted rows, and the hosted order table holds no order.

---

## 8d. Implementation record — slice E (4 December 2026)

| Landed | Where |
|---|---|
| This plan moves to v1.0 `Delivered` and its slice table records every slice as delivered | this document |
| The roadmap's P11-2 row moves `IN PROGRESS` → `DONE` with the five slices, the five commits and the evidence for each | `AI-EXECUTION-ROADMAP.md` |
| The header, the R3 position paragraph and §2 record the closed step, and an entry records the closure | `RESUME-STATE.md`, `EXECUTION-LOG.md` |

Slice E is documentation only: no code, schema, configuration, migration or test changed, so no check was
re-run for it. The last verified results remain slice D's — `npx tsc --noEmit` 0, `npm run lint` 0 (7
pre-existing warnings), `npx vitest run` **559/559** in 37 files, `db:verify` exit 0 over **45 migrations**
and eleven suites, and `npm run build` 0 — and this slice neither adds to nor contradicts them.

One thing the closure records rather than resolves: **P11-3…P11-8 stay `DEFERRED-R3`** and need the Product
Owner's go-ahead. **Q1 was open then, not now:** the Product Owner answered it on 5 December 2026 (D16,
§8e), so P11-2's ledger core goes first — it is live on the hosted database — and P11-3 derives the
balances, statements and immutability from it.

---

## 8e. Hosted application — slices B, C and D (5 December 2026)

| Landed | Where |
|---|---|
| `20261204170000_payments_provider_events.sql`, `20261204180000_ledger_core.sql` and `20261204190000_admin_order_timeline.sql` applied, each in its own `begin; … commit;` batch with its `schema_migrations` row | the hosted project, through the Management API |
| The slice table above records each of the three as applied to the hosted database | this document |
| The roadmap's P11-2 row, the R3 position paragraph and the history take the hosted application | `AI-EXECUTION-ROADMAP.md`, `RESUME-STATE.md`, `EXECUTION-LOG.md` |
| Q1 is answered (D16) — the core goes first and P11-3 derives from it — in §6, §8 and this section | this document, `AI-EXECUTION-ROADMAP.md`, `RESUME-STATE.md`, `EXECUTION-LOG.md` |

Slices B and C were **not** applied when this step closed: the hosted ledger held only P11-1's five
versions (42), and the `payments` and `ledger` schemas did not exist there at all — so the admin timeline's
three reads, and the `payments.fulfil_order` they sit beside, could not have worked against the hosted project.
Applying slice D therefore meant applying its two predecessors first, in order, which is what happened.

Read back from the database rather than taken from the script's exit code: the ledger is **45 = 45** with all
eight P11-2 versions recorded and `20261204190000` as the latest; `payments.provider_events` and the three
`ledger` tables exist; the append-only trigger `trg_ledger_entries_append_only` is in place; `orders.admin_read`,
`payments.order_events` and `ledger.order_entries` are `SECURITY DEFINER` with `authenticated` execute and no
`anon` grant; `authenticated` holds `USAGE` on the `ledger` schema but not `select` on `ledger.entries`; both
notice kinds are inside `payments.fulfil_order`; and `feature_payments` is still `false` with `orders.orders`
empty, so the deployment shows no Buy control and nothing is chargeable.

Nothing in the schema is exercised by a real order: there is no hosted order row, no live Paystack delivery has
reached the route, and no surface was opened in a browser. The local suites remain the behavioural evidence.

---

## 9. What this step will not settle

- A live signed delivery from Paystack: onboarding is unfinished, so the intake is verified through the
  fake provider and the SQL suite; a real delivery is a post-onboarding check and is not claimed here.
- Balances, statements, settlement, withdrawals and reconciliation: P11-3…P11-5, with the ledger core
  P11-2 writes as their input.
- Refunds and reversals: P11-6.
- The purchase receipt's and the sale notice's email copy: Q4 keeps it open, and this step writes the
  in-app notices only.
- The alerting channel SN-SEC-003 asks for: this step records the anomaly in the audit log and the
  application log; an external alert destination is an operations decision, not a schema one.
- Enabling `feature_payments`, which stays `false` until the R3 gate.
