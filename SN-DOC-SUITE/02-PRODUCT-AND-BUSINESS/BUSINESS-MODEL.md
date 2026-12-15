# Business Model — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-BM-001 |
| Title | Business Model |
| Version | 1.3 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Finance Controller / Product Owner |
| Classification | Internal — Confidential |
| Date | 18 December 2026 |
| Related | SN-BRD-001, SN-MRD-001, SN-PRD-001, SN-FS-PAY-001, SN-SIP-001 |

---

## 1. PURPOSE

This document defines how SkillNation creates, delivers and captures value: revenue streams, unit economics,
commission mechanics, settlement and payout rules, cost structure and the assumptions behind them.

Financial figures are illustrative models for decision-making, not forecasts. Currency is Nigerian Naira (₦)
unless stated.

---

## 2. VALUE CREATION

| Participant | Gives | Receives |
|---|---|---|
| Learner | Money for premium courses, attention for free courses | Structured courses, progress, assessment, certificates |
| Instructor | Course content, teaching quality, own audience | Distribution, delivery infrastructure, payments, earnings |
| Advertisers | Advertising spend | Placement in eligible free-learning areas |
| Kalix (platform) | Capital, platform, moderation, support, trust | Course margin, commission revenue, advertising revenue |

The ecosystem compounds: free courses and referrals bring learners, learners become buyers, buyers attract
instructors, instructors bring their own audiences.

---

## 3. REVENUE STREAMS

### 3.1 Platform-owned course sales

Kalix produces and owns courses published under the platform. Revenue belongs entirely to the platform subject
to payment processing costs.

| Item | Value |
|---|---|
| Unit price (illustrative) | ₦10,000 |
| Payment processing fee (illustrative 1.5% + ₦100) | ₦250 |
| Net revenue to platform | ₦9,750 |

### 3.2 Instructor course commissions

Instructor courses generate a configurable platform commission. The **approved** default is **25%** (decision A4, revised to 25% on 16 November 2026), configurable by
administrators with the rate snapshotted per sale.

| Description | Amount |
|---|---|
| Course price | ₦10,000 |
| Platform commission (25%) | ₦2,500 |
| Instructor earnings (75%) | ₦7,500 |
| Payment processing fee (illustrative) | ₦250 |
| Net to platform after processing | ₦2,250 |

**Commission rules:**

- The commission rate is captured per sale, so later rate changes do not alter historical earnings.
- Rate may be configured globally and overridden per course or per instructor by administrators.
- Platform-owned courses are recorded at 100% platform share.
- Commission applies to the net course price after any approved discount (discounts deferred at launch).

### 3.3 Advertising

Advertising appears only in eligible free-learning areas: public pages, free course listings, and free lesson
surrounds. It is explicitly excluded from paid lesson players (SN-BR-016).

| Item | Position |
|---|---|
| Provider | Google AdSense or equivalent (to be evaluated) |
| Placement | Free areas only |
| Revenue model | Impression and click based |
| Constraint | Must not obstruct learning or violate learner privacy commitments |

### 3.4 Future revenue (not launch)

Corporate training accounts, subscriptions/memberships, bundles, affiliate income, paid design services,
instructor promotional services and enterprise licensing. Each requires a change request and its own business
case. SN-DEC-039 keeps these streams off until a later decision.

### 3.5 Studio Vision revenue (approved 18 December 2026, SN-CR-011)

| Stream | How it works | Control |
|---|---|---|
| AI credits | Prepaid usage credits bought in NGN packages through the existing checkout; consumed by AI runs and Design Studio work | Non-cash, non-withdrawable, non-transferable; separate credit ledger; valid 12 months with clear notice; refunds only where law requires (SN-DEC-022) |
| Sponsorships and partnerships | Sponsor free learning areas, challenges or the free-course reward pool | Recorded in the ledger; funded-pool rule: distribute only money actually received (SN-DEC-024) |
| Paid courses and commission | Unchanged: platform course sales and instructor commission at the 25% default | Keep 25% default, configurable per course/instructor (SN-DEC-023) |
| Advertising | Free areas only, never in paid lesson players | Unchanged from §3.3 |

The Knowledge Library does not sell resources (SN-DEC-025). Affiliate income, corporate training and paid design
services stay off for now (SN-DEC-039). The free-course reward pool is funded only from recorded money received and
is built in Release 9 after a finance specification.

---

## 4. UNIT ECONOMICS — ILLUSTRATIVE MODEL

Assumptions: average paid course price ₦8,000; blended payment cost 2.5%; instructor mix 60% of course units;
commission 25%; refund rate 4%.

| Line | Per paid order (blended) |
|---|---|
| Gross course revenue | ₦8,000 |
| Payment processing | −₦200 |
| Instructor share (60% of orders × 75%) | −₦3,600 |
| Platform gross contribution | ₦4,200 |
| Refund provision (4%) | −₦320 |
| Support and delivery cost allocation | −₦350 |
| **Platform net contribution per paid order** | **≈ ₦3,530** |

Break-even requires enough paid orders to cover fixed platform operating costs. Fixed costs are listed in
Section 7; the volume required is set in the financial model maintained by Finance.

**Sensitivity:** every 1,000 paid orders per month at this contribution yields ≈ ₦3.5m monthly contribution
before fixed costs. This sensitivity is illustrative and must be recomputed once real prices, refund rates and
processing fees are known.

---

## 5. FREE COURSE AND REFERRAL ECONOMICS

Referral unlocking is an acquisition mechanism, not a revenue line. Its economics:

