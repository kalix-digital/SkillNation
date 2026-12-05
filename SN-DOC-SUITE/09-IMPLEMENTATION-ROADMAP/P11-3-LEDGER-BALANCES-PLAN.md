# Ledger Balances, Statements and Immutability — P11-3 Implementation Plan

| Field | Value |
|---|---|
| Document ID | SN-LED-001 |
| Title | P11-3 Append-only Ledger, Balance Derivation and Statements — Implementation Plan |
| Version | 1.0 |
| Status | **Delivered — all five slices, 5 December 2026.** `20261205120000_ledger_balances.sql` with its twelfth suite, `modules/ledger` with SN-API-060/052, and `/instructor/earnings` with the overview tile and the sidebar entry, each its own commit and verified locally (§10); nothing is applied to the hosted database. The three Product Owner questions are answered the same day, each the plan's recommendation (§8) |
| Owner | Technical Lead |
| Classification | Internal — Confidential |
| Date | 5 December 2026 |
| Authority | [SN-FS-PAY-001](../05-FUNCTIONAL-SPECIFICATIONS/PAYMENT-SYSTEM.md) §5 F20–F24 and F28, §7 SN-BR-601/606/607/611/612/614, §9.1; [SN-DBD-001](../03-SOFTWARE-ENGINEERING/DATABASE-DESIGN.md) §8.2/§8.3/§8.5 and §12's role matrix; SN-API-052 and SN-API-060; [SN-UIS-001](../04-UI-UX-DESIGN/UI-SPECIFICATION.md) §7 (`/instructor/earnings`); SN-QG-001 §3.3 |
| Related | [SN-ORD-002](P11-2-WEBHOOK-FULFILMENT-PLAN.md) (`DONE` — the ledger core this reads), SN-ORD-001 (`DONE` — the orders the entries name), SN-IAD-001 (`DONE` — the dashboard whose earnings tile waits for this) |
| Predecessor | [SN-ORD-002](P11-2-WEBHOOK-FULFILMENT-PLAN.md) (P11-2, `DONE`) |

---

## 1. Purpose and entry condition

P11-3 must make the money readable and uneditable. The ledger core exists and is live on the hosted
database, but nothing derives a balance from it (SN-FS-PAY-F23), nothing lists an instructor's
per-transaction earnings (F24), and an earning's split is still a column the owner connection can
rewrite. The step's done-when is that **ledger entries are immutable and the commission is exact at
every boundary** — the second half was proven by slice C of P11-2, and this step proves the first half
and turns the core into the figures the instructor pages need.

**Entry condition, recorded as unmet rather than restated.** The roadmap's R3 entry reads "R2 stable;
provider onboarding complete". R2's acceptance sheet is a complete run but does not claim R2 *stable*, and
Paystack onboarding is unfinished — the same pair P11-1 and P11-2 opened under, at the Product Owner's
instruction. This step opens the same way: **at the Product Owner's instruction on 5 December 2026, with
its plan only**, and it needs no provider call, so neither half of the condition blocks it.

**Q1 is answered and this step is the consequence of that answer.** The ledger core went to the hosted
database first (P11-2 slice C, applied 5 December 2026, ledger 45 = 45, read back), so P11-3 derives
from a schema that is already live rather than moving the roadmap's done-when.

---

## 2. Authority map

