# Compliance Register — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-LEG-005 |
| Title | Compliance Register |
| Version | 1.3 |
| Status | Draft — Requires Legal Review |
| Owner | Legal Reviewer |
| Classification | Internal — Confidential |
| Date | 18 December 2026 |
| Related | SN-LEG-001, SN-LEG-002, SN-LEG-003, SN-LEG-004, SN-SEC-001 |

> **Status note:** Obligations listed are the operating assumptions of the project team pending confirmation by
> qualified Nigerian counsel. This document does not constitute legal advice.
>
> **Revision 1.3 (18 December 2026, P14-7):** recorded the Release 5 privacy/legal review: copyright status for the
> Knowledge Library and blog, Free Tools device-only processing, Library aggregate counters, blog bookmarks and
> content-management audit. Legal Reviewer sign-off remains pending.

---

## 1. PURPOSE

Track the legal, regulatory and contractual obligations SkillNation must satisfy, the evidence of compliance, the
owner and the review cadence.

---

## 2. REGULATORY OBLIGATIONS

| ID | Area | Obligation (working interpretation) | Evidence required | Owner | Status |
|---|---|---|---|---|---|
| CMP-01 | Data protection (NDPA 2023) | Lawful basis for processing; privacy notice; data subject rights handling; security safeguards; breach notification | Published privacy policy; request process; security controls; incident procedure | Legal + Technical Lead | Draft in place — review pending |
| CMP-02 | Data protection registration | Confirm whether registration/filing with the Nigeria Data Protection Commission is required and complete it | Filing record | Legal | Not started |
| CMP-03 | Data protection officer | Confirm whether a DPO or privacy officer designation is required | Designation record | Legal | Not started |
| CMP-04 | Consumer protection (FCCPC) | Clear pricing, no misleading claims, fair refund terms, accessible complaints | Published terms and refund policy; support process | Legal + Product Owner | Draft in place — review pending |
| CMP-05 | Payments regulation (CBN framework) | Use only licensed payment providers; do not hold customer funds as a wallet | Provider licence confirmation; no stored balances | Finance | Compliant by design; confirm with provider |
| CMP-06 | Company and tax | Correct legal entity details; VAT and income tax treatment of course sales and commissions | Registration documents; tax filings | Finance | To confirm with accountant |
| CMP-07 | Instructor tax | Clarify withholding or reporting obligations for contractor payments | Accounting opinion | Finance | Not started |
| CMP-08 | Advertising standards | Advertising clearly distinguishable; no prohibited categories; consent for personalised ads | Ad policy; placement configuration | Legal + Product Owner | Pending (ads in R4) |
| CMP-09 | Accessibility | Reasonable accessibility standards for public services where applicable | Accessibility test evidence | Product Owner | In progress (design system) |
| CMP-10 | Copyright | Respond to infringement notices; take down infringing content | Notice-and-action procedure; designated contact | Legal | In progress (R5) — draft notice-and-action wording in SN-LEG-001 §5A; Library report link live; final procedure and contact need Legal sign-off |
| CMP-11 | Record retention | Retain financial and audit records for the required period | Retention configuration | Finance | Documented |
| CMP-12 | Electronic transactions | Electronic acceptance of terms and instructor agreements is valid and recorded | Acceptance records | Legal + Technical Lead | Designed |

---

## 3. CONTRACTUAL OBLIGATIONS

| ID | Counterparty | Obligation | Evidence | Owner |
|---|---|---|---|---|
| CMP-20 | Learners | Deliver purchased entitlements; honour refund policy; protect data | Entitlement system; refund process | Product Owner |
| CMP-21 | Instructors | Pay commission-accurate earnings within settlement rules; provide statements | Ledger and payout records | Finance |
| CMP-22 | Payment provider | Comply with merchant rules, prohibited business list, KYC requirements | Provider agreement and onboarding record | Finance |
| CMP-23 | Hosting/database provider | Acceptable use; data processing terms | Signed terms | Technical Lead |
| CMP-24 | Streaming provider | Content policy compliance; rights to distribute | Signed terms | Technical Lead |
| CMP-25 | Email provider | Anti-spam compliance; consent for marketing | Sending policy; opt-in records | Product Owner |
| CMP-26 | Advertising provider | Placement and content policies | Ad configuration review | Product Owner |
| CMP-27 | Analytics provider | Data processing terms; no personal data without basis | Signed terms | Technical Lead |

