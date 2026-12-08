# Financial Hardening: Replay, Tamper and Finance Sign-off — P11-8 Implementation Plan

| Field | Value |
|---|---|
| Document ID | SN-FIN-001 |
| Title | P11-8 Financial Hardening: Replay, Tamper and Finance Sign-off — Implementation Plan |
| Version | 1.0 |
| Status | **`DONE` — Delivered, 8 December 2026.** All five slices landed, each its own commit: the plan, the twenty-second suite with two defect fixes, the concurrency harness, the evidence sheet with SN-QG-001 §3.9, and the Finance Controller's signature. Both migrations are on the hosted database (57 → 59). |
| Owner | Technical Lead |
| Classification | Internal — Confidential |
| Date | 8 December 2026 |
| Authority | [SN-QG-001](../06-SECURITY-AND-QA/QUALITY-GATES.md) §3.3 (the seven financial rows), §3.2 (webhook tamper/replay), §4 (the R3+ financial check), §5.1 (enabling payments), §6 (gate failure handling), §8 (the sign-off table), §9 (approval); [SN-FS-PAY-001](../05-FUNCTIONAL-SPECIFICATIONS/PAYMENT-SYSTEM.md) §7 SN-BR-601/604/606/611/612/613, §9.1–§9.3, §14, §15 criterion 6; [SN-DBD-001](../03-SOFTWARE-ENGINEERING/DATABASE-DESIGN.md) §8.1–§8.5, §11.5 |
| Related | [SN-REC-001](P11-7-RECONCILIATION-PLAN.md) (`DONE` — zero variance on a controlled dataset), [SN-REF-001](P11-6-REFUNDS-REVERSALS-PLAN.md) (`DONE` — the reversal), [SN-WDR-001](P11-5-WITHDRAWALS-PLAN.md) (`DONE` — the reservation), [SN-LED-001](P11-3-LEDGER-BALANCES-PLAN.md) (`DONE` — immutability and the balances), [SN-SET-001](P11-4-SETTLEMENT-PLAN.md) (`DONE` — settlement), [SN-ORD-002](P11-2-WEBHOOK-FULFILMENT-PLAN.md) (`DONE` — the fulfilment and its replay) |
| Predecessor | [SN-REC-001](P11-7-RECONCILIATION-PLAN.md) (P11-7, `DONE`) |

---

## 1. Purpose and entry condition

P11-8 is the step where the financial work of R3 stops being a set of implemented behaviours and becomes a **gate
that someone is willing to sign**. Its done-when is the roadmap's own line, "Gate signed by Finance Controller", and
the gate is SN-QG-001 §3.3:

| # | §3.3 row | Owner step |
|---|---|---|
| F1 | Commission arithmetic verified at boundaries | P11-2, P11-3 |
| F2 | Ledger immutability enforced and tested | P11-3 |
| F3 | Idempotent fulfilment verified (replay and concurrency) | P11-2 |
| F4 | Reconciliation report produces zero variance on a controlled dataset | P11-7 |
| F5 | Withdrawal reservation prevents double spend | P11-5 |
| F6 | Refund reversal corrects balances | P11-6 |
| F7 | Finance Controller sign-off recorded | this step |

Six of the seven are already implemented. What does not exist is the **evidence** that says so reproducibly, and the
signature that accepts it. §3 records what each row can currently point at, and the four places where that is thinner
than the row's wording — one of which (concurrency) is a genuine test gap rather than a documentation gap.

**Entry condition, recorded as unmet rather than restated.** The roadmap's R3 entry reads "R2 stable; provider
onboarding complete". R2's acceptance sheet is a complete run but does not claim R2 *stable*, and Paystack
onboarding is unfinished, so `feature_payments` is `false` and no live charge has ever been taken. That matters here
more than in any earlier step: **a signature on F1–F6 is a signature on repository evidence, not on money that has
moved.** §4.6 and D7 keep the two apart, and §9 says what stays unproven.

No product behaviour is planned in this step. It adds tests, one evidence document and one assessment section, and
it asks for a signature.

---

## 2. Authority map

