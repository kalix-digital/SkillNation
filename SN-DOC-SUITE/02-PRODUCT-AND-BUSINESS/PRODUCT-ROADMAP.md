# Product Roadmap — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-RDM-001 |
| Title | Product Roadmap |
| Version | 1.1 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Product Owner (Kalix Digital Solutions) |
| Classification | Internal — Confidential |
| Date | 18 December 2026 |
| Related | SN-PRD-001, SN-REL-001, SN-IMP-001, SN-BM-001, SN-SIP-001 |

---

## 1. PURPOSE AND HORIZON MODEL

This roadmap sequences product capability across ten releases. It expresses **order and dependency**, not
calendar promises: dates are set in the [Release Plan](../09-IMPLEMENTATION-ROADMAP/RELEASE-PLAN.md) after
Gate G-11. Releases 5–10 were added by change request SN-CR-011 (approved 18 December 2026); the former Release 5
growth candidates moved to Release 10.

```
R1 Core Learning ──► R2 Instructor Marketplace ──► R3 Payments & Finance ──► R4 Engagement & Monetisation
   ──► R5 Productivity (Tools, Library, academies) ──► R6 SkillNation AI (assistants, credits)
   ──► R7 AI Design Studio ──► R8 Community & Opportunities ──► R9 Challenges, Portfolios & Rewards
   ──► R10 Growth & Expansion
```

Rule: a later release may not absorb a security, access-control or financial-integrity item from an earlier
release. Those are permanent commitments from R1 onward.

---

## 2. RELEASE 1 — CORE LEARNING PLATFORM

**Theme:** a credible place to learn, with a catalogue Kalix controls.
**Primary users:** visitors, learners, administrators.

| Capability | Modules | Key requirements |
|---|---|---|
| Public website, brand pages, static content | SN-MOD-001, SN-MOD-018 (basic) | SN-FR-001…005 |
| Registration, verification, login, reset, profile | SN-MOD-002 | SN-FR-010…017 |
| Learner dashboard, enrolments, learning history | SN-MOD-003 | SN-FR-020…022 |
| Course structure, lesson types, progress, resumption | SN-MOD-004 | SN-FR-030…036 |
| Catalogue, search, filters, course detail | SN-MOD-005 | SN-FR-040…045 |
| Entitlements and access enforcement | SN-MOD-004/005 | SN-FR-033…034, SN-FR-042…043 |
| Platform-owned course administration | SN-MOD-017 | SN-FR-141…143, SN-FR-148 |
| Transactional email and in-app notifications | SN-MOD-015 | SN-FR-130…131, 134 |
| Basic operational reporting | SN-MOD-019 | SN-FR-151 |
| Audit logging | SN-MOD-017 | SN-FR-143 |

**Exit criteria:** a learner can register, learn free content with tracked progress, and be denied access to
content they are not entitled to. Administrators can operate the catalogue from the console.

**Deliberately absent:** instructor onboarding, payments, referrals, reviews, certificates, quizzes. Paid course
pages may exist but purchases are disabled until R3.

---

## 3. RELEASE 2 — INSTRUCTOR MARKETPLACE

**Theme:** third-party supply, under control.
**Primary users:** prospective instructors, approved instructors, moderators.

| Capability | Modules | Key requirements |
|---|---|---|
| Instructor application and review | SN-MOD-006 | SN-FR-050…055, 058 |
| Instructor dashboard and analytics | SN-MOD-006 | SN-FR-057 |
| Course authoring (chapters, lessons, media, pricing) | SN-MOD-007 | SN-FR-060…063 |
| Submission, moderation, lifecycle states | SN-MOD-007 | SN-FR-064…068 |
| Instructor-owned free and paid courses | SN-MOD-005/007 | SN-FR-056 |
| Downloadable resources attached to lessons | SN-MOD-004 | SN-FR-037 |
| Basic CMS for static pages | SN-MOD-018 | SN-FR-150 |
| Instructor-facing notifications | SN-MOD-015 | SN-FR-053, 132 |

**Exit criteria:** an approved instructor publishes a free and a paid course; a moderator can reject a
submission with a reason; no instructor can see another instructor's data.

*The paid half of the first criterion is deferred to R3 by [SN-DEC-019](../10-PROJECT-CHANGE-AND-RELEASE-LOGS/SN-DEC-019-R2-PAID-COURSE-WAIVER.md),
approved 2 December 2026, which reconciles this sentence with the "purchases are disabled until R3" rule in §2 and with
SN-ICA-001 D2. R2's exit criterion is therefore the free course; the paid course is R3's.*

**Dependency:** payment provider onboarding should complete during this release so R3 is not blocked.

---

## 4. RELEASE 3 — PAYMENTS AND FINANCIAL MANAGEMENT

**Theme:** money that can be trusted.
**Primary users:** buyers, instructors, finance, administrators.