| Item | Value |
|---|---|
| Cost of a free enrolment | Hosting and bandwidth only |
| Cost of a qualified referral | Near zero cash; risk of low-quality accounts |
| Value of a qualified referral | A verified user exposed to the catalogue, with an email address |
| Risk | Fraudulent accounts unlock content without real audience value (SN-RSK-001) |

**Controls required before enabling referrals (R4):**

1. Referrals qualify only after email verification and configured conditions (SN-BR-006).
2. One attributed referrer per account; no retroactive attribution.
3. Device and network signals recorded for anomaly review.
4. Thresholds set per course by administrators.
5. Unlock revocation procedure for confirmed fraud.

---

## 6. MONEY FLOW

```
Learner ──► Payment provider ──► Platform account (settlement)
                                     │
                                     ├─► Platform commission + processing fees
                                     ├─► Instructor earnings (ledger: pending → available)
                                     └─► Refund reserves
Instructor request ──► Admin approval ──► Bank transfer payout ──► Ledger payout entry
```

### 6.1 Settlement rules (approved 15 November 2026)

| Rule | Approved value | Decision ref |
|---|---|---|
| Earnings recorded at payment verification | Immediately, state `pending` | R3 |
| Settlement holding period | 7 days | D2 |
| Withdrawal minimum | ₦5,000 | D3 |
| Payout method | Nigerian bank transfer | D3 |
| Administrative approval required | Yes, every withdrawal | D4 |
| Refund window | 7 days from purchase, limited consumption | D5 |
| Processing fee bearer | Platform (deducted before instructor split) | D5-adjacent |

### 6.2 Refund and chargeback treatment

- Approved refund → reversal entry reducing platform commission revenue and instructor earning.
- If the instructor's earning is already withdrawn, the balance may go negative; future earnings offset it.
- Chargeback → provider debit recorded as an expense entry plus reversal; repeat abuse triggers account review.
- Every reversal references the original order and ledger entry for audit.

---

## 7. COST STRUCTURE

### 7.1 Fixed / recurring

| Cost | Nature | Notes |
|---|---|---|
| Hosting and compute | Monthly | Vercel plan scaled to traffic |
| Database, auth, storage | Monthly | Supabase plan; grows with data volume |
| Video streaming and storage | Usage-based | Largest variable cost; driven by watch hours |
| Transactional email | Usage-based | Verification, resets, notifications |
| Monitoring and error tracking | Monthly | Error tracking plus uptime monitoring |
| Analytics | Monthly or free tier | Privacy-conscious solution |
| Domain, certificates, tooling | Annual | Low |
| Payment provider fees | Per transaction | Deducted at source |
| Support and operations staff | Monthly | Human cost |
| Content production | Per course | One-off per flagship course |
| Legal and accounting | Periodic | Contracts, tax, compliance |

### 7.2 Cost drivers to watch

1. **Video egress** — the dominant marginal cost per learner; mitigated by adaptive streaming, sensible bitrates,
   and provider choice.
2. **Payout transfer fees** — fixed per transfer; mitigated by a withdrawal minimum.
3. **Support volume** — driven by payment failures and content issues; mitigated by clarity and self-service FAQ.
4. **Refund rate** — a quality signal as much as a cost.

---

## 8. PRICING POLICY

| Rule | Statement |
|---|---|
| Currency | NGN at launch; stored per price with currency code |
| Price bounds | Instructors set prices within administrator-defined minimum and maximum |
| Free courses | Allowed for any approved instructor, subject to platform policy |
| Referral-restricted free courses | Configured per course by administrators |
| Price changes | Apply to future purchases only (SN-BR-011) |
| Discounts | Deferred beyond R3 |
| Refunds | Per published refund policy |
| Tax | Prices displayed inclusive of applicable taxes; tax handling confirmed with accountant |

---

## 9. FINANCIAL CONTROLS REQUIRED IN PRODUCT

| Control | Requirement |
|---|---|
| Append-only ledger | Every movement is an immutable entry (SN-FR-080…086) |
| Per-sale commission capture | Rate stored with the sale |
| Idempotent fulfilment | One payment reference yields one entitlement and one ledger set |
| Reconciliation | Provider settlement totals compared to ledger totals |
| Withdrawal approval | Human approval with audit record |
| Bank detail verification | Name match before first payout and on change |
| Segregation of duties | Finance approval separate from platform administration where staffing permits |
| Reporting | Monthly revenue, commission, refund and payout statements |

---

## 10. KEY BUSINESS ASSUMPTIONS

| ID | Assumption | Impact if wrong |
|---|---|---|
| SN-ASM-002 | Free registration; revenue from premium and commission | Pricing and funnel redesign |
| SN-ASM-003 | 25% default commission | Instructor supply and revenue both shift |
| SN-ASM-004 | 7-day settlement | Cash flow and clawback exposure change |
| SN-ASM-005 | ₦5,000 withdrawal minimum | Payout cost per naira changes |
| SN-ASM-006 | 7-day refundable window | Reversal volume and instructor trust |
| SN-ASM-019 | Provider fees ≈ 1.5% + ₦100 | Unit economics; reprice if higher |

---

## 11. SCENARIOS

| Scenario | Description | Implication |
|---|---|---|
| Conservative | Low conversion, catalogue mostly free, few instructors | Fixed costs must stay minimal; delay paid ads |
| Base | 4% conversion, growing instructor catalogue | Model in Section 4 holds; reinvest in content |
| Optimistic | 7%+ conversion with strong instructor supply | Add categories, consider subscriptions early |
| Adverse | High refunds and referral fraud | Tighten qualification, raise thresholds, pause campaigns |

Each scenario is re-run by Finance at the end of every release with actual data.

---

## 12. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Finance Controller | | |
| | Project Sponsor | | |
| | Product Owner | | |
