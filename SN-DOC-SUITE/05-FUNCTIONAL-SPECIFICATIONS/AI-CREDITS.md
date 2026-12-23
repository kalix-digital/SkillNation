# Functional Specification — AI Credits (SN-MOD-024)

| Field | Value |
|---|---|
| Document ID | SN-FS-AIC-001 |
| Module ID | SN-MOD-024 |
| Version | 1.1 |
| Status | Approved — 18 December 2026; amended 23 December 2026 (P15-7 daily free credits) |
| Owner | Product Owner |
| Classification | Internal — Confidential |
| Date | 23 December 2026 |
| Release | R6 (P15-2, P15-5, P15-7) |
| Related | SN-CR-011, SN-SIP-001, SN-DEC-022, SN-FS-AI-001, SN-ADR-028, SN-FS-PAY-001, SN-DBD-001 §13 |

---

## 1. PURPOSE

AI credits let a learner prepay for AI usage in Nigerian Naira through the existing checkout. They are **usage
credits only**: not money, not a cash wallet, not transferable, not withdrawable. This specification defines the
credit unit, the separate credit ledger, purchase, consumption, expiry, refunds and admin controls.

Approved rules (SN-DEC-022): prepaid, non-cash, non-withdrawable, non-transferable; separate credit ledger;
12-month expiry with clear notice; refunds only where law requires; My Wallet shows real receipts and credits, never
a cash balance.

---

## 2. ACTORS

| Actor | Access |
|---|---|
| Learner | View own balance, entries and packages; buy a package; consume credits through AI |
| Instructor | Same as learner; credits are unrelated to instructor earnings |
| Administrator | Manage packages and rate card; issue promotional credits or adjustments with reason; view all ledgers; audit |
| Finance Manager | Read all credit ledgers, package sales, provider cost and margin reports; no package or prompt edits |
| Support Agent | Read balance and entries for a ticket, audited; no adjustments |
| Payment provider | Processes the NGN package payment through the existing order flow; never touches the credit ledger |

---

## 3. DATA OWNED

`ai.credit_accounts`, `ai.credit_entries` (append-only), `ai.credit_lots`, `ai.credit_holds`, `ai.credit_packages`,
`ai.credit_rate_card` and `ai.fx_rates`, specified in SN-DBD-001 §13. No balance column is authoritative: the
balance is derived from entries and lots.

---

## 4. CREDIT UNIT AND PRICE

| Rule | Value |
|---|---|
| Credit unit | **1 credit = ₦1.00 of prepaid AI usage value** (100 kobo). Displayed with the naira symbol and credit count, e.g. "1,250 credits (₦1,250)" |
| Packages | Sold in whole naira through the existing checkout. Default packages: Starter 1,000 credits for ₦1,000; Standard 5,000 for ₦5,000; Pro 10,000 for ₦10,000. Administrators may edit price or size with audit; no package may imply cash value |
| Bonus | No bonus credits are added silently to a purchase. Promotional credits are a separate lot with their own expiry and audit |
| Daily free credits | Every active account receives **5 free credits once per UTC day** (SN-DEC-053). The amount is the audited Administrator control `ai.daily_free_credits`; `0` disables the grant. The grant is lazy and idempotent per account per UTC day (`daily_free:<account>:<UTC date>`): it is claimed when the learner reads their balance or starts an AI run or Studio job. Each daily lot expires at the end of its UTC day, so unused free credits do not carry over and the next day starts with a fresh 5. Daily free credits are usage credits only: no cash value, no transfer, no withdrawal |
| Expiry | Every lot expires **12 months after it is granted** (purchase or promotion). Expiry is shown before purchase and in the balance panel |
| Refunds | Credits are not refundable in cash except where law requires. A failed or reversed purchase returns or reverses the credit lot; unused expired credits are not refunded |
| Cash value | None. No cash-out path exists in any API, console screen or ledger entry. Support scripts state this |

---

## 5. CREDIT LEDGER

### 5.1 Entries

`ai.credit_entries` is append-only. Entry kinds:

| Kind | Direction | When written |
|---|---|---|
| `purchase` | credit | Verified payment for a credit package fulfils |
| `promotional` | credit | Administrator issues a promotional lot, with reason |
| `daily_free` | credit | The account's daily free credits are granted (once per UTC day) |
| `adjustment_credit` | credit | Administrator corrects an error, with reason and audit |
| `hold` | reservation | Before a provider call |
| `capture` | debit | After the run, for the actual cost |
| `release` | reservation release | When a hold is unused after capture or fully released on failure |
| `expiry` | debit | A lot reaches its expiry instant |
| `refund_reversal` | debit | A purchase is refunded or reversed under law or policy |

Entries carry an idempotency key (for example the order reference or run id) so a retry cannot duplicate a grant or
debit. Each entry records amount in credits (integer), lot id where applicable, actor or run id, timestamp and
optional reason. No update or delete is permitted.

