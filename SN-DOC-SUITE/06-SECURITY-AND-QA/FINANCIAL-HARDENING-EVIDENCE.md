# Financial Hardening Evidence — SN-FHE-001

| Field | Value |
|---|---|
| Document ID | SN-FHE-001 |
| Title | Financial Hardening Evidence (P11-8): the SN-QG-001 §3.3 gate on repository evidence |
| Version | 1.0 |
| Status | **`FINAL` — the evidence behind the R3 financial gate, 8 December 2026.** The signature itself is recorded in [SN-QG-001](QUALITY-GATES.md) §8–§9 and is a human act, not part of this sheet |
| Owner | Technical Lead |
| Classification | Internal — Confidential |
| Date | 8 December 2026 |
| Authority | [SN-QG-001](QUALITY-GATES.md) §3.3 (the seven financial rows), §3.2 (webhook tamper/replay), §4 (the R3+ production row), §6 (gate failure handling), §8–§9 (the signature); [SN-FS-PAY-001](../05-FUNCTIONAL-SPECIFICATIONS/PAYMENT-SYSTEM.md) §7 SN-BR-601/604/606/611/612/613, §9.1–§9.3, §14, §15 criterion 6; [SN-DBD-001](../03-SOFTWARE-ENGINEERING/DATABASE-DESIGN.md) §8.1–§8.5, §11.5 |
| Plan | [SN-FIN-001](../09-IMPLEMENTATION-ROADMAP/P11-8-FINANCIAL-HARDENING-PLAN.md) (P11-8) |
| Classification of a row | `PASS` only on a reproducible repository result recorded here with its command; owner-reported and live figures stay `OPEN` with the gap named (SN-FIN-001 D7) |

---

## 1. What this sheet is, and what it is not

This is the evidence the Finance Controller signs. Each of SN-QG-001 §3.3's seven rows gets one entry with the
**exact command**, the **result**, the **date**, and — the part a signature depends on — **what the result does not
prove**. The assessment that turns these rows into a verdict is SN-QG-001 **§3.9**; the wording of §3.3 is left as it
was written (SN-FIN-001 D6).

Three limits apply to every row below and are not repeated in each:

- **No live money.** `feature_payments` is `false`, no Paystack key or webhook endpoint is confirmed on the
  deployment, and no charge has ever been taken. Every result here is the repository and a local PostgreSQL cluster.
- **No browser.** This shell has none, so no surface is opened, screenshotted or claimed. The §3.3 rows do not ask
  for one; the R3 acceptance sheet will.
- **No scheduled run.** No `JOBS_SECRET` exists here, so the settlement and reconciliation workflows are cited as
  written, never observed running.

---

## 2. How to reproduce every row

The whole database-side evidence is one command, from the repository root, on an empty cluster:

```
rm -rf /tmp/pgdata-fin
SN_PGDATA=/tmp/pgdata-fin python supabase/tests/verify_local.py
```

It needs `pgserver` in `/tmp/pgvenv` (`python3 -m venv /tmp/pgvenv && /tmp/pgvenv/bin/pip install pgserver`); the
bundled PostgreSQL has no `pg_trgm`/`pgcrypto`, so `20261116090000_extensions.sql` and
`20261116090009_search_indexes.sql` are skipped locally, as they have been since R1.

**Result, 8 December 2026: exit 0 over 58 migrations and twenty-two suites, every file `ok`, followed by the
concurrency harness's 20 cases all `ok`.** The last two migrations are this step's two fixes
(`20261208120000_fulfilment_zero_commission.sql`, `20261208120100_reconciliation_snapshot_guard.sql`), and the
harness was run for the first time by that same command.

The application checks cited where relevant are the last recorded run, from P11-7 on 8 December 2026 and unchanged
since (this step touches no TypeScript):

```
npx tsc --noEmit            # 0
npm run lint                # 0 — the seven existing warnings
npx vitest run              # 698/698 in 43 files
npm run build               # 0
```

---

## 3. The §3.3 rows

### F1 — Commission arithmetic verified at boundaries · `PASS`

| | |
|---|---|
| **Evidence** | `supabase/tests/financial_hardening.sql`, the boundary matrix (§4.2 of SN-FIN-001). Eight real orders, each fulfilled through `payments.fulfil_order`: 2500 bps of 100000 (control), 0 bps of 100000, 10000 bps of 100000, 2500 bps of 1, of 2, of 199, of 201, and of 10 000 000. Each case asserts the earning's three figures against `round(gross * rate / 10000)` evaluated independently in the test, asserts `commission + net = gross`, asserts the appended entries sum to the gross, and asserts that a negative rate or a rate above 10000 is refused `23514`. |
| **Result** | Exit 0. Expected commissions: 25000, 0, 100000, 0, 1, 50, 50, 2500000 — including `round(0.5) = 1` (half up) and the 199/201 pair pinning both sides of the rounding. |
| **What it does not prove** | It does not prove the *live* provider agrees with our split; no charge exists. It also found a real defect and that is itself part of the evidence: before `20261208120000_fulfilment_zero_commission.sql`, a 0 bps rate or a one-minor-unit gross **failed** the fulfilment with `23514`, because the commission credit was appended unconditionally and `ledger.entries.amount_minor` is `check (amount_minor > 0)`. The fix writes an entry only for a positive share, so the sale records its split through the earning row; the pre-fix behaviour is recorded here rather than hidden. |

