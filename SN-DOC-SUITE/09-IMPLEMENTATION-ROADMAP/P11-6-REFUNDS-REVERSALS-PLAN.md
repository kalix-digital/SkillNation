# Refunds and Reversals — P11-6 Implementation Plan

| Field | Value |
|---|---|
| Document ID | SN-REF-001 |
| Title | P11-6 Refunds and Reversals — Implementation Plan |
| Version | 1.0 |
| Status | **Delivered — all seven slices, 8 December 2026.** Slice G closed the step: this plan is v1.0, the roadmap's P11-6 row reads `DONE`, the resume state carries the position and `EXECUTION-LOG` records the build. **What the step built:** the refund row with §7.4's four states and a policy derived server-side (`payments.refund_eligibility`, `payments.request_refund`), finance's decision with its reason rule, its failure record and its queue, and a `process_refund` that appends two reversal debits each with `reverses_entry_id`, marks the earning `reversed`, moves the order `refunded` and revokes the purchase entitlement in one transaction — then `modules/refunds` with SN-API-036's route and the three console actions, and the two surfaces §4.8 names. **Applied to the hosted database (8 December 2026, at the Product Owner's instruction):** ledger **52 → 55**, latest `20261206120000`, read back — the closed table with its four-state enum, all six functions, `ledger.entries.reverses_entry_id` and the `reversed` earning state — and no surface was opened in a browser. Slice A opened the step with this plan, the roadmap's P11-6 row `IN PROGRESS` and the resume state, and the four Product Owner questions are answered (§8). Slice B adds the refund states and table, SN-BR-610's ceiling, `payments.refund_eligibility(text)`, `payments.request_refund(text, text)` and `supabase/tests/refund_requests.sql` as the eighteenth suite. Slice C adds `payments.decide_refund(uuid, boolean, text)`, `payments.process_refund(uuid, text)`, `payments.fail_refund(uuid, text)` and the finance queue read `payments.finance_refunds(state, limit)`, with `supabase/tests/refund_decisions.sql` as the nineteenth suite. Slice D adds the reversal, the earning and order states and the entitlement revocation inside `process_refund`'s transaction — one reversal debit per credit the sale wrote, each with `reverses_entry_id` — with `supabase/tests/refund_reversal.sql` as the twentieth suite. Slice E adds `modules/refunds` (domain, port, Postgres adapter over the guarded functions, the six use cases), `POST /api/v1/orders/{reference}/refund-request` (SN-API-036) and the three console server actions, with `tests/unit/refunds/refunds.test.ts` covering every refusal and its status. Slice F adds the two surfaces §4.8 asks for — the receipt's refund block and request form and the order detail's finance refund panel — verified by the build; slice G, the closure, remains. |
| Owner | Technical Lead |
| Classification | Internal — Confidential |
| Date | 6 December 2026 |
| Authority | [SN-FS-PAY-001](../05-FUNCTIONAL-SPECIFICATIONS/PAYMENT-SYSTEM.md) §4 F10, §5 F25, §7 SN-BR-602/604/610/611/612, §9.1–§9.2, §10, §11 (`refund_window_days` 7, `refund_max_progress_percent` 30, D5), §12, §14, §15 criterion 4; [SN-DBD-001](../03-SOFTWARE-ENGINEERING/DATABASE-DESIGN.md) §7.4, §8.1–§8.3, §12; [SN-API-001](../03-SOFTWARE-ENGINEERING/API-SPECIFICATION.md) §3.4 (SN-API-036); [SN-UIS-001](../04-UI-UX-DESIGN/UI-SPECIFICATION.md) §7 (`/dashboard/purchases/{reference}`), §8 (`/admin/orders`); SN-QG-001 §3.3 |
| Related | [SN-WDR-001](P11-5-WITHDRAWALS-PLAN.md) (`DONE` — the money a refund can leave negative), [SN-LED-001](P11-3-LEDGER-BALANCES-PLAN.md) (`DONE` — the balance this corrects), [SN-ORD-002](P11-2-WEBHOOK-FULFILMENT-PLAN.md) (`DONE` — the entries this reverses) |
| Predecessor | [SN-WDR-001](P11-5-WITHDRAWALS-PLAN.md) (P11-5, `DONE`) |

---

## 1. Purpose and entry condition

P11-6 turns a paid order back into nothing owed: the learner asks for a refund inside the policy, finance decides,
and the decision's fulfilment reverses the ledger, corrects the instructor's balance and ends the paid access. The
step's done-when is the roadmap's own line — **a refund reverses the ledger and corrects the balance** — and
SN-FS-PAY-001 §15 criterion 4 states the same thing in the acceptance sheet.

Today the platform can take money and pay it out but cannot give it back. `orders.orders.state` names `refunded`
and `ledger.earnings.state` names `reversed`; both are unreachable, because no function writes either. `ledger.entries`
carries `reverses_entry_id` and an `entry_type` of `reversal`, `refund` and `chargeback`, and nothing has ever written
one. P11-2 recorded refund events as `refund_not_handled` on purpose, so the events exist and the money does not
move (SN-ORD-002 D12).

**Entry condition, recorded as unmet rather than restated.** The roadmap's R3 entry reads "R2 stable; provider
onboarding complete". R2's acceptance sheet is a complete run but does not claim R2 *stable*, and Paystack
onboarding is unfinished — the same pair every P11 step has opened under. This step does need the provider for its
last physical act (a real refund is a Paystack API call), so that act is designed behind a recorded decision (D8) and
the state model does not depend on it.

---

## 2. Authority map

| Authority | What it requires here | Where it lands |
|---|---|---|
| SN-FS-PAY-F10 | Validate policy (window, progress), approve, call the provider refund, append reversal entries, revoke the entitlement | §4.2, §4.6, §4.7; slices B–D |
| SN-FS-PAY-F25 | A refund or chargeback creates reversal entries referencing the original | §4.3, slice D — the chargeback half is recorded as out of scope (§9) |
| SN-BR-602 | Amounts are computed server-side; a client-supplied amount is rejected | §4.2 — the amount is the order's own |
| SN-BR-604 | Entitlement only inside the transaction that writes the ledger | §4.7 — the revocation and the reversal share one transaction |
| SN-BR-610 | A refund cannot exceed the paid amount for the order | §4.5 — a trigger over the cumulative refunds |
| SN-BR-611 | A refund after a withdrawal may produce a negative balance, offset by future earnings | §4.4 — shown as it is, never clamped |
| SN-BR-612 | Ledger and audit entries are never edited or deleted | §4.3 — the reversal is new rows; nothing is rewritten |
| SN-FS-PAY-001 §9.2 | The refund's entry set with `reverses_entry_id` on each reversal | §4.3 — two debits, and the third line recorded as a deviation (D3) |
| SN-FS-PAY-001 §10 | `order → refunded`, `earning → reversed` | §4.4, §4.6 |
| SN-FS-PAY-001 §11 | `refund_window_days` 7 and `refund_max_progress_percent` 30 (D5) | §4.2 — read from `admin.settings`, never hard-coded |
| SN-FS-PAY-001 §12 | `409 refund_not_eligible` with its reason | §4.2 |
| SN-FS-PAY-001 §14 | Every financial state change records actor, instant, correlation and before/after | §4.6, §4.9 |
| SN-DBD-001 §7.4 | `payments.refunds` with its four states and the cumulative check | slice B |
| SN-DBD-001 §8.2 | `reverses_entry_id`, the `reversal` and `refund` entry types | §4.3, slice D |
| SN-DBD-001 §12 | The refund row is finance-only; a learner reads only their own | §4.2, §4.6 — forced RLS, so guarded functions are the only read |
| SN-API-036 | `POST /api/v1/orders/{reference}/refund-request` | slice E |
| SN-UIS-001 §7/§8 | The receipt page and `/admin/orders`' refund action | §4.8, slices E–F |
| SN-QG-001 §3.3 | The finance gate this step contributes audit rows to, not closes | §9 |

---

## 3. What already exists (read from the repository on 6 December 2026)

| Present | Detail | Where |
|---|---|---|
| The order states | `orders.order_state` includes `refunded`; nothing writes it | `20261204120000_orders_orders.sql` |
| The order facts a policy read needs | `amount_minor`, `currency`, `commission_bps`, `state`, `paid_at`, `provider_status`, `method`, and `guard_orders()` refusing browser DML | `20261204120000_orders_orders.sql`, `20261204150000_orders_receipt.sql` |
| The settings | `refund_window_days` = `'7'`, `refund_max_progress_percent` = `'30'`, read through `orders.setting_int(key, default)` | `20261116090008_seed.sql`, `20261204120000_orders_orders.sql` |
| The ledger's reversal columns | `entry_type` `reversal`/`refund`/`chargeback`; `reverses_entry_id uuid` with an FK to `ledger.entries`; append-only trigger on update and delete | `20261204180000_ledger_core.sql` |
| The entry set a sale actually wrote | **Two credits**: `commission` to `platform_revenue` and `earning` to the instructor's `instructor_payable` with `earning_id` set. §9.1's "learner receivable → cleared" sale credit was **not** written by fulfilment | `20261204180000_ledger_core.sql` |
| The earning state | `ledger.earning_state` includes `reversed`; `pending`, `available`, `withdrawn` are the reachable ones; money columns frozen, `gross = commission + net` | `20261204180000_ledger_core.sql`, `20261205120000_ledger_balances.sql` |
| The balance | `ledger.instructor_balance()` sums credits minus debits per payable account, so a reversal debit lowers `posted` and `available` without any clamp; a negative figure is returned as it is | `20261206090002_withdrawal_reservation.sql` |
| The entitlement | `enrolment.entitlements` with `revoked_at` and `revocation_reason`; the active-unique index ignores revoked rows | `20261116090005_enrolment.sql` |
| The progress the policy reads | `enrolment.course_progress.percent`, maintained by `enrolment.refresh_course_progress` | `20261116090005_enrolment.sql` |
| The audit, notice and role guards | `admin.audit_log`, `notify.notifications`, `identity.is_staff([...])` | `20261116090006_admin.sql`, `20261116180000_notifications.sql`, `20261116090001_foundation.sql` |
| The provider events | `payments.provider_events` records every delivery; a refund event is marked `refund_not_handled` | `20261204170000_payments_provider_events.sql`, `modules/payments` |
| The refund surfaces' hosts | `/dashboard/purchases/{reference}` (the receipt, with a `refunded` label and no action) and `/admin/orders/{reference}` (the timeline and the ledger set, nothing writable) | `app/(learner)/dashboard/purchases/[reference]/page.tsx`, `app/admin/orders/[reference]/page.tsx` |
| **No refund anything** | No `payments.refunds` table, no `payments.refund_state` enum, no function, no route, no module and no surface action; SN-API-036 exists only in the specification | repository, read 6 December 2026 |
| **No `payments.payments` table** | §7.2's payment row was never built: P11-2 kept `provider_status`, `method` and `paid_at` on the order instead. §7.4's `payment_id` therefore has nothing to reference | `20261204120000_orders_orders.sql`, `20261204150000_orders_receipt.sql` |
| Hosted database | **52 migrations, latest `20261206090004`**, read back after P11-5's five were applied on 6 December 2026 | deployed project |

---

## 4. Design

### 4.1 A refund is a row with four states, and processing is the only write

`payments.refunds` (§7.4) holds one row per refund: `requested` when the learner asks, `approved` or `rejected` when
finance decides, `processed` when the money has gone back and the reversal is written. Nothing else moves on
request or decision — no ledger entry, no earning state, no order state — because a request is not a refund, and
the ledger's job is to describe money that moved.

Processing is a second, separately recorded act. The provider refund happens outside the platform (D8), and only
finance's record of its reference turns the row `processed` and writes the reversal. A refund that the provider
reports as failed leaves the row `approved` and writes an audit row, because §7.4's enum has no failed state and
this step does not invent one (D9).

### 4.2 The policy is derived on the server, and the refusal carries its reason

`payments.refund_eligibility(p_reference text)` is the guarded read the two surfaces use, granted to
`authenticated`. It resolves the caller — the order's owner, or staff holding `finance`, `admin` or `super_admin` —
and returns the order's paid amount, its window, `course_progress.percent`, the open or processed refund's state,
and `eligible` with a reason, refusing `not_found` for a learner's foreign reference rather than confirming it
exists. It is a read because `admin.settings` and `orders.setting_int` are not granted to any browser role, and the
receipt page must say why before the learner tries (the same shape as P11-5's D21).

`payments.request_refund(p_reference text, p_reason text)` is `SECURITY DEFINER`, granted to `authenticated`, its
actor `auth.uid()`, and in one transaction it:

- resolves the order by reference **for the caller** — staff may act on any order, a learner only on their own;
- requires the order to be `paid` or `fulfilled` (SN-BR-610's ceiling is the paid amount), refusing
  `409 order_not_refundable` otherwise;
- computes the window from `paid_at + refund_window_days` and refuses `409 refund_not_eligible` with
  `reason = 'outside_window'` once it has passed;
- reads `course_progress.percent` and refuses `409 refund_not_eligible` with `reason = 'progress_exceeds_policy'`
  above `refund_max_progress_percent`;
- refuses `409 refund_already_requested` when an open or processed refund exists (D6);
- inserts the `requested` row with the **order's own amount** (SN-BR-602: no amount is accepted from the caller) and
  one `refund.requested` audit row — no notice and never a ledger entry (D14).

Every refusal is the specification's `409 refund_not_eligible` and carries the reason SN-FS-PAY-001 §12 asks for.

### 4.3 The reversal reverses what fulfilment wrote

§9.2's table names three debits: platform revenue, instructor payable, and "learner refund clearing". The ledger as
built wrote only the first two credits (the §9.1 sale credit to a learner-receivable account was never written by
fulfilment, and §8.1's `account_kind` has no clearing kind). So the reversal writes **two debits, each with
`reverses_entry_id` pointing at the credit it cancels**:

```
platform_revenue   reversal debit  commission_minor   reverses the sale's commission credit
instructor_payable reversal debit  net_minor          reverses the sale's earning credit
```

Writing a third debit against `learner_receivable` would leave that account negative with no credit behind it, and
inventing a clearing account would add a kind §8.1 does not list. The deviation from §9.2's third line is therefore
recorded (D3) rather than papered over; P11-7 reconciles per order, which does not need that line.

The entries are new rows: SN-BR-612 still holds, and the append-only trigger still raises on any update. A replay
finds the refund `processed` and writes nothing.

### 4.4 The earning, the order and the balance

In the same transaction as the reversal:

- the order's `ledger.earnings` row becomes `reversed` whatever state it was in (D10) — a refunded sale is no longer
  earned, and the enum has exactly that state;
- `orders.orders.state` becomes `refunded`;
- the purchase entitlement is revoked (§4.7).

The instructor's balance needs no special handling: the net debit lowers `posted` on the payable account, so
`available = posted − pending − reserved` falls by the net. When the money had already been paid out, `available`
goes negative and SN-BR-611 says it is shown as it is, offset by future earnings — P11-3's read already does exactly
that and never clamps. The payout row and its debit are **not** rewritten: the money did leave, and history says so;
the correction is the reversal, not an edit.

### 4.5 Full refunds only, with the ceiling enforced anyway

§7.4's cumulative check (SN-BR-610) is a trigger over the order's refunds, and it stays — but this step only refunds
the whole paid amount, because neither `ledger.entries` nor `ledger.earnings` has a partial state and §9.2 reverses
the original set whole. One processed refund closes the order to further requests (D6). **Answered (Q1, 7 December
2026):** refunds are full only in this step — the trigger is still written and proven even though nothing can reach
its ceiling yet, and a partial refund stays the later change that needs a ledger state this step does not define.

### 4.6 Decide, then process

- `payments.decide_refund(p_id uuid, p_approve boolean, p_reason text)`: finance only (`admin`, `finance`,
  `super_admin`), a rejection requires a reason (`422 reason_required`), a self-decision is refused, and a second
  decision on a decided row is refused (`409 already_decided`) rather than overwriting history — the rules P11-5's
  `decide_withdrawal` already applies. One audit row and one in-app notice to the learner.
- `payments.process_refund(p_id uuid, p_provider_reference text)`: `approved` only, refusing
  `403 approval_required` otherwise; writes `processed`, the reference and the instant, the two reversal debits, the
  earning state, the order state, the entitlement revocation, one audit row and one in-app notice. A replay is a
  no-op.
- A provider-side failure is recorded by a third function, `payments.fail_refund(p_id uuid, p_reason text)`: it
  leaves the row `approved`, writes the reason to the audit row and nothing to the ledger (D9), so the same
  approved request can be processed once the provider succeeds. **Answered (D15, 7 December 2026):** a failure
  writes no notice — the refund will be retried, so telling the learner it failed would report something that is
  not final; the audit row is finance's record and the learner hears the decision and the processing.

The decision and the processing each write one in-app notice to the learner; the failure writes none (D15). No
email is written here, the same answer P11-2's D15, P11-4's Q2 and P11-5's Q2 gave.

### 4.7 The entitlement, revoked and kept as history

Processing sets `revoked_at = now()` and `revocation_reason = 'refund'` on the purchase entitlement, so paid access
ends with the payment. The enrolment, the lesson progress and the completion record stay: they are the record of
what was learned, and deleting them would lose history for a refund. A later purchase opens a new entitlement
because the active-unique index only counts unrevoked rows. **Answered (Q2, 7 December 2026):** this is the policy —
access ends with the payment, and the progress rows stay as history.

### 4.8 Routes and surfaces

- `POST /api/v1/orders/{reference}/refund-request` (SN-API-036): the learner's request, `401` without a session,
  `404` for a foreign reference, `409` with the policy's reason, `201` with the refund's state and the policy facts.
- `GET` on the same reference is served by the receipt page's guarded read rather than a second route, because
  SN-API-001 defines no refund-status endpoint.
- **The console has no API id for a refund decision**: §3.9's admin list (SN-API-100…114) contains none, so the
  decision, processing and failure are server actions over the module's use cases, exactly as P11-5's slice F did
  for its three (D12). Inventing SN-API ids would put a contract in the code that the specification does not define.
- `/dashboard/purchases/{reference}` gains the refund block: the policy's answer when the order is eligible, a
  request form with the reason, and the refund's state and decision reason once one exists.
- `/admin/orders/{reference}` gains the refund panel: the request with its reason and the policy's answer,
  approve/reject with a reason, the provider reference to record, and a failure with its reason. The orders list
  keeps its state filter and links into the detail page, which is where the UI spec's "refund action" lives.

### 4.9 Audit, correlation and notices

Every transition writes one `admin.audit_log` row with the actor, the instant, a correlation id (the refund's own id)
and before/after state — §14's four facts. The learner is told of the decision and of the processing in
`notify.notifications`, and a failed attempt writes no notice at all (D15) because the approval stands; finance
sees the queue through `payments.finance_refunds(state, limit)`, a guarded read like P11-5's.

### 4.10 What is never done here

No refund is initiated through the provider API (D8), no chargeback is ingested — F25's second half names one but
no route, webhook or provider event carries it, and `entry_type = 'chargeback'` stays unused (§9) — no partial
refund, no client-supplied amount, no edit to an entry, an earning's money columns or a payout, no reconciliation
(P11-7), no gated surface weakened, and no migration applied to the hosted database without the Product Owner's
instruction.

---

## 5. Slices

| Slice | What lands | Verified by |
|---|---|---|
| **A** (this document) | The plan, the roadmap row `IN PROGRESS` and the resume state | Nothing — documentation only |
| B | **Delivered 7 December 2026.** `20261206100000_refund_requests.sql`: `payments.refund_state`, `payments.refunds` with §7.4's columns and D4's four, the unique partial index of D6, the cumulative ceiling of SN-BR-610, `payments.refund_eligibility(text)` and `payments.request_refund(text, text)`; `supabase/tests/refund_requests.sql` as the eighteenth suite | `SN_PGDATA=/tmp/pgdata-ref python supabase/tests/verify_local.py` exit 0: the window and progress refusals with their reasons, a foreign reference answering `not_found`, a duplicate refused, the amount taken from the order, the closed table and the grant pair (`anon` refused), a request writing no entry and moving no state |
| C | **Delivered 7 December 2026.** `20261206110000_refund_decisions.sql`: `decide_refund`, `process_refund`, `fail_refund` and the refund queue read the console needs; `supabase/tests/refund_decisions.sql` as the nineteenth suite | exit 0: approve and reject with actor and reason, a rejection without a reason refused, a self-decision refused, a second decision refused, a refund only on an approved row, a failure writing no entry and leaving the row approved, and the queue's scoping |
| D | **Delivered 7 December 2026.** The reversal: in slice C's migration or its own, the two debits with `reverses_entry_id`, the earning state, the order state and the entitlement revocation, all in `process_refund`'s transaction; the suite's §4.3/§4.4 cases | exit 0: exactly two reversal debits each referencing its original, `posted` and `available` falling by the net, a `withdrawn` sale producing a negative `available` that is not clamped (SN-BR-611), the earning `reversed`, the order `refunded`, the entitlement revoked with its reason, one audit row, and a replay writing nothing |
| E | **Delivered 7 December 2026.** `modules/refunds` (domain, port, a Postgres adapter over the guarded functions, the use cases: eligibility, request, queue, decide, process, fail) and `POST /api/v1/orders/{reference}/refund-request` (SN-API-036) with the shared refusal envelope; the three console server actions | `npx tsc --noEmit` 0; `npm run lint` 0 (the existing warnings); `npx vitest run --coverage` green with `tests/unit/refunds/refunds.test.ts` covering each refusal and its status |
| F | **Delivered 8 December 2026.** The receipt page's refund block and request form, and `/admin/orders/{reference}`'s refund panel | `npm run build` 0 with the route in the manifest; the unit suite still green; **no browser**, so neither surface is claimed as observed |
| G | **Delivered 8 December 2026.** The closure: this plan to v1.0 `Delivered` with §10's slice record, the roadmap row `DONE`, the resume state and an `EXECUTION-LOG` entry | Documentation only, plus the application the Product Owner then instructed: the three migrations on the hosted database, ledger **52 → 55**, latest `20261206120000`, read back |

Each slice is its own commit. A migration is applied to the hosted database only on the Product Owner's
instruction; a later application is a migration and a read-back.

---

## 6. Decisions

| Ref | Decision | Reason |
|---|---|---|
| D1 | One refund row per order and **full amount only** in this step | The ledger and `ledger.earnings` have no partial state, and §9.2 reverses the original set whole; BR-610's trigger still enforces the cumulative ceiling. Partial refunds are recorded as a gap. **Q1 is answered this way** (7 December 2026) |
| D2 | The amount is the order's own `amount_minor`, never a parameter | SN-BR-602: a client-supplied amount is rejected, and the paid figure is the only ceiling SN-BR-610 recognises |
| D3 | The reversal is **two** debits with `reverses_entry_id`; §9.2's "learner refund clearing" line is not written | Fulfilment wrote exactly two credits; the §9.1 clearing credit was never written and §8.1 has no clearing account kind. A debit without its credit would leave an account negative with nothing behind it. Recorded as a deviation rather than an invention |
| D4 | `payments.refunds` gains `decided_by`, `decided_at`, `decision_reason` and `created_at`, which §7.4 does not list | F10's approval and §14's actor/instant/before-after need them, and folding them into `reason` would conflate the request with the decision |
| D5 | `payment_id` is **omitted** from the row | §7.4's FK has no table to reference — P11-2 kept the provider facts on `orders.orders` — so the refund joins the order and the provider reference the order already carries |
| D6 | One open refund per order (unique partial index on `requested`/`approved`), and a `processed` refund closes the order to further requests | Two open requests would each pass the policy check; one processed refund is the whole amount (D1), so nothing remains to refund |
| D7 | The policy is read through `payments.refund_eligibility(text)`, not `admin.settings` or `orders.setting_int` | Neither is granted to a browser role, and both surfaces must state the answer before the caller tries (the same reason as P11-5's D21). The read also keeps the form and the function's refusal in agreement |
| D8 | Processing is **recorded**, not initiated: finance enters the provider refund's reference | Paystack onboarding is unfinished, and the four states must not depend on the API arriving; P11-5's D10 recorded the same shape for payouts, and P11-7 reconciles against the reference. **Q3 is answered this way** (7 December 2026): recorded, not initiated |
| D9 | A provider-side failure writes an audit row and leaves the row `approved`; no fifth state is added | §7.4's enum is exactly `requested, approved, rejected, processed`; a failure is a fact about an attempt, not a decision, so the approval stands and the attempt can be repeated |
| D10 | The earning becomes `reversed` from any state, including `withdrawn` | A refunded sale is not earned, and the enum has the state. The payout is not rewritten: the money left, the statement shows the payout, and the balance correction is the reversal debit (SN-BR-611) |
| D11 | The purchase entitlement is revoked on processing; enrolment and progress stay | F10 says revoke the entitlement per policy, and paid access should end with the payment; the progress rows are the record of what was learned and deleting them would lose history. **Q2 is answered this way** (7 December 2026) |
| D12 | The console uses server actions over the same use cases; only the learner's request is a route | SN-API-001 §3.9 defines no admin refund endpoint, and inventing an id would put a contract in the code the specification does not carry — P11-5's slice F made the same call for its three console actions |
| D13 | The refusal is always `409 refund_not_eligible` with a machine-readable `reason` | SN-FS-PAY-001 §12 names that answer and requires the reason; a learner needs to know whether the window closed or their progress passed the limit. **Q4 is answered this way** (7 December 2026): the policy is the only gate, with no override and no chargeback intake |
| D14 | A request writes no notification; notices are the decision's and the processing's (slice C) | `notify.notifications` is addressed to one account, so a "finance queue" notice would fan out to every finance account for every request — a broadcast the suite does not define. §14's audit row is the record, and the console reads the queue through its guarded read |
| D15 | A failed attempt writes no notification, and moves no state (slice C) | D9 leaves the row `approved` so the refund can be retried; a learner told "failed" would be told something that is not final. The audit row carries the reason for finance, and the learner hears the decision and the processing |

---

## 7. Security cases (for the suites)

| Ref | Case | 
|---|---|
| S1 | `anon` holds no grant on any refund function or the table (`42501`); no browser role reads or writes `payments.refunds` directly; `authenticated` calls a function whose actor is `auth.uid()`, so a caller acts only as themselves |
| S2 | A learner requests a refund of another learner's order and is refused `not_found`, never that the order exists |
| S3 | A request outside the window, or above the progress limit, is refused `409 refund_not_eligible` with its reason, and nothing is written |
| S4 | A second request on an order with an open or processed refund is refused, and the first row is untouched |
| S5 | Only finance decides; a learner cannot decide their own request; a rejection without a reason is refused |
| S6 | A second decision on a decided row is refused (`409 already_decided`) and the first decision's actor, instant and reason survive |
| S7 | `process_refund` on a `requested` or `rejected` row is refused `403 approval_required`, and nothing is written |
| S8 | Processing writes exactly two reversal debits, each with `reverses_entry_id` pointing at its original; no third entry and no edit to an existing one |
| S9 | After processing, `available` falls by the net; a `withdrawn` sale makes it negative and the figure is returned as it is (SN-BR-611); the payout row and its debit are unchanged |
| S10 | A replayed processing changes nothing: no second entry, no second audit row, the same state and reference |
| S11 | The order reads `refunded`, the earning `reversed`, and the purchase entitlement is revoked with `revocation_reason = 'refund'` while the enrolment and progress rows survive |
| S12 | Nothing else moves: `gross = commission + net` still holds, `ledger.finance_balances` and the entries' sum agree with the reversal, and a failure writes no entry and leaves the row `approved` |

---

## 8. Questions for the Product Owner — all four answered, 7 December 2026

| Ref | Question | Plan's recommendation | Answer |
|---|---|---|---|
| Q1 | May a refund be **partial**? BR-610's cumulative ceiling allows it, but §9.2 reverses the whole sale and the ledger has no partial earning state | Full refunds only in this step (D1). The trigger keeps BR-610 enforceable, and a partial refund is a later change that needs a state the ledger does not have | **Answered — the plan's recommendation: full refunds only in this step.** It confirms D1, so `request_refund` takes the order and no amount parameter (D2), `process_refund` reverses the whole sale, and BR-610's cumulative trigger is still built and proven in slice B even though nothing can reach its ceiling yet. A partial refund stays a later change that needs a ledger state this step does not define, and §9 keeps it recorded as unsettled |
| Q2 | Does processing a refund **revoke the learner's access** to the course, or do they keep it? | Revoke (D11). Paid access should end with the payment; the enrolment, progress and completion rows stay as history, and a new purchase opens a new entitlement | **Answered — the plan's recommendation: processing revokes access.** It confirms D11, so `process_refund` sets the purchase entitlement's `revoked_at` with `revocation_reason = 'refund'` in the same transaction, keeps `enrolment.enrolments`, the lesson progress and the completion record as history, and lets a later purchase open a new entitlement because the active-unique index counts only unrevoked rows. S11 proves the three facts together |
| Q3 | Is the provider refund **initiated by the platform** (Paystack's refund API) or recorded by finance? | Recorded (D8), the same shape P11-5's D10 chose for payouts. The four states are unchanged when the API arrives — it would fill the reference itself | **Answered — the plan's recommendation: recorded, not initiated.** It confirms D8, so no Paystack refund client, webhook or key enters this step: finance enters the reference a real refund produced, and the four states are unchanged when the API arrives — it would fill `provider_reference` itself. P11-5's D10 recorded the same shape for payouts, and P11-7 reconciles against the reference |
| Q4 | May finance refund **outside the policy** — after the window or past the progress limit — with a reason, for goodwill or a chargeback? And should chargebacks be ingested in this step? | No override and no chargeback intake (D13, §4.10). The policy is the control; an override would need its own permission, its own audit trail and a statement of who may use it. Chargebacks have no route, webhook or event to read, so F25's chargeback half stays a recorded gap | **Answered — the plan's recommendation: no out-of-policy override and no chargeback intake.** It confirms D13, whose refusal is the only gate, and §4.10's scope note: the window and the progress limit are the whole policy, a refusal is always `409 refund_not_eligible` with its reason (S3), and an override would need its own permission, its own audit trail and a statement of who may use it — none of which the suite defines. Chargebacks stay unread because no route, webhook or provider event carries one, so `entry_type = 'chargeback'` remains unused and F25's chargeback half stays the recorded gap §9 names |

No question remains open for this step. Each answer confirms the decision the plan already carries, so no slice's scope
changes and nothing in slices B–G needs re-planning; the answers are design input for the build rather than a
correction of it. They are not another step's questions despite the shared labels — P11-5's Q2 was the notice's email
copy and its Q4 the initiate-or-record question for payouts, answered on that step and recorded in SN-WDR-001 §8.

---

## 9. What this step does not settle

- **Partial refunds.** A refund is the whole paid amount (D1); a partial one needs a ledger state this step does not
  define. Answered as full refunds only (Q1, 7 December 2026).
- **Chargebacks.** F25 names them, but no route, webhook or provider event carries one, so nothing ingests one and
  `entry_type = 'chargeback'` stays unused.
- **A real provider refund.** No refund is initiated through Paystack (D8): every processing is a record a finance
  officer makes, and the provider's own statement is reconciled in P11-7.
- **Reconciliation and the finance gate.** P11-7 reads the refund total in its period report, and P11-8 collects the
  replay and tamper evidence and the Finance Controller's signature; this step only writes its audit rows.
- **A learner-facing policy editor.** `refund_window_days` and `refund_max_progress_percent` stay the console's
  settings; this step reads them and attributes them to no surface that edits them.
- **A browser.** Slices E and F are verified by `tsc`, lint, the unit suite and the build's route table, not by a
  person: no surface here is claimed as observed.

---

## 10. The slice record

| Slice | Commit | What it left behind |
|---|---|---|
| A | `c81cd9a` | This plan, the roadmap row `IN PROGRESS` and the resume state. |
| B | `2cefdb5` | `20261206100000_refund_requests.sql`: `payments.refund_state`, `payments.refunds` with §7.4's columns and D4's four, `uq_refunds_open`, the SN-BR-610 ceiling trigger (which also refuses a part refund, D1), `payments.refund_eligibility(text)` and `payments.request_refund(text, text)`, both `SECURITY DEFINER` and granted to `authenticated` only; `supabase/tests/refund_requests.sql` is the eighteenth suite and `verify_local.py` exits 0 over **53 migrations and eighteen suites**. **What it proves:** the window and progress refusals with their reasons in the DETAIL, a foreign reference answering `not_found` to a learner and reading to finance, a duplicate refused, the amount taken from the order, the closed table and the grant pair, the ceiling and D1, and a request writing no entry and moving neither the order nor its earning. **What it does not prove:** any decision, processing, reversal, route or surface, and nothing is hosted — the database stays at **52** |
| C | `45617f8` | `20261206110000_refund_decisions.sql`: `payments.decide_refund(uuid, boolean, text)` (finance only, never the requester, a rejection needs a reason, a second decision is `409 already_decided`), `payments.process_refund(uuid, text)` (approved only, `403 approval_required` otherwise, a replay a no-op), `payments.fail_refund(uuid, text)` (leaves the row `approved`, D9, and writes no notice, D15) and `payments.finance_refunds(state, limit)` — the finance queue, guarded by the finance roles and bounded at 1–200. Each act writes one audit row and, for the decision and the processing, one in-app notice to the learner. `supabase/tests/refund_decisions.sql` is the nineteenth suite and `verify_local.py` exits 0 over **54 migrations and nineteen suites**. **What it proves:** approve and reject with the actor, instant and reason, a rejection without a reason refused, a self-decision refused to a finance officer on their own request, a second decision refused with the first intact, processing only on an approved row (`requested` and `rejected` both `approval_required`), a replayed processing writing no second audit row and keeping the first reference, a failure leaving the row `approved` and writing no entry and no notice, an unknown id answering `not_found` from all three, the queue's finance-only scoping, state filter and bounds, and no refund left open. **What it does not prove:** the reversal, the balance, the order and earning states, the entitlement revocation (slice D), any route or surface, and nothing is hosted — the database stays at **52** |
| D | `27343da` | `20261206120000_refund_reversal.sql`: `payments.process_refund` re-created so its one transaction writes the fulfilment too — one `reversal` debit per credit the sale wrote (`commission` on `platform_revenue`, `earning` on `instructor_payable`), each with `reverses_entry_id` naming the row it cancels and a `not exists` guard against a second reversal; the order's earning `reversed` from any state (D10), the order `refunded`, the purchase entitlement revoked with `revocation_reason = 'refund'` while the enrolment and progress stay (D11), the payout row and its debit untouched, and the audit row extended with the order and earning states, the reversal ids and the revoked-entitlement count. §9.2's third debit is still not written (D3). `supabase/tests/refund_reversal.sql` is the twentieth suite and `verify_local.py` exits 0 over **55 migrations and twenty suites**. **What it proves:** two reversal debits per order, each referencing a credit on the same account and for the same amount, summing to the paid amount; the entries append-only under an edit; `available` falling by the net on an available sale and reaching **−1,000,000** on a `withdrawn` one without a clamp (SN-BR-611) while the payout row and debit are unchanged; the earning `reversed`, the order `refunded`, the entitlement revoked with `refund` and the enrolment and progress surviving (S11); `ledger.finance_balances` equal to the entries' sum (S12); a replay writing no second entry, audit row or revocation (S10); and no refund left open. **What it does not prove:** any route or surface (slices E–F), and nothing is hosted — the database stays at **52** |
| E | `1e6fe19` | `modules/refunds`: the domain declarations (the four states, §12's policy reasons, the eligibility read, the finance queue row), the `RefundRepository` port, a Postgres adapter over `payments.refund_eligibility`, `payments.request_refund`, `payments.finance_refunds`, `payments.decide_refund`, `payments.process_refund` and `payments.fail_refund`, and the six use cases (eligibility, request, queue, decide, process, fail) with one failure shape. `POST /api/v1/orders/{reference}/refund-request` (SN-API-036) answers `401`/`409` with §12's reason/`201` with the refund's state and the policy facts, behind the payments rate limit and the same-origin check; `lib/http/refund-failure.ts` maps each refusal to its status; `lib/admin/guard.ts` gains the finance-only `refunds` area; and `app/admin/actions.ts` gains `decideRefundRequest`, `processRefundRequest` and `failRefundRequest` over the same use cases, each returning to `/admin/orders/{reference}` with its outcome. `tests/unit/refunds/refunds.test.ts` is the forty-first file and `vitest` is **679/679 in 41 files**, with `tsc` 0, lint 0 (the seven existing warnings) and `npm run build` 0 with the route in the manifest. **What it proves:** each refusal and its status (401/403/404/409/422), the policy reasons in words, the reason and reference shape rules refused before any query, the queue's 1–200 bound and state filter, the decision-once and approval paths, and the absence of any amount parameter. **What it does not prove:** a rendered surface (slice F), a browser, or the hosted database (still **52**) |
| F | `157482f` | `components/learning/refund-block.tsx` is the receipt's refund section — the policy's answer from `payments.refund_eligibility` (the full amount, the window and its last day, the progress limit and the learner's own percent), the refund's state, decision reason, processed instant and provider reference, and, where the read answers `eligible`, a request form whose only field is the reason; `app/(learner)/dashboard/purchases/[reference]/actions.ts` posts it through the same `requestRefund` use case the route calls and returns to the receipt with its outcome. `components/admin/refund-panel.tsx` is the order detail's refund panel for the three roles `refund_eligibility` admits — the request with the learner's own reason, the policy's answer and progress, and the three console writes (approve, reject with a reason, record the provider's reference, record a failed attempt) over the module's use cases — with the request's reason read from `payments.finance_refunds`, since the eligibility read does not carry it. **What it proves:** `npx tsc --noEmit` 0, `npm run lint` 0 (the seven existing warnings), `npx vitest run` **679/679 in 41 files**, and `npm run build` 0 with `/dashboard/purchases/[reference]` and `/admin/orders/[reference]` in the route table; the form sends no amount and the panel is finance-only. **What it does not prove:** a rendered surface — no browser exists in this shell, so nothing was observed — and nothing is hosted (still **52**) |
| G | this commit | The closure, documentation only: this plan to v1.0 `Delivered`, the roadmap's P11-6 row `DONE`, the resume state and an `EXECUTION-LOG` entry. No code, schema, migration or test changed, so the last verified results are slice F's — `tsc` 0, lint 0 (the seven existing warnings), `vitest` **679/679 in 41 files**, `npm run build` 0 with both surfaces in the route table — and the SQL evidence is slice D's, `verify_local.py` exit 0 over **55 migrations and twenty suites**. **What it does not prove:** a rendered surface or a refund against a live provider. **The hosted schema is current:** the three migrations were applied on 8 December 2026 (ledger **52 → 55**, latest `20261206120000`, read back) |

Complete: every slice is delivered. The step's done-when — **a refund reverses the ledger and corrects the balance** — will be
proven by the suites (S8's two reversal debits referencing their originals, S9's balance falling and going negative
without a clamp, S11's order, earning and entitlement together), never by assertion.