### 5.2 Lots and balance

- Purchase or promotion creates a `credit_lot` with `granted_at`, `expires_at = granted_at + 12 months`,
  `remaining` and source entry. A daily free `credit_lot` has source `daily_free` and
  `expires_at = end of its UTC day` (start of the next UTC day), so it renews every day instead of
  lasting 12 months.
- Balance = sum of remaining credits in lots that are live and not expired, minus active holds.
- Debit uses **first-expiry-first-out**: the lot that expires soonest is consumed first.
- Expiry runs as a daily job that writes `expiry` entries for the remaining amount of each expired lot. Expiry
  notice is shown in the balance panel at 30 days and 7 days and sent by in-app notice; no email is sent unless
  the user has enabled service notices.
- A hold cannot exceed the spendable balance. An account with no spendable credits cannot start a run.

### 5.3 Reserve and capture

1. Before the provider call, estimate the maximum cost from the model's per-token price, the prompt size and the
   preset's maximum output tokens. Place a hold for that amount (minimum 1 credit if the estimate is positive).
2. After the provider reports actual usage, convert to credits with the rate card and round **up** to a whole
   credit; minimum 1 credit for a completed run.
3. Capture the actual amount and release the rest of the hold in one transaction. If the actual is higher than
   the hold, capture the hold and record the excess only if the balance can cover it; otherwise the run is
   flagged for review and the excess is absorbed by the platform, not charged as a negative balance.
4. Provider timeout, error or safety refusal releases the hold in full. No capture entry is written.

---

## 6. COST MODEL AND RATE CARD

### 6.1 Provider cost record

Every run stores provider cost in **USD micros** (1 USD = 1,000,000 micros) from the model's token prices and the
image unit price at the time of the run. Daily `ai.usage_daily` aggregates runs, tokens, provider cost and credits
by day, model and preset.

### 6.2 Credit rate formula

The credit charge uses the published rate card, fixed at run start:

```
credit_cost = ceil( provider_cost_usd × fx_rate_ngn_per_usd × (1 + margin_pct) × credits_per_naira )
```

with `credits_per_naira = 1` because 1 credit = ₦1.00. Defaults: `margin_pct = 50%`, `fx_rate_ngn_per_usd` set by
Finance in `ai.fx_rates` and reviewed weekly. A rate card row stores input credits per 1,000 tokens, output credits
per 1,000 tokens and image credits per unit, so the charge can be computed from token counts without a live FX
lookup.

### 6.3 Worked example (illustrative, not a price promise)

Assume a model at **$0.15 per million input tokens** and **$0.60 per million output tokens**, FX **₦1,600/USD** and
the default **50% margin**.

| Item | Calculation | Result |
|---|---|---|
| Input 2,000 tokens | 2,000 ÷ 1,000,000 × $0.15 × ₦1,600 × 1.5 | ₦0.72 |
| Output 500 tokens | 500 ÷ 1,000,000 × $0.60 × ₦1,600 × 1.5 | ₦0.72 |
| Credit charge | ₦1.44 rounded up to whole credits, minimum 1 | **2 credits** |

Provider prices, FX and margin are configuration, not code. Changes are audited with effective time. The Finance
Manager reviews actual margin monthly; a sustained margin below the target or an FX move above 10% triggers a rate
card review.

### 6.4 Cost controls

| Control | Rule |
|---|---|
| Global daily spend cap | `ai.daily_spend_cap_usd`; calls stop before the cap is reached; alerts at 70% and 90% |
| Per-user quotas | Daily credit spend ceiling, requests per minute/hour/day and one active stream at a time |
| Model switches | Each model can be disabled; the kill switch `feature_ai` stops all provider calls |
| Maximum output | Each preset has a maximum output token limit; no unbounded completion |
| Provider budget alert | Configured in the provider console at 70% and 90% of the monthly budget |
| Margin monitoring | Daily cost vs credit revenue report; negative-margin runs flagged |

---

## 7. FUNCTIONAL REQUIREMENTS

