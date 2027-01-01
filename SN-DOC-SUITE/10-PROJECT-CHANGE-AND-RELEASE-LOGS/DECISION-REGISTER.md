# Project Decision Register — ednori

| Field | Value |
|---|---|
| Document ID | SN-DEC-REG-001 |
| Title | Project Decision Register |
| Version | 3.45 |
| Status | Approved — 16 November 2026; scope expansion approved 18 December 2026 (SN-CR-011) |
| Owner | Product Owner |
| Classification | Internal — Confidential |
| Date | 1 January 2027 |
| Approval | Project Sponsor (Kalix Digital Solutions) |
| Related | SN-PDPR-001, SN-ADR-REG-001, SN-ASM-REG-001, SN-CR-REG-001 |

---

## 1. PURPOSE

Record every project-level decision (business, scope, process, policy) with its status, the person accountable and
the documents it affects.

**Version 3.0 records the 16 November 2026 revisions.** Version 2.0 resolved the 22 stakeholder questions raised in
the discovery report (Section 14, Groups A–G) at the values in Section 3. Version 3.0 applies the sponsor's later
revisions: commission raised to **25%**, **Paystack** selected as primary provider, video delivery split between
YouTube (free/preview) and a protected provider (paid), and background jobs implemented as a Postgres outbox with a
scheduled worker. All values remain binding; any change requires a change request under
[SN-CR-REG-001](CHANGE-REQUEST-REGISTER.md).

**Version 3.1 records SN-DEC-018 (23 November 2026):** the 500-concurrency latency target for SN-NFR-004, approved by the
Product Owner rather than left as the gate's unquantified "latency within target". No approved value above changed.

**Version 3.3 records SN-DEC-019 as approved (2 December 2026):** [SN-DEC-019](SN-DEC-019-R2-PAID-COURSE-WAIVER.md)
waives Release 2's paid-course half of SN-REL-001 §4 criterion 2 to R3, because approved `SN-ICA-001` D2 creates every
instructor course `free` with `price_minor = 0` until there is an order path. Signed by the Product Owner on 2 December
2026 (§15). **No baseline value in §3 changed:** pricing, commission, the `free` access type and SN-FR-056 are exactly
as approved, and the waiver is valid for R2 only — it lapses when R3 begins and cannot be carried into it.

---

## 2. STATUS VALUES

| Status | Meaning |
|---|---|
| Approved | Confirmed by the accountable stakeholder and binding |
| Pending Approval | Proposed default documented; stakeholder decision outstanding |
| Deferred | Deliberately postponed; no work depends on it yet |
| Superseded | Replaced by a later decision |
| Rejected | Considered and declined |

---

## 3. APPROVED BASELINE — SINGLE SOURCE OF TRUTH

These values are binding for all documentation and all releases unless changed by an approved change request.

| # | Decision | Approved value | Decision ref |
|---|---|---|---|
| 1 | Product name and parent company | **ednori**, owned and operated by **Kalix Digital Solutions** | SN-DEC-A1 |
| 2 | Registration and pricing model | **Free registration**; learners pay only for premium courses | SN-DEC-A2 |
| 3 | Instructor fees | **No** instructor registration or subscription fee | SN-DEC-A3 |
| 4 | Platform commission on instructor sales | **25%**, configurable by administrators (rate snapshot per sale) | SN-DEC-A4 |
| 5 | Launch commercial model | **Individual course sales only**; subscriptions deferred to R5 | SN-DEC-A5 |
| 6 | Preview access to referral-restricted courses | **First 2 chapters** accessible without referrals | SN-DEC-B1 |
| 7 | Definition of a qualified referral | New account + registered via referral link + email verified + meets configured conditions; **no prior attribution**; not self | SN-DEC-B2 |
| 8 | Default referral threshold | **5 qualified referrals** per course unlock | SN-DEC-B3 |
| 9 | Who controls referral requirements | **Administrators only**; instructors cannot set or lower thresholds | SN-DEC-B4 |
| 10 | Administrator ability to disable referral gating | **Yes**, per course, converting existing previewers to full access | SN-DEC-B5 |
| 11 | Instructor application approval | **All applications reviewed and approved by staff** | SN-DEC-C1 |
| 12 | Course moderation | **All instructor courses require moderation approval** before publication | SN-DEC-C2 |
| 13 | Instructor pricing | Instructors set prices **within administrator-defined bounds** | SN-DEC-C3 |
| 14 | Course access types for instructors | **Free and paid** courses both permitted | SN-DEC-C4 |
| 15 | Instructor analytics | **Yes** — sales (R3+), student and course performance, scoped to owned courses | SN-DEC-C5 |
| 16 | Payment provider | **Paystack** (selected 16 Nov 2026); Flutterwave contingency only | SN-DEC-D1 |
| 17 | Instructor settlement period | **7 days** after verified sale before earnings become withdrawable | SN-DEC-D2 |
| 18 | Withdrawal method and minimum | **Nigerian bank transfer**, minimum **₦5,000** | SN-DEC-D3 |
| 19 | Administrative approval of withdrawals | **Required for every withdrawal** | SN-DEC-D4 |
| 20 | Refunds | **Supported** — 7-day window, maximum 30% lesson consumption, ledger reversal | SN-DEC-D5 |
| 21 | Course content types | **Video, text, images, downloadable PDFs and other resources** | SN-DEC-E1 |
| 22 | Access duration for purchases | **Permanent (lifetime)** access by default | SN-DEC-E2 |
| 23 | Certificate issuance | **Automatic** on satisfying course completion conditions | SN-DEC-E3 |
| 24 | Quizzes and assignments | **Quizzes yes** (R4); **assignments deferred** beyond R4 | SN-DEC-E4 |
| 25 | Review eligibility | Reviews only from **enrolled or purchasing learners** | SN-DEC-E5 |
| 26 | Platform surfaces at launch | **Responsive website only**; mobile applications considered in R5 | SN-DEC-F1 |
| 27 | Interface theme | **Dark-mode-first**, per the supplied visual reference | SN-DEC-F2 |
| 28 | Launch language | **English**, with all UI strings externalised | SN-DEC-F3 |
| 29 | Launch currency | **NGN (₦)**, currency stored with every monetary value | SN-DEC-F4 |
| 30 | International readiness | Architecture supports **multiple currencies, languages and payment providers** later | SN-DEC-F5 |
| 31 | Administrative structure | **Multiple administrators with role-based permissions** | SN-DEC-G1 |
| 32 | Administrative control scope | Admins control **pricing bounds, commission, referrals, advertising and platform settings** | SN-DEC-G2 |
| 33 | Support ticketing system | **Deferred** — contact form and help pages at launch, revisited after R3 | SN-DEC-G3 |
| 34 | Financial audit and approvals | **Audit logs and approval workflows required** for financial operations | SN-DEC-G4 |
| 35 | Instructor-to-student messaging | **Deferred** beyond R4 | SN-DEC-G5 |
| 36 | Video delivery | **YouTube (unlisted) for free and preview content; protected signed-URL provider for paid lessons**; TikTok for marketing only | SN-DEC-H1 |
| 37 | Background job processing | **Postgres outbox table plus scheduled worker** with retries and dead-letter alerting | SN-DEC-H2 |

---

## 4. GROUP A: BRAND AND BUSINESS MODEL — APPROVED

| ID | Question | Approved value | Impact | Status |
|---|---|---|---|---|
| SN-DEC-A1 | Product name and parent company | ednori; Kalix Digital Solutions as parent | Entire suite | Approved 15 Nov 2026 |
| SN-DEC-A2 | Registration and pricing model | Free registration; paid premium courses only | Pricing, funnel, PRD | Approved 15 Nov 2026 |
| SN-DEC-A3 | Instructor registration or subscription fee | None | Marketplace economics | Approved 15 Nov 2026 |
| SN-DEC-A4 | Default commission rate | **25%**, administrator-configurable | Ledger, payouts, instructor terms | Approved 16 Nov 2026 (revised from 20%) |
| SN-DEC-A5 | Subscriptions in first release | Not included; deferred to R5 | Scope, pricing UI | Approved 15 Nov 2026 |

---

## 5. GROUP B: FREE COURSE AND REFERRAL — APPROVED

