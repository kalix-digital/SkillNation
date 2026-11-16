# Functional Specification — Payment and Financial System (SN-MOD-009, SN-MOD-010, SN-MOD-011)

| Field | Value |
|---|---|
| Document ID | SN-FS-PAY-001 |
| Module IDs | SN-MOD-009, SN-MOD-010, SN-MOD-011 |
| Version | 1.2 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Finance Controller / Technical Lead |
| Classification | Internal — Confidential |
| Date | 15 November 2026 |
| Related | SN-SRS-001, SN-BM-001, SN-SDD-001, SN-DBD-001, SN-RSK-002/003 |

---

## 1. PURPOSE

Collect money correctly, account for it immutably, pay instructors accurately and keep every naira explainable.

This module covers three linked capabilities:

1. **Payment engine** — orders, provider checkout, verification, fulfilment, refunds.
2. **Financial ledger** — append-only entries, earnings, settlement, balances.
3. **Withdrawals** — requests, approval, payout recording, statements.

---

## 2. ACTORS

| Actor | Access |
|---|---|
| Learner | Create orders, pay, view receipts, request refunds per policy |
| Instructor | View earnings and statements, request withdrawals, manage bank accounts |
| Finance | Approve withdrawals, process refunds, reconcile, configure rules |
| Administrator | Read-only financial views; cannot approve payouts unless finance role |
| System jobs | Settlement promotion, reconciliation snapshots, retries |

---

## 3. CORE PRINCIPLES

| Principle | Consequence |
|---|---|
| Server computes all amounts | Client sends only course and choices |
| Verify before fulfil | Webhook signature plus authoritative provider lookup |
| Fulfil exactly once | Idempotency keyed on provider reference and unique constraints |
| Ledger is append-only | Corrections are reversing entries |
| Balances are derived | No mutable balance column is authoritative |
| Payouts need approval | Human decision with audit record |
| Every state is visible | Learner and instructor see the same facts as finance |

---

## 4. FUNCTIONAL REQUIREMENTS — PAYMENTS

| ID | Function | Detail | Release |
|---|---|---|---|
| SN-FS-PAY-F01 | Create order | Server resolves course price and access type; rejects if already entitled or not purchasable; 30-minute expiry; idempotency key | R3 |
| SN-FS-PAY-F02 | Initialise payment | Creates provider transaction with reference, amount, currency, learner email, callback URL | R3 |
| SN-FS-PAY-F03 | Checkout | Redirect to provider; card, transfer and USSD supported per provider | R3 |
| SN-FS-PAY-F04 | Webhook intake | Verify signature and timestamp; persist raw event with hash; respond 200 for duplicates | R3 |
| SN-FS-PAY-F05 | Authoritative verification | Server lookup of transaction by reference; provider status is final | R3 |
| SN-FS-PAY-F06 | Fulfilment | Single transaction: mark paid, create entitlement, append ledger entries, mark fulfilled | R3 |
| SN-FS-PAY-F07 | Client verification | `POST /orders/{ref}/verify` triggers server re-check; never trusts client claim | R3 |
| SN-FS-PAY-F08 | Receipt | Reference, course, amount, method, timestamp; downloadable | R3 |
| SN-FS-PAY-F09 | Failure handling | Record failure reason where known; allow retry with the same order until expiry | R3 |
| SN-FS-PAY-F10 | Refund processing | Validate policy (window, progress), approve, call provider refund, append reversal entries, revoke entitlement per policy | R3 |
| SN-FS-PAY-F11 | Purchase history | Chronological orders with status and receipt link | R3 |
| SN-FS-PAY-F12 | Provider events timeline | Admin view of every event with signature validity and outcome | R3 |

---

## 5. FUNCTIONAL REQUIREMENTS — LEDGER