| ID | Function | Release |
|---|---|---|
| SN-FS-AIC-F01 | A learner can view balance, lots with expiry dates, holds and an append-only ledger of own entries | R6 |
| SN-FS-AIC-F02 | A learner can buy a package in NGN through the existing checkout; fulfilment grants one lot expiring 12 months after payment | R6 |
| SN-FS-AIC-F03 | A failed, cancelled or unpaid order grants no credits; a duplicate webhook grants once by order reference | R6 |
| SN-FS-AIC-F04 | Before a provider call the orchestrator places a hold; no hold means no provider call | R6 |
| SN-FS-AIC-F05 | A completed run captures actual credits rounded up to a whole credit and releases the unused hold in one transaction | R6 |
| SN-FS-AIC-F06 | A failed or refused run releases the hold in full with zero credits charged | R6 |
| SN-FS-AIC-F07 | Consumption follows first-expiry-first-out across lots | R6 |
| SN-FS-AIC-F08 | A daily job expires lots at 12 months by appending expiry entries; expired credits cannot be spent | R6 |
| SN-FS-AIC-F09 | Ledger entries are append-only; no API, admin screen or SQL role can update or delete them | R6 |
| SN-FS-AIC-F10 | Credits are non-cash, non-transferable and non-withdrawable; no transfer or cash-out endpoint exists | R6 |
| SN-FS-AIC-F11 | Administrator can create/edit packages and the rate card, issue promotional credits and adjustments with a reason, all audited | R6 |
| SN-FS-AIC-F12 | Administrator and Finance can read all credit ledgers, package sales, provider cost and margin reports by day and preset | R6 |
| SN-FS-AIC-F13 | A learner sees expiry notices in the balance panel at 30 and 7 days and an in-app notice | R6 |
| SN-FS-AIC-F14 | Support can read an account's balance and entries for a ticket, audited, without changing them | R6 |
| SN-FS-AIC-F15 | An order for a credit package appears in the learner's purchases with a receipt and is separated from course orders in reporting | R6 |
| SN-FS-AIC-F16 | Every active account receives the daily free credits once per UTC day on first use (balance read, AI run or Studio job); the daily lot expires at the end of that UTC day and renews the next day; unused free credits expire through the daily expiry job; the Administrator controls the amount with audit and `0` disables it | R6 (P15-7) |

---

## 8. SCREENS

| Screen | Content | Controls |
|---|---|---|
| `/ai/credits` (learner) | Balance, package cards, lot expiry list, own ledger table | Buy package → checkout; no cash-out or transfer control |
| `/admin/ai/credits` | Packages, rate card, FX, promo/adjustment form, all ledgers, sales and cost summary | Create/edit package; adjust with reason; export report |
| `/my-wallet` (later learner sample) | Real receipts and AI credit balance; never a cash balance | View only |

---

## 9. BUSINESS RULES

| ID | Rule |
|---|---|
| SN-BR-441 | 1 credit = ₦1.00 of prepaid AI usage value; credits have no cash value and no cash-out path |
| SN-BR-442 | Credits are non-transferable between accounts and cannot be used to buy courses, tips or rewards |
| SN-BR-443 | Every credit lot expires 12 months after grant; expiry is written as an append-only debit |
| SN-BR-444 | Credits are refunded in cash only where law requires; a reversed purchase reverses its lot |
| SN-BR-445 | A hold is placed before a provider call and released in full when the call fails or is refused |
| SN-BR-446 | Capture rounds up to a whole credit with a minimum of 1 credit per completed run |
| SN-BR-447 | First-expiry-first-out consumption; no negative spendable balance |
| SN-BR-448 | Credit entries are append-only with an idempotency key; corrections are new entries with audit and reason |
| SN-BR-449 | Promotional credits are a separate audited lot with no cash value and the same 12-month maximum life |
| SN-BR-450 | The cost margin, FX rate and rate card are configuration with audit; changes apply to future runs only |
| SN-BR-451 | Purchases use the existing order and payment verification path; fulfilment writes the credit lot in the same transaction as the order is marked fulfilled |
| SN-BR-452 | A daily spend cap and per-user quotas stop provider calls before overspend |
| SN-BR-453 | Daily free credits are a separate `daily_free` lot of 5 credits per active account per UTC day (control `ai.daily_free_credits`); the lot expires at the end of that UTC day, does not carry over, cannot be transferred or withdrawn and is consumed first under first-expiry-first-out |

---

## 10. TEST APPROACH

- Unit tests on credit arithmetic (ceil rounding, minimum 1 credit, FEFO lot selection, hold/capture/release,
  expiry, reversal).
- Database suites prove append-only ledger refusals, derived balance, idempotent fulfilment by order reference,
  no negative balance, hold-before-provider order, expiry job and RLS for owner, staff and anonymous.
- Concurrency test: two simultaneous runs against one balance cannot both spend the same credits.
- Payment test: duplicate webhook grants once; failed payment grants none; refund reversal follows policy.
- Checks prove no transfer or cash-out route exists.

---

## 11. ACCEPTANCE CRITERIA

1. A learner buys a package, pays through the existing checkout and receives one lot with a 12-month expiry in
   one transaction with order fulfilment.
2. A completed AI run captures real credits from actual token usage; a failed run charges zero and returns the
   hold.
3. Two concurrent runs cannot overdraw a balance.
4. Expired credits cannot be spent and the expiry entry is append-only.
5. No screen, API or ledger entry allows cash-out or transfer.
6. Provider cost, credit revenue and margin reconcile for a controlled sample of runs in P15-6.

---

## 12. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| Product Owner | Product Owner | Approved 18 December 2026 | 2026-12-18 |
| | Finance Controller | | |
