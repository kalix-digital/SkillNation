# Settlement Promotion and the Earnings Job — P11-4 Implementation Plan

| Field | Value |
|---|---|
| Document ID | SN-SET-001 |
| Title | P11-4 Settlement Promotion and the Hourly Earnings Job — Implementation Plan |
| Version | 1.0 |
| Status | Delivered — **v1.0, 6 December 2026: all five slices, and both pending migrations applied to the hosted database (ledger 47 = 47, read back).** Slice B added `20261205130000_earning_settlement.sql` and `supabase/tests/settlement.sql`, verified locally; slice C added the `promoteDueEarnings` use case and the job route, verified by tsc, lint and the unit suite; slice D added the hourly workflow, a file this shell cannot run; slice E closed the step, and at the Product Owner's instruction `20261205120000_ledger_balances.sql` and `20261205130000_earning_settlement.sql` were then applied to the hosted project through the Management API, each in its own transaction with its ledger row, and read back |
| Owner | Technical Lead |
| Classification | Internal — Confidential |
| Date | 5 December 2026 |
| Authority | [SN-FS-PAY-001](../05-FUNCTIONAL-SPECIFICATIONS/PAYMENT-SYSTEM.md) §5 F22/F26, §7 SN-BR-601/607, §11 (`settlement_days` 7, D2), §13/§14; [SN-DBD-001](../03-SOFTWARE-ENGINEERING/DATABASE-DESIGN.md) §8.3/§12; SN-QG-001 §3.3 |
| Related | [SN-LED-001](P11-3-LEDGER-BALANCES-PLAN.md) (`DONE` — the pending/available split this promotes), [SN-ORD-002](P11-2-WEBHOOK-FULFILMENT-PLAN.md) (`DONE` — the earning this walks), [SN-WHK-001](../07-DEVOPS-AND-DEPLOYMENT/EMAIL-WEBHOOK-RUNBOOK.md) (the scheduled-job pattern slice D follows) |
| Predecessor | [SN-LED-001](P11-3-LEDGER-BALANCES-PLAN.md) (P11-3, `DONE`) |

---

## 1. Purpose and entry condition

P11-4 moves earned money from "posted, not spendable" to "available". P11-3 derives a balance as
`posted − pending − reserved` and reads an earning's two settlement columns, but nothing ever moves an
earning `pending → available`: every earning a fulfilment writes stays pending forever, so the
available figure only ever exists in the suite's fixtures. The step's done-when is that **the
settlement job produces statements' settled figures** — an hourly job promotes every earning whose
holding period elapsed, stamps `available_at`, and leaves the arithmetic of P11-3 unchanged.

**Entry condition, recorded as unmet rather than restated.** The roadmap's R3 entry reads "R2 stable;
provider onboarding complete". R2's acceptance sheet is a complete run but does not claim R2
*stable* (the restore point, legal review and rollback rehearsal are still open), and Paystack
onboarding is unfinished — the same pair P11-1, P11-2 and P11-3 opened under. This step opens the
same way: **at the Product Owner's instruction on 5 December 2026, with its plan only**, and it
needs no provider call (a promotion is a state write on our own rows), so neither half blocks it.

**Q1 of P11-3 is answered and this step is the consequence of that answer.** The reservation waits
for P11-5 and F23's third term stays zero, so `available` is `posted − pending` today; this step
moves the `pending` term instead of adding a fourth one.

---

## 2. Authority map