| ID | Question | Approved value | Impact | Status |
|---|---|---|---|---|
| SN-DEC-B1 | Preview chapters before unlock | 2 chapters | Course configuration, preview policy | Approved 15 Nov 2026 |
| SN-DEC-B2 | Definition of a qualified referral | New account + referral link + verified email + configured conditions; no prior attribution; not self-referral. Optional engagement and device conditions remain configurable and **off at launch**. | Referral engine rules | Approved 15 Nov 2026 |
| SN-DEC-B3 | Default referral threshold | 5 qualified referrals | Unlock economics, fraud exposure | Approved 15 Nov 2026 |
| SN-DEC-B4 | Instructor control of referral requirements | None — administrators only | Permissions | Approved 15 Nov 2026 |
| SN-DEC-B5 | Disable referral gating | Permitted per course by administrators | Configuration, entitlement conversion | Approved 15 Nov 2026 |

---

## 6. GROUP C: INSTRUCTOR AND MARKETPLACE — APPROVED

| ID | Question | Approved value | Impact | Status |
|---|---|---|---|---|
| SN-DEC-C1 | Instructor application approval | All applications require staff approval | Onboarding flow | Approved 15 Nov 2026 |
| SN-DEC-C2 | Course moderation | All instructor courses moderated before publication | Lifecycle, moderation capacity | Approved 15 Nov 2026 |
| SN-DEC-C3 | Instructor pricing | Within administrator-defined bounds | Pricing validation | Approved 15 Nov 2026 |
| SN-DEC-C4 | Free and paid instructor courses | Both permitted | Authoring | Approved 15 Nov 2026 |
| SN-DEC-C5 | Instructor analytics | Provided, scoped to owned courses | Instructor dashboard | Approved 15 Nov 2026 |

---

## 7. GROUP D: PAYMENTS AND FINANCE — APPROVED

| ID | Question | Approved value | Impact | Status |
|---|---|---|---|---|
| SN-DEC-D1 | Primary payment provider | **Paystack** (selected 16 Nov 2026); Flutterwave retained as contingency | Payment integration, fees | Approved 16 Nov 2026 |
| SN-DEC-D2 | Settlement period | 7 days | Ledger settlement, cash flow | Approved 15 Nov 2026 |
| SN-DEC-D3 | Withdrawal method and minimum | Nigerian bank transfer; ₦5,000 minimum | Payout flow | Approved 15 Nov 2026 |
| SN-DEC-D4 | Administrative approval of withdrawals | Required for every withdrawal | Admin queue, SLAs | Approved 15 Nov 2026 |
| SN-DEC-D5 | Refunds | Supported — 7-day window, maximum 30% consumption, ledger reversal | Reversal flow, policy | Approved 15 Nov 2026 |

---

## 8. GROUP E: LEARNING EXPERIENCE — APPROVED

| ID | Question | Approved value | Impact | Status |
|---|---|---|---|---|
| SN-DEC-E1 | Course content types | Video, text, images, downloadable PDFs and other resources | Authoring, storage | Approved 15 Nov 2026 |
| SN-DEC-E2 | Access duration | Permanent (lifetime) access by default | Entitlement validity | Approved 15 Nov 2026 |
| SN-DEC-E3 | Certificate issuance | Automatic on completion | Certification | Approved 15 Nov 2026 |
| SN-DEC-E4 | Quizzes and assignments | Quizzes in R4; assignments deferred | Assessment scope | Approved 15 Nov 2026 |
| SN-DEC-E5 | Review eligibility | Enrolled or purchasing learners only | Review eligibility | Approved 15 Nov 2026 |

---

## 9. GROUP F: PLATFORM AND TECHNOLOGY — APPROVED

| ID | Question | Approved value | Impact | Status |
|---|---|---|---|---|
| SN-DEC-F1 | Launch surfaces | Responsive website only; mobile apps in R5 | Scope | Approved 15 Nov 2026 |
| SN-DEC-F2 | Interface theme | Dark-mode-first per supplied reference | Design system | Approved 15 Nov 2026 |
| SN-DEC-F3 | Launch language | English, strings externalised | Localisation readiness | Approved 15 Nov 2026 |
| SN-DEC-F4 | Launch currency | NGN, stored per monetary value | Money model | Approved 15 Nov 2026 |
| SN-DEC-F5 | International expansion readiness | Supported through currency, language and provider abstractions | Architecture | Approved 15 Nov 2026 |

---

## 10. GROUP G: ADMINISTRATION AND OPERATIONS — APPROVED

| ID | Question | Approved value | Impact | Status |
|---|---|---|---|---|
| SN-DEC-G1 | Multiple administrators with different permissions | Yes, role-based | Admin console roles | Approved 15 Nov 2026 |
| SN-DEC-G2 | Administrative control scope | Pricing bounds, commission, referrals, advertising, settings | Settings surface | Approved 15 Nov 2026 |
| SN-DEC-G3 | Support ticketing system | Deferred; contact form at launch; revisit after R3 | Support module scope | Approved 15 Nov 2026 (deferred decision) |
| SN-DEC-G4 | Audit logs and approval workflows | Required for financial operations | Audit, payout approvals | Approved 15 Nov 2026 |
| SN-DEC-G5 | Instructor-to-student messaging | Deferred beyond R4 | Communication features | Approved 15 Nov 2026 (deferred decision) |

---

## 11. PROCESS DECISIONS

| ID | Decision | Status | Owner |
|---|---|---|---|
| SN-DEC-010 | Modular monolith architecture | Approved 16 Nov 2026 (ADR-001) | Technical Lead |
| SN-DEC-011 | Documentation-first delivery with gate reviews | Approved | Sponsor |
| SN-DEC-012 | Change control for all post-approval changes | Approved | Product Owner |
| SN-DEC-013 | Quality gates block releases on S1/S2 defects | Approved | QA Lead |
| SN-DEC-014 | Financial controls (ledger, reconciliation) built in R3, not deferred | Approved | Finance |
| SN-DEC-015 | Legal review required before publishing policies | Approved | Legal |
| SN-DEC-016 | Governance folders fixed as `SN-DOC-SUITE/01-…10-` | Approved | Sponsor |
| SN-DEC-017 | No implementation before Gate G-11 | Approved | Sponsor |
| SN-DEC-018 | 500-concurrency latency target for SN-NFR-004: no errors, server p95 ≤ 2 000 ms and client p95 ≤ 3 000 ms at 500 lesson reads in flight; the ≤ 300 ms target stays a single-read figure; the ratio to the single-read baseline is reported, not gated | Approved 23 Nov 2026 | Product Owner |
| SN-DEC-019 | Release 2's paid-course half of SN-REL-001 §4 criterion 2 is deferred to R3 (the free half stays); SN-ICA-001 D2, the schema, the 25% commission and criteria 1 and 3–6 are unchanged; valid for R2 only and lapses when R3 begins | Approved 2 Dec 2026 | Product Owner |

---

## 12. ITEMS STILL OUTSTANDING (NOT STAKEHOLDER A–G DECISIONS)

All architecture selections are now decided (ADR Register v2.0). What remains is onboarding and professional review.
These tasks are tracked in the [Change Request Register](CHANGE-REQUEST-REGISTER.md).

| Item | Owner | Blocking | Tracking |
|---|---|---|---|
| Paid streaming provider account setup (ADR-009 default: Cloudflare Stream) | Technical Lead | First paid course (R3) | SN-CR-002 |
| Paystack merchant account, KYC and settlement setup (ADR-025) | Finance + Technical Lead | R3 live payments | SN-CR-004 |
| Legal review of terms, privacy, instructor agreement, refund policy | Legal Reviewer | Publication and launch | SN-CR-005 |
| NDPA registration and DPO determination | Legal Reviewer | Launch compliance | Compliance Register CMP-02, CMP-03 |
| Tax treatment of commissions and VAT | Finance Controller | R3 | Compliance Register CMP-06 |

---

## 13. STUDIO VISION DECISIONS — APPROVED 18 DECEMBER 2026 (SN-CR-011)

These twenty decisions approve the scope expansion requested in `SN_STUDIO_INSTRUCTION`. The full mapping and
impact analysis are in [SN-SIP-001](../09-IMPLEMENTATION-ROADMAP/SN-SIP-001-STUDIO-VISION-INTEGRATION-PLAN.md).