| Capability | Modules | Key requirements |
|---|---|---|
| Order creation and checkout | SN-MOD-009 | SN-FR-070…071 |
| Server-side verification and idempotent fulfilment | SN-MOD-009 | SN-FR-072…075 |
| Receipts and purchase history | SN-MOD-009/003 | SN-FR-076, SN-FR-024 |
| Append-only ledger and balances | SN-MOD-010 | SN-FR-080…086 |
| Instructor earnings and statements | SN-MOD-010 | SN-FR-083…084 |
| Withdrawals with approval and payout recording | SN-MOD-011 | SN-FR-090…095 |
| Refunds and reversals | SN-MOD-009/010 | SN-FR-077 |
| Finance reporting and reconciliation | SN-MOD-019 | SN-FR-085, SN-FR-152 |
| Commission and policy configuration | SN-MOD-017 | SN-FR-144, SN-FR-146 |

**Exit criteria:** a paid purchase produces exactly one entitlement and one balanced set of ledger entries; a
refund correctly reverses; an instructor withdraws to a verified bank account; monthly reconciliation matches
provider settlement.

**Hard gate:** paid course sales remain disabled for learners until the TDD financial and security suites pass.

---

## 5. RELEASE 4 — ENGAGEMENT AND MONETISATION

**Theme:** growth loops and completion credibility.
**Primary users:** learners, instructors, marketing.

| Capability | Modules | Key requirements |
|---|---|---|
| Referral links, attribution, qualification | SN-MOD-008 | SN-FR-100…105, 108 |
| Referral thresholds and fraud review | SN-MOD-008/017 | SN-FR-106…107 |
| Preview chapters for restricted free courses | SN-MOD-005 | SN-FR-044 |
| Reviews and ratings | SN-MOD-016 | SN-FR-110…113 |
| Certificates and public verification | SN-MOD-014 | SN-FR-120…124, SN-FR-006 |
| Quizzes with pass marks | SN-MOD-013 | SN-FR-038 |
| Advertising in free areas | SN-MOD-012 | SN-FR-007, SN-FR-147 |
| Notification preferences and centre | SN-MOD-015 | SN-FR-133 |
| Advanced analytics | SN-MOD-019 | SN-FR-151/152 extension |

**Exit criteria:** a referral link converts a verified new account and unlocks the configured lessons; reviews
appear only from entitled learners; certificates are issued and verify publicly; adverts appear only in eligible
placements.

---

## 6. RELEASES 5–10 — STUDIO VISION EXPANSION

Approved 18 December 2026 by SN-CR-011. Scope authority: [PRODUCT-SCOPE](PRODUCT-SCOPE.md) §3.4–3.9. Requirement
identifiers and acceptance criteria are written in each phase-opening specification (P14-1…P18-1); the full
mapping is in [SN-SIP-001](../09-IMPLEMENTATION-ROADMAP/SN-SIP-001-STUDIO-VISION-INTEGRATION-PLAN.md).

### Release 5 — Productivity

**Theme:** free utility and trusted knowledge bring people in.
**Primary users:** visitors, learners, teachers, administrators.

| Capability | Modules | Notes |
|---|---|---|
| Academy groups above categories | SN-MOD-021 (catalogue) | Seven academy groups; admin-managed; current categories mapped |
| Free Tools hub and first 20 tools | SN-MOD-022 | Education, business, documents, career, technology, practical; no account needed |
| Knowledge Library | SN-MOD-026 | Free licensed or authored resources with search, tags and downloads |
| Downloadable lesson resources | SN-MOD-004 (extension) | Attach files to lessons with entitlement-gated access |
| Admin-managed blog linked with Library | SN-MOD-018/026 | Posts move from code to admin content; shared categories and search |
| Homepage and navigation hub | SN-MOD-001 | Sections show only real data; no fake counters, quotes or forms |

**Exit criteria:** a visitor can use the first 20 tools and search the Library without an account; an admin manages
academies, tools visibility, Library resources and blog posts; existing courses keep working under mapped academies.

### Release 6 — SkillNation AI

**Theme:** one trustworthy AI platform with prepaid credits.
**Primary users:** learners, professionals, instructors, administrators.

| Capability | Modules | Notes |
|---|---|---|
| AI platform and orchestrator | SN-MOD-023 | Provider adapter (chosen in P15-1), prompts, usage metering, limits, cost tracking |
| AI Assistant and specialised presets | SN-MOD-023 | Writing, Study, Mathematics, Business, CV, Presentation, Document, Coding, Research, Translation, Image, Design routing |
| Prepaid AI credits | SN-MOD-024 | Non-cash, non-withdrawable, non-transferable; 12-month expiry; separate credit ledger; NGN checkout |
| Admin AI management | SN-MOD-017 extension | Models, presets, limits, credit packages, consumption and cost reports |