| Authority | What it requires here | Where it lands |
|---|---|---|
| SN-FS-PAY-F22 | `pending` at fulfilment; `available` after the settlement window | §4.1, slice B |
| SN-FS-PAY-F26 | An hourly job promotes earnings whose holding period elapsed | §4.4, §4.5, slices C–D |
| SN-BR-607 | Earnings cannot be withdrawn before settlement | §4.1 — the promotion is what makes withdrawal possible at all |
| SN-BR-601 | Balances exist only after provider settlement | §4.1's window is our 7 days, not the provider's — recorded as a deviation (D5, Q1) |
| SN-FS-PAY-001 §11 | `settlement_days` is 7 (D2, approved 15 November 2026) | §4.1 — read from `admin.settings`, never hard-coded |
| SN-FS-PAY-001 §13/§14 | Daily reconciliation is P11-7's; every financial state change records actor, timestamp, correlation and before/after | §4.3 — one audit row per earning per promotion |
| SN-DBD-001 §8.3 | `ledger.earnings` keeps `gross = commission + net`, and its state column is the settlement's | exists; §4.2 writes only what P11-3's guard leaves writable |
| SN-DBD-001 §12 | The Finance Controller reads the whole ledger; an instructor reads only their own | unchanged — the job writes, no role reads more |
| SN-QG-001 §3.3 | The finance gate this step contributes to but does not close | §9 |

---

## 3. What already exists (read from the repository on 5 December 2026)

| Present | Detail | Where |
|---|---|---|
| `ledger.earnings.state` / `available_at` | `earning_state` (`pending`, `available`, `withdrawn`, `reversed`), `available_at` nullable, `pending` by default | `supabase/migrations/20261204180000_ledger_core.sql` |
| The guard that leaves them writable | `trg_ledger_earnings_immutable` freezes the money and identity columns and leaves exactly `state` and `available_at` | `20261205120000_ledger_balances.sql` |
| The split this promotes | `ledger.instructor_balance()` derives `pending` as the unsettled net and `available` as `posted − pending − reserved`; the statement reports `state` and `available_at` | same migration; `modules/ledger`, `/instructor/earnings` |
| The setting | `admin.settings` holds `settlement_days` = `7` (D2), with `orders.setting_int(key, default)` the only reader | `20261116090008_seed.sql`, `20261204120000_orders_orders.sql` |
| The scheduled-job pattern | `app/api/internal/jobs/email/route.ts`: `Authorization: Bearer $JOBS_SECRET` (timing-safe), `503` when the secret is unset, `401` when it is wrong, a bounded `limit` | repository; SN-ADR-010 |
| The schedule | `.github/workflows/email-worker.yml` runs every five minutes (Vercel's Hobby cron is daily-only) | repository |
| Audit and notices | `admin.audit_log` (actor, action, target, before, after, correlation) and `notify.notifications` (kind text, in-app) | `20261116090006_admin.sql`, `20261116180000_notifications.sql` |
| A fulfilled order's paid instant | `orders.orders.paid_at` stores the provider's answer for a fulfilled order | `20261204150000_orders_receipt.sql`, `20261204190000_admin_order_timeline.sql` |
| No promotion path | No job, no route, no function and no `earning.settled` audit action; every earning stays `pending`; the local harness is 46 migrations and twelve suites, and the hosted database is at 45 (`ledger`) | repository, read back 5 December 2026 |

---

## 4. Design

### 4.1 Which earnings are ready, and what "settled" means here

An earning is promotable when it is `pending`, its order is `fulfilled`, and **its window has
elapsed**: `settlement_days` (7, from `admin.settings`) after the order's `paid_at`. The window
starts at `paid_at` rather than the order's creation, because that is when the learner's money moved
and the provider's clock started.

`available_at` is stamped as that same instant — `paid_at + settlement_days` — not as `now()`, so a
late run does not move a settlement date that had already passed, and two runs a week apart agree on
the figure the statement shows.

**Recorded as a deviation (D5, Q1):** SN-BR-601 says balances exist only after the *provider* has
settled. We do not read the provider's settlement date — Paystack's transfer schedule is not exposed
to us and onboarding is unfinished — so the trigger is our contract window (`settlement_days`, D2)
instead. The risk is a figure that is available to the instructor before the money has actually
arrived in the platform's account; it is recorded rather than hidden, and Q1 asks the Product Owner
whether that is acceptable or whether the promotion must wait for a provider settlement feed.

### 4.2 One guarded function, and only the one transition

`ledger.promote_earnings(p_limit int)` is `SECURITY DEFINER`, server-only (`revoke all … from public`,
no grant to any browser role), and returns the count it promoted:

- selects the ready earnings `order by paid_at, sequence`-stable (`id`), `limit p_limit`,
  `for update skip locked`, so two runs never fight over one row and a concurrent run takes the next
  rows rather than failing;
- updates each row to `available` with `available_at` as §4.1 computes it;
- writes one `admin.audit_log` row per earning (`earning.settled`, target the order reference, before
  `pending`, after `available` and the instant), with the actor null because the job is the system and
  the correlation id the run's;
- writes one in-app `notify.notifications` row (`settlement_notice`) per earning, because the money
  becoming available is the instructor's news (D7 — no email template is added here; P11-2's D15 keeps
  the email copy open).