| ID | Decision | Status | Owner |
|---|---|---|---|
| SN-DEC-020 | Approve the Studio Vision expansion via SN-CR-011: add all pillars as Releases 5–10 (Free Tools, AI, AI Design Studio, Knowledge Library, Community/Opportunities, Challenges/Portfolios, funded rewards); update docs before building | Approved 18 Dec 2026 | Product Owner |
| SN-DEC-021 | Community: moderated interest groups with reporting, guidelines and moderators; opt-in public portfolios (private by default); no open global feed; lift the social-feed exclusion for this only | Approved 18 Dec 2026 | Product Owner |
| SN-DEC-022 | AI credits and wallet: prepaid, non-cash, non-withdrawable, non-transferable usage credits in a separate credit ledger; 12-month expiry with clear notice; refunds only where law requires; cash wallet balances stay excluded; My Wallet shows real receipts and credits only | Approved 18 Dec 2026 | Product Owner |
| SN-DEC-023 | Commission default stays 25%; configurable per course or instructor; source 20% example not adopted | Approved 18 Dec 2026 | Product Owner |
| SN-DEC-024 | Free-course reward pool: Release 9 only, ring-fenced funded pool from money actually received, ledger-backed, real eligibility and fraud checks, no promise before funding | Approved 18 Dec 2026 | Product Owner |
| SN-DEC-025 | Knowledge Library: free licensed or ednori-authored resources only; no paid resource sales in R5 or later without a new change | Approved 18 Dec 2026 | Product Owner |
| SN-DEC-026 | Payments: keep Paystack only for now; add Flutterwave later only if a clear need appears | Approved 18 Dec 2026 | Product Owner |
| SN-DEC-027 | Technical approach: main Next.js modular monolith; one AI platform with preset assistants; separate Python worker only for Design Studio image work after an approved ADR | Approved 18 Dec 2026 | Product Owner |
| SN-DEC-028 | Interface kit: keep the current design system and components; no shadcn/ui rewrite | Approved 18 Dec 2026 | Product Owner |
| SN-DEC-029 | Brand tagline: adopt "Learn. Create. Calculate. Discover. Grow." as the ecosystem tagline; keep "Learn. Create. Teach. Earn." for instructors | Approved 18 Dec 2026 | Product Owner |
| SN-DEC-030 | Age policy: public learning and tools open without accounts; accounts 13+; guardian consent under 18; legal and child-safety review before launch | Approved 18 Dec 2026 | Product Owner |
| SN-DEC-031 | Homepage extras: real, consented testimonials only; newsletter form only with a real email provider and consent record | Approved 18 Dec 2026 | Product Owner |
| SN-DEC-032 | Staff roles: add Finance Manager, Content Manager, Community Moderator and Support Agent with their phases | Approved 18 Dec 2026 | Product Owner |
| SN-DEC-033 | Build order: finish current sample pages, then Tools + Library → AI → Design Studio → Community → Opportunities/Challenges → Growth; Design Studio spec discovery in parallel with R5 | Approved 18 Dec 2026 | Product Owner |
| SN-DEC-034 | Academies: add an academy level above current categories; map current four categories; admin and public academy pages | Approved 18 Dec 2026 | Product Owner |
| SN-DEC-035 | Course extras: downloadable lesson resources in R5; quiz taking in R4; assignments and manual grading stay deferred beyond R9 | Approved 18 Dec 2026 | Product Owner |
| SN-DEC-036 | Blog and Library: move the blog into admin content in R5, linked with the Library; shared categories and search | Approved 18 Dec 2026 | Product Owner |
| SN-DEC-037 | Opportunities: admins publish and verify first; verified partners later | Approved 18 Dec 2026 | Product Owner |
| SN-DEC-038 | Design Studio output: editable designs with real text first; structured design file, layers, real renderer, AI assets, Arabic/RTL, PNG/JPG/PDF exports | Approved 18 Dec 2026 | Product Owner |
| SN-DEC-039 | Revenue streams first: paid courses, commission, ads, AI credits and sponsorships/partnerships; no affiliate, corporate training or paid design services yet; sponsored rewards later with the funded pool | Approved 18 Dec 2026 | Product Owner |
| SN-DEC-040 | AI age-gate data (date of birth, guardian consent timestamp) is held in `ai.account_age` and written only through the audited Administrator function `ai.record_age_details`; under-18 accounts are text-only with a lower daily credit ceiling; no behavioural profile is built for minors | Approved 18 Dec 2026 | Product Owner |
| SN-DEC-041 | Design briefs are answered by routing to Design Studio with a plain explanation, no provider call, no credit charge and no editable-design imitation; until R7 `/studio` shows an honest wait page and the stream `done` event carries `route: { target: '/studio', label: 'Open Design Studio' }` | Recorded 19 Dec 2026 (P15-4) | Technical Lead |
| SN-DEC-042 | AI credit orders reuse `orders.orders` with a nullable `course_id` and a credit package snapshot (`credit_package_id`, `credit_package_name`, `credit_credits`), exactly one product per order and zero commission; fulfilment credits the platform commission ledger for the paid amount so reconciliation balances; a refund reverses the remaining purchase lot as `refund_reversal` and reverses the commission, never converting credits to withdrawable cash | Recorded 19 Dec 2026 (P15-5) | Technical Lead |
| SN-DEC-043 | The AI cost dashboard measures credit revenue as captured credits at ₦1.00 each (100 kobo) and provider cost at each run's recorded FX rate; a completed run is flagged negative-margin when `credit_charged * 1000000 < provider_cost_usd_micros * fx_ngn_per_usd`. Staff reads are `ai.staff_cost_daily` and `ai.staff_negative_margin_runs` behind the Admin/Finance reader guard, with no message text or contact details. The P15-6 evaluation corpus is stored at `tests/ai-evals/corpus.json`; the capped live sandbox smoke run and the 70%/90% spend alerts stay open AI gate items | Recorded 20 Dec 2026 (P15-6) | Technical Lead |
| SN-DEC-044 | The AI daily spend alert path evaluates completed provider spend when a run records completed cost and, at 70% and 90% of `ai.daily_spend_cap_usd`, writes one `admin.audit_log` row (`ai.spend_alert`), one in-app notice and one queued `ai_spend_alert@1` email to active Admin, Finance and Super Admin accounts, once per UTC day per threshold; the cap refusal is unchanged. Support diagnostics is the read-only `ai.support_diagnostics(account, ticket, include_content)` function and `GET /api/v1/admin/ai/support` behind `support_agent`, Admin and Super Admin; conversation content is hidden by default, and every read and content view writes audit | Recorded 20 Dec 2026 (P15-6 follow-up) | Technical Lead |
| SN-DEC-045 | P16-1 Design Studio technical decisions are recorded as Draft specs and Proposed ADRs for approval: SN-FS-STU-001 and SN-DSS-001 define the structured design document and shared real-text renderer (SN-ADR-030), a stateless Python image/render worker behind signed dispatch with no database login or provider key (SN-ADR-031), private content-addressed assets and a self-hosted font registry with licence evidence (SN-ADR-032), and retention with Editable/Protected/Optional regions, diff flags and an honest flattened-image limit (SN-ADR-033); `feature_studio` stays false and P16-2 starts only after approval | Approved 20 Dec 2026 (P16-2 start) | Technical Lead |
| SN-DEC-047 | P16-3 fixes the approved self-hosted font set to six OFL-1.1 files (Inter 400/600/700 for Latin; Noto Sans Arabic 400/700 and Noto Naskh Arabic 700 for Arabic) stored in `public/fonts/studio/` and seeded in `studio.fonts` by `20261221090000_studio_fonts.sql`. PNG/JPG export rasterises the canonical renderer markup in the browser at 1×/2×/3× up to 12,000 px per side; PDF export uses the same markup as a browser print page sized to the canvas (px × 0.75 pt). Server-side worker exports (SN-API-181/182, `studio.exports` rows and the `studio-exports` bucket) wait for the worker container host. Undo/redo stores in-memory document states (never screenshots). Locked layers are refused on manual save unless the change only unlocks them; protected layers are read-only in the editor. | Recorded 21 Dec 2026 (P16-3) | Technical Lead |
| SN-DEC-046 | Studio pricing rows (`create`, `analyse`, `edit`, `reference`, `consult`, `export`) are seeded inactive at zero cost in P16-2; prices are set only through the audited Admin function `studio.save_pricing` and apply to future holds. Studio jobs hold credits in the shared `ai.credit_holds` / `ai.credit_entries` ledger through a nullable `studio_job_id` (exactly one of run or studio job per hold); capture consumes lots first-expired-first-out and release returns the full hold. Studio uploads strip EXIF/XMP and PNG text metadata; JPEG EXIF orientation is stripped with the metadata and oriented display belongs to the P16-3 canvas decoder. `studio.jobs` creation limits are 30/hour, 200/day and one active generation/edit per account | Recorded 20 Dec 2026 (P16-2) | Technical Lead |
| SN-DEC-048 | P16-4 runs Mode 1 in the Next.js app: brief interpretation through the shared `AiProvider` adapter with the shared safety preamble and the enabled `fast_text` model from `studio.design_model()`, then a deterministic plan, composition and quality check. Jobs run synchronously and use the existing job and credit functions plus new owner-only `studio.get_job`, `studio.finish_job` and `studio.cancel_job`; `studio.jobs` gains `result` (quality report and questions, max 64 KB) and `result_version_id`. Missing critical facts fail the job with `error_code = 'needs_clarification'`, keep `clarifyingQuestions` in `result` and release the hold in full. Composed designs use real text layers in approved fonts plus editable vector shapes only: raster image generation, worker render checks and provider cost/margin rows in `ai.runs` wait for the image provider, the worker container host and the AI sandbox gate (SN-QG-001 §3.11). | Recorded 21 Dec 2026 (P16-4) | Technical Lead |
| SN-DEC-049 | P16-5 runs Mode 2 analysis and Mode 5 consultation in the Next.js app through the shared `AiProvider` adapter: image calls pass short-lived signed asset URLs (https only, max four) to the enabled `vision` model from `studio.analysis_model()`, which falls back to the enabled `fast_text` model for text-only Mode 5 about the current design document. Mode 2 requires an uploaded project image and a vision model; Mode 5 requires a question and either an uploaded image or a saved project version. Jobs use `kind = 'analyze'` with payload `{ mode, assetId, question }`, credit holds under `analyse` or `consult`, synchronous execution, and `studio.jobs.result.report` (bounded structured report with deterministic limit notes, max 64 KB) with no `result_version_id`, no version save and no asset or document change. OCR/layout worker measurements and provider cost/margin rows in `ai.runs` stay deferred until the worker host and AI sandbox gate. | Recorded 21 Dec 2026 (P16-5) | Technical Lead |
| SN-DEC-050 | P16-6 runs Mode 4 reference-based creation in the Next.js app through the shared `AiProvider` adapter: a brief plus one to four uploaded, rights-attested references, each tagged with exactly one role (`layout`, `colour`, `typography`, `photo`, `decoration`; one reference per role), are sent as 5-minute signed image URLs (https only, max four) to the enabled `vision` model from `studio.analysis_model()`. The model returns the brief interpretation and role signals; signals are kept only for the supplied roles. Composition is deterministic and role-separated: colour changes palette and text contrast only; layout changes text alignment and margins only; typography changes approved self-hosted fonts only (Arabic keeps Noto fonts); decoration changes decorative vector shapes only; photo records placement guidance only. Reference text and logos are never copied; all text comes from the brief. Jobs use `kind = 'generate'` with payload `{ mode: 'reference', brief, references }`, the `reference` credit price and the existing database functions (no migration). Raster image generation, worker colour/grid/font-metric measurements and provider cost/margin rows in `ai.runs` stay deferred until the worker host and AI sandbox gate. | Recorded 21 Dec 2026 (P16-6) | Technical Lead |
| SN-DEC-051 | P16-7 runs Mode 3 precision editing in the Next.js app through the shared `AiProvider` adapter. The protection graph combines each layer's `protection` field with `studio.protected_regions` rows saved by SN-API-180 (`studio.list_regions` and `studio.save_regions` in `20261222090000_studio_mode3.sql`): element class rows and normalised 0–1 rect or polygon regions; Protected wins over Optional and Editable on overlap and locked layers are read-only. The model from `studio.analysis_model()` (vision only when an uploaded rights-attested image is attached as a 5-minute signed URL to locate the target; text model otherwise) returns bounded layer changes, optional suggestions and protected requests only; it cannot change protection classes. Deterministic apply changes only Editable layers, or Optional/Protected layers explicitly confirmed by the user (`confirmOptional`/`confirmProtected`); Protected or locked targets fail the job with `protected_target` and release the hold, Optional-only plans fail with `confirmation_required`, no-change plans fail with `no_change`, and projects with no editable document (flattened images) are refused with `flattened_image_unsupported` before any job or hold. Before/after comparison is deterministic at document level (`detectMode3DiffFlags`); clean results save an immutable version and capture the `edit` hold, flagged results return `pendingDocument` for acceptance through SN-API-173 with the flags in the version note. Jobs use `kind = 'edit'` and the existing job, hold and finish functions. The worker OCR, segmentation, masks, compositing and pixel-difference map from SN-DSS-001 §5 stay deferred until the worker host and AI sandbox gate. | Recorded 22 Dec 2026 (P16-7) | Technical Lead |
| SN-DEC-052 | P16-8 closes the R7 build with templates, Admin Studio management, the QA corpus and the acceptance and cost evidence. Templates are published rows of `studio.templates` read by owner-guarded `studio.get_published_template(uuid)` (signed-in 18+ only); using a template is `SN-API-171` `POST /api/v1/studio/projects` with `templateId` (mutually exclusive with `duplicateOf`), which calls `studio.use_template(uuid, text)` to copy the template document into a new owned project as immutable version 1 so later template edits never change existing projects. Admin Studio functions in `20261223090000_studio_templates_admin.sql` guard templates and the flag/font/glyph switches to the Administrator with audit (`studio.template_saved`, `studio.feature_flag_updated`, `studio.font_updated`); pricing keeps the existing audited `studio.save_pricing`; `studio.admin_studio_overview()` and `studio.admin_list_pricing()` are readable by Administrator, Finance Manager and Super Administrator with no Finance write path. A font cannot be enabled without recorded licence evidence. The admin overview reports queue counts, latest failed jobs and Studio credits held/captured/released from the shared credit ledger; provider cost and margin are returned `null` with a plain limit note because Studio jobs do not write `ai.runs` cost/margin rows, so the R7 cost review is **not complete** until a capped provider sandbox run and Studio cost rows exist. The QA corpus `tests/studio-evals/corpus.json` v1 holds 34 automated cases and 6 pending cases (golden PNG/JPG/PDF exports, worker timeout, duplicate callback, deleted-project purge and human visual review), run deterministically by `tests/unit/studio/qa-corpus.test.ts` with no provider call. The R7 gate is assessed in SN-QG-001 §5.6 and SN-ACC-005 and is **not signed**; `feature_studio` and `feature_ai` stay false. | Recorded 22 Dec 2026 (P16-8) | Technical Lead |
| SN-DEC-053 | Daily free AI credits (P15-7, requested by the Product Owner on 23 December 2026): every active account receives 5 free credits once per UTC day. The amount is the audited Administrator control `ai.daily_free_credits` (default 5, 0–1000, 0 disables) and is not a package, bonus or purchase. The grant is lazy and idempotent per account per UTC day (`ai.grant_daily_free_credits`, key `daily_free:<account>:<UTC date>`): it runs before the hold check in `ai.begin_run` and `studio.place_job_hold` and through the owner function `ai.claim_daily_free_credits()` when the learner reads their balance. A `daily_free` lot and entry are separate from purchase, promotional and adjustment credits and expire at the end of the UTC day of grant, so unused free credits do not carry over and renew the next day; the existing daily expiry job appends the expiry entry. Free credits remain non-cash, non-transferable, non-withdrawable and are consumed first under first-expiry-first-out. | Recorded 23 Dec 2026 (P15-7) | Product Owner |
| SN-DEC-055 | Time-based AI credit billing (P15-8, requested by the Product Owner on 23 December 2026): 1 credit = 1 second of AI answer time. After the provider answers, `ai.complete_run` charges `greatest(1, ceil(latency_ms / 1000))` credits, rounded up to a whole second with a minimum of 1. Before the call, the hold is `ai.hold_seconds` credits (default 60 = 1 minute, audited Administrator control 1–3600). The answer time is the provider latency recorded on the run. Token counts, provider prices, FX and margin are still recorded for cost and margin reports but no longer set the AI Assistant charge; the rate card stays for reporting. The daily free grant default becomes 300 credits (5 minutes) and the audited Administrator control `ai.daily_free_credits` accepts 0–86400 and can be changed at any time. The loss/gain check before the decision: a typical request at 5 credits and 5 seconds would cost 3,600 credits per hour at the old token-based rate, so 5 credits per hour would cut the price about 720 times; the adopted values are 3,600 credits per hour (1 credit per second) and 5 credits per 5 seconds. Studio operations keep their fixed `studio.pricing` credit prices. Migration `20261224100000_ai_time_credits.sql`; not applied to the hosted database and not deployed. | Recorded 23 Dec 2026 (P15-8) | Product Owner |
| SN-DEC-056 | P17-2 builds the Community database core on the owner's direction while SN-FS-COM-001 and SN-FS-OPP-001 remain Draft pending approval. Migration `20261224110000_community_moderator_role.sql` adds the `community_moderator` staff role in its own transaction; `20261224120000_community_core.sql` adds the `community` schema with forced RLS, closed direct writes, the `false` `feature_community` setting and guarded security-definer functions. Twelve tables: categories (six seeded), groups, guideline versions and acceptances, group-scoped posts, one-level comments, Helpful reactions, group follows, reports with an `urgent` flag, append-only moderation actions, restrictions and appeals. Public reads are function-only for posts/comments and return no cross-group feed; direct select is limited to active categories, published groups/guidelines, own guideline acceptances and own reports. Writes require the flag, active verified account, 18+ `ai.account_age` record, no active restriction and current guideline acceptance; reports are open to any verified account including under-18. Three distinct reporters auto-hide an item and notify the author; moderation actions record reasons, notify the author and write `admin.audit_log` through an extended `admin.record_audit` role list. Moderators cannot act on their own content or their own report; bans need an Administrator or second reviewer; appeals are decided by an Administrator who was not the original decision maker. Rate limits use `ops.rate_limit_counters`. Not applied to the hosted database and not deployed; the specs and SN-LEG-006 approval and legal/child-safety reviews remain open. | Recorded 23 Dec 2026 (P17-2) | Technical Lead |
| SN-DEC-057 | P20-1 (owner request, 24 December 2026): each learner records their country (ISO 3166-1 alpha-2 in `identity.profiles.country_code`, uppercase) and time zone (IANA name in the new nullable `identity.profiles.timezone`) during onboarding, beside date of birth, and the profile page can change them later through `POST /api/v1/account/region` and `identity.record_own_region(country, timezone)` (verified active account, format checks, audit `identity.region_recorded`). The onboarding form pre-fills the browser-detected time zone and lets the learner change it; the full ISO country list is offered. Dates and times are stored in UTC and shown in the learner's profile time zone through the `sn_tz` HttpOnly cookie set on login, verification and region save; browser-rendered dates already use the device's local zone. One account runs on one device and one device runs one account: the browser computes a stable heuristic fingerprint (`sn1` + `platform`, `language`, CPU cores, memory, screen width, height, colour depth, touch points; no user agent, time zone or zoom-dependent values) and sends it as `x-sn-device`; only its SHA-256 hash is stored in `identity.device_bindings` (account PK, unique device hash, forced RLS, own-row select only, direct writes closed). `identity.bind_device(hash, user_agent)` runs at login, email verification and password reset; a second account on the same hash is refused with `device_in_use`, a second device for the same account with `device_mismatch`, a missing or malformed hash with `device_required`, and the fresh session is revoked. Registration refuses a hash already bound to an account. A repeated bind with the same hash only updates last-seen. An audited Admin/Super Admin `identity.admin_reset_device(account)` (`identity.device_reset`) clears a binding for lockout support. The fingerprint is a heuristic, not a hardware identifier and not tamper-proof; it stops casual multi-account farming on one phone with different browsers. | Recorded 24 Dec 2026 (P20-1) | Technical Lead |
| SN-DEC-054 | P17-1 drafts the Release 8 rules for approval: SN-FS-COM-001 defines moderated interest groups only with no global feed, staff-managed groups, text-only posts and comments with no uploads, a 30-minute edit window, one Helpful reaction and group follows only, 18+ posting (under-18 read-only), one-time guideline acceptance per version, one open report per account per item, auto-hide after three distinct reporters, recorded moderation actions with reasons, appeals to a different Administrator once within 14 days, and the `community_moderator` role with Community moderation and opportunity report review only. SN-FS-OPP-001 defines a staff-verified, Administrator-published Opportunities board with a required verification record, https-only apply links and no shorteners, expiry at most 180 days ahead, an idempotent 15-minute expiry job plus read-time expiry, three-reporter auto-hide, no applications/CVs/payments, aggregate-only click counters and trust notices. SN-LEG-006 sets the Community Guidelines and Moderation Policy for both. Draft specs and policy for Product Owner approval and Legal Reviewer / child-safety review; no code, migration or hosted change until approved. | Draft, pending approval — recorded 23 Dec 2026 (P17-1) | Product Owner |
| SN-DEC-058 | Provider quota exhaustion is separate from a temporary provider rate limit (owner-reported 24 December 2026): when the OpenAI adapter receives HTTP `429`, it reads the error body. A body carrying `insufficient_quota`, `credit_balance_exhausted` or `billing_hard_limit_reached` maps to `provider_quota_exhausted` (not retryable) and the learner sees "The AI service is not available right now. Try again later." A plain `429` stays `rate_limited_provider` (one retry, "The AI provider is busy. Try again in a moment."). This stops an empty provider credit balance from looking like a short busy spell. | Recorded 24 Dec 2026 | Technical Lead |
| SN-DEC-059 | P17-3 builds the Community pages, HTTP routes and admin console on top of the P17-2 database core while SN-FS-COM-001 and SN-FS-OPP-001 remain Draft pending approval (same basis as SN-DEC-056). SN-API-186…201 are implemented under `/api/v1/community/*` and `/api/v1/admin/community/*`; every route answers 404 while `feature_community` is off. Because the P17-2 tables keep direct reads closed, a new guarded read `community.viewer_state(uuid, uuid)` (authenticated only, flag-gated) returns only the caller's own follow, guideline acceptance and Helpful reaction state for one group and post, so the pages show true state. Purpose categories and guideline versions have no HTTP route and are managed by server actions on `/admin/community` that call the audited database functions; learner appeals go through the Contact page (`community.create_appeal` has no HTTP route). A `community_moderator` role is added to the application actor type and admin console (queue and actions only, matching SN-SEC-003 §4.4); only an Administrator publishes or archives a group, decides an appeal, publishes guidelines or ends a ban. The new migration was applied to the hosted database on 25 December 2026 at the owner's instruction (hosted ledger 95); nothing is deployed yet and `feature_community` stays false. | Recorded 25 Dec 2026 (P17-3) | Technical Lead |
| SN-DEC-060 | P17-4 builds the Opportunities schema, guarded functions, routes SN-API-202…210, public pages and admin console on top of SN-FS-OPP-001 while the spec remains Draft pending Product Owner approval (same basis as SN-DEC-056 and SN-DEC-059). A new migration `20261226090000_opportunity_core.sql` adds the `opportunity` schema (categories, listings, verifications, reports, clicks) with forced RLS, closed direct writes and `feature_opportunities` seeded false. Only an Administrator or Super Administrator creates, verifies, publishes, edits, unpublishes or archives a listing; `community_moderator` handles reports (dismiss, hide, restore) while `remove` is Administrator-only; a publishing block applies while another listing from the same organisation is hidden pending review. Verification is saved through `POST /api/v1/admin/opportunities/listings/{id}/verify` (part of SN-API-207); categories have no HTTP route and are managed by server actions on `/admin/opportunities`. `opportunity.expire_due()` is the idempotent scheduled job (execute for `service_role` only) and public reads treat a past-expiry listing as expired before it runs. The apply control leads to an intermediate notice page `/opportunities/[slug]/apply` that counts one aggregate click and opens the https link with `rel="noopener noreferrer nofollow"`. The migration was applied to the hosted database on 25 December 2026 (ledger 96, latest `20261226090000`) and read back; nothing is deployed. | Recorded 25 Dec 2026 (P17-4) | Technical Lead |
| SN-DEC-061 | P17-5 adds retention purge jobs and records the R8 abuse, rate-limit, audit and acceptance evidence while SN-FS-COM-001 and SN-FS-OPP-001 remain Draft pending Product Owner approval (same basis as SN-DEC-056, SN-DEC-059 and SN-DEC-060). A new migration `20261226100000_r8_retention_purge.sql` adds idempotent `community.purge_due()` and `opportunity.purge_due()` (execute for `service_role` only): Community posts and comments soft-deleted or removed more than 90 days ago, reports and moderation actions more than 24 months old, and guideline acceptances more than 12 months old whose account is no longer active are deleted; Opportunity expired, archived or unpublished listings 24 months past `expires_at`, `archived_at` or the last update (with their verification records, reports and click counters) and reports on remaining listings more than 24 months old are deleted. The append-only trigger on `community.moderation_actions` still refuses every client update and delete; only the security-definer purge function may delete old rows, through a transaction-local setting. The Community staff overview stays open to `community_moderator` and Administrators as SN-API-198 and SN-FS-COM-001 §7.1 define, with appeal decisions, guideline changes and group publish/archive kept Administrator-only; SN-TEST-338 is clarified to match. Account deletion does not yet anonymise Community posts because no account deletion flow exists (recorded open in SN-ACC-006 §7). The P17-5 migration was applied to the hosted database on 25 December 2026 (ledger 97, latest `20261226100000`) and read back; nothing deployed. | Recorded 25 Dec 2026 (P17-5) | Technical Lead |
| SN-DEC-062 | Mobile app plan recorded, not started (owner request, 27 December 2026): a React Native app for ednori will be built in a monorepo after the website is stable and the Product Owner is satisfied with it. Plan document SN-MOB-001 v0.1 records the proposed first scope (login, register, dashboard, courses, lessons, profile), a low-risk npm-workspaces layout (root stays the Next.js web app, add `apps/mobile` and `packages/shared`), a shared package of pure TypeScript only, token auth for mobile (Bearer access and refresh tokens, `x-sn-client: mobile`), device binding with the existing `x-sn-device` rule and token storage in `expo-secure-store`, and moving the needed server actions to API routes before mobile uses them. No code, dependency, migration or repository change is made now. Native mobile apps stay `DEFERRED-R10` (P19); starting the work needs an explicit product decision. | Recorded 27 Dec 2026 | Technical Lead |
| SN-DEC-065 | P21-1 (owner direction, 29 December 2026): academic private courses and student IDs. Every account gets one permanent student ID `SN-XXXX-XXXX` drawn from an alphabet without 0/O/1/I/L; it names a student, is not a secret and is not a login credential. Course visibility is separate from price: `public`, `link` (anyone with the share link after sign in) or `list` (named student list, reached through the share link). Private courses are absent from public reads, search, counts, suggestions and the review picker, and show no preview lessons before joining; the lesson gate and entitlement checks are unchanged after joining. The share link is a random token and only its SHA-256 hash is stored, so the plaintext is shown once and a new link stops the old one. Free private courses join through `enrolment.enrol_private`; paid private courses are still reviewed, bought through the existing order and entitlement path, and only enrol a learner who holds the entitlement. Migration `20261229120000_private_courses.sql` is written but not yet run against Postgres or applied hosted; no browser view was taken. | Recorded 29 Dec 2026 | Technical Lead |
| SN-DEC-066 | Student ID follows the Product Owner direction of 29 December 2026: the random `SN-XXXX-XXXX` code is replaced by a handle the student chooses, such as `@amaka` (3–20 characters, lowercase letters, digits and underscores, starts with a letter, stored with `@`). Migration `20261229130000_student_handles.sql` relaxes the format check, adds `identity.set_student_handle(text)` (the signed-in student only; taken handles answer `handle_taken`) and lets `catalogue.add_course_student` accept a handle or an old ID. Students set or change the handle on `/profile` through `POST /api/v1/account/student-id`; the handle names the student and is not a secret or a login credential. Existing accounts keep their old ID until they choose one. | Recorded 29 Dec 2026 | Technical Lead |
| SN-DEC-067 | Learner information architecture restructure (owner direction, 29 December 2026): the learner sidebar is regrouped like YouTube's sidebar and Netflix's account menu, the settings pages become one tabbed Settings hub, and repeated content is removed (SN-IAR-001). The sidebar lists Home, My Learning, Rewards, a Discover group (Explore Courses plus AI, Community and Opportunities while their flags are on), a Portals group (Admin Console, Instructor Portal or Apply to teach), pinned Settings and Logout. My Learning is one entry whose six pages share a tab strip (Courses, Progress, Certificates, Quiz Results, Reviews, Bookmarks); Rewards is one entry whose three pages share a tab strip (Referrals, Wallet, Purchases). Notifications are reached through the top-bar bell only. `/settings` is a tabbed hub: General (`/settings`: account overview, region, data export, deactivation), Profile (`/settings/profile`: handle, profile, date of birth), Preferences (`/settings/preferences`), Security (`/settings/security`: email and password); `/profile`, `/preferences` and `/account-security` redirect to the matching tab. Secondary learning tabs get a compact heading row instead of repeating the large hero banner; My Reviews and course progress use card grids; the sidebar promo, dashboard role/apply banners and repeated review CTAs are removed. No route is deleted and no database or API change is made. Version 1.1 (same day) extends the same rules to the instructor portal and the admin console: all five approved-instructor pages share one tab strip (Overview, Courses, Students, Earnings, Withdrawals) and secondary pages use a compact heading row with the duplicate hero buttons removed; the instructor sidebar lists Overview, Courses, Students and Earnings (also active on Withdrawals) plus Switch to learner, with Settings and Logout pinned; the admin sidebar groups its twenty role-gated destinations under Catalogue, People and content, Finance and System, with empty groups hidden and every role flag unchanged. Version 1.2 (same day, owner direction): the instructor dashboard is open only to approved instructors and the Super Administrator; all other accounts go to the `/instructor/apply` onboarding, which now carries the application status, reviewer note and revision history plus the form, and the learner sidebar's "Apply to teach" points there; the instructor sidebar and tabs never appear for non-approved accounts. The admin console uses the mobile layout at every width (top bar with menu button and drawer), with the permanent desktop sidebar and icon rail removed; the instructor portal keeps the learner shell's toggle-only sidebar at every width. | Recorded 29 Dec 2026 | Technical Lead |
| SN-DEC-068 | New ednori logo mark (owner direction, 29 December 2026): the gradient "e" letter mark is replaced by the ednori bloom, three curved petals in the violet-to-pink-to-orange gradient that turn around an orange centre. It is not a letter. The new mark is used in the shared `BrandMark` (public header, footer, auth screens, learner and instructor sidebars), the site icon `app/icon.svg`, and the certificate header; the certificate seal no longer carries the old "S". The wordmark stays "ednori" (orange final "i"). Superseded by SN-DEC-069. | Recorded 29 Dec 2026 | Technical Lead |
| SN-DEC-069 | Spark logo mark and in-dashboard catalogue browsing (owner direction, 29 December 2026): the round bloom mark still read as the letter "e", so it is replaced by the ednori spark: two four-point sparks in the violet-to-pink-to-orange gradient, one large and one small, with no circle and no letter form. The mark is used in `BrandMark` (public header, footer, auth screens, learner and instructor sidebars), the site icon `app/icon.svg` and the certificate header badge; the wordmark is unchanged. Signed-in verified learners who browse `/courses`, `/courses/[slug]`, `/categories`, `/categories/[slug]` or `/search` now get the learner shell (menu drawer, sidebar and account menu) instead of the marketing header and footer, so exploring stays inside the dashboard; the breadcrumb's home link points to `/dashboard` for them. Logged-out visitors and all other public pages keep the marketing shell. Superseded for the mark by SN-DEC-070. | Recorded 29 Dec 2026 | Technical Lead |
| SN-DEC-070 | Book-play logo mark (owner direction, 29 December 2026): the spark mark did not say what the site is, so the mark is now an open book in the violet-to-pink-to-orange gradient with a play triangle cut out of its centre, joining learning (the book) with media (play) in one form. It has no circle and no letter shape. Used in `BrandMark` (public header, footer, auth screens, learner and instructor sidebars), the site icon `app/icon.svg` and the certificate header badge; the wordmark stays "ednori" (orange final "i"). | Recorded 29 Dec 2026 | Technical Lead |
| SN-DEC-074 | Home hero message rewritten for the site and a global audience (owner direction, 29 December 2026): the hero headline is "Learn Practical Skills and Grow Your Career" and the copy names what the site offers: academies, expert-led courses, free tools, practical articles, learning at your own pace from anywhere in the world, and a certificate on completion. The home page title description no longer names Nigeria and says "expert instructors and creators worldwide". | Recorded 29 Dec 2026 | Technical Lead |
| SN-DEC-075 | Public hero images hidden on phone screens (owner direction, 29 December 2026): on the public pages the hero photo and its glow and script caption show from the tablet width (`md`, 768 px) up and are hidden on phones. This covers the home page, `/courses`, `/categories`, `/categories/[slug]`, `/instructors`, `/instructors/[slug]`, `/about`, `/help`, `/faq` and `/teach`. The instructor profile hero photo, before shown only on large screens, now also shows on tablets. Content images elsewhere on the pages are unchanged. | Recorded 29 Dec 2026 | Technical Lead |
| SN-DEC-076 | Mobile app started (owner direction, 30 December 2026, "okay now let start the mobile app") under SN-MOB-001 v0.2, which becomes IN PROGRESS. The first scope is the plan's §3 list (login, register, email verification, dashboard, courses, course detail, lessons and progress, profile); AI Assistant, Community, Opportunities, Studio, instructor and admin tools wait. Token auth is approved for mobile: a request with `x-sn-client: mobile` receives `accessToken` and `refreshToken` in the login body and stores them in `expo-secure-store`; new `POST /api/v1/auth/refresh` returns a new pair; logout returns JSON for mobile; `getActor` accepts `Authorization: Bearer` when no session cookie is present, with the cookie path checked first so web behaviour does not change. The one-account-one-device rule is reused unchanged through `x-sn-device`. `GET /api/v1/config` publishes the feature flags `ai`, `studio`, `community` and `opportunities` so the app hides disabled sections. The repository adds root npm workspaces with `packages/shared` (pure TypeScript); the Next.js web app stays at the root. Native extras (video downloads, push, deep links, payments) and the learner server-action moves follow as separate steps. No database migration and no deployment. | Recorded 30 Dec 2026 | Product Owner |
| SN-DEC-077 | Mobile lesson video playback (owner direction, 30 December 2026, "Add video playback to the mobile lesson view"): the lesson view plays the media that `GET /api/v1/learn/{courseId}/lessons/{lessonId}` returns, so the server gate, entitlement check, preview rule and signed media URL rules stay unchanged. YouTube lessons play through `react-native-webview` with an embed fixed to the privacy-enhanced `https://www.youtube-nocookie.com` host (SN-ADR-009), captions on and inline/fullscreen playback. Protected lessons play through `expo-video` with native controls from the short-lived signed URL; the app never builds a media URL itself. The lesson image shows only when there is no media, as on the web player. Mark complete stays manual on mobile; saving playback position and auto-complete from video are not built in this pass. No backend, API, database or deployment change. | Recorded 30 Dec 2026 | Technical Lead |
| SN-DEC-078 | Mobile lesson position saving and auto-complete (owner direction, 30 December 2026, "save position and auto complete of the video lesson"): the mobile lesson video player now behaves like the web player (SN-UIS-001 s5.2). Every 15 seconds it sends the current playback time to `POST /api/v1/learn/{courseId}/lessons/{lessonId}/position` (SN-API-025) when the learner holds an enrolment; preview-only viewers save nothing and a failed save does not stop playback. At 95% watched it calls the existing complete route once and shows the returned course progress; manual Mark complete stays. YouTube time is read inside the WebView through the YouTube IFrame API on the privacy-enhanced `youtube-nocookie.com` host, and protected time is read from the native `expo-video` player. Both players start from the saved `progress.positionSeconds` returned by the lesson read. No backend, API, database or deployment change. | Recorded 30 Dec 2026 | Technical Lead |
| SN-DEC-079 | Mobile CI (owner direction, 30 December 2026, "add mobile CI"): `.github/workflows/ci.yml` gets a `mobile` job (Validate — mobile and shared typecheck) that installs from the lockfile and runs `npm run typecheck:shared` and `npm run typecheck:mobile` on every pull request and push to `main`. Web tests, SQL suites and all other jobs are unchanged. No app, backend, API, database or deployment change. | Recorded 30 Dec 2026 | Technical Lead |
| SN-DEC-080 | Mobile course reviews (owner direction, 31 December 2026, "add the next mobile implementation"): the existing review use cases are exposed on the review routes already named in SN-API-001 — `GET /api/v1/courses/{slug}/reviews` (SN-API-014), `POST /api/v1/courses/{courseId}/reviews` (SN-API-080) and `PATCH /api/v1/reviews/{reviewId}` (SN-API-081). The mobile course detail lists published reviews and a new review screen lets a signed-in learner write or edit a review with 1–5 stars and an optional comment. Review rules, the one-review-per-learner rule and the entitlement check stay in the database; no new feature or table is added. Unit tests are added for the older application modules so the 80% coverage thresholds pass in CI. No migration and no deployment. | Recorded 31 Dec 2026 | Product Owner |
| SN-DEC-081 | CI repair after the repository became public (owner direction, 31 December 2026): the first CI run showed the unit, mobile, lint and typecheck jobs green while three jobs failed. The dependency audit job is fixed by refreshing the lockfile with `npm audit fix --package-lock-only` inside the existing semver ranges (production gate is clean; three moderate Expo-chain advisories remain below the blocking high threshold). The secret scan job is fixed by a `.gitleaksignore` entry for the false-positive example `idempotencyKey` value in `SN-API-001` line 509, recorded in old commit `2906ce1`. The database job is fixed in the test harness: `supabase/tests/local_shim.sql` provides the `extensions.gen_random_bytes` stand-in that hosted Supabase gets from pgcrypto, `settlement.sql` keeps earlier pending fixtures inside their window so the count does not change with the calendar date, and two stale AI credit arithmetic assertions in `ai_credit_checkout.sql` are corrected to the time-credit result (999). No production migration, app code or deployment change. | Recorded 31 Dec 2026 | Technical Lead |
| SN-DEC-082 | Mobile APK is a release build (owner direction, 31 December 2026, after the debug APK failed on a phone with "Unable to load script"): the `mobile-build` CI job now runs `./gradlew assembleRelease` instead of `assembleDebug`. A debug APK loads the JS bundle from the Metro dev server, so it cannot run on a phone with no computer attached. The release build embeds the JS bundle and assets in the APK. The Expo template signs the release build with the debug keystore, so the APK installs for testing without a release keystore; the artifact is renamed `ednori-mobile-android`. This is still a test build, not a store release. |
| SN-DEC-083 | Account can move to a new device (owner direction, 31 December 2026): `identity.bind_device` now re-binds an account to the device it signs in on, instead of refusing with `device_mismatch`. This lets an account move between web and mobile or after an app reinstall. The one-account-one-device binding row is kept and updated on move. The device daily free AI credit rule stays unchanged: one free grant per device per UTC day (`ai.device_daily_free_grants`), so many accounts can use one device but the device still gets only one free daily grant. Login, verify-email and reset-password no longer map `device_mismatch` to a 403. Migration `20261231100000_device_allow_account_move.sql`. | Recorded 31 Dec 2026 | Technical Lead |
| SN-DEC-084 | Online quiz plan (owner direction, 31 December 2026): one quiz feature set in two scopes (course quiz and stand-alone quiz). Stand-alone quiz requires a signed-in account (no anonymous). Optional proctoring (consent required, photos stored on server, 30-day default retention set by admin). Export in docx/xlsx/pdf chosen by the instructor. Stand-alone link timing window; access code and payment optional per link. Face match and photo review details remain open (SN-QZ-001 s11). | Recorded 31 Dec 2026 | Product Owner |
| SN-DEC-085 | Online quiz Phase 1 implementation (owner direction, 1 January 2027, "start phase 1"): Phase 1 extends the existing `assessment` schema (`assessment.quizzes`, `assessment.questions`, `assessment.attempts`) instead of adding a parallel `quiz` schema, so certificate issuance and the 17 December 2026 triggers keep one source of truth. The migration adds quiz status/scope/time limit/randomisation/proctoring switch, the `short_answer` question type and points, and an in-progress attempt state with score, answered/unanswered counts and duration. Security-definer functions own instructor authoring, learner attempts and scoring; browser roles keep no direct table access. API paths use `/api/v1/quizzes/*`, `/api/v1/learn/{courseId}/quiz*` and `/api/v1/quiz-attempts/*`. Export uses no new dependency: DOCX/XLSX are ZIP containers and PDF is a minimal document. `quiz.links`, access code, payment, proctoring tables and retention settings stay for Phase 2 and Phase 4. | Recorded 1 Jan 2027 | Technical Lead |
| SN-DEC-073 | Home links go to academies and the catalogue filters by academy first (owner direction, 29 December 2026): the home page now links to the academy pages, not the category pages. The hero stat counts active academies, the hero action "Explore Academics" opens `/academies`, and the coloured tile strip shows real academies (tile colour from the academy accent colour) linking to `/academies/[slug]`; the "View All Academics" link opens `/academies`. While no active academy exists, the tile strip falls back to the real category tiles so the section stays filled. The duplicate "Featured academies" hub section is removed from the home page. On `/courses` the filter panel now lists Academies first, then Categories: the academy list links with `?academy=<slug>` and narrows the category list to that academy, and each category row now filters the course list (`?category=<slug>`) instead of leaving the catalogue; a category outside a newly chosen academy is dropped. Academy, category, search, price, sort, view and cursor carry together, and the result line names both the academy and the category. | Recorded 29 Dec 2026 | Technical Lead |
| SN-DEC-072 | Home page speaks for academics (owner direction, 29 December 2026): the home page now uses "academics" in place of "categories" in its labels. The hero stat reads "Academics" and the secondary hero action reads "Explore Academics"; the tile section eyebrow reads "Popular Academic Fields" and its link reads "View All Academics". The tiles keep their colours, glyphs and links to `/categories`; the catalogue routes and other pages are unchanged. | Recorded 29 Dec 2026 | Technical Lead |
| SN-DEC-071 | Home page redesign (owner direction, 29 December 2026): the home page now follows the supplied dark hero layout. Order: hero (headline "Investing in Knowledge and Your Future", two actions, real course/category/free-course counts, no search box on the home page), popular category tiles (`/categories`), top courses (popular courses, paid and free), "Why Choose ednori Academy?" cards, instructor banner, then the flagged hubs (academies, tools, articles, instructors). The hero photo `home-hero-student.png` shows from the `md` breakpoint up (tablet and desktop) and is hidden on phones. The header search field stays; only the hero search box is removed. Card badges stay real (no star ratings, review counts or invented learner totals). | Recorded 29 Dec 2026 | Technical Lead |
| SN-DEC-063 | Daily free AI credits become device-deduped (owner request, 27 December 2026): a bound device receives the daily free grant at most once per UTC day across all accounts that use it (`ai.device_daily_free_grants`). The grant still goes to the account that triggers it first. An account that moves to another device keeps its already-granted credits (account-level lots) and gets no second grant the same day. Unbound accounts keep the per-account behaviour. Credits remain non-cash, non-transferable, non-withdrawable. | Recorded 27 Dec 2026 | Technical Lead |
| SN-DEC-064 | Device binding no longer restricts one account per device (owner request, 27 December 2026): a device may be shared by several accounts, so `identity.bind_device` no longer raises `device_in_use` and the unique constraint on `identity.device_bindings.device_hash` is dropped. Registration, login, email verification and password reset no longer refuse a device already bound to another account. One account still binds to one device (`device_mismatch` remains), and the per-device daily free credit dedup (SN-DEC-063) still blocks multi-account farming of free credits. | Recorded 27 Dec 2026 | Technical Lead |

