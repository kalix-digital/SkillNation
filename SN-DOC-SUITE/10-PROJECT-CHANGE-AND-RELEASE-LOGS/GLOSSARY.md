# Glossary — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-GLS-001 |
| Title | Glossary |
| Version | 1.4 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Documentation Lead |
| Classification | Internal — Confidential |
| Date | 20 December 2026 |
| Related | SN-DDD-001, SN-DOC-REG-001, SN-PRD-001 |

---

## 1. PURPOSE

Establish one definition per term across the suite. Where a term is used in code, the technical meaning in
[DDD](../03-SOFTWARE-ENGINEERING/DDD.md) takes precedence.

---

## 2. PRODUCT AND BUSINESS TERMS

| Term | Definition |
|---|---|
| **SkillNation** | The digital learning platform owned and operated by Kalix Digital Solutions |
| **Kalix Digital Solutions** | The parent company that owns, operates and contracts for SkillNation |
| **Platform** | The SkillNation website, APIs and supporting services |
| **Learner / Student** | A user who enrols in or purchases courses |
| **Instructor** | An approved user permitted to create and publish courses |
| **Course creator** | A user who builds course content; at launch, a capability of approved instructors |
| **Administrator** | Kalix staff with platform operations permissions |
| **Course Manager** | Staff role responsible for catalogue and content operations |
| **Moderator** | Staff role that approves, rejects or requests changes on submitted content |
| **Finance Controller** | Staff role that owns commission configuration, payouts and reconciliation |
| **Course** | A publishable educational product with metadata, pricing, curriculum and access rules |
| **Chapter** | A grouping of lessons inside a course |
| **Lesson** | The smallest learning unit: video, text, image or downloadable resource |
| **Curriculum** | The ordered structure of chapters and lessons in a course |
| **Category** | Taxonomy value used for discovery (for example UI/UX Design) |
| **Platform-owned course** | A course owned by Kalix with 100% platform revenue share |
| **Instructor-owned course** | A course owned by an instructor with a commission split |
| **Enrolment** | The record of a learner's participation in a course |
| **Entitlement** | The explicit right to access a course's gated content, with a source and validity |
| **Preview** | Access to designated chapters of a referral-restricted free course without an entitlement |
| **Access type** | One of free, free with referrals (free_referral) or paid |
| **Referral code** | A stable identifier unique to an account used in referral links |
| **Referral click** | A recorded visit through a referral link |
| **Attribution** | The immutable binding of a new account to the referrer who introduced it |
| **Qualified referral** | An attributed account that satisfies every qualification condition |
| **Unlock** | The permanent entitlement granted when a referral threshold is met |
| **Threshold** | The number of qualified referrals required to unlock a course |
| **Order** | A purchase intent for a paid course with an amount, currency and state |
| **Checkout** | The provider-hosted payment step a learner is redirected to |
| **Payment** | The provider transaction that settles an order |
| **Fulfilment** | Granting the entitlement and recording ledger entries after verified payment |
| **Receipt** | The learner-facing record of a completed purchase |
| **Refund** | A return of funds to a learner, producing reversal entries |
| **Chargeback** | A provider-initiated reversal requested by a cardholder's bank |
| **Commission** | The platform's share of an instructor sale, captured per sale |
| **Earning** | An instructor's net share of a sale, with a lifecycle state |
| **Settlement** | The transition of earnings from pending to available after the holding period |
| **Withdrawal** | An instructor's request to move available earnings to a bank account |
| **Payout** | The executed bank transfer satisfying a withdrawal |
| **Ledger** | The append-only record of every financial movement |
| **Reconciliation** | The comparison of provider settlement totals with ledger totals |
| **Certificate** | A verifiable record that a learner completed a course |
| **Review** | A rating and optional comment from an entitled learner |
| **Moderation** | The staff decision to approve, reject or request changes on submitted content |
| **Advertisement slot** | A configured advertising placement in an eligible free-learning area |
| **Feature flag** | A runtime switch controlling whether a capability is active |

---

## 3. TECHNICAL TERMS

