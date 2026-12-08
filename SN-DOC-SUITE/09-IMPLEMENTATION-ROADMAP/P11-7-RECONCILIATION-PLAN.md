# Reconciliation and Finance Reporting — P11-7 Implementation Plan

| Field | Value |
|---|---|
| Document ID | SN-REC-001 |
| Title | P11-7 Reconciliation and Finance Reporting — Implementation Plan |
| Version | 1.0 |
| Status | **Delivered — all six slices, 8 December 2026.** Slice F closed the step: this plan is v1.0, the roadmap's P11-7 row reads `DONE`, the resume state carries the position and `EXECUTION-LOG` records the build. **What the step built:** `ledger.reconciliation_snapshots` (one row per day and currency, closed to every browser role), the internal `ledger.reconciliation_totals`/`ledger.reconciliation_findings`, the finance-guarded `ledger.finance_summary`, `ledger.reconciliation_detail` and `ledger.reconciliation_history`, the system-only `ledger.run_reconciliation(date, char(3))` that writes the snapshot and alerts finance with one notice and one `reconciliation_variance@1` email per finance account when a day does not balance, the `JOBS_SECRET` job route and its daily workflow, `modules/reconciliation` with SN-API-109, and `/admin/ledger` with its period selector, totals, variance detail and snapshot list. **Verified:** `verify_local.py` exit 0 over **56 migrations and twenty-one suites** (the new suite proving zero variance on the clean day and each planted fault moving the variance by exactly its own amount), `tsc` 0, lint 0 (the seven existing warnings), `vitest` **698/698 in 43 files** and `npm run build` 0 with `/admin/ledger` and `/api/v1/admin/ledger/summary` in the route table. **Not verified:** no screen was opened in a browser, the workflow never ran (no `JOBS_SECRET` in this shell), and the database is not reconciled against a provider statement (D2). **Its four questions are answered on 8 December 2026, each the plan's recommendation** (§8), so D1, D2, D3 and D7 stand as the delivered behaviour rather than as provisional choices. **Applied to the hosted database (8 December 2026, at the Product Owner's instruction):** ledger **55 → 57**, latest `20261208110000`, read back — the closed snapshot table with its `(day, currency)` unique index, all six functions `SECURITY DEFINER` with `search_path` pinned, the three reads executable by `authenticated` and the job and its two internal helpers by no browser role, and zero snapshots, variance audit rows and variance notices. |
| Owner | Technical Lead |
| Classification | Internal — Confidential |
| Date | 8 December 2026 |
| Authority | [SN-FS-PAY-001](../05-FUNCTIONAL-SPECIFICATIONS/PAYMENT-SYSTEM.md) §5 F27, §13, §14, §15 criterion 6, §2 (System jobs), §9.1–§9.3; [SN-FS-ADM-001](../05-FUNCTIONAL-SPECIFICATIONS/ADMIN-CONSOLE.md) §2 (the finance role's "read ledger and reconcile"), §3 F44, §6 (the variance alert); [SN-API-001](../03-SOFTWARE-ENGINEERING/API-SPECIFICATION.md) §3.9 (SN-API-109); [SN-UIS-001](../04-UI-UX-DESIGN/UI-SPECIFICATION.md) §8 (`/admin/ledger`); [SN-DBD-001](../03-SOFTWARE-ENGINEERING/DATABASE-DESIGN.md) §7.3–§7.4, §8.1–§8.5, §11.4–§11.5; SN-QG-001 §3.3 |
| Related | [SN-REF-001](P11-6-REFUNDS-REVERSALS-PLAN.md) (`DONE` — the refund total this report reads), [SN-WDR-001](P11-5-WITHDRAWALS-PLAN.md) (`DONE` — the payout total), [SN-LED-001](P11-3-LEDGER-BALANCES-PLAN.md) (`DONE` — the balance the ledger derives), [SN-SET-001](P11-4-SETTLEMENT-PLAN.md) (`DONE` — the hourly job this step's job copies), [SN-ORD-002](P11-2-WEBHOOK-FULFILMENT-PLAN.md) (`DONE` — the credits this step reconciles) |
| Predecessor | [SN-REF-001](P11-6-REFUNDS-REVERSALS-PLAN.md) (P11-6, `DONE`) |

---

## 1. Purpose and entry condition

P11-7 answers one question with evidence: **does every naira the provider collected appear in the ledger, exactly
once, in both directions?** The roadmap's done-when is "zero variance on a controlled dataset", SN-FS-PAY-001 §15
criterion 6 says the same in the acceptance sheet ("the reconciliation report shows zero variance for a period with
no incidents"), and §13 says how: a daily job writes a snapshot of the period's totals with a variance, and any
non-zero variance alerts finance with the affected references.

Today the platform can take money, split it, settle it, pay it out and give it back, and nothing adds the four acts
up. `ledger.finance_balances(char(3))` (P11-3) proves an account's posted figure agrees with its own entries; no read
compares the ledger against the orders, the refunds and the payouts that produced it. There is no snapshot, no
variance, no finance summary route, no `/admin/ledger` screen and no scheduled reconciliation job.

**Entry condition, recorded as unmet rather than restated.** The roadmap's R3 entry reads "R2 stable; provider
onboarding complete". R2's acceptance sheet is a complete run but does not claim R2 *stable*, and Paystack
onboarding is unfinished — the same pair every P11 step has opened under. This step is the first one whose subject
is the provider's own money, so the missing half matters more here than before: **the "provider settlement total"
cannot be the provider's statement, because nothing reads one.** §4.2 and D2 record exactly what is reconciled
instead, and what that leaves unproven.

---

## 2. Authority map

| Authority | What it requires here | Where it lands |
|---|---|---|
| SN-FS-PAY-F27 | A reconciliation report of period totals: provider settlement, ledger revenue, commission, payouts, variance | §4.2–§4.3, slices B–E |
| SN-FS-PAY-001 §13 | A **daily job** writes a snapshot of those totals plus the refund total and the variance; a non-zero variance **alerts finance with the affected references** | §4.4–§4.6, slices B–C |
| SN-FS-PAY-001 §15 criterion 6 | Zero variance for a period with no incidents, demonstrated | §4.3, slice B's suite and slice F's verdict |
| SN-FS-ADM-F44 | Finance views the reconciliation snapshot and the variance **detail** | §4.5, slice E |
| SN-FS-ADM §6 | "Reconciliation variance detected" → **email + in-app to finance** | §4.6, slice C |
| SN-API-109 | `GET /api/v1/admin/ledger/summary` — finance, period totals and reconciliation | §4.7, slice D |
| SN-UIS-001 §8 | `/admin/ledger` — period selector, revenue/commission/payout totals, reconciliation variance | §4.7, slice E |
| SN-FS-PAY §2 | "System jobs: settlement promotion, reconciliation snapshots, retries" | §4.4 — the job runs as the system, closed to browser roles |
| SN-DBD-001 §7.3–§7.4, §8.1–§8.5 | `payments.provider_events`, `payments.refunds`, `ledger.accounts`, `ledger.entries`, `ledger.earnings`, `ledger.withdrawals` and the balance view — the facts the totals are summed from | §4.2, slice B |
| SN-DBD-001 §11.5 | §14's actor, instant, correlation and before/after for every financial act | §4.6, slice C |
| SN-BR-602/606/612/614 | Server-computed amounts, the split summing exactly, entries never edited, the platform bearing processing | §4.3 — the split check is one of the variance's own cases |

---

## 3. What already exists (read from the repository on 8 December 2026)

| Present | Detail | Where |
|---|---|---|
| The order facts | `amount_minor`, `currency`, `commission_bps`, `state`, `provider_reference`, `created_at`, plus `provider_status`, `method` and `paid_at` from the receipt slice | `20261204120000_orders_orders.sql`, `20261204150000_orders_receipt.sql` |
| The provider events | `payments.provider_events` — every delivery, with its hash, signature validity, kind and outcome; a refund event is recorded as `refund_not_handled` | `20261204170000_payments_provider_events.sql`, `modules/payments` |
| The entries | `ledger.entries` with `entry_type` `sale`/`commission`/`earning`/`refund`/`reversal`/`payout`/`adjustment`/`chargeback`, `direction`, `amount_minor`, `order_id`, `earning_id`, `withdrawal_id`, `reverses_entry_id`, monotonic `sequence`, append-only | `20261204180000_ledger_core.sql` |
| The earning split | `gross_minor = commission_minor + net_minor` (SN-BR-606), state `pending`/`available`/`withdrawn`/`reversed` | `20261204180000_ledger_core.sql` |
| The balances | `ledger.instructor_balance()`, `ledger.instructor_earnings(int, bigint)`, `ledger.finance_balances(char(3))` — the last one guarded to `finance`/`super_admin` | `20261205120000_ledger_balances.sql` |
| The payouts | `ledger.withdrawals` with `state`, `payout_reference`, `paid_at`, the `payout` debit carrying `withdrawal_id` | `20261206090000_withdrawal_requests.sql` |
| The refunds | `payments.refunds` with `state`, `amount_minor`, `currency`, `processed_at`, `provider_reference`, the two reversal debits carrying `reverses_entry_id` | `20261206100000`…`20261206120000` |
| The system-job pattern | `app/api/internal/jobs/settlement/route.ts` behind `JOBS_SECRET` (`503` unconfigured, `401` unauthorised, bounded `limit`), `.github/workflows/settlement-worker.yml` hourly, and `ledger.promote_earnings(int)` closed to every browser role | P11-4, `20261205130000_ledger_promotion.sql` |
| The notice machinery | `notify.notifications` (one row per account), `notify.email_deliveries` with a `template` + `recipient_hash`, `instructor.queue_notice` writing both, and the versioned renderer `modules/notifications/application/templates.ts` (`key@version`) | P7, `20261116180000_notifications.sql`, `20261123120000_instructor_application_workflow.sql` |
| The audit trail | `admin.audit_log` with actor, action, target, before/after, correlation, append-only | `20261116090006_admin.sql` |
| The staff roles | `identity.is_staff(array[...])`, `identity.role_assignments`, and `lib/admin/guard.ts`'s areas (including P11-5's `withdrawals` and P11-6's `refunds`) | `20261116090001_foundation.sql`, `lib/admin/guard.ts` |
| **No reconciliation anything** | No snapshot table, no totals read, no variance read, no job, no route, no screen, no test. `analytics.daily_metrics` is specified in SN-DBD-001 §11.6 but **was never built** — no migration creates it | repository, read 8 December 2026 |
| **No provider settlement source** | No `payments.payments` table (P11-6 D5), no Paystack statement/report client, no settlement file ingest. `provider_status` and `paid_at` on the order are the only provider facts stored | `20261204150000_orders_receipt.sql` |
| **`/admin/ledger` absent** | The console has `/admin`, `/admin/users`, `/admin/courses`, `/admin/orders`, `/admin/withdrawals`, `/admin/instructors`, `/admin/categories`, `/admin/pages`, `/admin/audit` and no financial summary screen | `app/admin/`, `components/admin/admin-nav.tsx` |
| **SN-API-109 absent** | The route exists in SN-API-001 §3.9 and nowhere else | `app/api/`, read 8 December 2026 |
| Hosted database | **55 migrations, latest `20261206120000`**, read back after P11-6's three were applied on 8 December 2026; zero refunds and zero reversal entries | deployed project |

---

## 4. Design

### 4.1 A snapshot is a record, and a replay does not rewrite it

§13 says the daily job **writes a snapshot**. There is no table for one (§3): SN-DBD-001 never defines it, and
`analytics.daily_metrics` — the nearest thing — was never built because P6's reporting read live. So this step adds
`ledger.reconciliation_snapshots` (D1): one row per `(day, currency)` holding the day's five totals, the variance and
the instant the run happened.

A snapshot is a **record of what the job saw**, not a cache. A second run for the same `(day, currency)` returns the
existing row and writes nothing (D1): if a late correction changes the figures, the *next* day's snapshot shows the
drift, which is precisely what a reconciliation record is for. It also makes the job idempotent in the way P11-2's
fulfilment and P11-4's promotion already are — a retried scheduler run cannot double-count a day.

### 4.2 What "provider settlement total" means here, and what it does not

§13's five figures assume the provider tells us what it settled. Nothing does: there is no `payments.payments`
table (P11-6 D5), no Paystack settlement client, and onboarding is unfinished. The honest reading is the one the
platform can support today (D2):

* **provider paid** = the orders the provider itself confirmed as paid inside the period — `provider_status =
  'success'` and `paid_at` in `[from, to)`, written by P11-2's verified fulfilment path, whose authoritative lookup is
  what F05 requires. That is the provider's own answer about each transaction, summed, not our opinion of it.
* **provider refunded** = the refunds finance recorded as processed inside the period (`processed_at` in range,
  `provider_reference` not null), which is the provider's refund as finance recorded it (P11-6 D8 — recorded, not
  initiated).
* **ledger sale** = the `commission` + `earning` credits the ledger wrote for those orders in the period.
* **ledger reversal** = the `reversal` debits written in the period.
* **payout** = the withdrawals that reached `paid` in the period, and separately the `payout` debits written in it.
* **variance** = `(provider paid − provider refunded) − (ledger sale − ledger reversal)`.

With no incidents that is zero by construction, and it is zero **only if** every paid order wrote its two credits,
every processed refund wrote its two debits, and nothing was written for money that did not move. SN-BR-614's
processing fee is the platform's (it is deducted before the instructor split and never reaches the ledger), so the
comparison is gross against gross and no fee line is invented.

**What this does not prove, recorded now rather than later:** the provider's *own* settlement statement is never
read, so a provider that settled a different total than our records say — a fee charged against us, a settlement
withheld, a transaction the webhook never heard about — is invisible here. That is deviation §9's first item, and it
closes only when a statement source exists.

### 4.3 The variance is checked three ways, and the detail names the references

A single difference could be right for the wrong reason, so the report carries the checks that explain it (S2–S5):

- **per order:** every order the provider confirmed paid in the period must have `commission + earning` credits
  summing to its `amount_minor` (SN-BR-606's split, SN-BR-602's server-side amount), and every processed refund must
  have two reversal debits summing to its `amount_minor` — the per-order reading P11-6 §4.3 named as this step's job;
- **per payout:** every withdrawal that reached `paid` in the period must have its `payout` debit, and no `payout`
  debit may exist for a withdrawal that is not `paid`;
- **per period:** the totals above must agree, and every order-linked entry in the period must carry an `order_id`
  that resolves.

The detail read returns one row per failing reference — the order reference, the withdrawal or the refund — with the
figure it should have written and the figure it did, so §13's "with the affected references" and SN-FS-ADM-F44's
"variance detail" are the same read. A period with no incidents returns no rows and a zero variance, which is
criterion 6.

### 4.4 The job is the system, and it is closed to every browser role

`ledger.run_reconciliation(p_day date, p_currency char(3))` is `SECURITY DEFINER`, has **no** `authenticated` grant,
and writes the snapshot for one day and one currency — the shape P11-4's `promote_earnings` established (D1 there).
It is invoked by `GET /api/internal/jobs/reconciliation?day=&currency=` behind `JOBS_SECRET`, exactly as the
settlement job is (`503` unconfigured, `401` unauthorised, `422` for a day that is not a closed date or a currency
that is not three upper-case letters), and scheduled daily in GitHub Actions (D6). A day defaults to yesterday in
UTC, because a day's totals are only final after it ends.

### 4.5 Two guarded reads: the period summary and the variance detail

Both are `SECURITY DEFINER`, guarded by `identity.is_staff(array['finance','super_admin'])` — the pair every
financial read in P11-3 and P11-6 uses (D3) — and granted to `authenticated` only:

- `ledger.finance_summary(p_from date, p_to date, p_currency char(3) default null)` — one row per currency with the
  eight figures and the variance, for any period the caller asks for, which is what `/admin/ledger`'s **period
  selector** and SN-API-109 need;
- `ledger.reconciliation_detail(p_from date, p_to date, p_currency char(3) default null)` — the failing references
  above, each with its kind (`order`, `refund`, `payout`), reference, expected and actual figures;
- `ledger.reconciliation_history(p_from date, p_to date, p_currency char(3) default null)` — the stored snapshots,
  newest first, so the screen can show what the job recorded next to what a re-run computes today (D1's drift).

`from` after `to` is refused `22023 invalid_period`; a currency that is not three upper-case letters is refused the
same way; a period wider than the console's own is not clamped but bounded at 366 days (D4) so a mistyped decade
cannot make the database sum a century of entries.

### 4.6 The alert is one email and one notice per finance account

§13 and SN-FS-ADM §6 are explicit: **email + in-app to finance**. Notifications are addressed to one account, so a
role-wide alert is a fan-out — one row per account holding `finance` (and `super_admin`, the pair the reads admit) —
rather than a broadcast the suite does not define (D5). The run writes, in the same transaction as the snapshot:

- one `admin.audit_log` row (`reconciliation.variance`) naming the day, the currency, the variance and the affected
  references, per §14;
- for each finance account, one `notify.notifications` row linking to `/admin/ledger` and one
  `notify.email_deliveries` row for a new template `reconciliation_variance@1`, whose variables are the day, the
  currency, the variance and up to ten references.

A run with zero variance writes the snapshot and **no** alert: an alert that fires on a clean day is noise, and
criterion 6 is about the zero, not about a message. The template joins the versioned renderer
(`modules/notifications/application/templates.ts`), so a delivery that cannot render is a permanent failure rather
than a retry — the same contract the instructor templates already have.

### 4.7 The route and the screen

- `GET /api/v1/admin/ledger/summary?from=&to=&currency=` (SN-API-109) answers `401` without a session, `403` for a
  staff account without the finance pair, `422` for a bad period or currency, and `200` with the rows, the variance
  and the failing references. It is the console's read through a contract the specification names; unlike P11-5's
  and P11-6's console writes, this one does not need an invented id.
- `/admin/ledger` (SN-UIS-001 §8) is the screen: a period selector (this month by default, with last month and a
  custom range), the revenue, commission and payout totals per currency, the variance with its own emphasis, the
  failing references table with their expected and actual figures, and the stored snapshots with the day, the
  variance and when the job ran. Finance and Super Administrator only, matching the guarded reads; the sidebar gains
  **Ledger** with its own icon.
- An empty period says so ("no settlement in this period") rather than showing zeros as if they were a result.

### 4.8 Audit, correlation and immutability

The snapshot is written once and never edited: it carries the run's instant and the correlation id shared by its
audit row (§14). Nothing here updates an entry, an earning or a payout — the report is a read over append-only
tables, and its only write is the snapshot row (D1) plus, on variance, the audit and notice rows §13 requires.

### 4.9 What is never done here

No provider statement is fetched (D2), no settlement or payout is initiated, no entry is created, edited or deleted
(SN-BR-612), no refund, withdrawal or order state moves, no balance is cached or written, no held-back money is
"corrected" by the job — a variance is **reported and alerted**, never repaired automatically (D7) — and no
migration is applied to the hosted database without the Product Owner's instruction.

---

## 5. Slices

| Slice | What lands | Verified by |
|---|---|---|
| **A** (this document) | The plan, the roadmap row `IN PROGRESS` and the resume state | Nothing — documentation only |
| B | **Delivered 8 December 2026.** `20261208100000_reconciliation_snapshots.sql`: `ledger.reconciliation_snapshots` (one row per day and currency, closed to browser roles), the internal `ledger.reconciliation_totals(date, date, char(3))` and `ledger.reconciliation_findings(date, date, char(3))`, the finance-guarded `ledger.finance_summary(date, date, char(3))`, `ledger.reconciliation_detail(date, date, char(3))` and `ledger.reconciliation_history(date, date, char(3))`, and the system-only `ledger.run_reconciliation(date, char(3))`; `supabase/tests/reconciliation.sql` as the twenty-first suite | `SN_PGDATA=/tmp/pgdata-rec python supabase/tests/verify_local.py` **exit 0 over 56 migrations and twenty-one suites**: a complete sale, its refund and its payout reconciling to **zero variance with no reference** (criterion 6); a missing earning credit raising the variance by exactly its own amount and naming its order; a processed refund with no reversal debits making it negative by the refund and naming the refund; a paid withdrawal with no payout debit named while the order-flow variance stays zero; an order entry naming no order named and moving the variance; one snapshot per day and currency with a replay writing nothing; the four `22023` refusals writing nothing; the finance pair admitted and a learner, a course manager and `anon` refused `42501`; the table and the job function closed to every browser role; and no correcting entry written by the report |
| C | **Delivered 8 December 2026.** `20261208110000_reconciliation_alert.sql` re-creates `run_reconciliation` so a non-zero variance writes one `admin.audit_log` row (`reconciliation.variance`, carrying the totals and up to ten affected references) and, per account holding `finance` or `super_admin`, one in-app notice and one `notify.email_deliveries` row for the new `reconciliation_variance@1` template; a clean day and a replay write no alert. `modules/notifications` gains the template and its rendering (`formatMoney` on the variance, the references and a link to `/admin/ledger`); `lib/jobs/reconciliation-query.ts` parses the day and currency and refuses rather than defaults; `lib/jobs/reconciliation.ts` calls the function as the owner; `GET /api/internal/jobs/reconciliation` sits behind `JOBS_SECRET` (`503` unconfigured, `401` unauthorised, `422` for a bad query or a refused day); `.github/workflows/reconciliation-worker.yml` runs daily at 01:15 UTC | `verify_local.py` **exit 0** with the alert cases: the variance day writes one audit row naming the order, one notice and one email per finance account, a course manager gets none and a clean day alerts nobody, and a replay writes no second row; `npx tsc --noEmit` 0; `npm run lint` 0 (the seven existing warnings); `npx vitest run` **686/686 in 42 files**, with `tests/unit/lib/reconciliation-query.test.ts` covering the parser's refusals |
| D | **Delivered 8 December 2026.** `modules/reconciliation` — the domain declarations (the totals, the reference kinds, a snapshot, the window), the `ReconciliationRepository` port, a Postgres adapter over the three guarded reads, and `getLedgerSummary`/`readReconciliationWindow` with D4's rules checked before a query is sent — plus `GET /api/v1/admin/ledger/summary` (SN-API-109) answering `401`/`403`/`422`/`200`, `lib/admin/guard.ts`'s finance-only `ledger` area with `canFinanceLedger`, and `invalid_period` in the response envelope's codes | `npx tsc --noEmit` 0; `npm run lint` 0 (the seven existing warnings); `npx vitest run` **698/698 in 43 files** with `tests/unit/reconciliation/reconciliation.test.ts` covering the eight window rules and the four refusal paths; `npm run build` 0 with `/api/v1/admin/ledger/summary` in the route table |
| E | **Delivered 8 December 2026.** `/admin/ledger` (SN-UIS-001 §8, SN-FS-ADM-F44): `components/admin/ledger.tsx` renders the period selector (this month by default, any range otherwise), the totals per currency with the variance emphasised, the variance detail with each reference's expected, found and difference figures, the stored snapshots, a balanced or unbalanced verdict, and an empty period that says so; `app/admin/ledger/page.tsx` guards the finance pair and reads through `getLedgerSummary`; the console sidebar gains **Ledger** with its own icon | `npx tsc --noEmit` 0; `npm run lint` 0 (the seven existing warnings); `npm run build` 0 with `/admin/ledger` and `/api/v1/admin/ledger/summary` in the route table; **no browser**, so the screen is not claimed as observed |
| F | The closure: this plan to v1.0 `Delivered` with §10's slice record, the roadmap row `DONE`, the resume state and an `EXECUTION-LOG` entry | Documentation only, plus whatever the Product Owner then instructs (a hosted application is a migration and a read-back) |

Each slice is its own commit, pushed before the next begins — the Product Owner's instruction for this step. A
migration is applied to the hosted database only on the Product Owner's instruction.

---

## 6. Decisions

| Ref | Decision | Reason |
|---|---|---|
| D1 | The snapshot is a new table, `ledger.reconciliation_snapshots`, one row per `(day, currency)`, written once; a replay returns the existing row and writes nothing | §13 requires a snapshot and SN-DBD-001 defines none (§3). A snapshot is a record of what the job saw, so a replay must not rewrite it; drift after a late correction is what the next day's row is for. The unique key is the idempotency, the same shape P11-2's fulfilment and P11-4's promotion use |
| D2 | "Provider settlement total" is our record of the provider's own confirmations (orders with `provider_status = 'success'` and `paid_at` in the period) and finance's recorded refunds — **not** a provider statement | There is no `payments.payments` (P11-6 D5), no settlement client and no statement ingest. Reconciling our record against our ledger still catches every missing or duplicated entry, which is what F27's variance is for; the statement half is recorded as unsettled (§9) rather than faked |
| D3 | The three reads are guarded to `finance` and `super_admin`, matching `ledger.finance_balances` | The same pair P11-3, P11-5 and P11-6 use for money; a `course_manager` reads orders and never a financial summary, and an Administrator without the finance role is read-only elsewhere in the console |
| D4 | A period is bounded at 366 days and refused (`22023 invalid_period`) when reversed; a currency must be three upper-case letters | A summary is a screen's read; an unbounded range would let one request sum the whole ledger. Refused rather than clamped, so the caller learns its input was wrong |
| D5 | The variance alert is one in-app notice **and** one email delivery per account holding `finance` or `super_admin` | Notifications are per account, so a role-wide alert is a fan-out; SN-FS-ADM §6 names email + in-app to finance, so both channels are written. No broadcast table is invented |
| D6 | The job is `GET /api/internal/jobs/reconciliation` behind `JOBS_SECRET`, scheduled daily, defaulting to yesterday (UTC) | §2 puts reconciliation snapshots on the system job list and §13 says daily; P11-4's settlement job established the route, the secret, the status codes and the workflow shape. A day is only final after it ends |
| D7 | A variance is **reported and alerted**, never repaired | The ledger is append-only and the reports are reads; an automatic correction would be an entry the suite does not define, written by a job with no human decision behind it. Finance investigates the named references |
| D8 | `payout` totals are reported with their own ledger figure, and a paid withdrawal without its debit (or a debit without a paid withdrawal) is a named variance reference | §13 lists a payout total next to the order totals; a payout that reached `paid` without its debit is exactly the class of fault this report exists to catch, and P11-5's `record_payout` writes both in one transaction |
| D9 | The report ignores `adjustment` and `chargeback` entries | No code writes either: P11-6 records chargebacks as out of scope and no adjustments exist. Ignoring them keeps the totals comparable; when one is written, a later slice adds its line rather than a silent inclusion now |
| D10 | The screen shows the stored snapshots next to the live summary | The snapshot is what the job recorded then; the summary is what the ledger says now. Showing both is how a late correction becomes visible instead of arriving as an unexplained screen change |

---

## 7. Security cases (for the suites)

| Ref | Case |
|---|---|
| S1 | `anon` holds no grant on any reconciliation function or the table (`42501`); no browser role reads or writes `ledger.reconciliation_snapshots` directly; `run_reconciliation` is executable by no browser role at all |
| S2 | A learner, an instructor, a moderator and a `course_manager` are all refused `42501` by the three reads; `finance` and `super_admin` read them |
| S3 | A controlled dataset with one paid order, its two credits, one processed refund with its two debits and one paid withdrawal with its debit yields **zero variance** and no detail rows (criterion 6) |
| S4 | A paid order whose earning credit is missing raises the variance by exactly that amount and names the order reference in the detail |
| S5 | A processed refund without its reversal debits, and a paid withdrawal without its `payout` debit, are each named in the detail with their expected and actual figures |
| S6 | An order-linked entry whose `order_id` resolves to no order, or whose amount disagrees with the order's `amount_minor`, appears in the detail |
| S7 | A second run for the same `(day, currency)` returns the first row, writes no second snapshot, no second audit row and no second alert |
| S8 | A run with variance writes one audit row and one notice and one email delivery per finance account; a run with none writes neither |
| S9 | A reversed period, a period over 366 days, a malformed currency and a day in the future are each refused `22023` and write nothing |
| S10 | Nothing is repaired: after a run with variance, every entry, earning, withdrawal and refund row is byte-for-byte what it was, and no state moved |
| S11 | The summary's totals equal the period's entries' own sums, and `ledger.finance_balances` still agrees with them |
| S12 | `/api/v1/admin/ledger/summary` answers `401` without a session, `403` for a non-finance staff account, `422` for a bad period, and `200` for finance |

---

## 8. Questions for the Product Owner

| Ref | Question | Plan's recommendation | Answer |
|---|---|---|---|
| Q1 | Is a snapshot row per day and currency right, or does finance want one row per **month**, with the day's totals only as the job's evidence? §13 says "daily job", which does not settle the record's granularity | Daily (D1). It is what §13's sentence implies, it makes a replay cheap and idempotent, and a month is an aggregation the screen can do | **Answered — the plan's recommendation: one row per day and currency.** It confirms D1, so `ledger.reconciliation_snapshots` keeps its `(day, currency)` unique key as the replay guard, the job writes yesterday in UTC by default and a replay returns the first row and writes nothing, and the month is an aggregation `/admin/ledger` and SN-API-109 do over a period rather than a second record. Nothing in slices B–E changes |
| Q2 | May the report reconcile **without** the provider's statement (D2), or should this step wait for a Paystack statement source before it is called reconciliation? | Reconcile our record against our ledger now (D2), with the statement half recorded as unsettled. The variance still catches every missing or duplicated entry, which is what the done-when asks | **Answered — the plan's recommendation: reconcile our own record now.** It confirms D2, so the "provider settlement total" stays the orders the provider itself confirmed paid (`provider_status = 'success'`, `paid_at` in the period) plus the refunds finance recorded as processed, and no statement client enters this step. The provider's own statement stays the recorded gap §9 names, and adding it later is a new input to the same variance rather than a rebuild |
| Q3 | Who may read the financial summary — `finance` and `super_admin` only (D3), or also an Administrator without the finance role? | `finance` and `super_admin` only, matching `ledger.finance_balances` and the console's other money areas. An Administrator who needs it can hold the finance role | **Answered — the plan's recommendation: the finance pair only.** It confirms D3, so `ledger.finance_summary`, `ledger.reconciliation_detail` and `ledger.reconciliation_history` stay guarded to `finance` and `super_admin`, `GET /api/v1/admin/ledger/summary` and `/admin/ledger` refuse every other staff role (`403`, and the console redirect), and an Administrator who needs the report is given the finance role rather than a wider grant |
| Q4 | When a variance appears, should the job **stop** anything (for example hold payouts), or only report? | Only report and alert (D7). Holding payouts is a policy the suite does not define, and a job that could freeze money would be an authority nothing in SN-FS-PAY grants | **Answered — the plan's recommendation: report and alert, never repair.** It confirms D7, so the run writes the snapshot, one audit row and the finance notices and touches no entry, earning, withdrawal, refund or order; nothing is held back and nothing is corrected. A correction stays a human act in whatever step defines it, and the suite proves the run moves no financial row |

All four answers are the plan's recommendation, so **no slice's scope changed and nothing was rebuilt**: they confirm D1, D2,
D3 and D7 as the delivered behaviour, and they are the record that the step's questions are closed rather than carried
forward.

## 9. What this step does not settle

- **The provider's own settlement statement.** Nothing fetches one (§4.2, D2), so a fee charged against us, a
  withheld settlement or a transaction the webhook never heard about is invisible to this report.
- **Repair.** A variance is reported and alerted, never corrected (D7); the correction is a human act in whatever
  step defines it.
- **Chargebacks and adjustments.** No code writes either entry type, so the report ignores them (D9) and P11-6's
  chargeback gap stands.
- **Reconciliation of notifications and email delivery.** The alert's own delivery is P7's outbox, not this step's
  subject.
- **The finance gate.** P11-8 collects the replay and tamper evidence and the Finance Controller's signature; this
  step supplies the report, the job and its audit rows, and closes none of §3.3.
- **A browser.** Slice E is verified by `npm run build`'s route table, not by a person: no screen here is claimed as
  observed.
- **The hosted database.** Nothing is applied without the Product Owner's instruction; the ledger stays at **55**
  until then.

---

## 10. The slice record

| Slice | Commit | What it left behind |
|---|---|---|
| A | `9408716` | This plan, the roadmap's P11-7 row `IN PROGRESS` and the resume state. **What it proves:** nothing — documentation only. |
| B | `59f7e98` | `20261208100000_reconciliation_snapshots.sql`: `ledger.reconciliation_snapshots` (one row per day and currency, the unique key being the replay guard, closed to every browser role), the internal `ledger.reconciliation_totals(date, date, char(3))` and `ledger.reconciliation_findings(date, date, char(3))`, the finance-guarded `ledger.finance_summary`, `ledger.reconciliation_detail` and `ledger.reconciliation_history`, and the system-only `ledger.run_reconciliation(date, char(3))`; `supabase/tests/reconciliation.sql` is the twenty-first suite and `verify_local.py` exits 0 over **56 migrations and twenty-one suites**. **What it proves:** a complete sale, its refund and its payout reconcile to **zero variance with no reference** (§15 criterion 6); a missing earning credit raises the variance by exactly its own amount and names its order; a processed refund with no reversal debits makes it negative by the refund and names the refund; a paid withdrawal with no payout debit is named while the order-flow variance stays zero; an order entry naming no order is named; one snapshot per day and currency, and a replay returns the first row and writes no second; the four `22023` refusals write nothing; `finance` reads and a learner, a course manager and `anon` are refused `42501`; the table and the job function are closed to every browser role; and the report writes no correcting entry. **What it does not prove:** any job, alert, route or screen, nor anything against a provider statement. |
| C | `16450f9` | `20261208110000_reconciliation_alert.sql` re-creates `run_reconciliation` so a non-zero variance writes one audited `reconciliation.variance` row and, per account holding `finance` or `super_admin`, one in-app notice and one queued `reconciliation_variance@1` email carrying the variance and up to ten references; the template and its rendering in `modules/notifications`; `lib/jobs/reconciliation-query.ts` and `lib/jobs/reconciliation.ts`; `GET /api/internal/jobs/reconciliation` behind `JOBS_SECRET`; `.github/workflows/reconciliation-worker.yml` daily at 01:15 UTC. **What it proves:** the variance day writes exactly one audit row naming the order, one notice and one email per finance account, none for a course manager and none for the clean day, and a replay writes no second row; `tsc` 0, lint 0 and `vitest` **686/686 in 42 files**. **What it does not prove:** that the workflow runs — it is a schedule, and this shell has no `JOBS_SECRET`. |
| D | `8ec8c8f` | `modules/reconciliation` (the totals, reference kinds, snapshot and window declarations; the `ReconciliationRepository` port; a Postgres adapter over the three guarded reads; `readReconciliationWindow` and `getLedgerSummary`), `GET /api/v1/admin/ledger/summary` (SN-API-109) answering `401`/`403`/`422`/`200`, the finance-only `ledger` area and `canFinanceLedger`, and `invalid_period` in the response codes. **What it proves:** `tsc` 0, lint 0, `vitest` **698/698 in 43 files** (the eight window rules and the four summary paths) and `npm run build` 0 with the route in the table. **What it does not prove:** a request against a running server — none was made. |
| E | `974b856` | `/admin/ledger` (SN-UIS-001 §8, SN-FS-ADM-F44): `components/admin/ledger.tsx` and the guarded page, the period selector, the totals per currency, the variance with its reference detail (expected, found and difference), the snapshots, the balanced/unbalanced verdict and the empty period; the sidebar's **Ledger** entry. **What it proves:** `tsc` 0, lint 0 and `npm run build` 0 with `/admin/ledger` in the route table. **What it does not prove:** a rendered screen — no browser exists in this shell, so nothing was observed. |
| F | this commit | The closure, documentation only: this plan to v1.0 `Delivered` with this record, the roadmap's P11-7 row `DONE`, the resume state and an `EXECUTION-LOG` entry. No code, schema, migration or test changed, so the last verified results stand — `verify_local.py` exit 0 over 56 migrations and twenty-one suites, `tsc` 0, lint 0 (the seven existing warnings), `vitest` 698/698 in 43 files and `npm run build` 0 with both routes in the table. **What it does not prove:** a rendered screen, a scheduled run, or a reconciliation against the provider's own statement. **The hosted schema is current:** the two migrations were applied on 8 December 2026 at the Product Owner's instruction (ledger **55 → 57**, latest `20261208110000`, read back). |

Complete: every slice is delivered. The step's done-when — **zero variance on a controlled dataset** — is proven by the suite
rather than asserted: S3's complete sale, refund and payout reconcile to zero with no reference, and each planted fault (S4's
missing credit, S5's missing reversal and missing payout debit, S6's unattributed entry) moves the variance by exactly its own
amount and names its reference.