---

## 14. DECISION SUMMARY

| Status | Count |
|---|---|
| Approved (stakeholder Groups A–G) | 37 |
| Approved (process decisions) | 8 |
| Approved (release scope, not a baseline value) | 1 — SN-DEC-019 |
| Approved (Studio Vision scope, SN-CR-011) | 20 — SN-DEC-020…039 |
| Pending Approval (technical, non-stakeholder) | 0 |
| Pending Approval (product scope, not a baseline value) | 0 |
| Deferred (approved deferrals G3, G5, A5, E4) | 4 |
| Rejected | 0 |

**Discovery report Section 14 status:** all 22 questions answered — 37 approved values recorded above, including the
four approved deferrals and the two architecture revisions (video delivery, background jobs). No decision remains
pending at stakeholder or architecture level.

---

## 15. CHANGE CONTROL FOR APPROVED DECISIONS

1. An approved value may only change through a change request in
   [SN-CR-REG-001](CHANGE-REQUEST-REGISTER.md).
2. The change request states the old value, the new value, the reason and the affected documents.
3. Approval authority: Product Owner for product values; Sponsor for commission, pricing model, settlement or
   refund terms; Finance Controller for payout terms.
4. On approval, the affected documents and this register are revised, version-incremented and the change is logged
   in the [Release History](RELEASE-HISTORY.md).