| ID | Function | Detail | Release |
|---|---|---|---|
| SN-FS-PAY-F20 | Append sale entries | On fulfilment: gross, commission, instructor earning, recorded in one balanced set | R3 |
| SN-FS-PAY-F21 | Commission capture | Rate stored per sale; platform-owned courses record 100% platform share | R3 |
| SN-FS-PAY-F22 | Earning state | `pending` at fulfilment; `available` after settlement window | R3 |
| SN-FS-PAY-F23 | Balance derivation | Available balance = credits − debits − reserved withdrawals | R3 |
| SN-FS-PAY-F24 | Earnings statement | Per-transaction list: date, course, gross, commission, net, state | R3 |
| SN-FS-PAY-F25 | Reversal | Refund or chargeback creates reversal entries referencing the original | R3 |
| SN-FS-PAY-F26 | Settlement job | Hourly job promotes earnings whose holding period elapsed | R3 |
| SN-FS-PAY-F27 | Reconciliation report | Period totals: provider settlement, ledger revenue, commission, payouts, variance | R3 |
| SN-FS-PAY-F28 | Immutability enforcement | Table grants prevent update/delete; trigger raises on attempt | R3 |

---

## 6. FUNCTIONAL REQUIREMENTS — WITHDRAWALS

| ID | Function | Detail | Release |
|---|---|---|---|
| SN-FS-PAY-F30 | Request withdrawal | Amount ≥ minimum and ≤ available; bank account required and verified | R3 |
| SN-FS-PAY-F31 | Reserve funds | Request creates a reservation preventing double spending | R3 |
| SN-FS-PAY-F32 | Review queue | Finance sees instructor, amount, verified bank details, balance, history | R3 |
| SN-FS-PAY-F33 | Approve or reject | Reason mandatory on rejection; actor and timestamp recorded | R3 |
| SN-FS-PAY-F34 | Record payout | Provider transfer reference, method, timestamp; state becomes `paid` | R3 |
| SN-FS-PAY-F35 | Failure recovery | Failed payout releases reservation and notifies instructor with reason | R3 |
| SN-FS-PAY-F36 | Statement export | CSV of earnings and withdrawals for a period | R3 |
| SN-FS-PAY-F37 | Bank account verification | Name match required; change of details forces re-verification | R3 |

---

## 7. BUSINESS RULES

| ID | Rule |
|---|---|
| SN-BR-601 | The platform never holds learner funds as a wallet; balances exist only after provider settlement |
| SN-BR-602 | Amounts are computed server-side in minor units; client-supplied amounts are rejected |
| SN-BR-603 | One provider reference maps to at most one order and one fulfilment |
| SN-BR-604 | Entitlement is granted only inside the same transaction as ledger entries |
| SN-BR-605 | Commission rate is snapshotted at order creation and cannot be changed retroactively |
| SN-BR-606 | The instructor share equals gross minus commission; the split always sums exactly |
| SN-BR-607 | Earnings cannot be withdrawn before settlement |
| SN-BR-608 | Withdrawals require a verified bank account matching the instructor's legal name |
| SN-BR-609 | Every withdrawal requires finance approval before payout |
| SN-BR-610 | Refund amount cannot exceed the paid amount for an order |
| SN-BR-611 | A refund after withdrawal may produce a negative balance, offset by future earnings |
| SN-BR-612 | Ledger and audit entries are never edited or deleted |
| SN-BR-613 | Failed payments do not create ledger entries of any kind |
| SN-BR-614 | Provider fees are deducted from the gross before the instructor split (platform bears processing) |

---

## 8. FULFILMENT ALGORITHM (NORMATIVE)

```
on webhook(event):
  if not verifySignature(event): reject(401); log; stop
  store(event, hash)                     # duplicate hash → stop, return 200
  order = findOrder(event.reference)
  if order is None: log; return 404
  tx = providerLookup(event.reference)   # authoritative
  if tx.status != success: markPending(order); return 200
  if tx.amount != order.amount or tx.currency != order.currency:
      raise ALERT(amount_mismatch); return 200    # never fulfil mismatched amounts
  transaction:
      lock(order)
      if order.status == fulfilled: return 200    # idempotent
      markPaid(order, tx)
      createEntitlement(order, source=purchase)
      appendLedgerSet(order)                      # gross, commission, earning
      markFulfilled(order)
  enqueue(receiptEmail, instructorNotice)
  return 200
```

---

## 9. LEDGER ENTRY SETS

### 9.1 Instructor sale (₦10,000, 25% commission)

| Account | Type | Direction | Amount |
|---|---|---|---|
| Learner receivable → cleared | sale | credit | 10,000 |
| Platform revenue | commission | credit | 2,500 |
| Instructor payable | earning | credit | 7,500 |