| Term | Definition |
|---|---|
| **Modular monolith** | One deployable application with internally separated modules |
| **Bounded context** | A domain boundary within which a model and its language are consistent |
| **Aggregate** | A cluster of domain objects with one root that enforces invariants |
| **Domain event** | A record that something meaningful happened in the domain |
| **Application service** | The use-case layer orchestrating domain logic, persistence and authorisation |
| **Port / adapter** | An interface defining a capability, with an implementation that talks to the outside world |
| **RLS (Row Level Security)** | PostgreSQL policies restricting rows by the authenticated identity |
| **Service role key** | A privileged database credential that must never reach a browser |
| **Signed URL** | A time-limited URL granting access to a private object or stream |
| **Idempotency** | The property that repeating an operation has no additional effect |
| **Outbox pattern** | Writing side-effect intents in the same transaction for reliable later dispatch |
| **Cursor pagination** | Pagination using an opaque pointer instead of offsets |
| **Minor units** | The smallest unit of a currency (kobo for NGN) used for integer-safe money arithmetic |
| **Correlation ID** | An identifier attached to a request and all its downstream logs |
| **RPO** | Recovery Point Objective — maximum acceptable data loss |
| **RTO** | Recovery Time Objective — maximum acceptable restoration time |
| **Feature gate** | A release gate that must pass before a capability is enabled |
| **Soft delete** | Marking a record as deleted while retaining it for integrity |

---

## 4. REQUIREMENT AND GOVERNANCE TERMS

| Term | Definition |
|---|---|
| **PRD** | Product Requirements Document — what the product must do |
| **BRD** | Business Requirements Document — what the business needs |
| **MRD** | Market Requirements Document — market context and competitive requirements |
| **SRS** | Software Requirements Specification — system-level requirements |
| **SAD** | Software Architecture Document |
| **SDD** | Software Design Description |
| **DDD** | Domain-Driven Design model (also the practice) |
| **TDD** | In this suite, the Test Design Document; also the test-driven development practice |
| **RTM** | Requirements Traceability Matrix |
| **ADR** | Architecture Decision Record |
| **DoR / DoD** | Definition of Ready / Definition of Done |
| **Gate** | A pass/fail checkpoint between documentation stages or releases |
| **Baseline requirement** | A requirement approved for a specific release |
| **Proposed requirement** | An expected requirement not yet approved |
| **Deferred** | Documented but not planned for any release |
| **Change request** | A formally assessed request to change approved scope or requirements |
| **Technical debt** | A recorded compromise with a deliberate repayment plan |

---

## 5. ABBREVIATIONS

| Abbreviation | Meaning |
|---|---|
| NGN | Nigerian Naira |
| LMS | Learning Management System |
| RLS | Row Level Security |
| RBAC | Role-Based Access Control |
| NDPA | Nigeria Data Protection Act |
| FCCPC | Federal Competition and Consumer Protection Commission |
| KYC | Know Your Customer |
| SLA | Service Level Agreement |
| PII | Personally Identifiable Information |
| CSV | Comma-Separated Values |
| HLS | HTTP Live Streaming |
| CSP | Content Security Policy |
| MFA | Multi-Factor Authentication |

---

## 6. TERMS TO AVOID

| Avoid | Use instead | Reason |
|---|---|---|
| "User" when meaning a learner | Learner | Ambiguous across roles |
| "Member" | Learner or instructor | Not defined in the domain |
| "Subscription" for a one-off purchase | Purchase | Different commercial model |
| "Free tier" | Free course | Avoids implying a paid tier at launch |
| "Wallet" | Provider settlement / ledger | Implies stored funds the platform does not hold |
| "Locked content" in technical writing | Gated content / entitlement required | Precision |

---

## 6.1 STUDIO VISION R5 TERMS

| Term | Meaning |
|---|---|
| Academy | Top-level learning group above course categories (for example Creative Academy); owned by SN-MOD-021 |
| Free Tools | Free, no-account utilities on `/tools` that calculate or generate results on the visitor's device |
| Knowledge Library | Searchable collection of free licensed or authored resources (SN-MOD-026); no paid resources |
| Rights basis | The legal ground on which a Library resource is shared: platform authored, licensed, public domain or permission granted |
| Rights attestation | Staff confirmation before publish that the resource's author, source, licence and permission are recorded |
| Content Manager | Staff role added in R5 with `academy.manage`, `tool.manage`, `library.manage`, `blog.manage` and `category.manage` |
| Homepage hub | The homepage layout whose sections render only when backed by real data and a live feature |
| Unified search | One search at `/search` across published courses, active tools, published Library resources and published articles |
| Planning estimate | A clearly labelled result from a tool that estimates money, grades or materials and is not advice or a guarantee |

---

## 6.2 STUDIO VISION R6 TERMS