---

## 16. APPROVAL RECORD

| Date | Decision set | Approved values | Approver | Recorded by |
|---|---|---|---|---|
| 15 Nov 2026 | Discovery report Group A (A1–A5) | Baseline items 1–5 | Project Sponsor | Product Owner |
| 15 Nov 2026 | Discovery report Group B (B1–B5) | Baseline items 6–10 | Project Sponsor | Product Owner |
| 15 Nov 2026 | Discovery report Group C (C1–C5) | Baseline items 11–15 | Project Sponsor | Product Owner |
| 15 Nov 2026 | Discovery report Group D (D1–D5) | Baseline items 16–20 | Project Sponsor + Finance Controller | Product Owner |
| 15 Nov 2026 | Discovery report Group E (E1–E5) | Baseline items 21–25 | Project Sponsor | Product Owner |
| 15 Nov 2026 | Discovery report Group F (F1–F5) | Baseline items 26–30 | Project Sponsor | Product Owner |
| 15 Nov 2026 | Discovery report Group G (G1–G5) | Baseline items 31–35 | Project Sponsor | Product Owner |
| 16 Nov 2026 | Revision: commission 25%, Paystack selected, ADR-009 and ADR-010 accepted | Baseline items 4, 16; new items 36–37 | Project Sponsor | Product Owner |
| 23 Nov 2026 | SN-DEC-018 — 500-concurrency latency target (SN-NFR-004, SN-QG-001 §3.4) | No errors; server p95 ≤ 2 000 ms, client p95 ≤ 3 000 ms at 500 lesson reads in flight; 300 ms stays single-read | Product Owner | Technical Lead |
| 2 Dec 2026 | SN-DEC-019 — R2's paid-course criterion deferred to R3 (SN-REL-001 §4 AC2) | R2 criterion 2 = a free course published; the paid course moves to R3; SN-ICA-001 D2, the schema, commission and criteria 1 and 3–6 unchanged; R2 only | Product Owner | Technical Lead |

| Date | Decision set | Approved values | Approver | Recorded by |
|---|---|---|---|---|
| 18 Dec 2026 | SN-CR-011 — Studio Vision expansion | SN-DEC-020…039 (20 decisions: scope, community, credits, commission, rewards, library, payments, architecture, UI kit, tagline, age policy, homepage, roles, order, academies, course extras, blog, opportunities, Studio output, revenue) | Product Owner | Technical Lead |

| Name | Role | Signature | Date |
|---|---|---|---|
| | Project Sponsor | | 15 November 2026 |
| | Product Owner | | 15 November 2026 |
| | Finance Controller (Group D) | | 15 November 2026 |