### F2 — Ledger immutability enforced and tested · `PASS`

| | |
|---|---|
| **Evidence** | `supabase/tests/financial_hardening.sql` §4.3's tamper matrix, run **as the owning role** (`reset role`, the role the jobs and server actions use) and then as `authenticated` and `anon`: `update`/`delete` on `ledger.entries` → `42501 ledger_is_append_only`; an earning's split and an account's identity → `42501` from P11-3's guards; `update`/`delete` on `ledger.reconciliation_snapshots` → `42501`; every browser-role write path → `42501`. Counts and sums are re-read after the refusals to prove nothing moved. |
| **Result** | Exit 0, with the row's own limit recorded: `insert` of a forged entry that names a real order **succeeds** — append-only preserves history, it cannot know a new row is legitimate — and the case asserts that acceptance inside a rolled-back transaction. The guards against a bogus entry are the function that writes it and the foreign keys (SN-FIN-001 D5). |
| **What it does not prove** | It proves the trigger and grants on this schema; it cannot prove a future migration will not drop them. And it found a second defect: `ledger.reconciliation_snapshots` was writable and deletable by the owning role, so the record of what a run saw could be rewritten after finance had read it. `20261208120100_reconciliation_snapshot_guard.sql` refuses both, as `ledger.entries` already did. |

### F3 — Idempotent fulfilment verified (replay and concurrency) · `PASS`

| | |
|---|---|
| **Evidence** | Two parts. **Replay:** `supabase/tests/orders.sql` S4/S5 — the same delivery again and a second delivery of the same order both answer `settled` and write no second entitlement, earning or entry. **Concurrency:** `supabase/tests/concurrent_fulfilment.py`, run by `verify_local.py` after the suites, over four interactive `psql` sessions: a blocker holds the order row lock in an open transaction, two callers call `payments.fulfil_order` for two different deliveries of that order in their own transactions, the harness waits until `pg_stat_activity` shows both blocked on `Lock`, commits the blocker, and reads back. |
| **Result** | Harness exit 0: exactly one caller answers `fulfilled` and one `settled`, neither errors; **one** earning, **two** entries, **one** purchase entitlement, **one** `order.fulfilled` audit row. This is the race the earlier suites could not produce: `orders.sql` calls the function twice in one session, which is a replay, and says so in its own comment. |
| **What it does not prove** | The order in which the two callers proceed is the scheduler's and is not asserted; nothing measures contention, latency or lock waits. It is one order, one database, one run. A race that ever produced two sets would fail the run and be fixed under SN-FIN-001 D1 — not retried. |

### F4 — Reconciliation report produces zero variance on a controlled dataset · `PASS`

| | |
|---|---|
| **Evidence** | Two parts. **P11-7's controlled dataset:** `supabase/tests/reconciliation.sql` builds a complete sale, its refund and its payout in a quiet week of March 2025, asserts **zero variance with no failing reference**, then plants four faults that each move the variance by exactly their own amount and are named in the detail. **This step's cross-check:** `financial_hardening.sql` applies the same formula, `(provider paid − provider refunded) − (ledger sale − ledger reversal)`, to its own twelve orders and one refunded sale, and asserts the two sides are equal. |
| **Result** | Exit 0 in both suites: the clean day reconciles to zero; the planted faults move the figure by their own amount (`+1000000`, `−1250000`, `−250000`) and are named; this step's dataset is zero by construction and by the report's own arithmetic. |
| **What it does not prove** | P11-7's D2 stands: reconciliation compares our record to our ledger. A **provider fee**, a settlement the provider withheld, or a transaction the webhook never heard about stays invisible, because no provider statement is read — `payments.payments` and the statement client do not exist. The figures are local-database figures, not the hosted project's. |

### F5 — Withdrawal reservation prevents double spend · `PASS`

| | |
|---|---|
| **Evidence** | **Suite:** `supabase/tests/withdrawal_reservation.sql` — a second request cannot spend reserved money, a paid withdrawal writes one debit, a failed payout releases the reservation with no entry. **Concurrency:** `concurrent_fulfilment.py`'s second race — an instructor with a 1 000 000 balance, a blocker holding the payable account row, and two simultaneous `ledger.request_withdrawal(800000, …)` calls in their own transactions. |
| **Result** | Harness exit 0: exactly one request is refused `insufficient_balance`, exactly **one** withdrawal row exists, the reservation is **800000** of 1 000 000 and available money never goes negative. The ceiling is re-read under the account lock, which is what makes the second call see the first row. |
| **What it does not prove** | It proves our derivation and our lock, not a bank's. No payout has ever been sent; `record_payout` is exercised with a reference finance types, and no provider transfer exists. |

