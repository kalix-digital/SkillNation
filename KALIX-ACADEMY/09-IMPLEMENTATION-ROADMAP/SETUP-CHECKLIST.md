# Setup Checklist — What Still Needs a Human

| Field | Value |
|---|---|
| Document ID | SN-CHK-001 |
| Title | Setup Checklist (Human Tasks) |
| Version | 1.0 |
| Status | Draft — Awaiting Stakeholder Action |
| Owner | Product Owner |
| Classification | Internal — Confidential |
| Date | 16 November 2026 |
| Related | SN-IMP-001, SN-REL-001, SN-DEC-REG-001, SN-LEG-001 to SN-LEG-005 |

---

## 1. WHAT THIS IS

The documents are finished and every decision is recorded. What remains is **not writing** — it is opening accounts,
confirming company details and getting professional sign-off. This page lists those tasks in the order they must
happen, and who owns each one.

Nothing here is code. Work top to bottom; steps 1–5 you can start today, 6–7 run in parallel, 8 is the go/no-go.

---

## 2. THE CHECKLIST

| # | Task | Why it is needed | Owner | Typical time | Blocks |
|---|---|---|---|---|---|
| 1 | **Confirm company details**: CAC registration number, registered address, official support email, state of registration | These fill the `{bracketed}` gaps in the [Terms](../08-LEGAL-AND-COMPLIANCE/TERMS-OF-SERVICE.md), [Privacy Policy](../08-LEGAL-AND-COMPLIANCE/PRIVACY-POLICY.md), [Instructor Agreement](../08-LEGAL-AND-COMPLIANCE/INSTRUCTOR-AGREEMENT.md) and [Refund Policy](../08-LEGAL-AND-COMPLIANCE/REFUND-POLICY.md). Paystack's verification checks the same details, so they must match exactly. | **You** | 1 day (same day if already registered) | Paystack KYC, legal sign-off, receipts |
| 2 | **Open a Paystack business account**: complete business verification, add the settlement bank account, copy the test and live keys into your secret store | Paystack is the chosen provider (ADR-025). Without a verified merchant account no learner can pay and no instructor can be paid. | **You** | 2–7 days (verification queue) | R3 — all payments and payouts |
| 3 | **Create the hosting and database accounts**: a Supabase project (database, login, file storage) and a Vercel project (website hosting) | These are the platform the site runs on. Free tiers are enough to build on. Create them under a company-owned email, not a personal one. | **You** | About 1 hour | R1 start |
| 4 | **Set up the sending email domain**: a transactional email service plus DNS records for the domain | Verification emails, password resets and receipts must not land in spam. Sending from a verified domain also protects the brand. | **You** | 1–2 days (DNS propagation) | R1 notifications |
| 5 | **Open the video account** — only before the first *paid* course: Cloudflare Stream (recommended) or Bunny Stream (cheaper) | Free and preview lessons use YouTube and need no account (ADR-009). Paid lessons need a provider that issues expiring playback links. | **You** (approve the provider) | About 1 hour | R3 paid video only — **not R1** |
| 6 | **Legal review**: a Nigerian lawyer reads and edits the four public policies and the instructor agreement, fills the entity gaps, and confirms whether NDPA registration and a named data protection officer are required | The policies are drafts written for review, not for publication. They also decide your refund, takedown and data-protection exposure. | **Your lawyer** | 1–2 weeks | Public launch |
| 7 | **Tax and payout treatment**: confirm VAT on course sales, how commission income is declared, and whether tax is withheld on instructor payouts; agree the receipt wording | Getting this wrong means repricing, reissuing receipts, or unexpected liability once real money moves. | **Your accountant** | About 1 week | R3 payouts and invoicing |
| 8 | **Approve the Readiness Gate (G-11)**: a formal "yes, start building" | The suite deliberately does not authorise implementation. This signature is the switch. | **You** | One meeting | Everything after this page |
| 9 | **Build R1 → R5** as specified | Implementation follows the [Implementation Plan](IMPLEMENTATION-PLAN.md) and [Release Plan](RELEASE-PLAN.md). | **Me**, on your instruction | Per plan | — |

---

## 3. WHAT I NEED FROM YOU, AND HOW TO HAND IT OVER

- **Never paste keys, passwords or tokens into this chat.** Put them in a local `.env` file and in the hosting
  provider's secret settings; I will write the code to read them from there.
- For steps 2–5 the only thing I need from you is confirmation that the account exists. I do not need to log in.
- For step 1, a single message with the exact registered name, RC number, address and support email is enough — I will
  place them into every document that currently shows a bracketed placeholder.

---

## 4. WHAT CAN SAFELY WAIT

| Task | Can wait until | Why that is safe |
|---|---|---|
| Streaming account (step 5) | Just before the first paid course | R1 and R2 ship free and instructor-authored content only; YouTube covers free lessons |
| Referral, certificate and advertising features | R4 | All three sit behind feature flags that stay off until their gate passes |
| NDPA registration and DPO appointment | After the lawyer's opinion | The obligation depends on the volume and type of data you process |
| Second payment provider (Flutterwave) | Only if Paystack fails you | The adapter boundary already exists, so it is a configuration task, not a rebuild |

---

## 5. STATUS

| # | Task | Done |
|---|---|---|
| 1 | Company details confirmed | ☐ |
| 2 | Paystack merchant account verified | ☐ |
| 3 | Supabase and Vercel projects created | ☐ |
| 4 | Sending domain verified | ☐ |
| 5 | Streaming provider approved | ☐ |
| 6 | Legal review complete | ☐ |
| 7 | Tax treatment confirmed | ☐ |
| 8 | Gate G-11 approved | ☐ |

---

## 6. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Project Sponsor | | |