**Exit criteria:** signed-in users chat within limits; every run records usage and cost; credits are checked before
provider calls; a credit purchase and its consumption reconcile; no cash withdrawal path exists.

### Release 7 — AI Design Studio

**Theme:** the flagship — professional designs from words, with editable layers and precise edits.
**Primary users:** learners, creators, businesses, organisations.

| Capability | Modules | Notes |
|---|---|---|
| Studio shell, projects, versions, assets | SN-MOD-025 | `studio` schema; credits metering; version history |
| Structured design renderer and editable canvas | SN-MOD-025 | Real text, shapes, images, layers, undo/redo, compare, Arabic/RTL, PNG/JPG/PDF |
| Five modes | SN-MOD-025 | Text-only creation; analysis; precision editing; reference-based; consultation |
| Protection and QA | SN-MOD-025 | Editable / Protected / Optional regions; diff flags; golden test corpus |

**Exit criteria:** a user creates a design from text only and edits it as layers; a precision edit changes only
authorised regions or flags that it cannot; analysis reports do not alter the image; exports are accurate.

### Release 8 — Community and Opportunities

**Theme:** moderated collaboration and verified opportunities.
**Primary users:** learners, instructors, moderators, administrators.

| Capability | Modules | Notes |
|---|---|---|
| Moderated interest communities | SN-MOD-027 | Groups, posts, comments, reactions, reports, guidelines, moderation queue; no open global feed |
| Opt-in public portfolios | SN-MOD-029 (with profile) | Chosen achievements only; private by default |
| Opportunities | SN-MOD-028 | Jobs, scholarships, internships, grants, competitions, fellowships, programmes; expiration, verification, reporting; admins first, partners later |

**Exit criteria:** a learner posts inside a moderated group and a moderator can act on a report; public portfolios
are opt-in; opportunities show verification and expiry, and expired listings leave the public list.

### Release 9 — Challenges, Portfolios and Rewards

**Theme:** daily habit and a funded reward system that pays only what was received.
**Primary users:** learners, instructors, finance, administrators.

| Capability | Modules | Notes |
|---|---|---|
| Daily challenges, points and badges | SN-MOD-029 | Validated participation, not clicks; notifications |
| Full portfolio sharing | SN-MOD-029 | Courses, certificates, badges, designs, skills; opt-in |
| Funded free-course reward pool | SN-MOD-030, SN-MOD-010 | Ring-fenced, ledger-backed; only money actually received; real eligibility and fraud checks; paid via existing withdrawals |

**Exit criteria:** challenge participation is validated server-side; rewards pay from a funded pool only after
finance approval; every distribution reconciles in the ledger.

### Release 10 — Growth and Expansion (candidates)

Each candidate requires its own change request, specification and gate. Candidates: corporate accounts,
subscriptions, native mobile apps, multi-currency and international providers, instructor promotional services,
cohort analytics, manual assignment grading. Flutterwave is added only if a clear need appears (SN-DEC-026).

---

## 7. CROSS-CUTTING COMMITMENTS (EVERY RELEASE)

| Commitment | Evidence |
|---|---|
| Server-side authorisation and RLS | Security tests per release |
| Audit logging of privileged actions | Audit log review per release |
| Entitlement correctness | Access test suite green |
| Financial integrity | Ledger tests and reconciliation |
| Accessibility and responsiveness | Accessibility checks in definition of done |
| Documentation updated | Documents revised with each release |

---

## 8. DEPENDENCIES AND CRITICAL PATH

| Dependency | Affects | Mitigation |
|---|---|---|
| Payment provider onboarding | R3 | Start during R2 |
| Video streaming provider selection (ADR-009) | R1 content load | Decide before first paid course |
| Legal review of policies | Launch | Stage 9 before G-11 |
| Instructor beta cohort | R2 quality | Recruit during R1 |
| Background job capability (ADR-010) | R1 email reliability, R3 reconciliation | Decide during R1 |
| Design system finalisation | R1 UI | Stage 5 before build start |

---

## 9. WHAT COULD CHANGE THIS ROADMAP

| Trigger | Effect |
|---|---|
| Referral fraud at scale | R4 referral feature paused; thresholds hardened |
| Low paid conversion | Pricing experiments promoted ahead of R4 extras |
| Instructor supply shortfall | Kalix content production increases; R2 recruitment extended |
| Provider limitations (payouts, webhooks) | Provider switch; R3 re-planned |
| Regulatory change | Compliance work inserted ahead of growth work |

Changes enter through the [Change Request Register](../10-PROJECT-CHANGE-AND-RELEASE-LOGS/CHANGE-REQUEST-REGISTER.md).

---

## 10. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Product Owner | | |
| | Project Sponsor | | |
| | Technical Lead | | |