Only this transition exists: `pending → available`. Nothing promotes a `withdrawn` or `reversed`
earning, and nothing promotes an earning whose order is not fulfilled, so a refunded or failed order
leaves the row alone.

### 4.3 One transaction per batch, and it is idempotent

The function runs as one statement in one transaction: a crash mid-batch rolls the whole batch back,
and the next run re-promotes from the same rows — the `state = 'pending'` guard is the idempotency, so
a replay writes no second audit row and no second notice, because the row is no longer pending.

### 4.4 The job endpoint

`app/api/internal/jobs/settlement/route.ts` (GET and POST) follows the email worker's pattern
exactly: `503` when `JOBS_SECRET` is unset, `401` (timing-safe compare) when the header is wrong, a
`limit` bounded to 1–500 (D11 — default 100), and `{ ok: true, promoted }` on success. It is not part
of the public API surface: no session, no cookie, and no browser role can reach the function.

### 4.5 The schedule

`.github/workflows/settlement-worker.yml` calls the endpoint hourly with the deployed secret and fails
the run on any non-200, exactly as `.github/workflows/email-worker.yml` does every five minutes.
Hourly is F26's cadence, and the run is idempotent, so a missed hour settles on the next run rather
than needing a catch-up path. Vercel's Hobby cron cannot do this (daily only), which is why the
schedule lives in Actions.

### 4.6 No surface changes, and that is the point

`/instructor/earnings` and `/instructor` already read the balance and the statement (P11-3 slice D),
so a promotion changes figures, not markup: pending falls, available rises, the statement's state and
settlement date change on the next read. No page, component or route in the UI is touched by this
step, and no new screen exists to open.

### 4.7 What is never done here

