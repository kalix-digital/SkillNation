# Compliance Register — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-LEG-005 |
| Title | Compliance Register |
| Version | 1.7 |
| Status | Draft — Requires Legal Review; R6 AI compliance items added 18 December 2026; R7 Design Studio items drafted 20 December 2026; R8 Community and Opportunities items drafted 23 December 2026 |
| Owner | Legal Reviewer |
| Classification | Internal — Confidential |
| Date | 23 December 2026 |
| Related | SN-LEG-001, SN-LEG-002, SN-LEG-003, SN-LEG-004, SN-SEC-001 |

> **Status note:** Obligations listed are the operating assumptions of the project team pending confirmation by
> qualified Nigerian counsel. This document does not constitute legal advice.
>
> **Revision 1.7 (23 December 2026, P17-1):** recorded the Release 8 Community and Opportunities privacy/legal review: user-generated text content, reporting and moderation records, appeals, under-18 read-only Community access, child-safety review before launch, opportunity verification and scam prevention, and retention rules. Drafted in SN-LEG-006 and Privacy Policy v1.5 / Terms v1.5; Product Owner approval and formal Legal Reviewer sign-off remain pending. No code or migration exists.
>
> **Revision 1.3 (18 December 2026, P14-7):** recorded the Release 5 privacy/legal review: copyright status for the
> Knowledge Library and blog, Free Tools device-only processing, Library aggregate counters, blog bookmarks and
> content-management audit. Legal Reviewer sign-off remains pending.
>
> **Revision 1.4 (17 December 2026 UTC):** finalized the R5 Privacy Policy and Terms (placeholders removed; contact
> through the live Contact page) and recorded their publication to the hosted CMS as version 2. Formal Legal
> Reviewer signature, NDPA registration and designated copyright contact remain open below.
>
> **Revision 1.5 (18 December 2026, P15-1):** added R6 AI compliance items: AI transparency and safety, age and
> child-safety review, AI provider contract and data-processing inventory, and AI credit terms. Privacy Policy
> v1.3 and Terms v1.3 are drafts for legal review and are not published; hosted `/privacy` and `/terms` still
> serve v1.2.

---

## 1. PURPOSE

Track the legal, regulatory and contractual obligations SkillNation must satisfy, the evidence of compliance, the
owner and the review cadence.

---

## 2. REGULATORY OBLIGATIONS