| Term | Meaning |
|---|---|
| AI platform | Shared SkillNation AI infrastructure: provider adapter, orchestrator, prompts, safety, metering, limits and cost tracking (SN-MOD-023) |
| AI Assistant | The general conversational assistant on `/ai`; one of the presets of the shared AI platform |
| Preset | A configured assistant (for example Study Assistant or CV Assistant) that uses the same orchestrator with its own prompt, model role, limits and guardrails |
| Orchestrator | The application service that runs the ordered checks, builds the prompt, calls the provider and records usage and credits |
| Provider adapter | The internal port implementation that calls the AI provider; other modules never call the provider directly |
| Prompt version | An immutable, staff-only snapshot of a preset's instructions with status draft, published or archived |
| AI credit | Prepaid usage unit: 1 credit = ₦1.00 of AI usage value; non-cash, non-transferable, non-withdrawable, expires 12 months after grant (SN-MOD-024) |
| Credit lot | A grant of credits from one purchase or promotion with its own 12-month expiry date |
| Credit hold | A temporary reservation of credits placed before a provider call and captured or released after it |
| Rate card | The audited table that converts token or image usage into credits using provider price, FX and margin |
| Kill switch | The feature or model switch that stops AI provider calls on the next request |
| Safety event | A minimal record that a request or response was blocked, limited or flagged; no message body by default |
| Under-18 AI mode | Restricted text-only preset access with a lower daily credit ceiling until legal and child-safety review approves more |

### 6.3 Design Studio terms (R7)

| Term | Definition |
|---|---|
| Design Studio | The editable graphic-design application with AI assistance (SN-MOD-025), gated by `feature_studio` |
| Structured design document | The versioned JSON source of truth for a Studio design: canvas, layers, real text, shapes, images, fonts, colours, positions, effects and protection classes (SN-DSS-001 §3) |
| Real-text renderer | The single HTML/CSS/SVG renderer that draws the design document in the editor and in headless Chromium for previews, exports and QA; text is not rasterised in an editable design |
| Design version | An immutable snapshot of the design document with a hash and note; restore writes a new version |
| Reference role | The purpose tagged on an uploaded reference image: layout, colour, typography, photo or decoration |
| Editable region | An element or area the user authorises for modification in a precision edit |
| Protected region | An element or area that must remain unchanged in an edit; protected wins over optional on overlap |
| Optional region | An element or area the system may recommend changing but must not change without explicit user confirmation |
| Diff flag | A detected unintended pixel change outside the authorised mask, or inside a protected/unapproved optional region, shown before the user accepts an edit |
| Flattened image | An uploaded design whose text and graphics are merged into one raster; perfect preservation cannot be guaranteed and the Studio shows a limit note |
| Studio worker | The separate stateless Python container that performs OCR, segmentation, compositing, diff comparison and headless rendering without database or provider credentials (SN-ADR-031) |
| Studio template | A staff-published starting design copied into a user's project; later template changes never alter existing projects |
| Golden QA corpus | The stored set of Studio design, image, brief and reference fixtures with expected text, protection classes and pass thresholds (`tests/studio-evals/corpus.json`) |

## 6.4 Community and Opportunities terms (R8)

| Term | Definition |
|---|---|
| Moderated interest group | A staff-managed Community group with a purpose, rules and moderation; the only place posts can live in R8 |
| Global feed | A list of posts from all groups on one surface; excluded by SN-DEC-021 and not built |
| Helpful | The single positive reaction in R8; one per account per post or comment, as a toggle |
| Auto-hide | Automatic hiding of a post, comment or listing after reports from three different accounts, pending human review |
| Community restriction | A mute or ban from Community writes that never changes account, course or credit access |
| Community Moderator | The `community_moderator` staff role with Community moderation and opportunity report review only (SN-DEC-032, SN-SEC-003 §4.4) |
| Opportunity listing | A staff-verified external job, scholarship, grant, fellowship, competition, volunteering or training offer with an expiry date and apply link |
| Verification record | The staff record of who verified a listing, how, the evidence note and the date; required before publish |
| Expiry job | The idempotent scheduled job that marks opportunities past their expiry date as expired |
| Trust notice | The plain warning on opportunity pages that SkillNation is not the employer, never charges applicants and asks learners to verify details |

---

## 7. MAINTENANCE

New terms are added when they first appear in an approved document. The glossary is reviewed at each gate; terms
used inconsistently across documents are reported in the consistency audit.

---

## 8. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Documentation Lead | | |
| | Product Owner | | |