### F6 — Refund reversal corrects balances · `PASS`

| | |
|---|---|
| **Evidence** | **Suite:** `supabase/tests/refund_reversal.sql` — a processed refund appends exactly two reversal debits, each naming the credit it cancels, summing to the paid amount, with `finance_balances` agreeing with the entries. **Concurrency:** `concurrent_fulfilment.py`'s third race — two `payments.process_refund` calls on one approved refund, released from a blocker that holds the refund row. **Re-derivation:** `financial_hardening.sql` refunds a ten-million sale through the guarded functions and asserts two debits, each matching its original's account and amount, the order's entries netting to zero, the earning `reversed`, the order `refunded` and the entitlement revoked. |
| **Result** | Exit 0 in all three: both raced callers answer `processed`, **two** reversal debits and not four, **one** `refund.processed` audit row, the order `refunded`. |
| **What it does not prove** | §9.2's third line, "learner refund clearing", is still not written (P11-6 D3): the reversal reverses exactly the credits the sale wrote, and no provider refund has ever been issued or confirmed. A chargeback is neither ingested nor reversed. |

### F7 — Finance Controller sign-off recorded · `OPEN` in this sheet

| | |
|---|---|
| **Evidence** | The signature is recorded in [SN-QG-001](QUALITY-GATES.md) §8's **Financial** row and §9, with the signer, the role and the date, in SN-FIN-001's slice E. |
| **Result** | Not part of this document's evidence: a signature is a human act, recorded and never written by an agent (SN-FIN-001 D8). Until it is recorded, this row is `OPEN` and the step stays `IN PROGRESS`. |
| **What it does not prove** | A signature is an approval decision, not evidence; it does not change any row above, and it covers F1–F6 **on repository evidence** only — not the live transaction, the provider's statement or the fee. |

---

## 4. The §3.2 webhook rows this step can cite

The gate's security section asks for webhook tamper/replay tests from R3 onward. Two halves exist and one does not.

| Case | Evidence | Result |
|---|---|---|
| Signature verification | `tests/unit/lib/paystack.test.ts` — HMAC-SHA512 over the raw bytes, timing-safe; a correct signature accepted, a whitespace/case variant accepted, another secret refused, a body changed after signing refused, a re-serialised body refused, no header refused with no bearer escape hatch, a non-hex signature refused, the dedicated secret preferred, the fallback marked not dedicated, and 503 when nothing is configured. `npx vitest run` **698/698 in 43 files**. | `PASS` |
| Replay | The payload-hash unique key `(provider, payload_hash, event_type)` is asserted in `orders.sql`, and a redelivery is an outcome, not a second row. | `PASS` |
| A validly signed **live** delivery, and a stale-timestamp replay | No Paystack key, no webhook endpoint registered on the deployment, and Paystack sends no signed timestamp (P11-2 D6/Q3). | `OPEN` — not part of F1–F6's signature |

---

## 5. The §4 production row

| Check | Status | Why |
|---|---|---|
| One sandbox-free real low-value transaction verified end to end | `OPEN` | `feature_payments` is `false`, provider onboarding is unfinished, and no charge has ever been taken. No repository change can produce it, and SN-FIN-001 D7 keeps it out of the signed scope so the signature cannot imply money moved. |

---

## 6. What is not evidenced anywhere in this sheet

- **The provider's statement and its fee.** Reconciliation is our record against our ledger.
- **A rendered screen.** No browser exists in this shell; `/admin/ledger`, the finance queues and the receipts are
  covered by `npm run build` and their unit tests, not by an observation.
- **A scheduled run.** The settlement and reconciliation workflows are written and not run here (`JOBS_SECRET`).
- **Backups.** SN-QG-001 §3.6's backup row is `FAIL` — the hosted project records no backup and PITR is not
  purchased. A signed financial gate beside an unrestorable database is a risk the signature names; this step cannot
  fix it.
- **Payments being enabled.** SN-QG-001 §5.1 needs this gate, the reconciliation job *running*, a documented refund
  procedure and trained finance. This step closes the first and cites the third; the second and fourth are not code.

---

## 7. Revision history

| Version | Date | Change |
|---|---|---|
| 1.0 | 8 December 2026 | The evidence behind SN-QG-001 §3.9, re-run from an empty cluster (58 migrations, twenty-two suites, the concurrency harness's 20 cases). F1–F6 `PASS`; F7 is the signature recorded in §8–§9 and stays `OPEN` until it is; §3.2's live delivery and §4's live transaction recorded `OPEN`. |
