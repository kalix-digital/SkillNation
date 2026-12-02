# SN-DEC-019 — Waive R2's Paid-Course Criterion to R3

| Field | Value |
|---|---|
| Document ID | SN-DEC-019 |
| Title | Waive Release 2's paid-course acceptance criterion to Release 3 |
| Version | 0.2 |
| Status | **Approved — 2 December 2026.** Signed by the Product Owner (§7); R2's criterion 2 is now the free course, with the paid course deferred to R3 |
| Owner | Product Owner |
| Classification | Internal — Confidential |
| Date | 2 December 2026 |
| Approval authority | Product Owner (SN-DEC-REG-001 §14 item 3 — product scope). The baseline pricing and commission values in SN-DEC-REG-001 §3 are **not** touched, so no Sponsor signature is needed |
| Related | SN-REL-001 §4 AC2, SN-PRD-001 §7.2 item 2, SN-PRD-ROADMAP-001 §3, SN-ICA-001 D2, SN-QG-001 §3.1, SN-ACC-002 §7, SN-RTM-001 |

---

## 1. THE QUESTION

Release 2's second acceptance criterion asks for a paid course that the suite forbids anyone from producing in
Release 2. Should R2 keep failing a criterion it cannot fix, or should the paid half be deferred to R3 in writing?

---

## 2. WHAT THE SUITE SAYS TODAY

Three documents state the criterion, and one approved decision makes half of it impossible:

| Document | Says | Position |
|---|---|---|
| [SN-REL-001](../09-IMPLEMENTATION-ROADMAP/RELEASE-PLAN.md) §4, criterion 2 | *"An approved instructor publishes a free course and a paid course (paid purchases remain disabled)."* | Not achievable in R2 |
| [SN-PRD-001](../02-PRODUCT-AND-BUSINESS/PRD.md) §7.2, item 2 | *"An approved instructor can create, submit and (once approved) publish a free and a paid course."* | Not achievable in R2 |
| [SN-PRD-ROADMAP-001](../02-PRODUCT-AND-BUSINESS/PRODUCT-ROADMAP.md) §3, exit criteria | *"an approved instructor publishes a free and a paid course"* — while §2 says *"Paid course pages may exist but purchases are disabled until R3."* | **Self-contradictory** |
| [SN-ICA-001](../09-IMPLEMENTATION-ROADMAP/P10-3-INSTRUCTOR-AUTHORING-PLAN.md) D2 — approved | *"Created `free` with `price_minor = 0`; F07/F08 are not exposed"* — because *"an instructor cannot price a course before there is an order path"*; paid courses and prices are R3 | Approved, and it blocks pricing |

The contradiction is not a defect in the implementation. `SN-ICA-001` D2 was the correct call: with no order path, a
price field would collect money the platform cannot take. The defect is in the acceptance criterion, which asks in
December for the thing the same suite schedules for R3.

**Cost of leaving it open.** Every R2 gate reading inherits it: SN-QG-001 §3.1's *"PRD acceptance criteria met and
demonstrated"* row cannot become `PASS`, the R2 release-candidate row in SN-REL-HIST-001 cannot close, and
SN-ACC-002 §7 records criterion 2 as blocked rather than testable. Nothing in the repository can fix it, so the gate
would stay open for a reason no work can address.

---

## 3. OPTIONS

| # | Option | What it requires | Assessment |
|---|---|---|---|
| A | Keep the criterion as written and record R2 as failing it | Nothing — the status quo | The contradiction stays open, and the R2 gate can never pass on grounds R2 is forbidden to satisfy. Rejected as a non-decision |
| B | **Waive the paid half to R3 in writing** | Annotation of SN-REL-001 §4 AC2, SN-PRD-001 §7.2 item 2 and SN-PRD-ROADMAP-001 §3's exit criteria; no code, migration or endpoint change; `SN-ICA-001` D2 unchanged | **Recommended.** R2's criterion becomes what R2 actually delivers, and R3's own §5 AC1 already carries the purchase |
| C | Expose pricing in R2 with purchases disabled, meeting the sentence literally | Reversal of approved `SN-ICA-001` D2 (a change request under SN-CR-REG-001), a price field with validation, an order path that does not exist, and commission settings at R3 (`SN-DEC-A4`) | Satisfies the wording and defeats its purpose: a priced course nobody can buy, at the cost of reversing an approved decision and building work no roadmap row owns |
| D | Move all of criterion 2 to R3 | The free-course half deferred too | Removes a deliverable R2 has already shipped — free course creation, submission, approval and publication (SN-API-043…049, SN-API-105) |

---

## 4. DECISION (APPROVED)

**Option B — approved 2 December 2026.** Release 2's criterion 2 becomes:

> 2. An approved instructor publishes a free course. The paid course is deferred to Release 3 by SN-DEC-019.

The deferral is scoped to R2 and to the paid half only. Everything else in §4 stands unchanged: criterion 1
(application and decision with a reason), criterion 3 (an incomplete course cannot be submitted), criterion 4
(no instructor sees another's courses, students or earnings — with earnings also `N/A` until R3 by SN-ICA-001's
carry-forward, which this decision does **not** waive and instead records as the same R3 deferral), criterion 5
(structural edits trigger re-review) and criterion 6 (revocation unlists courses and preserves learner access).

---

## 5. WHAT THE WAIVER CHANGES, AND WHAT IT DOES NOT

**Changes:** the recorded acceptance state of R2 criterion 2, and the three documents named in §3 option B, with a
pointer rather than a rewritten historical sentence.

**Does not change:** `SN-ICA-001` D2 or its approved rationale; the schema (no `price_minor` above 0 in R2); the
`free` access type; the 25% commission or any baseline value in SN-DEC-REG-001 §3; SN-FR-056; criteria 1 and 3–6;
and R3's inclusion and scope, which already includes orders, checkout, providers, the ledger and refunds.

**Evidence consequence (now in force).** SN-ACC-002 records criterion 2's paid half as `N/A — SN-DEC-019` and its free
half as testable (B.1–B.12 and C.4–C.7). SN-QG-001 §3.1's *"PRD acceptance criteria met and demonstrated"* row is
assessable against the amended criterion. The `SN-TEST` cases for paid pricing keep their R3 target.

---

## 6. EXPIRY

The waiver is valid **for Release 2 only** and lapses when R3 begins. It cannot be carried into R3: R3's own
criterion 1 requires a card and a bank-transfer purchase to fulfil correctly with entitlement granted only after
verification, and criterion 3 requires exactly one entitlement and one ledger set. If R3 opens without an order path,
this waiver cannot be renewed without a new decision under SN-DEC-REG-001 §14.

---

## 7. APPROVAL

| Date | Decision | Approved by | Signature |
|---|---|---|---|
| 2 December 2026 | Option B — R2's paid-course criterion deferred to R3 | **Isiaq Mudathir Bolakale**, Product Owner, Kalix Digital Solution | I. M. Bolakale |

**Signed.** The decision is binding for Release 2: SN-REL-001 §4 criterion 2 reads as the free course, and the paid
course belongs to R3 under that release's own criterion 1. The pointers in SN-REL-001, SN-PRD-001 and
SN-PRD-ROADMAP-001 record the signature, and the decision is logged in SN-DEC-REG-001 §11 and §15.