| Authority | What it requires here | Where it lands |
|---|---|---|
| SN-QG-001 §3.3 F1 | Commission exact at boundaries, demonstrated | §4.2, slice B's boundary matrix |
| SN-QG-001 §3.3 F2 | Immutability enforced **and tested** | §4.3, slice B's tamper matrix |
| SN-QG-001 §3.3 F3 | Idempotence under **replay and concurrency** | §4.4, slices B (replay) and C (two backends) |
| SN-QG-001 §3.3 F4 | Zero variance on a controlled dataset | Slice D cites SN-REC-001's S3/S4/S5/S6; slice B re-reads it in one dataset |
| SN-QG-001 §3.3 F5 | The reservation prevents double spend | Slice D cites `withdrawal_reservation.sql`; slice B adds the concurrent case |
| SN-QG-001 §3.3 F6 | A reversal corrects balances | Slice D cites `refund_reversal.sql`; slice B re-derives the balance after one |
| SN-QG-001 §3.3 F7 | The Finance Controller's signature **recorded** | §4.6, slice E, and §8's financial row |
| SN-QG-001 §3.2 | Webhook tamper/replay tests green (R3 onward) | §4.3 — the intake's signature, duplicate and stale-delivery cases are already in `orders.sql` and `tests/unit/lib/paystack.test.ts`; the evidence sheet names them and marks the live half unproven |
| SN-QG-001 §4 | R3+ production gate: one sandbox-free low-value transaction verified end to end | §4.6, D7 and §9 — no such transaction exists, so this row is recorded `OPEN` and is not part of the signature |
| SN-QG-001 §5.1 | Enabling payments requires the financial gate, the reconciliation job running, a documented refund procedure and trained finance | §9 — this step closes one of the four, and says so |
| SN-QG-001 §6 | A conditional pass names condition, owner, due date, and never "reconcile later" | D9 — a condition that exposes money leaves the step unsigned |
| SN-FS-PAY-001 §7 SN-BR-606 | The split sums to the gross at every boundary amount | §4.2 |
| SN-FS-PAY-001 §7 SN-BR-612 | Entries are never edited or deleted | §4.3 |
| SN-FS-PAY-001 §14 | Every financial act carries actor, instant, correlation and before/after | §4.5, slice B's audit cases |
| SN-DBD-001 §11.5 | The same, as a database rule | §4.5 |

---

## 3. What already exists, and what the rows cannot yet show

Read from the repository on 8 December 2026. The database harness is `supabase/tests/verify_local.py`, currently
**exit 0 over 56 migrations and twenty-one suites**.

| Row | What the repository already proves | Where |
|---|---|---|
| F1 | One split only: 2500 bps of 100000 → commission 25000, net 75000, summing to the gross; the `earnings_split_sums` check constraint; a platform-owned course takes the whole amount as commission | `orders.sql` (fulfilment), `ledger_core.sql` (`v_commission := round(amount * bps / 10000)`, net by subtraction), `ledger_balances.sql` |
| F2 | `trg_ledger_entries_append_only` raises `42501` on update or delete for every role; the ledger tables are forced-RLS with no policy and their grants withdrawn; an earning's money columns and an account's identity are frozen by a guard trigger | `ledger_core.sql`, `ledger_balances.sql` (S4/S6), `rls_smoke.sql` |
| F3 | A replay of the same delivery and a second delivery of the same order both answer `settled` and write no second entitlement, earning or entry; the intake stores one row per `(provider, payload_hash, event_type)` | `orders.sql` (S4/S5), `tests/unit/lib/paystack.test.ts` |
| F4 | A complete sale, its refund and its payout reconcile to **zero variance with no reference**; each planted fault moves the variance by exactly its own amount and names its reference; a replay writes nothing | `reconciliation.sql` (S3–S6, S7) |
| F5 | A second request cannot spend reserved money; a paid withdrawal writes one debit; a failed payout releases the reservation with no entry | `withdrawal_reservation.sql`, `withdrawal_decisions.sql` |
| F6 | A processed refund appends exactly two reversal debits each naming the credit it cancels, sums to the paid amount, and leaves `finance_balances` agreeing with the entries | `refund_reversal.sql` |
| F7 | Nothing. §8's financial row is unsigned, no R3 assessment section exists, and no evidence sheet exists | — |

Four gaps make the rows weaker than their wording. They are the reason this step has build slices.