| ID | Area | Obligation (working interpretation) | Evidence required | Owner | Status |
|---|---|---|---|---|---|
| CMP-01 | Data protection (NDPA 2023) | Lawful basis for processing; privacy notice; data subject rights handling; security safeguards; breach notification | Published privacy policy; request process; security controls; incident procedure | Legal + Technical Lead | Privacy Policy v1.2 and Terms v1.2 published to hosted CMS 17 Dec 2026; formal legal review and NDPA filing pending |
| CMP-02 | Data protection registration | Confirm whether registration/filing with the Nigeria Data Protection Commission is required and complete it | Filing record | Legal | Not started |
| CMP-03 | Data protection officer | Confirm whether a DPO or privacy officer designation is required | Designation record | Legal | Not started |
| CMP-04 | Consumer protection (FCCPC) | Clear pricing, no misleading claims, fair refund terms, accessible complaints | Published terms and refund policy; support process | Legal + Product Owner | Draft in place — review pending |
| CMP-05 | Payments regulation (CBN framework) | Use only licensed payment providers; do not hold customer funds as a wallet | Provider licence confirmation; no stored balances | Finance | Compliant by design; confirm with provider |
| CMP-06 | Company and tax | Correct legal entity details; VAT and income tax treatment of course sales and commissions | Registration documents; tax filings | Finance | To confirm with accountant |
| CMP-07 | Instructor tax | Clarify withholding or reporting obligations for contractor payments | Accounting opinion | Finance | Not started |
| CMP-08 | Advertising standards | Advertising clearly distinguishable; no prohibited categories; consent for personalised ads | Ad policy; placement configuration | Legal + Product Owner | Pending (ads in R4) |
| CMP-09 | Accessibility | Reasonable accessibility standards for public services where applicable | Accessibility test evidence | Product Owner | In progress (design system) |
| CMP-10 | Copyright | Respond to infringement notices; take down infringing content | Notice-and-action procedure; designated contact | Legal | In progress (R5) — notice-and-action published in Terms §5A and hosted `/terms`; Library report link and Contact page route live; designated agent/contact confirmation pending |
| CMP-11 | Record retention | Retain financial and audit records for the required period | Retention configuration | Finance | Documented |
| CMP-12 | Electronic transactions | Electronic acceptance of terms and instructor agreements is valid and recorded | Acceptance records | Legal + Technical Lead | Designed |
| CMP-13 | AI services, transparency and minors | Label AI-generated output; prevent harmful and prohibited use; age limits (13+, guardian consent under 18, under-18 text-only and lower ceiling); child-safety review before enable | Labelling and safety controls; evaluation and abuse evidence; legal and child-safety sign-off | Legal + Product Owner | Pending (R6) — wording drafted in Privacy Policy v1.3 and Terms v1.3; review not complete |
| CMP-14 | AI Design Studio rights, licensing and retention | Label AI-assisted designs; require rights attestation for uploaded references; use only self-hosted fonts with recorded OFL/Apache licence evidence; place rights in supplied logos, trademarks and text on the user; publish Studio retention (project content 12 months after inactivity or on deletion; purge within 30 days; exports 90 days); refuse Studio to under-18 accounts; legal and child-safety review before enable | Font licence records in `studio.fonts`; upload attestation; Terms §5C and Privacy Policy Studio wording; retention purge job; legal sign-off | Legal + Product Owner | Pending (R7) — wording drafted in Privacy Policy v1.4 and Terms v1.4 (not published; hosted CMS serves v1.2); legal review not complete |
| CMP-15 | Community user content, moderation and child safety | Operate moderated interest groups only (no global feed); under-18 accounts are read-only and refused server-side; provide clear Community Guidelines and Moderation Policy, a report flow with auto-hide at three reporters, recorded reasons, appeals to a different decision maker, and a child-safety review before launch; retain moderation records per the retention schedule | Published SN-LEG-006 and Terms §5D; Privacy Policy v1.5; RLS and audit tests; moderation queue and appeal records; legal and child-safety sign-off | Legal + Product Owner | Pending (R8) — guidelines, moderation policy and wording drafted in SN-LEG-006 v1.0, Terms v1.5 and Privacy Policy v1.5 (not published); legal and child-safety review not complete |
| CMP-16 | Opportunities verification, scams and external applications | Publish only staff-verified listings with a recorded verification source; refuse fee-to-apply and scam offers; remove expired listings and their apply links; show trust notices; never collect applications, CVs or payments; handle reports and block repeat-reported organisations | Verification records; expiry job and audit; trust notices in UI; Terms §5D and Privacy Policy v1.5; report queue evidence; legal sign-off | Legal + Product Owner | Pending (R8) — rules drafted in SN-LEG-006 §6, Terms §5D and SN-FS-OPP-001; legal review not complete |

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
| CMP-28 | AI provider (OpenAI primary; Gemini alternative) | Signed data-processing addendum; API inputs not used for provider training; approved retention; processing location disclosed | Signed agreement and configuration read-back recorded before `feature_ai` is enabled | Technical Lead + Legal |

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
| AI conversations and attachments | Message text, attachments, generated responses, run metadata; no account email or payment data sent | Supabase (storage) and AI provider (active request only) | Confirm region; provider location to record before enable | Contract |
| AI usage, safety and cost records | Model, preset, tokens, latency, outcome, minimal safety category, provider cost; no prompt bodies in logs | Supabase | Confirm region | Contract; legitimate interests; legal obligation for financial records |
| AI credits and packages | Credit lots, expiry, holds, captures, promotional grants, purchase order reference | Supabase and Paystack (payment only) | Confirm region | Contract; legal obligation for financial records |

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
| 7 | Formal Legal Reviewer review and signature of published Privacy Policy v1.2 and Terms v1.2 | Legal | Before next policy revision or R5 launch declaration |
| 8 | Confirm designated copyright contact and notice handling route | Legal | Before R5 launch declaration |
| 9 | Sign AI provider data-processing addendum; confirm no-training term, retention setting and processing location | Legal + Technical Lead | Before `feature_ai` is enabled (P15-6) |
| 10 | Complete legal and child-safety review of AI wording, age rule and credit expiry/refund terms | Legal | Before `feature_ai` is enabled (P15-6) |
| 11 | Publish reviewed Privacy Policy v1.3 and Terms v1.3 to the hosted CMS with change notice | Product Owner + Legal | After item 10, before AI launch |
| 5 | Confirm consumer-protection wording in refund policy | Legal | Before launch |
| 6 | Confirm instructor contractor status and wording | Legal | Before R2 |

---

## 9. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Legal Reviewer | | |
| | Project Sponsor | | |

---

## 10. R5 POLICY PUBLICATION RECORD (17 DECEMBER 2026 UTC)

- Privacy Policy (SN-LEG-002 v1.2) and Terms of Service (SN-LEG-001 v1.2) were finalized and published to the hosted CMS.
- Hosted CMS: `content.pages` rows `privacy` and `terms` are `published`, version **2**, last updated **17 December 2026**.
- Actor: Administrator `b2ccf9c7-52f7-416b-b972-0fa2a6c55953`; audit rows `content.page_published` for target type
  `content.page`, targets `privacy` and `terms`, at `2026-12-17T12:36:30.376Z`.
- Live read-back: `/privacy` and `/terms` answer 200 and contain R5 wording (Free Tools, Knowledge Library, copyright
  notice-and-action, Contact page routes); no brace placeholder text remains.
- Remaining open items are recorded in §2 and §8: formal Legal Reviewer signature, NDPA registration/DPO confirmation,
  and designated copyright contact. Publication is a product action and does not claim counsel sign-off.