| Authority | What it requires here | Where it lands |
|---|---|---|
| SN-FS-PAY-F23 / §3 "Balances are derived" | Available balance = credits − debits − reserved withdrawals; no mutable balance column is authoritative | §4.1, §4.2, slice B |
| SN-FS-PAY-F24 | Per-transaction statement: date, course, gross, commission, net, state | §4.3, slice B/C/D |
| SN-FS-PAY-F28 / SN-BR-612 | Immutability enforced: grants prevent update/delete and a trigger raises on an attempt; ledger and audit entries are never edited | §4.4, slice B |
| SN-BR-601 | No learner wallet; balances exist only once the provider has settled, so a pending earning is not spendable | §4.2, slice B |
| SN-BR-606 / F21 | The instructor share is gross minus commission and the two always sum to the gross | already enforced by `earnings_split_sums` (P11-2 slice C); the statement reports it, never recomputes it |
| SN-BR-607 | Earnings cannot be withdrawn before settlement | §4.2 — the split between available and pending is this rule |
| SN-BR-611 | A refund after a withdrawal may produce a negative balance | §4.1 — no clamp, no check on the derived sum |
| SN-BR-614 | Provider fees come off the gross before the instructor split | P11-2 slice C; recorded here as untouched |
| SN-DBD-001 §8.2 | `ledger.entries` append-only, `REVOKE UPDATE, DELETE`, trigger raises | exists; this step adds the agreement checks beside it |
| SN-DBD-001 §8.3 | `ledger.earnings` with `gross = commission + net` and its state column | exists; §4.4 freezes its money columns |
| SN-DBD-001 §8.5 | The `account_balances` derivation and the reservation rule | §4.1 — as a guarded function, not the spec's bare view (§6 D1) |
| SN-DBD-001 §12 | Finance Controller reads the whole ledger; an instructor reads only their own account | §4.5, §7 |
| SN-API-052 / SN-API-060 | `GET /api/v1/instructor/earnings` (commission shown) and `GET /api/v1/instructor/balance` (available and pending) | slice C |
| SN-UIS-001 §7 | `/instructor/earnings`: available/pending balance, transaction table with gross/commission/net, settlement date | slice D |
| SN-QG-001 §3.3 | The finance gate this step contributes to but does not close | §9 |

---

## 3. What already exists (read from the repository on 5 December 2026)

| Present | Detail | Where |
|---|---|---|
| `ledger` schema | `account_kind` (platform_revenue, instructor_payable, learner_receivable, adjustments), `entry_type`, `entry_direction`, `earning_state` | `supabase/migrations/20261204180000_ledger_core.sql` |
| `ledger.accounts` | `kind`, nullable `owner_account_id`, `currency`, the owner/kind check and two partial unique indexes | same migration |
| `ledger.entries` | `account_id`, `entry_type`, `direction`, `amount_minor > 0`, `currency`, `order_id`, `earning_id`, `withdrawal_id`, `reverses_entry_id`, monotonic `sequence`, `description`, `created_at` | same migration |
| `ledger.earnings` | `instructor_profile_id`, `order_id`, `gross_minor`/`commission_minor`/`net_minor`, `commission_rate_bps`, `currency`, `state` (`pending` by default), `available_at`, unique `(order_id, instructor_profile_id)`, `gross = commission + net` | same migration |
| Append-only trigger | `trg_ledger_entries_append_only` → `ledger.reject_mutation()` raising `42501 ledger_is_append_only` on every update and delete | same migration |
| Forced RLS, no policy | All three tables forced-RLS with **no policy at all** and `authenticated`/`anon` revoked from each | same migration |
| `ledger.account(kind, owner, currency)` | Creates an account on first use, `on conflict` per partial index | same migration |
| The one writer | `payments.fulfil_order` creates the pending earning and the two credit entries (commission to platform revenue, net to instructor payable) inside the fulfilment transaction | `20261204190000_admin_order_timeline.sql` |
| `ledger.order_entries(reference)` | The admin timeline's set beside one order, `SECURITY DEFINER` behind the four staff roles, with `USAGE` on `ledger` for the call alone | same migration |
| No balance, no statement, no route | Before slice B: no `account_balances` view or function, no earned-per-transaction read, no `modules/ledger`, no `app/api/v1/instructor/{balance,earnings}`. Slice B added the three functions and their suite; the module, the two routes and the surface stay slices C–D | repository |
| The surface is specified, not built | `/instructor/earnings` (SN-UIS-001 §7) and the sidebar's Earnings entry (R3) do not exist; P10-2's D2 deliberately rendered no earnings tile and said revenue is R3's | `SN-DOC-SUITE/09-IMPLEMENTATION-ROADMAP/P10-2-INSTRUCTOR-DASHBOARD-PLAN.md` §5 |
| Hosted database | Ledger **45 = 45**, `ledger` and `payments` schemas present, the append-only trigger in place, `feature_payments` `false`, `orders.orders` empty | read back 5 December 2026 |
| Local harness | 46 migrations and twelve SQL suites, `ledger_balances.sql` last | `supabase/tests/verify_local.py` |

---

## 4. Design

### 4.1 Three derived numbers, never a stored balance

`ledger.instructor_balance()` returns four integers and a currency for the caller's own
`instructor_payable` account — one row per payable account the caller owns, because a balance is only
meaningful in one currency, and no row at all when the caller has none (`created_at` order is the only
stable tie-break if there were ever two, and two currencies are never summed, D12):