### 9.2 Refund of the same sale

| Account | Type | Direction | Amount |
|---|---|---|---|
| Platform revenue | reversal | debit | 2,500 |
| Instructor payable | reversal | debit | 7,500 |
| Learner refund clearing | refund | debit | 10,000 |

Reversal entries reference `reverses_entry_id` of the originals.

### 9.3 Withdrawal of ₦7,500

| Account | Type | Direction | Amount |
|---|---|---|---|
| Instructor payable | payout | debit | 7,500 |
| Payout clearing | payout | credit | 7,500 |

---

## 10. STATES

```
order:  created → pending → paid → fulfilled → refunded
                   └→ expired | abandoned
earning: pending → available → withdrawn
                      └→ reversed
withdrawal: requested → approved → paid
                    └→ rejected          └→ failed
```

---

## 11. CONFIGURATION (ADMIN)

| Key | Approved default (15 Nov 2026) | Decision ref |
|---|---|---|
| `commission_rate_bps` | 2500 (25%) | A4, revised 16 Nov 2026 |
| `settlement_days` | 7 | D2 |
| `min_withdrawal_minor` | 500,000 (₦5,000) | D3 |
| `refund_window_days` | 7 | D5 |
| `refund_max_progress_percent` | 30 | D5 |
| `feature_payments` | false until R3 gate | — |
| `min_price_minor` / `max_price_minor` | per business decision | C3 |

---

## 12. VALIDATION AND ERRORS

| Condition | Response |
|---|---|
| Order for unpaid course | `409 course_not_published` |
| Duplicate order within idempotency window | Return existing order |
| Amount mismatch from provider | Do not fulfil; alert finance; order stays pending |
| Webhook signature invalid | `401`; log as suspicious |
| Withdrawal above available | `409 insufficient_balance` with exact shortfall |
| Withdrawal below minimum | `422 amount_below_minimum` with minimum stated |
| Bank account unverified | `403 bank_account_unverified` |
| Refund outside policy | `409 refund_not_eligible` with reason |
| Payout without approval | `403 approval_required` |

---

## 13. RECONCILIATION

Daily job writes a snapshot: provider settlement total, ledger sale total, commission total, payout total,
refund total, variance. Any non-zero variance raises an alert to finance with the affected references. Monthly
reconciliation is signed off in the [Release History](../10-PROJECT-CHANGE-AND-RELEASE-LOGS/RELEASE-HISTORY.md)
process notes.

---

## 14. AUDIT AND RETENTION

- Every financial state change records actor, timestamp, correlation ID and before/after state.
- Provider events retained 2 years; ledger and payout records ≥ 7 years.
- Learner receipts remain accessible after account deactivation.

---

## 15. ACCEPTANCE CRITERIA

1. Card and transfer purchases both fulfil correctly with server-side verification.
2. Replaying the same webhook five times produces one entitlement and one ledger set.
3. Commission is exactly 25% of the paid amount and instructor share is the remainder.
4. A refund reverses the ledger and corrects the instructor balance.
5. Withdrawal requires approval; approval records the payout reference.
6. The reconciliation report shows zero variance for a period with no incidents.
7. No financial endpoint accepts a client-supplied amount.

---

## 16. DECISION STATUS — ALL APPROVED 15 NOVEMBER 2026

> Every item below is approved and binding. **D1 is now closed: Paystack is the primary provider** (selected
> 16 November 2026), with Flutterwave retained only as contingency if Paystack onboarding or availability fails.
> Commission was revised to 25% on 16 November 2026. Source: SN-DEC-REG-001 v3.0.

| Ref | Question | Proposed |
|---|---|---|
| D1 | Primary provider | Evaluate Paystack and Flutterwave; pick one for launch |
| D2 | Settlement period | 7 days |
| D3 | Withdrawal methods and minimum | Bank transfer, ₦5,000 |
| D4 | Approval on every withdrawal | Yes |
| D5 | Refunds | Yes, 7-day window, ≤ 30% progress |

---

## 17. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Finance Controller | | |
| | Technical Lead | | |
| | Project Sponsor | | |