- **G1 — concurrency is never actually exercised.** `orders.sql` says "a concurrent second delivery … writes nothing
  twice", but both calls run in one session, one after the other. That is a replay, not a race: it proves the
  idempotency key and the state check, and it cannot prove the row lock. F3 names concurrency explicitly, so this is
  a test gap and not a paperwork one.
- **G2 — the commission is proven at one point, not at boundaries.** Every case in the repository uses 2500 bps of
  100000, which divides exactly. No case covers 0 bps, 10000 bps, a one-minor-unit gross, an amount that rounds up
  from `.5`, one that rounds down from `.49`, or a large amount where a float would drift. `round()` is applied to a
  `numeric`, so the arithmetic is sound — but F1's word is "boundaries", and the repository does not show them.
- **G3 — tamper evidence is scattered, not enumerated.** The append-only trigger, the column freezes, the forced RLS
  and the withdrawn grants are each tested, in three different suites, and no single case set runs the vectors
  together as the role that could actually damage the ledger — the table owner the jobs use. Insert-of-a-forged-entry
  is also outside what the trigger stops, by design, and nothing states that limit.
- **G4 — the audit trail is asserted per act, not as a contract.** Each financial act's suite checks its own
  `admin.audit_log` row, but no case asserts §14's full shape (actor, instant, correlation, before/after) across the
  acts in one place, which is what a reviewer would want to read once.

Two further things are gaps in the *gate's paperwork* rather than in the code: §3.3 has no per-row R3 assessment
(the only assessment in SN-QG-001 is §3.8 for R1), and nothing records what a signature covers.