| Figure | Definition |
|---|---|
| `posted_minor` | `sum(credit) − sum(debit)` over every `ledger.entries` row of that account |
| `pending_minor` | the `net_minor` of that account's owner earnings still in `pending` — posted, but not yet settled (SN-BR-601/607) |
| `reserved_minor` | zero until P11-5's withdrawals table exists (§8 Q1) |
| `available_minor` | `posted_minor − pending_minor − reserved_minor` |

No column holds any of them and no view is created. The sum is computed in SQL from the append-only
rows, so it cannot drift from them, and a negative `posted_minor` is returned as it is (SN-BR-611).

### 4.2 Why available is not the account balance

Fulfilment credits the instructor payable account **and** creates a `pending` earning in the same
transaction. So the posted balance is the sale's net before the platform has settled, and spending it
would be a loan against an unsettled transaction (SN-BR-601). `available` therefore subtracts the pending
earnings, and P11-4's settlement job is what moves an earning `pending → available` and stamps
`available_at` — which is the "settlement date" column the statement shows, blank while pending. P11-5's
reservation plugs into the third term without changing this formula.

### 4.3 The statement is the transactions, in sequence order

`ledger.instructor_earnings(p_limit, p_before_sequence)` returns one row per earning: the sale's date
(`ledger.entries.created_at` of that earning's credit), the course title through `orders.orders` →
`catalogue.courses`, `gross_minor`, `commission_minor`, `net_minor`, `commission_rate_bps`,
`state` and `available_at`. It is ordered by `sequence` descending and paginated by `sequence` rather
than by `created_at`, because two entries written in one transaction share an instant and a page boundary
would drop or repeat a row. There is no statement table and no month key: an export (SN-FS-PAY-F36) is
P11-5's.

### 4.4 Immutability is what this step adds

`ledger.entries` is already sealed. Two surfaces are not:

- **`ledger.earnings` money.** An owner-connection update can rewrite `gross_minor`, `commission_minor`,
  `net_minor`, `commission_rate_bps`, `currency`, `order_id` or `instructor_profile_id` — the split a
  learner was charged. A trigger freezes those columns and allows only `state` and `available_at`, which
  is the settlement promotion P11-4 needs. The constraint check `gross = commission + net` alone does
  not stop a consistent rewrite.
- **`ledger.accounts` identity.** `kind`, `owner_account_id` and `currency` can be changed on the owner
  connection, which would re-home every past entry under a different meaning. A trigger freezes those
  three columns.

Two agreement checks come with them, because a statement's arithmetic must fail loudly rather than
silently mix currencies: an entry's `currency` must equal its account's (`ledger_currency_mismatch`) and
an earning's `currency` must equal the order's (`ledger_currency_mismatch`).

Nothing here writes a row; these are guards, and a migration is the only path that replaces one.

### 4.5 Reads are guarded functions, not policies

The three tables are forced-RLS and closed, so a policy would either hand the whole ledger to every
browser role or leave a definer read returning nothing (the same reason as P11-2's D14). The reads are
`SECURITY DEFINER` functions with `set search_path = public, pg_temp`:

| Read | Grants | Guard |
|---|---|---|
| `ledger.instructor_balance()` | `authenticated` | the caller's own account, resolved from `auth.uid()`; no argument, so no id can be supplied, and one row per payable account rather than a total across currencies (D12) |
| `ledger.instructor_earnings(int, bigint)` | `authenticated` | the caller's own `instructor_payable` account, from `auth.uid()` |
| `ledger.finance_balances(char(3))` | `authenticated`, guarded | `identity.is_staff(['finance', 'super_admin'])` — the §12 matrix's Finance Controller row, which P11-7 reads |
| `ledger.order_entries(text)` | exists | unchanged |

`anon` keeps no grant on any of them, and the tables keep none either, so `select count(*) from
ledger.entries` stays `42501` for every browser role.

### 4.6 Module and routes

`modules/ledger` takes the house shape: domain declarations (`InstructorBalance`, `EarningLine`), a
`LedgerRepository` port, a Postgres adapter over the guarded functions, and two use cases —
`getMyBalance`, `listMyEarnings(cursor, limit)`. Two routes sit on it: `GET /api/v1/instructor/balance`
(SN-API-060) and `GET /api/v1/instructor/earnings?cursor=&limit=` (SN-API-052), both answering `401`
without a session, `403` for an account with no instructor profile, and `422` for a limit outside 1–100
or a cursor that is not an integer.

### 4.7 The surface

`/instructor/earnings` reads the same two use cases: two tiles (**Available**, **Pending**), the
transaction table (date, course, gross, commission, net, settlement date, state) with its pager, and an
empty state that says no sale has settled yet rather than showing ₦0 as though it had. The `/instructor`
overview gains the earnings tile P10-2's D2 deliberately withheld, from the same balance use case, and
the sidebar gains **Earnings** (SN-UIS-001 §7).

---

## 5. Slices

| Slice | What lands | Verified by |
|---|---|---|
| **A** (this document) | The plan, the roadmap row and the resume state | Nothing — documentation only |
| B | `20261205120000_ledger_balances.sql`: the `earnings` money and `accounts` identity guards, both currency agreement checks, `ledger.instructor_balance()`, `ledger.instructor_earnings(int, bigint)` and `ledger.finance_balances(char(3))` with their grants; `supabase/tests/ledger_balances.sql` wired into `verify_local.py` as the twelfth suite | `SN_PGDATA=… python supabase/tests/verify_local.py` exit 0 over 46 migrations and twelve suites; no TypeScript changes, so nothing else is re-run for this slice. **Delivered 5 December 2026:** that command was run and exited 0 with every suite `ok`, the new one last; the hosted database is untouched (slice B is not applied there), so no balance read exists on the deployment yet |
| C | `modules/ledger` (domain, port, Postgres adapter, `getMyBalance`/`listMyEarnings`), `GET /api/v1/instructor/balance` (SN-API-060) and `GET /api/v1/instructor/earnings` (SN-API-052) with their refusals | `npx tsc --noEmit`, `npm run lint`, `npx vitest run` — **delivered 5 December 2026:** tsc 0, lint 0 (0 errors, the seven existing warnings), vitest **577/577** in 38 files with coverage above every threshold (96.36 lines / 91.11 branches). No surface, no SQL change and nothing hosted |
| D | `/instructor/earnings` (SN-UIS-001 §7), the overview's earnings tile that P10-2's D2 deferred, and the sidebar's **Earnings** entry | `npm run build` with the route in the table, `npm run lint`, `npx vitest run` — **delivered 5 December 2026:** build 0 with `/instructor/earnings` in the route table, lint 0 (0 errors, the seven existing warnings), vitest **577/577** in 38 files. The page was not opened in a browser, so the tiles, the table and the pager are the markup contract rather than something observed |
| E | The closure: this plan to v1.0 `Delivered`, the roadmap row `DONE`, the resume state and an `EXECUTION-LOG` entry | Nothing — documentation only. **Delivered 5 December 2026** |

Each slice is its own commit. No slice is applied to the hosted database without the Product Owner's
instruction; the ledger core is already there, so a later application is a migration and a read-back.

---

## 6. Decisions

| Ref | Decision | Reason |
|---|---|---|
| D1 | The balance is a guarded function, not the `account_balances` view of SN-DBD-001 §8.5 | The tables are forced-RLS and closed; a view would run as its owner and hand every account's balance to any role that could select it. Recorded as a deviation from the spec's view, with the derivation kept identical |
| D2 | Three derived figures and one arithmetic (§4.1), computed from `ledger.entries` and `ledger.earnings` | SN-FS-PAY-F23 and §3's "no mutable balance column"; a stored balance is what the spec forbids |
| D3 | `available = posted − pending − reserved`, and the reservation term is zero until P11-5 | Fulfilment credits the account and leaves the earning `pending`, so the posted balance is unsettled money (SN-BR-601/607); no withdrawal can exist before P11-5's table does, so zero is the arithmetic rather than a stand-in |
| D4 | No clamp and no check on the derived sum | SN-BR-611 allows a refund to produce a negative balance, and clamping would make a refund look settled |
| D5 | The statement is derived from the earning, joined to the order and course, ordered by `sequence` | SN-FS-PAY-F24 names the columns; one instant can hold two entries, so `sequence` is the only stable page order |
| D6 | An earning's money columns are frozen; `state` and `available_at` stay writable | SN-FS-PAY-F28/SN-BR-612 forbid editing a ledger row; the settlement promotion is P11-4's and needs those two columns |
| D7 | An account's `kind`, owner and currency are frozen | A re-homed account changes what every past entry means, which no statement could then explain |
| D8 | A revoked instructor still reads their own balance and statement | SN-BR-607/611 keep unpaid money; the account, not the profile's status, owns it. P10-2's approved-only rule is the dashboard's, and money does not disappear on revocation. Recorded as Q2 |
| D9 | The balance read needs no argument: `auth.uid()` resolves the account | API-060's "Instructor" scope; an id parameter would turn a definer read into an oracle for every other instructor's balance |
| D10 | `ledger.finance_balances` is finance-only and reads every account | SN-DBD-001 §12's Finance Controller row; P11-7 reconciles it, this step only makes the total readable |
| D11 | The earnings tile returns to `/instructor` in slice D | P10-2's D2 withheld it because the figure did not exist; a zero tile was the wrong answer then, and the figure exists now |
| D12 | `instructor_balance()` returns one row per payable account, and no row when the caller has none | A balance is per currency; summing two would be wrong and returning a currency the caller does not hold would invent one. Slice C maps the empty set to the page's empty state and to `403` for an account with no instructor profile |
| D13 | The guards name their refusals: `42501 ledger_earning_is_immutable`, `42501 ledger_account_is_immutable`, and `23514 ledger_currency_mismatch` with the two currencies in the DETAIL | F28/SN-BR-612 name no code, so the frozen-column guards take the append-only trigger's `42501`; an agreement is a check, so it takes `23514`. The tests assert those codes |
| D14 | `instructor_earnings` refuses a limit outside 1–100 with `22023 invalid_limit` instead of clamping it | SN-API-052's route answers `422` for the same range; a silent clamp would make a bad page look like a shorter statement |
| D15 | `finance_balances` takes an optional currency and reads every currency when it is omitted | SN-DBD-001 §12 asks for the whole ledger, and P11-7 reconciles period totals rather than one currency; passing a currency narrows it without a second function |
| D16 | `403` for an account with no instructor profile is decided from the actor's own `instructorStatus`, not by a second database read | The status already arrives with the session, so the route refuses before the balance is asked, and a revoked instructor still reads because any status at all admits it (§6 D8) |
| D17 | The statement's cursor is the entry's `sequence` as a decimal string, and `nextCursor` is the last row of a full page | The page key is the only order a shared instant leaves (§4.3); a short page has nothing behind it, so its cursor is null rather than a value that would read an empty page |
| D18 | The pager moves forward with `nextCursor` and returns to the first page; it has no "previous" link | A cursor can only be a sequence the caller has already seen, and this step stores no page history, so a "previous" would have to guess a cursor from an offset the read does not use. Slice D pairs **Next page** with **Back to the first page** instead |
| D19 | The overview's earnings tile is a link to `/instructor/earnings`, and it shows the available figure with the pending one beside it | P10-2's D2 withheld the tile because no figure existed; a second query would duplicate P11-3's derivation, so the tile reads the balance use case the page owns and the figure's detail stays on the page |

---

## 7. Security cases (for slice B/C's suites)

| Ref | Case |
|---|---|
| S1 | An instructor reads only their own balance; another instructor's account is never reachable, because no function takes an account id |
| S2 | `anon` holds no grant on any read and no privilege on any table: `42501` |
| S3 | `authenticated` cannot select from any of the three tables directly, and `ledger.entries` still refuses update and delete |
| S4 | A rewrite of an earning's `net_minor`, `gross_minor`, `commission_minor`, `commission_rate_bps`, `currency`, `order_id` or `instructor_profile_id` raises and changes nothing |
| S5 | An earning's `state` and `available_at` can be promoted, so the guard does not block P11-4 |
| S6 | An account's `kind`, `owner_account_id` or `currency` cannot change; its other columns are unaffected |
| S7 | An entry whose currency differs from its account's is refused, and so is an earning whose currency differs from its order's |
| S8 | The posted balance equals the sum of that account's entries at every boundary: one sale, two sales, a refund and an odd commission that rounds |
| S9 | Commission plus net equals gross on every statement row, and the rate reported is the one stored on the sale |
| S10 | The statement shows only the caller's earnings, oldest page last, and a page boundary never repeats or drops a row written in the same instant |
| S11 | An account with no earnings answers an empty statement and a zero balance rather than an error, and no account is created by reading |
| S12 | `ledger.finance_balances` refuses a learner and an instructor and admits `finance`/`super_admin` |

---

## 8. Questions for the Product Owner — all three answered, 5 December 2026

| Ref | Question | Plan's recommendation | Answer |
|---|---|---|---|
| Q1 | Does P11-3 carry the withdrawal reservation (as P11-2's D1 carried the ledger core), or does the third term of F23 wait for P11-5? | Wait for P11-5 and keep the term at zero: no withdrawal can exist before its table does, so nothing is overstated, and F30–F37 (states, approval, payout reference) stay P11-5's | **Answered — the plan's recommendation: the reservation waits for P11-5 and the third term of F23 stays zero.** It confirms D3; nothing in slices B–D needed to change, because the shipped reads already derive `available` as posted − pending − 0 |
| Q2 | Is a revoked instructor's balance and statement readable, or does revocation close the money? | Readable (§6 D8): unpaid earnings are still owed and SN-BR-611 offsets them against future sales | **Answered — the plan's recommendation: readable, because the unpaid money is still owed.** It confirms D8, which is what slice C and D ship (any instructor profile admits the API's reads; the page keeps the approved-only gate the other instructor pages use) |
| Q3 | Is a negative balance shown as a negative figure, or clamped at zero with the deficit carried separately? | Shown negative (§6 D4): clamping hides a refund that has not been earned back | **Answered — the plan's recommendation: shown negative, with no clamp and no separate deficit figure.** It confirms D4, which the migration already implements and `supabase/tests/ledger_balances.sql` proves with the refund's debit |

No question remains open for this step, and no code, schema, migration or test changes because of these answers: each one confirms the decision the delivered slices already implement. The answers are not P11-2's Q1 (D16, the ledger core first) despite sharing the label — that question was answered on the same day and is recorded in SN-ORD-002 §6/§8.

---

## 9. What this step does not settle

- **Withdrawals.** F30–F37, the reservation, approval, payout recording and export are P11-5's; this
  step only leaves the third term of F23 in place.
- **Settlement.** F22/F26's promotion of `pending → available`, the hourly job and its holding period
  are P11-4's; this step reports `state` and `available_at`, and does not write them.
- **Reconciliation.** F27's period totals, the finance pages and the variance report are P11-7's, and
  they read `ledger.finance_balances` rather than changing it.
- **Refunds and reversals.** F25's reversal entries are P11-6's; the derivation here already handles a
  debit that a reversal would write.
- **A provider.** No live Paystack charge, settlement or payout exists, so every figure is derived from
  rows the local suites write, not from money that moved.
- **A browser.** No surface is opened in this shell, so the tiles, the table and the pager are the markup
  contract until someone opens them.

---

## 10. Delivery record

| Slice | Commit | What landed and how it was verified |
|---|---|---|
| A | `af6a3b6` | This plan (v0.1) and the roadmap row. Documentation only |
| B | `41bb04f` | `20261205120000_ledger_balances.sql`: the two frozen-column guards, the entry/earning currency agreements and the three reads with their grants; `supabase/tests/ledger_balances.sql` as the twelfth suite. `verify_local.py` exit 0 over 46 migrations and twelve suites |
| C | `9b14b8f` | `modules/ledger` and the two routes (SN-API-060/052) with their `401`/`403`/`422`; tsc 0, lint 0, vitest 577/577 in 38 files |
| D | `08940d5` | `/instructor/earnings`, the overview's earnings tile and the sidebar entry; build 0 with the route in the table, lint 0, vitest 577/577 |
| E | this commit | This closure: the plan at v1.0, the roadmap row `DONE`, the resume state and an `EXECUTION-LOG` entry. No check was needed or run |

**What the step proves:** a balance and a statement derived from the append-only core, one row per payable account, paged by the entry's `sequence` so two credits written in one instant never drop or repeat a row; the split and the account's identity frozen with a migration as the only way past them; an entry's currency tied to its account's and an earning's to its order's; no browser role granted a table; and the finance total behind the finance roles. **What it does not prove:** any hosted figure, withdrawals (P11-5), the settlement promotion (P11-4), reconciliation (P11-7), refunds (P11-6), or any surface observed in a browser. Q1–Q3 were answered on 5 December 2026, each confirming the plan's recommendation (§8), so D3, D4 and D8 now rest on the Product Owner's decision rather than on this plan's reading alone.
