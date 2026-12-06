# Withdrawals with Reservation and Approval — P11-5 Implementation Plan

| Field | Value |
|---|---|
| Document ID | SN-WDR-001 |
| Title | P11-5 Withdrawals with Reservation and Approval — Implementation Plan |
| Version | 1.0 |
| Status | **Delivered — all seven slices, 6 December 2026.** Slice G closed the step: this plan is v1.0, the roadmap's P11-5 row reads `DONE`, the resume state carries the position and `EXECUTION-LOG` records the build. Its last gap was closed first — `20261206090004_withdrawal_policy.sql` was applied to the hosted database and read back (ledger **51 → 52**, latest `20261206090004`; `SECURITY DEFINER` with `search_path` pinned and `stable`, execute for `authenticated` and for neither `anon` nor `public`, the policy answering 500000 while `anon` is refused `42501` in a rolled-back probe, zero withdrawals and zero entries) — so the schema the surfaces read is now on the deployment's database as well as in the repository. **What the step built, in order:** Slice E adds `modules/withdrawals` (domain, ports, a Postgres adapter, eight use cases), the six routes SN-API-061/062/063/064/107/108 and the encrypted bank-account path, plus `20261206090003_withdrawal_reads.sql` — the guarded read the closed table needs — with the seventeenth suite; `verify_local.py` **exit 0 over 51 migrations and seventeen suites**, `tsc` 0, lint 0 (the seven existing warnings) and `vitest` **631/631 in 40 files**. **All four of its migrations are on the hosted database** (applied 6 December 2026 at the Product Owner's instruction: ledger **47 → 51**, latest `20261206090003`, read back). **Slice F adds the two surfaces** — `/instructor/withdrawals` (available and reserved figures, the request form with the minimum and a verified-account selector, a bank-account add form and the history with its cursor) and `/admin/withdrawals` (the finance queue with approve/reject, the payout reference and method, and the failure reason), the instructor sidebar's **Withdrawals** entry and the admin nav's, three console server actions over the same use cases, and `20261206090004_withdrawal_policy.sql` — the guarded read the form needs to state the minimum (D21). `tsc` 0, lint 0 (the seven existing warnings), `vitest` **633/633 in 40 files**, `verify_local.py` **exit 0 over 52 migrations and seventeen suites**, and `npm run build` 0 with both pages and both route groups in the manifest. Slice G closed the step. **Earlier:** Slice B (`20261206090000_withdrawal_requests.sql`) adds the states, the table and the guarded request with the fourteenth suite; slice C (`20261206090001_withdrawal_decisions.sql`) adds the decision, payout and failure functions with the fifteenth; slice D (`20261206090002_withdrawal_reservation.sql`) puts the `reserved` term into `ledger.instructor_balance()` and adds `ledger.finance_withdrawals()` with the sixteenth — `verify_local.py` **exit 0 over 50 migrations and sixteen suites**. Slices E–G follow, each its own commit. The four Product Owner questions are answered the same day, each the plan's recommendation (§8) |
| Owner | Technical Lead |
| Classification | Internal — Confidential |
| Date | 6 December 2026 |
| Authority | [SN-FS-PAY-001](../05-FUNCTIONAL-SPECIFICATIONS/PAYMENT-SYSTEM.md) §6 F30–F37, §7 SN-BR-602/607/608/609/611, §11 (`min_withdrawal_minor` 500,000, D3), §12, §14; [SN-DBD-001](../03-SOFTWARE-ENGINEERING/DATABASE-DESIGN.md) §8.4/§8.5, §12; [SN-API-001](../03-SOFTWARE-ENGINEERING/API-SPECIFICATION.md) §3.6 (SN-API-061…064), §3.9 (SN-API-107/108), §4.7; [SN-UIS-001](../04-UI-UX-DESIGN/UI-SPECIFICATION.md) §7 (`/instructor/withdrawals`), §8 (`/admin/withdrawals`); SN-QG-001 §3.3 |
| Related | [SN-SET-001](P11-4-SETTLEMENT-PLAN.md) (`DONE` — the money this spends), [SN-LED-001](P11-3-LEDGER-BALANCES-PLAN.md) (`DONE` — the `reserved` term this fills), [SN-ORD-002](P11-2-WEBHOOK-FULFILMENT-PLAN.md) (`DONE` — the ledger core this debits) |
| Predecessor | [SN-SET-001](P11-4-SETTLEMENT-PLAN.md) (P11-4, `DONE`) |

---

## 1. Purpose and entry condition

P11-5 turns an available balance into money paid out, without letting it be spent twice. P11-3 derives
`available = posted − pending − reserved` and P11-4 makes money `available`; today `reserved` is hard-coded
to `0` in `ledger.instructor_balance()` (its comment says "Zero until P11-5's withdrawals exist (Q1)"), and
no withdrawal row, route, function or surface exists. The step's done-when is that **no double spend is
possible and finance approval is recorded**: a request reserves its amount the instant it is made, every decision
records who made it and why, and a payout writes the debit that ends the reservation.

**Entry condition, recorded as unmet rather than restated.** The roadmap's R3 entry reads "R2 stable; provider
onboarding complete". R2's acceptance sheet is a complete run but does not claim R2 *stable*, and Paystack
onboarding is unfinished — the same pair P11-1…P11-4 opened under. Unlike P11-4, this step does need the
provider for the last leg: a real payout is a Paystack transfer. That leg is designed behind a recorded
decision (D10) so the state model does not depend on it.

---

## 2. Authority map

| Authority | What it requires here | Where it lands |
|---|---|---|
| SN-FS-PAY-F30 | Amount ≥ minimum and ≤ available; bank account required and verified | §4.2, slice B |
| SN-FS-PAY-F31 | A request reserves the funds, preventing double spending | §4.1, slice B |
| SN-FS-PAY-F32 | Finance sees instructor, amount, verified bank details, balance, history | §4.4, slice F |
| SN-FS-PAY-F33 | Approve or reject; reason mandatory on rejection; actor and instant recorded | §4.3, slice C |
| SN-FS-PAY-F34 | Record the payout's provider reference, method and instant; state `paid` | §4.3, slice C |
| SN-FS-PAY-F35 | A failed payout releases the reservation and notifies with the reason | §4.3, slice C |
| SN-FS-PAY-F37 | Bank account name match; a change of details forces re-verification | §4.5, slice E (gap recorded) |
| SN-FS-PAY-F23 | `available = credits − debits − reserved withdrawals` | §4.1, slice D |
| SN-BR-602 | Amounts are computed server-side; a client-supplied amount is rejected | §4.2, S2 |
| SN-BR-607 | Nothing is withdrawn before settlement | §4.2 — only `available` (never `pending`) is reservable |
| SN-BR-608 | A verified bank account matching the instructor's legal name | §4.5 — the second half is a recorded gap |
| SN-BR-609 | Every withdrawal requires finance approval before payout | §4.3 |
| SN-BR-611 | A refund after withdrawal may make the balance negative | §4.6 — shown as it is, never clamped |
| SN-FS-PAY-001 §11 | `min_withdrawal_minor` is 500,000 (D3) | §4.2 — read from `admin.settings`, never hard-coded |
| SN-FS-PAY-001 §14 | Every financial state change records actor, instant, correlation and before/after | §4.3 |
| SN-DBD-001 §8.4 | `ledger.withdrawals` with its five states and decision columns | slice B |
| SN-DBD-001 §8.5 | The balance view excludes `requested`/`approved` amounts | §4.1, slice D |
| SN-DBD-001 §12 | Withdrawals: an instructor selects/inserts their own; finance selects and decides | §4.4 — forced RLS, so guarded functions are the only read |
| SN-API-061/062 | Request and history routes | §4.4, slice E |
| SN-API-063/064 | Saved bank accounts and adding one | §4.5, slice E |
| SN-API-107/108 | The finance queue and its decision | §4.4, slice E |
| SN-UIS-001 §7/§8 | `/instructor/withdrawals` and `/admin/withdrawals` | §4.4, slice F |
| SN-QG-001 §3.3 | The finance gate this step contributes to but does not close | §9 |

---

## 3. What already exists (read from the repository on 6 December 2026)

| Present | Detail | Where |
|---|---|---|
| `instructor.bank_accounts` | `bank_code`, `bank_name`, `account_number_enc`, `account_number_last4`, `account_name`, `verified_at` nullable, `is_default` (one default per instructor) | `20261116090003_instructor.sql` |
| Its policies | Owner read/insert/update/delete, plus `bank_accounts_finance_read` for `admin`/`finance`; forced RLS | `20261116090007_rls.sql` |
| `pgcrypto` | Installed in 0000, so `pgp_sym_encrypt` is available for `account_number_enc` | `20261116090000_extensions.sql` |
| The balance read | `ledger.instructor_balance()` returned `posted`, `pending`, `reserved` (`0::bigint` until slice D) and `available = posted − pending`; slice D now derives `reserved` from the withdrawal rows | `20261205120000_ledger_balances.sql`, `20261206090002_withdrawal_reservation.sql` |
| The ledger's `withdrawal_id` | `ledger.entries.withdrawal_id uuid`, nullable, with no table behind it yet | `20261204180000_ledger_core.sql` |
| The setting | `min_withdrawal_minor` = `500000` (D3), read through `orders.setting_int(key, default)` | `20261116090008_seed.sql`, `20261204120000_orders_orders.sql` |
| The role guard | `identity.is_staff(array[...])` over `moderator`, `course_manager`, `admin`, `finance`, `super_admin` | `20261116090001_foundation.sql` |
| The audit and notice stores | `admin.audit_log` (actor, action, target, before, after, correlation) and `notify.notifications` (in-app) | `20261116090006_admin.sql`, `20261116180000_notifications.sql` |
| The earnings | `state` = `pending`/`available`/`withdrawn`/`reversed`, `available_at`, money columns frozen | `20261204180000_ledger_core.sql`, `20261205120000_ledger_balances.sql` |
| No withdrawal anything | **Before slice B:** no `ledger.withdrawals` table, enum, function, route, module or page, and `ledger.entries.withdrawal_id` was never written | repository, read 6 December 2026 |
| Slice B's additions | `ledger.withdrawal_state`, `ledger.withdrawals` (§8.4), the `entries_withdrawal_fk` constraint, and `ledger.request_withdrawal(bigint, uuid, char)` — the table still has no policy and no browser read | `20261206090000_withdrawal_requests.sql` |
| Slice C's additions | `payout_method` and `failure_reason` on the row (D17), the unique `payout_reference` index, and `decide_withdrawal`, `record_payout` and `fail_payout` | `20261206090001_withdrawal_decisions.sql` |
| Slice D's additions | `ledger.instructor_balance()` subtracts `reserved` (same signature, D2), and `ledger.finance_withdrawals(state, limit)` is the finance queue (D18) | `20261206090002_withdrawal_reservation.sql` |
| Slice F's additions | `ledger.withdrawal_policy()` — the console's minimum, one guarded number (D21); `/instructor/withdrawals` and `/admin/withdrawals` with their nav entries and three server actions. No new table, no write | `20261206090004_withdrawal_policy.sql`, `app/(learner)/instructor/withdrawals/`, `app/admin/withdrawals/`, `components/{instructor,admin}/withdrawals.tsx` |
| Slice E's additions | `ledger.my_withdrawals(limit, before, id)` — the instructor's own rows, newest first, pageable, with the account's name and last four and never its number (SN-API-062 needs a read because the table is closed); `modules/withdrawals` with its adapter and eight use cases; the four route files (SN-API-061/062/063/064, 107/108); and `BANK_ACCOUNT_ENCRYPTION_KEY` as the server-only key D9 names | `20261206090003_withdrawal_reads.sql`, `modules/withdrawals/`, `app/api/v1/{instructor,admin}/…`, `.env.example` |
| No name to match | Neither `identity.accounts` nor `instructor.instructor_profiles` stores a legal name — only `bank_accounts.account_name` | `20261116090001_foundation.sql`, `20261116090003_instructor.sql` |
| Hosted database | **52 migrations, latest `20261206090004`**, read back after applying P11-5's five (`20261206090000`–`090004`) in their own transactions on 6 December 2026 — the four build migrations first, then slice F's policy read after its closure began | deployed project |

---

## 4. Design

### 4.1 The reservation, and why the arithmetic still sums

`available` must fall the instant a request is made, or a second request could reserve the same money. The
reservation is therefore **a row in `ledger.withdrawals`**, not a column on an earning and not a negative ledger
entry: a `requested` or `approved` withdrawal is money already claimed but not yet paid.

`ledger.instructor_balance()` keeps its signature and computes the third term P11-3 left at zero:

```
reserved_minor  = sum(w.amount_minor) where w.state in ('requested', 'approved')
available_minor = posted_minor - pending_minor - reserved_minor
```

`posted` and `pending` do not move when a request is made, so the figures a statement shows stay
explainable: the request is not a ledger entry, and no `available` earning changes state until the money is
actually paid (§4.3). `reserved` can never exceed `available` because the request function refuses anything above
it (§4.2), and `available` may be negative only after a refund (SN-BR-611), which is P11-6's write.

### 4.2 One guarded function requests, and the server owns the amount

`ledger.request_withdrawal(p_amount_minor bigint, p_bank_account_id uuid, p_currency char(3) default null)`
is `SECURITY DEFINER`, granted to `authenticated` and no other browser role — its actor is `auth.uid()`, which
is how every guarded write in this repository resolves the caller (D16) — and in one transaction:

- resolves the actor's approved instructor profile, then their `instructor_payable` account(s);
- reads `min_withdrawal_minor` from `admin.settings` (via `orders.setting_int`, D5) and refuses
  `422 amount_below_minimum` — carrying the minimum — below it;
- requires the bank account to belong to the caller and be verified (`verified_at is not null`), refusing
  `403 bank_account_unverified` otherwise (SN-BR-608's first half);
- computes `available` **inside the same transaction**, taking a row lock on the account so two concurrent
  requests cannot both pass, and refuses `409 insufficient_balance` with the exact shortfall (D8, SN-BR-602,
  S2/S3);
- writes the `requested` withdrawal row and one `withdrawal.requested` audit row, never a ledger entry.

The amount is a parameter but is never trusted on its own: the function re-derives the balance it must fit
inside, so a client-supplied amount can only be *too small to matter* or refused — never a way to overdraw.

### 4.3 Decide, pay, and fail

Three more guarded functions, each `SECURITY DEFINER` and owner-only, each one transaction:

- `ledger.decide_withdrawal(p_id uuid, p_approve boolean, p_reason text)`: finance only
  (`admin`, `finance`, `super_admin`), refusing a self-decision the way P10-1 refuses a self-review; a rejection
  requires a reason (`422 reason_required`) and is refused without one; the row moves `requested → approved` or
  `requested → rejected` with `decided_by`, `decided_at` and `decision_reason`, one audit row and one in-app
  notice. A second decision on a decided row is refused rather than overwriting (`409 already_decided`).
- `ledger.record_payout(p_id uuid, p_reference text, p_method text)`: approved only, refusing
  `403 approval_required` on a `requested` row (SN-BR-609, S7); writes `paid`, the reference, method and
  instant, **one debit entry** on the instructor's payable account with `withdrawal_id` set, and marks
  `available` earnings `withdrawn` oldest-first until the amount is covered (D11, S8) — all inside the same
  transaction, so a replay is a no-op (S10) and the arithmetic still sums exactly.
- `ledger.fail_payout(p_id uuid, p_reason text)`: approved only; moves the row to `failed`, writes no ledger
  entry, releases the reservation (so `available` returns to its earlier figure) and notifies the instructor with
  the reason (F35, S9).

The payout is **recorded, not initiated** (D10): Paystack's transfers API needs merchant onboarding that is not
complete, so a finance officer records the reference and method the console shows, exactly as P11-2 records the
provider's answer instead of trusting it.

### 4.4 The surfaces and the routes

- `POST /api/v1/instructor/withdrawals` (SN-API-061): `401` without a session, `403` for an account with no
  approved instructor profile, `422 amount_below_minimum`/**`422 invalid_amount`**, `409 insufficient_balance`,
  `403 bank_account_unverified`, `201` with the withdrawal (amount, status, `requestedAt`,
  `estimatedSettlementAt`).
- `GET /api/v1/instructor/withdrawals` (SN-API-062): the caller's own rows, newest first, with a `limit`
  bounded 1–100 and a `nextCursor`.
- `GET /api/v1/admin/withdrawals` (SN-API-107): finance only (`403` otherwise), filters by state, rows
  carrying instructor, amount, bank state (name and last four — never the number), the current balance and the
  instructor's recent history.
- `POST /api/v1/admin/withdrawals/{id}/decision` (SN-API-108): approve or reject with the reason rule; the
  payout and failure recordings live on the same console as server actions beside that route.
- `/instructor/withdrawals` (SN-UIS-001 §7): available balance, the request form (amount with the minimum
  stated, bank account selector), and the history with each state.
- `/admin/withdrawals` (SN-UIS-001 §8): the queue with each instructor's bank verification state and balance,
  approve/reject with reason, a payout reference entry, and a failure entry with its reason.

### 4.5 Bank accounts: what exists, what does not, and the gap

`instructor.bank_accounts` exists with its policies, but **nothing wrote it** until slice E — no module, route or
encryption helper. `account_number_enc` is `not null`, so writing an account needs an encryption decision rather than a
plaintext insert (D9: `pgp_sym_encrypt` with a server-only key, the first use of that key in the repository;
`503 bank_encryption_unavailable` when it is unset, never a plaintext write). Adding an account stores it
**unverified**, and finance verifies it in the queue. Slice E is that writer: `POST /api/v1/instructor/bank-accounts`
inserts through the owner-insert policy with `pgp_sym_encrypt(account_number, BANK_ACCOUNT_ENCRYPTION_KEY)` and only
the last four in clear, and answers `503 bank_encryption_unavailable` without writing when the key is unset; the first
account saved becomes the default so the request form has one selected (D20).

**Gap recorded, not closed:** SN-BR-608 also asks the account's *name* to match the instructor's *legal name*,
and no column in `identity.accounts`, `instructor.instructor_profiles` or `instructor.applications.payload`
holds a legal name we could compare. The comparison is therefore a finance officer's judgement in the console,
recorded as (D7) and asked as (Q1). **Answered (Q1, 6 December 2026):** the Product Owner accepted the officer's
check, so this step adds no name column; a verified legal name on the profile is the upgrade that would make
SN-BR-608's second half an automated comparison rather than a judgement.

### 4.6 No new money, and no email

This step never writes a refund, a reversal or a commission change (P11-6 owns them), never moves `posted` on
a request, never edits an earning's money columns (P11-3's guard still raises), never reconciles a period
(P11-7) and never touches a provider key. A negative `available` after a refund is shown as it is
(SN-BR-611), never clamped to zero. Notices are in-app only (Q2 answered the same way P11-2's D15 and P11-4's
Q2 answered it), so no email template or copy is written here.

### 4.7 What is never done here

No payout initiated through a provider API, no transfer reversal, no refund, no reconciliation snapshot, no
change to `orders`, no `paid_at` rewrite, no browser role granted the functions or the tables, and no
migration applied to the hosted database without the Product Owner's instruction.

---

## 5. Slices

| Slice | What lands | Verified by |
|---|---|---|
| **A** (this document) | The plan, the roadmap row and the resume state | Nothing — documentation only |
| B | **Delivered 6 December 2026.** `20261206090000_withdrawal_requests.sql`: `ledger.withdrawal_state`, `ledger.withdrawals` (§8.4's columns), the `entries_withdrawal_fk` constraint, `ledger.request_withdrawal(bigint, uuid, char)` with its audit write, the setting read, the profile guard, the verified-account rule and the currency rule (D15); `supabase/tests/withdrawal_requests.sql` as the fourteenth suite | `SN_PGDATA=/tmp/pgdata-wdr python supabase/tests/verify_local.py` **exit 0** over **48 migrations and fourteen suites**, every file `ok`: the minimum with its DETAIL (S3), the unverified and foreign account (S5), the refusal above `available` (S4), two requests for the whole balance with one refused (S2), the grant pair — `anon` refused and the table closed (S1), the profile guards, and that a request writes no ledger entry, moves neither `posted` nor `pending` and marks no earning `withdrawn` (F31/S12) |
| C | **Delivered 6 December 2026.** `20261206090001_withdrawal_decisions.sql`: `decide_withdrawal`, `record_payout`, `fail_payout`, the reason rule, the self-decision refusal, the debit entry with `withdrawal_id`, the `withdrawn` earnings, the unique payout reference and the two columns D17 records; `supabase/tests/withdrawal_decisions.sql` as the fifteenth suite | `SN_PGDATA=/tmp/pgdata-wdr python supabase/tests/verify_local.py` **exit 0** over **49 migrations and fifteen suites**. The suite proves approve/reject with actors and reasons (S6), a self-decision refused even under a finance role (D14), a second decision refused (D8), a payout only after approval (S7), exactly one debit with the `withdrawal_id` and the FIFO earnings (S8), a replay writing no entry, audit row or reference rewrite (S10), the one-reference-one-withdrawal index, and a failure that writes no entry, stores its reason and releases the reservation so the whole balance can be requested again (S9) |
| D | **Delivered 6 December 2026.** `20261206090002_withdrawal_reservation.sql`: `ledger.instructor_balance()`'s `reserved` term and `available = posted − pending − reserved` on the same signature, plus `ledger.finance_withdrawals(state, limit)` for the queue (D18); `supabase/tests/withdrawal_reservation.sql` as the sixteenth suite | `SN_PGDATA=/tmp/pgdata-wdr python supabase/tests/verify_local.py` **exit 0** over **50 migrations and sixteen suites**. The suite proves `reserved` rises with a request, stays through approval, returns to zero on payout and on failure, that `available` cannot be spent twice while reserved, that the failure releases without moving `posted` (S9), that the payout leaves `available` where the request found it (S8), and the queue: finance sees every row, the state filter and limit hold, the balance agrees with the instructor's read, and the return type carries no account number (S11/F32) |
| E | **Delivered 6 December 2026.** `modules/withdrawals` (domain declarations, the port, a Postgres adapter over the six guarded functions, and eight use cases: request, history, saved accounts, add account, finance queue, decision, payout recording, payout failure), the six routes SN-API-061/062/063/064/107/108 with the shared refusal envelope, the finance guard area, and the encrypted bank-account add path (D9); `20261206090003_withdrawal_reads.sql` adds `ledger.my_withdrawals(limit, before, id)` and `supabase/tests/withdrawal_reads.sql` is the seventeenth suite | `npx tsc --noEmit` **0**; `npm run lint` **0** (7 pre-existing warnings); `npx vitest run --coverage` **631/631 in 40 files** with `tests/unit/withdrawals/withdrawals.test.ts` (the amount refusal, the minimum with its figure, the shortfall, an unverified account, a self-decision and a second decision, a payout before approval, a rejection without a reason, the missing encryption key, and each refusal's status); `SN_PGDATA=/tmp/pgdata-wdr python supabase/tests/verify_local.py` **exit 0** over **51 migrations and seventeen suites**. The new suite proves the history is the caller's own (S11), newest first and pageable, that `p_id` reads exactly one row and another instructor's id is no probe, that no bank number is in the return type, and that a revoked instructor reads while `anon` and an account with no profile are refused |
| F | **Delivered 6 December 2026.** `/instructor/withdrawals` (available and reserved figures from the same balance read, the request form with the minimum stated and a verified-account selector, the bank-account add form over the encrypted write path, and the history with its state, decision and pager) and `/admin/withdrawals` (the F32 queue with the bank's verification state and the instructor's balance, approve, reject with a reason, a payout reference and method, and a failure with its reason), the instructor sidebar's **Withdrawals** entry and the admin nav's, plus `20261206090004_withdrawal_policy.sql` — the minimum read the form needs (D21) | `npx tsc --noEmit` **0**; `npm run lint` **0** (7 pre-existing warnings); `npx vitest run --coverage` **633/633 in 40 files** (the policy use case included); `SN_PGDATA=/tmp/pgdata-wdr python supabase/tests/verify_local.py` **exit 0** over **52 migrations and seventeen suites** (the suite now proves the policy read answers 500000 to a session and `42501` to `anon`); `npm run build` **0** with `/instructor/withdrawals`, `/admin/withdrawals` and the four route files in the build manifest. **No browser**, so neither page is claimed as observed, and the fifth migration is not on the hosted database (still 51) |
| G | **Delivered 6 December 2026.** The closure: this plan to v1.0 `Delivered` with §10's slice record, the roadmap's P11-5 row `DONE`, the resume state and an `EXECUTION-LOG` entry — and first, at the Product Owner's instruction, `20261206090004_withdrawal_policy.sql` applied to the hosted database | Ledger **51 → 52**, latest `20261206090004`, read back through the Management API: `withdrawal_policy` `SECURITY DEFINER`, `stable`, `search_path=public, pg_temp`, execute for `authenticated` and not `anon` or `public`, answering **500000** (equal to `admin.settings`' `min_withdrawal_minor`) — and a rolled-back probe refusing `anon` with `42501` and answering a session with 500000, with zero withdrawal and zero entry rows. No code, schema or test changed by the documentation half, so slice F's results stay the last verified ones |

Each slice is its own commit. A migration is applied to the hosted database only on the Product Owner's
instruction; a later application is a migration and a read-back.

---

## 6. Decisions

| Ref | Decision | Reason |
|---|---|---|
| D1 | The reservation is a `ledger.withdrawals` row in `requested`/`approved`, not a column or a negative entry | One row per request is its own history, and a request must not be a ledger entry that P11-3's statement would show as money already paid |
| D2 | `available` subtracts `reserved`, and the read keeps its signature | P11-3's F23 names the third term and left it at zero for this step; a changed signature would break its two routes |
| D3 | The server re-derives the amount's ceiling inside the request's transaction | SN-BR-602 rejects a client-supplied amount, and a re-read without a lock lets two requests pass the same check |
| D4 | The request is one guarded function, not an insert from code | `ledger.withdrawals` is forced-RLS with no policy, and an own-insert policy would let a browser choose the amount, which SN-BR-602 forbids. SN-DBD-001 §12's "select/insert own" is therefore served by functions, exactly as P11-3 served the ledger's reads |
| D5 | The minimum is `min_withdrawal_minor` from `admin.settings`, never a constant | D3's approved figure is the console's policy; a constant would drift from the setting the admin screen edits |
| D6 | A refusal is the spec's code: `409 insufficient_balance` with the shortfall, `422 amount_below_minimum` with the minimum, `403 bank_account_unverified` | SN-FS-PAY-001 §12 names exactly these answers, and an instructor needs the number that blocked them |
| D7 | SN-BR-608's legal-name match is **not enforceable**: no stored legal name exists | Recorded as a gap, not hidden; the finance officer's check in the console stands in for it. **Q1 is answered this way** (6 December 2026), so the check is the step's control and no name column is added |
| D8 | A second decision on a decided row is refused (`409`), never overwritten | A financial decision is history; a mistake is corrected by a new request, not by rewriting the decision record |
| D9 | Bank accounts are encrypted with `pgp_sym_encrypt` under a server-only key, or refused (`503`) | `account_number_enc` is `not null`; storing a number in plaintext would put it in every backup, and a missing key must be visible rather than a silent fallback |
| D10 | A payout is **recorded**, not initiated: finance enters the provider reference and method | Paystack's transfers API needs onboarding that is not complete; the state model must not depend on it, and the record is what the provider's own statement will later be reconciled against (P11-7). **Q4 is answered this way** (6 December 2026): not in this step |
| D11 | A payout writes one debit entry with `withdrawal_id` and marks `available` earnings `withdrawn` oldest-first | The debit is what ends the reservation in the ledger (P11-3's `withdrawal_id` column), and the statement has to show which sale was withdrawn; FIFO is the only order two runs agree on. **Q3 is answered this way** (6 December 2026). An earning is marked whole, because the ledger has no partial state: an amount smaller than one earning stops after that earning, and a remainder larger than every earning is carried by the debit alone |
| D12 | A failed payout releases the reservation and writes no entry | F35: the money never left, so `available` must return to its earlier figure and nothing may claim it was paid |
| D13 | Every state change writes one audit row and one in-app notice | §14 wants actor, instant, correlation and before/after; the notice is in-app, which **Q2 answered** (6 December 2026): no email copy, the same answer P11-2's D15 and P11-4's Q2 gave |
| D14 | A self-decision is refused | P10-1 refused a self-review for the same reason: a finance officer cannot approve their own request |
| D15 | A request names a currency only when the instructor holds more than one payable balance; the function derives it otherwise and refuses `422 currency_required` / `422 invalid_currency` rather than guessing | The balance is only meaningful in one currency (P11-3's read is one row per account), and §8.4's `currency` column has to come from somewhere the server chose. The optional third parameter keeps §4.2's two-argument call working for the single-currency case |
| D17 | The row gains `payout_method` and `failure_reason`, which §8.4 does not list | F34 wants the method and F35 wants the failure's reason, and folding either into `decision_reason` would conflate a fact about the money leaving with a fact about the approval — the notice F35 requires has to repeat it, too. The unique `payout_reference` index is SN-BR-603's shape applied to the payout, so P11-7 can join on it |
| D18 | The queue read returns the instructor's identity, the bank account's name and last four, and the instructor's current available balance — never the account number, which is not in the return type at all | F32 gives finance the context to decide, and a balance derived in the same statement cannot disagree with what the instructor reads (both use posted − pending − reserved). Keeping the number out of the signature is stronger than remembering not to select it |
| D21 | The instructor form reads the smallest withdrawal through `ledger.withdrawal_policy()`, not a constant and not `admin.settings` | SN-UIS-001 §7 wants the minimum stated before the caller tries, D5 makes it the console's setting, and neither `admin.settings` nor `orders.setting_int` is readable by an instructor. One guarded read of platform policy — granted to `authenticated` and not `anon`, like `orders.setting_bool` — keeps the form and the function's refusal in agreement |
| D19 | The `201` carries `estimatedSettlementAt: null` rather than an invented instant | SN-API-061 §4.7's example response shows an estimate, but no column, setting or provider call defines when a payout will land — the payout is a record finance makes (D10). A null says that honestly; a computed date would be a promise nothing keeps. Recorded for SN-API-001 when it is next revised |
| D20 | An instructor's first saved bank account is the default, so the request form has one selected | The table allows one default per instructor and nothing in the spec picks it. `is_default` is set by the insert when no account exists yet; a later change of default is the console's to make when a surface needs it |
| D16 | `request_withdrawal` is granted to `authenticated`, not withheld from every browser role | It resolves the caller from `auth.uid()`, so it has to run where that claim is set — `readAs('authenticated', …)` is how every guarded write here reaches the database. The function re-derives the profile, the account and the ceiling, so the grant lets a caller act only as themselves; `anon` holds no grant, and the table stays closed to both |

---

## 7. Security cases (for the suites)

| Ref | Case |
|---|---|
| S1 | `anon` holds no grant on any of the four functions or on `ledger.withdrawals` (`42501`), and no browser role reads or writes the table directly. `authenticated` may call a function, but each one derives its actor from `auth.uid()`, so a caller can only act as themselves (D16) — proven for the request in slice B |
| S2 | Two concurrent requests for the whole balance leave one `requested` row and one `409`, never two |
| S3 | A request below the minimum is refused with the minimum stated, and nothing is reserved |
| S4 | A request above `available` is refused with the exact shortfall, and `reserved` does not change |
| S5 | A request for another instructor's bank account, or an unverified one, is refused as `bank_account_unverified` |
| S6 | An instructor cannot decide their own request; finance can, a rejection without a reason is refused, and a second decision is refused |
| S7 | `record_payout` on a `requested` (unapproved) withdrawal is refused as `approval_required`, and nothing is written |
| S8 | After a payout `available` equals its pre-request figure, `reserved` is zero, one debit entry carries the `withdrawal_id`, and only `available` earnings became `withdrawn` |
| S9 | A failed payout writes no entry, restores `available` and leaves the money `available` |
| S10 | A replayed payout or failure changes nothing and writes no second audit row |
| S11 | An instructor reads only their own withdrawals; finance reads all through the guarded read; the bank account number never appears in a response |
| S12 | Nothing else moves: `gross = commission + net` still holds, `posted` is untouched by a request, and an earning's money columns still raise on update |

---

## 8. Questions for the Product Owner — all four answered, 6 December 2026

| Ref | Question | Plan's recommendation | Answer |
|---|---|---|---|
| Q1 | SN-BR-608 wants the bank account's name to match the instructor's legal name, but no legal name is stored anywhere. Is a finance officer's check in the queue enough, or must the profile capture a verified legal name before withdrawals open? | The officer's check (D7): it is the same evidence a manual payout process uses, it needs no schema change, and the money is approved by a person either way. A verified legal name on the profile is the stronger answer when onboarding asks for it | **Answered — the plan's recommendation: a finance officer's check in the queue is enough, and no legal-name column is added by this step.** It confirms D7; slice B therefore stores no name and slice F shows `bank_accounts.account_name` beside the account's last four, with the match to the instructor's identity left as the officer's judgement. A verified legal name on the instructor profile stays the upgrade that would make SN-BR-608's second half automatic |
| Q2 | Does the decision, payout and failure notice reach the instructor by email as well as in-app? | In-app only (D13), the same answer P11-2's D15 and P11-4's Q2 recorded; the notice is status, not the receipt of money | **Answered — the plan's recommendation: in-app only, with no email template and no copy written for this step.** It confirms D13, so slices C and F write `notify.notifications` rows and nothing to `notify.email_outbox`; the notice stays status, and a mailed receipt is a later step's change |
| Q3 | Which earnings become `withdrawn` when the money is paid: the oldest `available` sale first, or none — with only the debit entry recording the payout? | Oldest first (D11): the statement has to show which sale left the platform, and FIFO is the only order two runs agree on. Leaving every earning `available` would make the list unreadable after three payouts | **Answered — the plan's recommendation: the oldest `available` earnings become `withdrawn`, oldest first, until the payout is covered.** It confirms D11, so `record_payout` also writes the earning states in its own transaction and `/instructor/earnings` keeps showing which sale left the platform; the order is the earning's settlement instant (`available_at`) with a deterministic tie-break, so two runs agree |
| Q4 | Is a payout ever initiated by the platform (Paystack's transfers API) rather than recorded by finance? | Not in this step (D10): onboarding is unfinished, and the state model is the same either way. When the API arrives it replaces the recording, not the states | **Answered — the plan's recommendation: not in this step; a finance officer records the reference and method a real transfer produced.** It confirms D10, so no transfers client, no payout webhook and no provider key enters this step, and the five states are unchanged when the API does arrive — it would fill `reference` itself rather than change `approved → paid` into anything else |

No question remains open for this step. Each answer confirms the decision the plan already carries, so no slice's scope changes and
nothing in slices B–G needs re-planning; the answers are design input for the build rather than a correction of it. The answers are
not P11-4's Q2 or P11-2's Q4 despite the shared labels — those were answered on their own steps and are recorded in SN-SET-001 §6/§8
and SN-ORD-002 §6/§8.

---

## 9. What this step does not settle

- **Refunds and reversals.** F25, the `reversed` state and the negative balance they produce are P11-6's;
  this step reads a negative `available` as it is and never writes one.
- **Reconciliation.** F27's period totals and variance are P11-7's; they read the payouts this step records.
- **Financial hardening.** The replay and tamper evidence of SN-QG-001 §3.3 is P11-8's, including the Finance
  Controller's signature; this step contributes its audit rows but does not close the gate.
- **A provider.** No live transfer, no transfers API and no payout webhook exist, so every payout here is a
  record a finance officer makes.
- **A legal name.** No stored legal name exists to compare a bank account against, and Q1 accepted the finance
officer's check in its place (D7), so the match stays a judgement rather than an automated comparison.
- **A browser.** Slices F's two surfaces are in the repository and in the build's route table, but no surface
  here is claimed as observed.

---

## 10. The slice record

| Slice | Commit | What it left behind |
|---|---|---|
| A | `2849cf4` | This plan, the roadmap row and the resume state. `23bb1de` then recorded the Product Owner's four answers as §8. |
| B | `3a0b4bc` | `20261206090000_withdrawal_requests.sql`, the fourteenth suite. |
| C | `adca393` | `20261206090001_withdrawal_decisions.sql`, the fifteenth suite. |
| D | `f3fb169` | `20261206090002_withdrawal_reservation.sql`, the sixteenth suite. |
| E | `3730ade` | `modules/withdrawals`, the four route files, `20261206090003_withdrawal_reads.sql` and the seventeenth suite. |
| — | `0ccb8c3` | The four build migrations applied to the hosted database and read back (ledger 47 → 51), at the Product Owner's instruction. |
| F | `3639a10` | `/instructor/withdrawals`, `/admin/withdrawals`, their components, five server actions, both nav entries, `20261206090004_withdrawal_policy.sql` (D21) and the policy use case. |
| G | this commit | The fifth migration applied and read back (ledger 51 → 52), this plan at v1.0, the roadmap row `DONE`, the resume state and the log entry. |

The step's done-when — **no double spend is possible and finance approval is recorded** — is proven by the suites rather
than by a person: S2's two requests for the whole balance leave one row and one refusal, S8's payout leaves `available`
where the request found it, and every decision carries its actor, its reason and its audit row. What is **not** proven:
no surface has been seen rendered, no live payout has been made (the provider is not onboarded, D10), and no
reconciliation exists yet (P11-7).