And one is a production gap this shell cannot close: **no low-value live transaction exists** (§4's R3+ row), so the
fee, the provider's real settlement and the statement half of F4 are outside all of it.

---

## 4. Design

### 4.1 This step adds evidence, not behaviour

No route, screen, migration or product rule is planned. Slices B and C add two test assets; D adds one evidence
document and one assessment section; E records a signature. If a suite in B or C **finds** a defect, the defect is
fixed in the slice that found it, with its own migration and its own suite case, and both the plan and the log name
it. That is the only way behaviour may change here, and it must be a fix to something §3.3 already required — not a
new feature (D1).

### 4.2 The boundary matrix (F1)

One controlled dataset, seven amounts, each asserting the split the SQL computes against the split computed
independently in the test, and `commission + net = gross` in every row:

| Rate | Gross | Expected commission | Why this point |
|---|---|---|---|
| 2500 bps | 100 000 | 25 000 | The existing case, kept as the control |
| 0 bps | 100 000 | 0 | The floor: nothing to the platform, everything to the instructor |
| 10000 bps | 100 000 | 100 000 | The ceiling: `commission_rate_bps between 0 and 10000` admits it and `net_minor >= 0` must hold |
| 2500 bps | 1 | 0 | A one-minor-unit gross, where rounding decides everything and net must still be 1 |
| 2500 bps | 2 | 1 | **`round(0.5) = 1`** — the half-up direction, recorded because the other rounding rule would give 0 |
| 2500 bps | 199 | 50 | `round(49.75) = 50` — rounds up from a fraction above half |
| 2500 bps | 201 | 50 | `round(50.25) = 50` — rounds down below half, so the pair 199/201 pins both sides |
| 2500 bps | 10 000 000 | 2 500 000 | A large amount, where a float would drift and `numeric` does not |

Each case is a real order through `payments.fulfil_order` where the amount is settable (a course's own price, set by
the fixture), so the test exercises the production path rather than a copy of its arithmetic. The expectation is
written twice on purpose: once as the number this plan records, and once as `round(gross * rate / 10000)` evaluated
by the test, so a change to the SQL's rule fails a case instead of silently agreeing with itself.

### 4.3 The tamper matrix (F2)

The cases run as the **table owner** (`reset role`) — the role the jobs, the adapters and the server actions use —
because a refusal there is the guarantee that matters; the browser-role refusal is proven separately, since the
grants are already withdrawn.

| Vector | Expected |
|---|---|
| `update ledger.entries set amount_minor = …` | `42501 ledger_is_append_only`, no row changed |
| `delete from ledger.entries` | `42501 ledger_is_append_only`, no row removed |
| `update ledger.earnings set commission_minor = …, net_minor = …` | refused by P11-3's column guard, no row changed |
| `update ledger.accounts set kind = …, owner_account_id = …` | refused by P11-3's identity guard |
| `insert into ledger.entries` with a forged `order_id` / `withdrawals_id` | **accepted by the append-only trigger** — recorded as the design's limit: append-only stops rewriting history, not appending to it, and the guard against a bogus entry is the function that writes it plus the FK |
| `update ledger.reconciliation_snapshots set …` as the owner | refused (P11-7 wrote no such guard) **or** recorded as a gap to fix — slice B settles which, and a missing guard is a defect this step fixes (D1) |
| `select` from `ledger.entries` as `authenticated` / `anon` | `42501`, or zero rows if a grant exists — proven, not assumed |
| `update / delete` on `payments.provider_events`, `payments.refunds`, `ledger.withdrawals` | refused or closed to the browser roles; each is asserted with its code |

### 4.4 Two backends for F3's concurrency (slice C)

`verify_local.py` runs each suite through one `psql`, so it cannot produce a race. Slice C adds
`supabase/tests/concurrent_fulfilment.py`, which the harness runs after the suites, and which:

1. opens **three** connections to the same database: a blocker, A and B;
2. the blocker takes the order's row lock (`select … from orders.orders where reference = … for update`) and holds it;
3. A and B each call `payments.fulfil_order` for a **different** delivery of the same order, in their own
   transactions, and neither can proceed past the lock;
4. the blocker commits; A and B unblock and race;
5. the harness reads back: exactly one `fulfilled`, exactly one `settled`, **one** earning, **two** entries, **one**
   purchase entitlement, one `order.fulfilled` audit row.

Two properties are claimed and no more: the outcome is one ledger set, and neither caller saw an error. The *order* in
which A and B proceed is not asserted (that is the scheduler's), and the harness does not claim to measure
contention, latency or lock waits. The same shape then covers the withdrawal reservation (two simultaneous
`request_withdrawal` calls for one balance) and the refund processing (a double `process_refund`), because those are
the other two places a double spend could appear.

If a race ever produces two sets, the harness fails the run and the finding is a defect fixed under D1 — it is not
"flaky" and it is not retried.

### 4.5 The audit contract (F4's cross-check and §14)

One case set asserts, for one of each financial act (fulfilment, settlement, withdrawal decision, payout, refund
decision, refund processing, reconciliation variance), that the `admin.audit_log` row exists with its actor, its
instant, its correlation id where the act has one, and its before/after. Where the act carries no correlation id, the
case records that instead of inventing one.

### 4.6 The evidence sheet, the assessment and the signature

- Slice D adds [SN-FHE-001](../06-SECURITY-AND-QA/FINANCIAL-HARDENING-EVIDENCE.md), one row per §3.3 line, each with
  the exact command, the result, the date and **what it does not prove**. It also carries the §3.2 webhook rows this
  step can cite, marked with their unproven halves.
- Slice D adds **§3.9** to SN-QG-001, the R3 financial assessment, in §3.8's vocabulary (`PASS`, `OPEN`,
  `CONDITIONAL`, `N/A`) and format — a new section rather than an edit to §3.3, so the requirement's wording is not
  bent to fit the evidence (D6).
- Slice E records the signature in §8's **Financial** row and in §9: name, role, date, and any condition in §6's
  shape. **No agent signs it** (D8). If no Finance Controller is available, the row stays empty and the step stays
  `IN PROGRESS` with a State paragraph naming the signature as the only thing left — the same handoff discipline
  every blocked step uses.
- The signature covers F1–F6 **on repository evidence**. It does not cover §4's live transaction, the provider's
  statement, or the fee. Those are recorded `OPEN` beside it and are named in the signed paragraph so no reader can
  mistake the scope (D7).

### 4.7 What is never done here

No ledger entry is written, edited or deleted by a test outside its own fixture's transaction; no hosted migration is
applied (D10); no check is weakened, skipped or retried to make a row pass; no row is marked `PASS` on an
owner-reported figure; no signature is written by an agent; and nothing is claimed as observed in a browser, because
this shell has none.

---

## 5. Slices

| Slice | What lands | Verified by |
|---|---|---|
| **A** (this document) | The plan, the roadmap row `IN PROGRESS` and the resume state | Nothing — documentation only |
| B | `supabase/tests/financial_hardening.sql` as the twenty-second suite: §4.2's boundary matrix through `payments.fulfil_order`, §4.3's tamper matrix as the owning role and as the browser roles, §4.5's audit contract, and one dataset that re-derives F4, F5 and F6 in the same place; registered in `verify_local.py`. Any defect it finds is fixed here with its own migration and case | `SN_PGDATA=/tmp/pgdata-fin python supabase/tests/verify_local.py` **exit 0 over 57 migrations and twenty-two suites** |
| C | `supabase/tests/concurrent_fulfilment.py`: three connections, the blocker-released race for fulfilment, the reservation and the refund, asserting one set in each; called by `verify_local.py` after the suites and failing the run on any second set | The harness's own exit status inside `verify_local.py`'s run, plus the counts it prints |
| D | [SN-FHE-001](../06-SECURITY-AND-QA/FINANCIAL-HARDENING-EVIDENCE.md) with one row per §3.3 line and its unproven half, and SN-QG-001 **§3.9**, the R3 financial assessment | Documentation only, plus the commands it cites being re-run in the same commit |
| E | The sign-off: §8's financial row and §9 filled with the Finance Controller's name, role, date and any condition; this plan to v1.0 `Delivered` or left `IN PROGRESS` with the signature named as the only remaining item; the roadmap row, the resume state and the log | The signature itself, which is a human act and is recorded, not performed |

Each slice is its own commit, pushed before the next begins. A migration is applied to the hosted database only on
the Product Owner's instruction, and this step writes none unless a slice finds a defect (D1, D10).

---

## 6. Decisions

| Ref | Decision | Reason |
|---|---|---|
| D1 | This step adds evidence, not behaviour; a defect found by the new suites is fixed in the slice that found it | The gate's subject is what already exists. Widening the step into features would make the signature cover code nobody planned, and leaving a found defect unfixed would make the row false |
| D2 | §4.2's eight points are the boundary matrix, not a sample | F1's word is "boundaries": 0, 10000, 1, the two rounding directions and a large amount are what a reviewer would ask for. One exact-division case is a control, not a boundary |
| D3 | Concurrency gets its own harness with three real connections and a deterministic blocker-released race | A second sequential call in one session is a replay; calling it concurrency in a comment (as `orders.sql` does) is exactly the kind of claim this step exists to remove. A deterministic race is reproducible; a timing-dependent one is not evidence |
| D4 | The tamper cases run as the table owner, and separately as the browser roles | The owner is the role the jobs and server actions use, so a refusal there is the guarantee that matters; the browser refusals are already relied on by every other suite and are cheap to assert together |
| D5 | Insert-of-a-forged-entry is recorded as outside append-only, not "fixed" by a trigger | Append-only preserves history; it cannot know whether a new row is legitimate. The guards are the function that writes it and the foreign keys. Saying so is better evidence than a trigger that pretends |
| D6 | The gate's verdict goes in a new SN-QG-001 §3.9, and §3.3's wording is left alone | §3.8 set the pattern for an assessment; editing a requirement to match its evidence is how a gate becomes theatre |
| D7 | A row is `PASS` only on reproducible repository evidence; owner-reported and live figures stay `OPEN` or `CONDITIONAL` with the gap named, and the signature says what it covers | The signature is the one artefact that outlives the session. It must not imply that money moved when it did not |
| D8 | Only the Finance Controller signs; an agent records a signature, never writes one | §8's table is a human accountability record. An agent filling it in would make the gate meaningless |
| D9 | A condition must meet §6: named condition, owner, due date, and no "fix later" or "reconcile later" | §6 already forbids the shape that would let a signed gate hide an unclosed financial risk |
| D10 | No hosted migration is applied by this step, and none is written unless a defect needs one | The schema is current at 57; this step's product is evidence. A test asset that changes the hosted schema would make the signature cover a schema nobody reviewed as part of it. (The two defect migrations were applied to the hosted database on 8 December 2026 at the Product Owner's instruction, as P11-7's were: ledger **57 → 59**, latest `20261208120100`, read back.) |

---

## 7. Security cases (for the suites and the harness)

| Ref | Case |
|---|---|
| S1 | The eight boundary points of §4.2 each produce the recorded split, `commission + net = gross`, and a positive net in every accepted case |
| S2 | A rate of 10000 bps is accepted with net 0, and a rate outside 0–10000 is refused by the table's own check |
| S3 | `update` and `delete` on `ledger.entries` are refused `42501` as the owner and as `authenticated`, and the row's amount, description and sequence are unchanged after the attempt |
| S4 | An update of an earning's `commission_minor`, `net_minor` or `gross_minor`, and of an account's `kind`, `owner_account_id` or `currency`, is refused and changes nothing |
| S5 | A `select` on `ledger.entries` as `authenticated` and as `anon` is refused `42501`, and no policy exists to make it succeed |
| S6 | A rewrite of `ledger.reconciliation_snapshots` as the owner is refused; if it is not, the slice fixes it and the case proves the fix |
| S7 | Two deliveries of one order, in two connections released from one lock at the same moment, produce exactly one earning, two entries, one entitlement, one audit row, and one `settled` answer |
| S8 | Two simultaneous `request_withdrawal` calls against one balance reserve once and refuse the second, leaving no reserved money above the balance |
| S9 | A double `process_refund` on one approved refund writes one reversal set, and the second answers as a replay without a second entry |
| S10 | Each financial act's `admin.audit_log` row carries its actor and instant, and its correlation id where the act defines one |
| S11 | In one dataset, the split (F1), the reversal (F6) and the reservation (F5) still yield zero variance from P11-7's report (F4), so the four rows are proven against each other rather than in isolation |
| S12 | No case writes outside its own fixture's transaction, and the suites leave no order, earning, withdrawal or refund open |

---

## 8. Questions for the Product Owner

| Ref | Question | Plan's recommendation | Answer |
|---|---|---|---|
| Q1 | Who holds the Finance Controller role for this signature — the Product Owner (as at R1's release approval on 2026-11-20), or a separate person who should be asked? | The Product Owner signs in that capacity, and the record says so. R1's release approval was signed by the same person, no separate Finance Controller is engaged, and the alternative is a gate that cannot be signed at all | **Answered 8 December 2026 — the recommendation.** Isiaq Mudathir Bolakale signs as Finance Controller in the Product Owner capacity, and SN-QG-001 §8–§9 record the capacity beside the name |
| Q2 | Does the signature cover the repository evidence (F1–F6) now, with §4's live low-value transaction recorded `OPEN` beside it, or does it wait for a live charge? | Sign the repository evidence now and record the live transaction as a separate unsigned row. Waiting would hold a financial gate on provider onboarding that no repository change can complete, and D7 stops the signature from implying money moved | **Answered 8 December 2026 — the recommendation.** The repository evidence is signed now; SN-QG-001 §3.9 and SN-FHE-001 keep §4's live transaction, the provider's statement and the fee `OPEN` beside it |
| Q3 | Is §4.2's boundary set the one finance wants, or is there a specified list to use instead? | The eight points as written. They cover both endpoints, the smallest amount, both rounding directions and a large amount, which is what "at boundaries" can mean for a percentage split | **Answered 8 December 2026 — the recommendation.** The eight points as written, and slice B's suite asserts all of them |
| Q4 | If a row cannot be evidenced, does the step stop, or is a conditional signature acceptable? | Stop, and leave the row `OPEN`. §6 permits a conditional pass only with a named condition, owner and due date, and forbids "reconcile later"; a condition on a financial row would be exactly that | **Answered 8 December 2026 — the recommendation.** No row is signed conditionally: F1–F6 are `PASS` on recorded evidence and F7 is the signature itself; §3.2's live half, §4, §5.1's other prerequisites and §3.6's backup stay `OPEN` or `FAIL` and outside the signature |

**All four answers were given on 8 December 2026, each the plan's recommendation**, so no slice's scope
changed: Q1 and Q2 shape what slice E records, Q3 is what slice B's suite asserts, and Q4 is why §3.9
leaves the unevidenced rows `OPEN` rather than conditioning the gate on them.

---

## 9. What this step does not settle

- **Live money.** No charge has ever been taken (`feature_payments` is `false`), so §4's R3+ production row cannot be
  evidenced and is recorded `OPEN`. F1–F6 are proven against the repository and a local database, not against
  Paystack.
- **The provider's statement and its fee.** P11-7's D2 stands: reconciliation compares our record to our ledger, so a
  fee, a withheld settlement or a transaction the webhook never heard about remains invisible.
- **A rendered screen.** This shell has no browser, so no surface is opened or claimed. The gate's §3.3 rows do not
  require one; the R3 acceptance sheet will.
- **A scheduled run.** No `JOBS_SECRET` exists here, so the reconciliation and settlement workflows are cited, never
  observed running.
- **Provisioning the gate.** §5.1 needs four things to enable payments: this gate, the reconciliation job *running*, a
  documented refund procedure and trained finance. This step can close the first and cite the third; the second and
  fourth are not code.
- **Backups.** §3.6's backup row is `FAIL` — the hosted project records no backup and PITR is not purchased. A signed
  financial gate beside an unrestorable database is a risk the signature should name, and this step cannot fix it.

---

## 10. The slice record

| Slice | Commit | What it left behind |
|---|---|---|
| A | this commit | This plan (SN-FIN-001 v0.1), the roadmap's P11-8 row `IN PROGRESS` and the resume state. **What it proves:** nothing — documentation only. |
| B | this commit | `supabase/tests/financial_hardening.sql` as the twenty-second suite (the eight-point boundary matrix through `payments.fulfil_order`, the tamper matrix as the owner and as the browser roles, the audit contract, the variance formula and one refund re-derived in the same dataset) and its registration in `verify_local.py`, plus the two fixes it found (D1): `20261208120000_fulfilment_zero_commission.sql` and `20261208120100_reconciliation_snapshot_guard.sql`. **What it proves:** `SN_PGDATA=/tmp/pgdata-fin python supabase/tests/verify_local.py` exit 0 over **58 migrations and twenty-two suites**; F1 at eight boundaries including 0 and 10000 bps, F2 as the owning role, and F4/F6 on this suite's own dataset. **Defects found and fixed here:** a commission that rounds to zero could not be written at all (0 bps or a one-minor-unit sale failed the fulfilment with `23514`), and a reconciliation snapshot could be rewritten or deleted by the owning role. |
| C | this commit | `supabase/tests/concurrent_fulfilment.py`, run by `verify_local.py` after the suites over four interactive `psql` sessions: a blocker holds the row lock, two callers issue the act in their own transactions, the harness waits until both are blocked on the lock (`pg_stat_activity`), releases it, and reads the database back. Three races — two deliveries of one order, two withdrawal requests against one balance, two `process_refund` calls on one approved refund. **What it proves:** one earning / two entries / one entitlement / one audit row for the order, one fulfilled answer and one settled; one reservation of 800000 against a 1000000 balance with the second request refused `insufficient_balance`; one reversal set of two debits with both refund callers answering `processed`. `SN_PGDATA=/tmp/pgdata-fin python supabase/tests/verify_local.py` exit 0 with the harness's own cases all `ok`. It claims one outcome and no more: the order in which the callers proceed is the scheduler's and is not asserted. |
| D | this commit | [SN-FHE-001](../06-SECURITY-AND-QA/FINANCIAL-HARDENING-EVIDENCE.md) — one row per §3.3 line with the command, the result, the date and what it does not prove, plus the §3.2 webhook rows, the §4 production row and §6's list of what is evidenced nowhere — and SN-QG-001 **§3.9**, the R3 financial assessment in §3.8's vocabulary. **What it proves:** documentation only; every command it cites was run in this slice (58 migrations, twenty-two suites, the harness's 20 cases). F1–F6 are `PASS`, F7 stays `OPEN` until the signature, and §3.2's live delivery, §4's live transaction, §5.1's other prerequisites and §3.6's missing backup are recorded rather than absorbed. |
| E | this commit | SN-QG-001 §8's **Financial** row and §9 carry the signature: **Isiaq Mudathir Bolakale, Finance Controller in the Product Owner capacity, Kalix Digital Solution, 8 December 2026**, covering §3.3 F1–F6 **on repository evidence** (SN-FHE-001), with the live rows it does not cover named beside it. This plan is v1.0 `Delivered`, the roadmap row is `DONE`, and the resume state and `EXECUTION-LOG` carry the handoff. **What it proves:** the evidence the signature covers, and nothing about money that moved. Both defect migrations are on the hosted database (**57 → 59**, latest `20261208120100`, read back). |