No withdrawal, no reservation (`reserved` stays zero, P11-5's), no payout reference, no provider call,
no refund reversal (P11-6), no reconciliation snapshot (P11-7), no `paid_at` rewrite, no change to the
ledger's entries or to `gross = commission + net`, and no migration applied to the hosted database
without the Product Owner's instruction.

---

## 5. Slices

| Slice | What lands | Verified by |
|---|---|---|
| **A** (this document) | The plan, the roadmap row and the resume state | Nothing — documentation only |
| B | `20261205130000_earning_settlement.sql`: `ledger.promote_earnings(int)`, the `settlement_days` read and its guard, plus the audit and notice writes; `supabase/tests/settlement.sql` as the thirteenth suite, wired into `verify_local.py` | `SN_PGDATA=… python supabase/tests/verify_local.py` exit 0 over 47 migrations and thirteen suites; no TypeScript changes for this slice. **Delivered 5 December 2026:** the command was run and exited 0 with every suite `ok`, `settlement.sql` last, and it proves the boundary and the inside window (S7), the already-available and reversed rows (S4/S5), the unfulfilled order (S6), the exact settlement date (S8), the audit row and the notice (D7, S10), the rolled-back batch (S11), the owner-only grant (S1), the 1–500 bound (D11) and the untouched columns and arithmetic (S9/S12). The first run failed on a fixture count that included the platform's commissions in the instructor's posted figure; the suite was corrected to the figure the read actually produces, not the assertion relaxed. **Applied to the hosted database 6 December 2026** at the Product Owner's instruction: ledger 45 → 47, latest `20261205130000`, read back as the three ledger tables, both money guards, `promote_earnings` (owner-only: not executable by `authenticated` or `anon`) and `instructor_balance` (`authenticated` only) |
| C | `modules/ledger`'s `promoteDueEarnings` use case and `app/api/internal/jobs/settlement/route.ts` behind `JOBS_SECRET`, with its refusals | `npx tsc --noEmit` **0**, `npm run lint` **0** (7 pre-existing warnings), `npx vitest run` **582/582 in 39 files**. **Delivered 5 December 2026:** the port and adapter gained `promoteDueEarnings`, which runs `ledger.promote_earnings($1::int)` as the connection owner — the one path that is not `readAs`, because the ledger tables are closed to every browser role (D1, S1) — and the use case bounds the limit (default 100, D11) and refuses anything outside 1–500 with `422` rather than clamping it, because the function itself raises `22023`. The route follows the email worker exactly: `503` unconfigured, `401` timing-safe, `422` for the refused limit, `{ ok: true, promoted }` on success, `500` on a real fault, GET and POST, no session and no cookie. `tests/unit/ledger/settlement.test.ts` is new (five cases) and `tests/unit/ledger/ledger.test.ts`'s mock factory widened for the port. **Not observed:** the route was not called from this shell, so its four statuses are the code's contract; no surface changed; its migration was applied to the hosted database on 6 December 2026 (47 = 47) |
| D | `.github/workflows/settlement-worker.yml` (hourly) and the `JOBS_SECRET` it needs on the deployment | Not runnable from this shell: a workflow is not a local command, so slice D is a file and the plan reports it as unverified until the owner runs it. **Delivered 5 December 2026:** `hourly` on `cron: '0 * * * *'` plus `workflow_dispatch`, mirroring `email-worker.yml` — `set -euo pipefail`, `GET /api/internal/jobs/settlement?limit=100` with `Authorization: Bearer ${JOBS_SECRET}`, `APP_URL` from `vars.APP_URL` defaulting to the deployment, the body printed, and `test "$status" = "200"` so a failed hour turns the run red rather than settling silently. `timeout-minutes: 2`, as the email worker |
| E | The closure: this plan to v1.0 `Delivered`, the roadmap row `DONE`, the resume state and an `EXECUTION-LOG` entry | Nothing — documentation only. **Delivered 6 December 2026:** the plan is v1.0, the roadmap's P11-4 row is `DONE` with the five commits — `cd12774` the plan, `bf4a91c` the migration and its thirteenth suite, `34047a1` the use case and the job route, `b1b479f` the hourly workflow, and this closure — and the resume state and log carry the position. No code, schema, migration or test changed in this slice, so its checks are the last code slice's, plus the hosted read-back taken for the application above |

Each slice is its own commit. The migrations were applied to the hosted database on 6 December 2026 at the
Product Owner's instruction — a migration and a read-back, through the Management API as one transaction per
version with its ledger row, because this shell has no `DATABASE_URL`.

---

## 6. Decisions

| Ref | Decision | Reason |
|---|---|---|
| D1 | The promotion is a guarded `SECURITY DEFINER` function, not an `UPDATE` from code | The three ledger tables are forced-RLS and closed to every browser role (P11-3's D1); the job writes as the connection owner through one function, which is the only path a migration does not need |
| D2 | The window is `settlement_days` read from `admin.settings` (7), never a constant | F26 and §11 (D2) name a period the finance policy owns; a constant would drift from the console setting |
| D3 | The window starts at the order's `paid_at`, not its creation | That is when the learner's money moved and the provider's clock started; an order created and paid hours later would otherwise settle early |
| D4 | `available_at` is `paid_at + settlement_days`, not the run's instant | A late or missed run must not move a settlement date the statement already implies; two runs weeks apart agree on the figure |
| D5 | The trigger is our contract window, not the provider's settlement date | Paystack's transfer schedule is not exposed to us and onboarding is unfinished; recorded as a deviation from SN-BR-601 with Q1 asking the Product Owner whether a provider settlement feed is required |
| D6 | `for update skip locked` and a bounded `limit` | Two runs (a manual retry and the schedule) must not double-promote or deadlock; the second takes the next rows and returns its own count |
| D7 | One audit row and one in-app notice per promotion, inside the same transaction | §14 wants actor, instant, correlation and before/after on every financial state change; the notice is in-app only, because the email copy is still P11-2's Q4 |
| D8 | No UI change in this step | P11-3 slices C–D already render `state` and `available_at`; the promotion changes the figures those reads return, so a page edit would be a second derivation |
| D9 | The job lives at `/api/internal/jobs/settlement` behind `JOBS_SECRET` | The email worker's pattern is the repository's only internal-job contract (503 when unconfigured, 401 when wrong, bounded limit); a public route would be a second, weaker surface |
| D10 | The schedule is a GitHub Actions workflow, hourly | F26 says hourly; Vercel's Hobby cron is daily-only, which is why the email worker already moved to Actions (P9-4) |
| D11 | The job takes a limit of 1–500 and returns the count it promoted | Bounded work per call, so a first run after a quiet week cannot hold one transaction open across thousands of rows |
| D12 | Only `pending → available` exists; nothing promotes a refunded or withdrawn earning | SN-BR-607 and F22 name the one transition; a `reversed` earning has been refunded, so promoting it would pay money the platform does not owe |

---

## 7. Security cases (for slice B's suite)

| Ref | Case |
|---|---|
| S1 | No browser role can execute `ledger.promote_earnings`: `authenticated` and `anon` get `42501` |
| S2 | `authenticated` cannot update `ledger.earnings` directly, so the promotion is the only path |
| S3 | The job without `JOBS_SECRET` answers `503`; with a wrong secret, `401` |
| S4 | Promoting an earning that is already `available` changes nothing and writes no audit row |
| S5 | A `withdrawn` or `reversed` earning is never promoted |
| S6 | An earning whose order is not `fulfilled` is never promoted |
| S7 | An earning inside its window stays `pending`, and one exactly at the boundary promotes |
| S8 | `available_at` equals `paid_at + settlement_days`, and a late run does not move it |
| S9 | Promoting every ready earning leaves the P11-3 arithmetic exact: pending falls and available rises by the same sum, and `posted` does not move |
| S10 | A replayed promotion writes no second audit row and no second notice, so the job is safe to re-run |
| S11 | An interrupted batch leaves later rows `pending` (one transaction), and the next run promotes them |
| S12 | Nothing outside `state` and `available_at` changes: the money columns and the account's identity still raise, and `gross = commission + net` still holds |

---

## 8. Questions for the Product Owner

| Ref | Question | Plan's recommendation |
|---|---|---|
| Q1 | Is a 7-day contract window enough to call an earning settled (D5), or must the promotion wait for the provider's own settlement date? | Keep the window: Paystack exposes no settlement feed we can read today, and the window is the finance policy the console owns (D2). If a feed arrives, it replaces the trigger and the window becomes a minimum |
| Q2 | Does the settlement notice reach the instructor by email as well as in-app? | In-app only (D7): P11-2's D15 kept the email copy open for the same reason, and the notice is not the receipt of money, just the news that it is spendable |
| Q3 | Should the job also promote earnings for an order refunded inside the window? | No (D12): a refunded order's earning is P11-6's reversal to write, and promoting it first would make `available` claim money that has already gone back |

---

## 9. What this step does not settle

- **Withdrawals.** F30–F37, the reservation, the approval, the payout reference and the export are
  P11-5's; this step only makes the money available for them to reserve.
- **Reconciliation.** F27's period totals and variance are P11-7's, and they read the settled figures
  this step produces rather than changing them.
- **Refunds and reversals.** F25 and the `reversed` state are P11-6's; this step never writes them.
- **A provider.** No live Paystack settlement, payout or refund exists, so every promotion here is a
  state change on rows the local suites write, and the window is our contract rather than the
  provider's clock (D5, Q1).
- **A browser.** No surface changes, so nothing is opened: the figures move and the pages P11-3 built
  read them.
- **The finance gate.** SN-QG-001 §3.3 still needs the replay/tamper evidence P11-8 collects and the
  Finance Controller's signature.