---

## 4. DATA PROCESSING INVENTORY

| Processing activity | Data categories | Provider | Location | Basis |
|---|---|---|---|---|
| Account management | Name, email, credentials | Supabase | Confirm region | Contract |
| Course delivery | Enrolments, progress | Supabase | Confirm region | Contract |
| Video streaming | Account identifier, playback | YouTube (free/preview, `youtube-nocookie`) + protected provider (paid) per ADR-009 | Confirm | Contract |
| Payment processing | Name, email, amount | Paystack (selected 16 Nov 2026) | Nigeria | Contract |
| Transactional email | Name, email, event data | Email provider | Confirm | Contract |
| Error monitoring | Diagnostics (no secrets) | Monitoring provider | Confirm | Legitimate interest |
| Usage analytics | Aggregates | Analytics provider | Confirm | Legitimate interest / consent |
| Advertising | Ad request context only | Ad provider (R4) | Confirm | Consent where required |
| Free Tools | Inputs, results and generated files | None — processed on the visitor's device only | Not transmitted | No collection (no personal data) |
| Library download counter | Aggregate resource count; no account, email or IP stored | Supabase | Confirm region | Legitimate interests |
| Blog bookmarks and content-management audit | Account/post identifier; staff actions, rights attestation and audit records | Supabase | Confirm region | Contract; legitimate interests / legal obligation |

Action: legal review must confirm each provider's data processing terms and processing location, and record them in
this table.

---

## 5. SECURITY COMPLIANCE EVIDENCE

| Requirement | Evidence source | Owner |
|---|---|---|
| Access control enforced | Access matrix test results | Technical Lead |
| Data encrypted in transit and at rest | Provider configuration records | Technical Lead |
| Secrets protected | Secret scanning results | Technical Lead |
| Audit trail maintained | Audit log design and samples | Technical Lead |
| Breach response defined | Security architecture §12 | Technical Lead |
| Backup and recovery tested | Restore drill records | Technical Lead |

---

## 6. POLICY PUBLICATION CHECKLIST

Before any policy is published:

1. Legal review completed and recorded with reviewer name and date.
2. Placeholders completed (entity details, contacts, figures).
3. Cross-references between policies consistent (terms ↔ privacy ↔ refunds ↔ instructor agreement).
4. Effective date and version displayed on the page.
5. Change notification sent for material updates.
6. Acceptance recorded where required (instructor agreement).

---

## 7. COMPLIANCE CALENDAR

| Activity | Frequency | Owner |
|---|---|---|
| Policy review | Annually and on material change | Legal |
| Data protection request log review | Quarterly | Legal |
| Provider terms review | Annually | Technical Lead |
| Tax filings | Per statutory cycle | Finance |
| Advertising policy review | Before enabling ads and annually | Legal |
| Access review | Quarterly | Technical Lead |
| Breach procedure rehearsal | Annually | Technical Lead |

---

## 8. OPEN COMPLIANCE ACTIONS

| # | Action | Owner | Due |
|---|---|---|---|
| 1 | Confirm NDPA registration requirement | Legal | Before launch |
| 2 | Confirm tax treatment of commissions and VAT | Finance | Before R3 |
| 3 | Complete provider data-processing inventory | Technical Lead | Before launch |
| 4 | Finalise copyright notice-and-action procedure | Legal | Before R5 public launch — draft wording in SN-LEG-001 §5A; contact/agent pending |
| 7 | Review and sign R5 Privacy Policy and Terms updates; complete placeholders | Legal | Before R5 publication |
| 8 | Confirm copyright designated contact and notice handling route | Legal | Before R5 publication |
| 5 | Confirm consumer-protection wording in refund policy | Legal | Before launch |
| 6 | Confirm instructor contractor status and wording | Legal | Before R2 |

---

## 9. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Legal Reviewer | | |
| | Project Sponsor | | |
