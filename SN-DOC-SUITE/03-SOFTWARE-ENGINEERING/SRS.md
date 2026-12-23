# Software Requirements Specification (SRS) — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-SRS-001 |
| Title | Software Requirements Specification |
| Version | 1.6 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Technical Lead |
| Classification | Internal — Confidential |
| Date | 20 December 2026 |
| Related | SN-PRD-001, SN-SAD-001, SN-DBD-001, SN-API-001, SN-RTM-001, SN-SIP-001, SN-FS-AI-001, SN-FS-AIC-001, SN-FS-STU-001, SN-FS-COM-001, SN-FS-OPP-001 |

---

## 1. SCOPE

This SRS specifies the behaviour of the SkillNation platform: a web application serving a public catalogue, a
learner area, an instructor area and an administrative console, backed by PostgreSQL, authentication, object
storage, a payment provider and a video streaming provider.

It refines the [PRD](../02-PRODUCT-AND-BUSINESS/PRD.md) into implementation-level requirements. Functional
requirements keep their PRD identifiers (SN-FR-nnn) to preserve traceability; this document adds system-level
requirements, states, data rules and verification methods.

**Approved expansion (SN-CR-011, 18 December 2026):** Releases 5–10 add new modules (SN-MOD-021…030: academies,
Free Tools, AI platform, AI credits, AI Design Studio, Knowledge Library, Community, Opportunities, Challenges/
portfolios and funded rewards). **Release 5 requirements (SN-FR-200…254) are written in §3.12** from the P14-1
specifications (SN-FS-ACA-001, SN-FS-TOOLS-001, SN-FS-LIB-001, SN-FS-CH-001). **Release 6 requirements (SN-FR-260…295) are written in §3.13** from the P15-1 specifications SN-FS-AI-001 and SN-FS-AIC-001 and ADRs SN-ADR-027…029. Releases 7–10 requirements are written in the phase-opening specs P16-1…P18-1 before those modules are built. Scope summary:
[SN-SIP-001](../09-IMPLEMENTATION-ROADMAP/SN-SIP-001-STUDIO-VISION-INTEGRATION-PLAN.md).

**Verification methods:** I = Inspection, A = Analysis, D = Demonstration, T = Test.

---

## 2. SYSTEM CONTEXT

| Actor | Interaction |
|---|---|
| Visitor | Reads public pages, browses catalogue, registers |
| Learner | Authenticates, enrols, consumes lessons, tracks progress, purchases, manages referrals |
| Instructor | Applies, authors courses, manages students, views earnings, requests withdrawals |
| Moderator / Course Manager | Reviews courses and instructor applications |
| Administrator | Operates users, catalogue, money and configuration |
| Finance | Owns commission rules, payout approvals and reconciliation |
| Payment provider | Receives payment requests, sends signed webhooks, provides verification API |
| Streaming provider | Issues signed playback URLs, serves adaptive video |
| Email provider | Delivers transactional mail |
| Object storage | Holds images, downloadable resources, certificate documents |

### 2.1 External interface summary

| Interface | Direction | Protocol | Notes |
|---|---|---|---|
| Web UI | Browser ↔ App | HTTPS | Server-rendered pages plus client components |
| Payment webhook | Provider → App | HTTPS POST | Signature verified; idempotent processing |
| Provider verification API | App → Provider | HTTPS | Server-to-server only |
| Playback URLs | App → Streaming provider | HTTPS | Signed, short-lived |
| Email API | App → Email provider | HTTPS | Template + variables |
| AI provider API | App → AI provider | HTTPS | Server-to-server only; paid tier; signed data-processing addendum; keys in server environment only |
| Storage | App ↔ Object storage | HTTPS | Server-mediated signed access |

---

## 3. FUNCTIONAL REQUIREMENTS (SYSTEM VIEW)

Requirements are grouped by module. Each row states the behaviour the software must implement; the PRD holds
the product-level statement and rationale.

### 3.1 Authentication and identity (SN-MOD-002)

| ID | Requirement | Release | Verify |
|---|---|---|---|
| SN-FR-010 | The system shall create an account with name, email and password and store a normalised, unique email address | R1 | T |
| SN-FR-011 | The system shall issue a verification token valid for 24 hours and require verification before any protected action | R1 | T |
| SN-FR-012 | The system shall establish a session on successful login and revoke it on logout | R1 | T |
| SN-FR-013 | The system shall allow password reset with a single-use token valid for 60 minutes | R1 | T |
| SN-FR-014 | The system shall require ≥ 8 characters with letter and number, and rate-limit failed logins per account and per IP | R1 | T |
| SN-FR-015 | The system shall model identity separately from capability: `users` (identity), `user_roles` (staff roles), `instructor_profiles` (instructor status) | R1 | I |
| SN-FR-016 | The system shall allow the user to update display name, avatar, bio and password | R1 | D |
| SN-FR-017 | The system shall support account statuses active, suspended, deactivated and refuse authentication for suspended/deactivated accounts | R1 | T |

### 3.2 Public website (SN-MOD-001)

| ID | Requirement | Release | Verify |
|---|---|---|---|
| SN-FR-001 | The system shall render a home page with featured published courses and category entry points | R1 | D |
| SN-FR-002 | The system shall provide catalogue listing with text search, category filter, price filter and sort by newest, popular, price | R1 | T |
| SN-FR-003 | The system shall render a course detail page with curriculum outline but no lesson body content for unentitled users | R1 | T |
| SN-FR-004 | The system shall serve static content pages from managed content records | R1 | D |
| SN-FR-005 | The system shall restrict indexing metadata to published courses and exclude preview-restricted lesson content | R1 | I |
| SN-FR-006 | The system shall provide a public certificate verification page resolving a reference to certificate facts | R4 | T |
| SN-FR-007 | The system shall render advertisement slots only where the placement is flagged eligible | R4 | T |

### 3.3 Learning management (SN-MOD-004)

| ID | Requirement | Release | Verify |
|---|---|---|---|
| SN-FR-030 | The system shall store ordered chapters per course and ordered lessons per chapter with explicit position values | R1 | I |
| SN-FR-031 | The system shall support lesson types `video`, `text`, `image`, `resource` and validate required fields per type | R1 | T |
| SN-FR-032 | The system shall record lesson completion per learner with timestamp, idempotent on repeat submission | R1 | T |
| SN-FR-033 | The system shall compute progress as completed published lessons ÷ total published lessons, ignoring lessons added after entitlement creation only if flagged as bonus | R1 | T |
| SN-FR-034 | The system shall persist last playback position per lesson and resume on return | R1 | D |
| SN-FR-035 | The system shall refuse lesson content and media requests without an entitlement or preview permission | R1 | T |
| SN-FR-036 | The system shall support `free` and `sequential` navigation modes per course | R1 | T |
| SN-FR-037 | The system shall allow a downloadable resource file per lesson, stored privately and served through a signed URL valid for at most 5 minutes to an actor with an active entitlement | R5 | T |
| SN-FR-038 | The system shall support chapter quizzes with question bank, attempts limit, pass mark and best-score retention | R4 | T |
| SN-FR-039 | The system shall support assignments with submission, optional manual grading and feedback | R4 | Deferred |

### 3.4 Enrolment and entitlements (SN-MOD-005)

| ID | Requirement | Release | Verify |
|---|---|---|---|
| SN-FR-040 | The system shall list only courses in `published` state whose moderation status is `approved` | R1 | T |
| SN-FR-041 | The system shall classify each course as `free`, `free_referral` or `paid` and derive its access rule from that classification | R1 | T |
| SN-FR-042 | The system shall create entitlements with `source ∈ {free, purchase, referral, admin_grant}` and optional `expires_at` | R1 | T |
| SN-FR-043 | The system shall derive entitlement decisions exclusively from server-side records, never from request payloads | R1 | T |
| SN-FR-044 | The system shall expose the configured preview chapters of a `free_referral` course without an entitlement | R4 | T |
| SN-FR-045 | The system shall search courses across title, subtitle, description, category and instructor display name | R1 | T |
| SN-FR-046 | The system shall create an enrolment when an entitlement is created, and never create duplicate active enrolments for the same learner and course | R1 | T |

### 3.5 Instructor management (SN-MOD-006)

| ID | Requirement | Release | Verify |
|---|---|---|---|
| SN-FR-050 | The system shall allow a verified user to submit one active instructor application at a time | R2 | T |
| SN-FR-051 | The system shall capture expertise areas, biography, portfolio links and identity reference on the application | R2 | T |
| SN-FR-052 | The system shall allow a reviewer to set application status `approved`, `rejected` or `changes_requested` with a mandatory reason | R2 | T |
| SN-FR-053 | The system shall notify the applicant of the decision by email and in-app notification | R2 | T |
| SN-FR-054 | The system shall authorise instructor surfaces only for accounts with an `approved` instructor profile | R2 | T |
| SN-FR-055 | The system shall render a public instructor profile listing published courses | R2 | D |
| SN-FR-056 | The system shall allow an approved instructor to create free and paid courses | R2 | T |
| SN-FR-057 | The system shall scope instructor analytics to courses owned by that instructor | R2 | T |
| SN-FR-058 | The system shall allow an administrator to revoke instructor status, archiving affected courses, with audit record | R2 | T |

### 3.6 Authoring and moderation (SN-MOD-007)

| ID | Requirement | Release | Verify |
|---|---|---|---|
| SN-FR-060 | The system shall store course metadata: title, subtitle, description, category, level, language, thumbnail, promo media, learning outcomes | R2 | T |
| SN-FR-061 | The system shall allow chapter and lesson create, update, reorder and delete in `draft` state | R2 | T |
| SN-FR-062 | The system shall validate media type, size, duration and dimensions on upload initiation and on completion | R2 | T |
| SN-FR-063 | The system shall validate price against configured minimum, maximum and currency | R2 | T |
| SN-FR-064 | The system shall enforce lifecycle transitions and reject invalid transitions | R2 | T |
| SN-FR-065 | The system shall block submission unless the course has ≥ 1 chapter, ≥ 1 lesson per chapter, a thumbnail, a category and a valid price rule | R2 | T |
| SN-FR-066 | The system shall allow moderation decisions `approve`, `reject`, `request_changes` with mandatory reason and reviewer identity | R2 | T |
| SN-FR-067 | The system shall allow edits to published courses without invalidating existing entitlements; structural deletions require moderation | R2 | T |
| SN-FR-068 | The system shall prohibit hard deletion of published or previously sold courses; archive instead | R2 | T |

### 3.7 Payments (SN-MOD-009)

| ID | Requirement | Release | Verify |
|---|---|---|---|
| SN-FR-070 | The system shall create an order with server-computed amount, currency and a unique reference for a paid course | R3 | T |
| SN-FR-071 | The system shall initialise a provider transaction and return only a checkout authorisation to the client | R3 | T |
| SN-FR-072 | The system shall verify payment by signed webhook **and** authoritative provider lookup before fulfilment | R3 | T |
| SN-FR-073 | The system shall make fulfilment idempotent on provider reference; repeated events shall not duplicate entitlements or ledger entries | R3 | T |
| SN-FR-074 | The system shall grant the purchase entitlement only inside the verified fulfilment transaction | R3 | T |
| SN-FR-075 | The system shall persist raw provider events with signature status, payload hash and processing outcome | R3 | I |
| SN-FR-076 | The system shall present a receipt with order reference, amount, currency, method and timestamp | R3 | D |
| SN-FR-077 | The system shall process refunds by creating reversal entries and revoking the entitlement where policy requires | R3 | T |
| SN-FR-078 | The system shall notify learner and instructor after verified fulfilment and after refund completion | R3 | T |

### 3.8 Ledger and earnings (SN-MOD-010)

| ID | Requirement | Release | Verify |
|---|---|---|---|
| SN-FR-080 | The system shall append ledger entries with type, direction, amount, currency, account, reference and correlation to order | R3 | T |
| SN-FR-081 | The system shall compute balances by aggregation of ledger entries; no mutable balance column shall be authoritative | R3 | I |
| SN-FR-082 | The system shall store the commission rate and computed commission on each sale entry | R3 | T |
| SN-FR-083 | The system shall present instructor earnings per transaction with gross, commission, net and state | R3 | T |
| SN-FR-084 | The system shall transition earnings `pending → available` after the configured settlement period, and `→ reversed` on refund or chargeback | R3 | T |
| SN-FR-085 | The system shall provide a reconciliation report comparing provider settlement totals with ledger totals per period | R3 | A |
| SN-FR-086 | The system shall enforce immutability of ledger entries at the database layer | R3 | T |

### 3.9 Withdrawals (SN-MOD-011)

| ID | Requirement | Release | Verify |
|---|---|---|---|
| SN-FR-090 | The system shall allow a withdrawal request when available balance ≥ configured minimum | R3 | T |
| SN-FR-091 | The system shall reserve the requested amount at request time and release it on rejection or failure | R3 | T |
| SN-FR-092 | The system shall require a verified bank account whose account name matches the instructor's verified name | R3 | T |
| SN-FR-093 | The system shall require approval by an authorised finance role before payout | R3 | T |
| SN-FR-094 | The system shall record payout reference, method, timestamp and outcome | R3 | T |
| SN-FR-095 | The system shall notify the instructor on request, approval, rejection, paid and failed states | R3 | T |

### 3.10 Referral (SN-MOD-008)

| ID | Requirement | Release | Verify |
|---|---|---|---|
| SN-FR-100 | The system shall issue a stable referral code per user and build links server-side | R4 | T |
| SN-FR-101 | The system shall record referral clicks with code, course context, timestamp and privacy-safe attribution data | R4 | T |
| SN-FR-102 | The system shall attribute a new registration to the referring code when no prior attribution exists, writing an immutable attribution record | R4 | T |
| SN-FR-103 | The system shall mark a referral `qualified` only when the referred account is new, email-verified and meets configured conditions | R4 | T |
| SN-FR-104 | The system shall count qualified referrals per referrer per course and create the unlock entitlement at threshold, once | R4 | T |
| SN-FR-105 | The system shall reject self-referral, duplicate attribution and attribution to suspended accounts | R4 | T |
| SN-FR-106 | The system shall allow administrators to set thresholds per course, disable referral gating and grant unlocks manually | R4 | T |
| SN-FR-107 | The system shall surface fraud signals (same network, rapid signup bursts, disposable domains) and support revocation | R4 | A |
| SN-FR-108 | The system shall make unlocked entitlements permanent and unaffected by later threshold changes | R4 | T |

### 3.11 Reviews, certificates, quizzes, ads, notifications, admin

| ID | Requirement | Release | Verify |
|---|---|---|---|
| SN-FR-110 | The system shall accept a review only from a learner holding an active entitlement for that course | R4 | T |
| SN-FR-111 | The system shall compute and display average rating and count from published reviews | R4 | T |
| SN-FR-112 | The system shall allow one review per learner per course, editable within policy | R4 | T |
| SN-FR-113 | The system shall allow removal of reviews violating policy with reason and audit record | R4 | T |
| SN-FR-120 | The system shall issue a certificate when completion conditions are met, exactly once per learner per course | R4 | T |
| SN-FR-121 | The system shall assign a globally unique, opaque certificate reference | R4 | T |
| SN-FR-122 | The system shall generate a certificate document and store it with restricted access | R4 | D |
| SN-FR-123 | The system shall verify a certificate publicly by reference without exposing personal data beyond name, course and date | R4 | T |
| SN-FR-124 | The system shall not retroactively issue certificates for archived courses without administrative action | R4 | T |
| SN-FR-130 | The system shall send transactional email for verification, reset, enrolment, purchase, refund, moderation and withdrawal events | R1–R3 | T |
| SN-FR-131 | The system shall record in-app notifications with read state per user | R1 | T |
| SN-FR-133 | The system shall allow non-essential notification preferences | R4 | D |
| SN-FR-134 | The system shall retry failed email deliveries with exponential backoff and record final status | R1 | I |
| SN-FR-140 | The system shall restrict admin routes by role permission, not by hidden navigation | R1 | T |
| SN-FR-141 | The system shall allow user search, status change and role assignment with audit record | R1 | T |
| SN-FR-142 | The system shall allow course and category management including publish, unpublish and archive | R1 | T |
| SN-FR-143 | The system shall write an immutable audit entry for every privileged action | R1 | T |
| SN-FR-144 | The system shall allow configuration of commission, thresholds, refund rules, price bounds and feature flags | R3 | T |
| SN-FR-145 | The system shall provide the instructor application review queue | R2 | T |
| SN-FR-146 | The system shall provide the withdrawal review queue and payout recording | R3 | T |
| SN-FR-151 | The system shall provide dashboards for registrations, enrolments, completions, revenue and payouts | R1/R3 | D |
| SN-FR-152 | The system shall export reports as CSV with the applied filters recorded | R3 | T |
| SN-FR-154 | The system shall log server errors with a correlation identifier and expose it to support tooling | R1 | I |

### 3.12 R5 Productivity modules (SN-MOD-021, SN-MOD-022, SN-MOD-026, SN-MOD-018, SN-MOD-001)

| ID | Requirement | Release | Verify |
|---|---|---|---|
| SN-FR-200 | The system shall provide an admin-managed academy level above categories, with active state, order, slug and public page | R5 | T |
| SN-FR-201 | The system shall require every category to belong to exactly one academy and map the four existing categories without changing courses | R5 | T |
| SN-FR-202 | The system shall list active academies publicly with real active-category and published-course counts | R5 | T |
| SN-FR-203 | The system shall show on an academy page only its active categories and published courses, with an honest empty state when none exist | R5 | T |
| SN-FR-204 | The system shall hide a deactivated academy publicly without changing course URLs, lifecycle or entitlements | R5 | T |
| SN-FR-205 | The system shall emit SEO metadata for public academy pages and list active academies in the sitemap | R5 | I |
| SN-FR-210 | The system shall list active Free Tools grouped by six categories with search and category filter | R5 | T |
| SN-FR-211 | The system shall let a visitor use any active tool without an account and keep tool inputs and results on the device | R5 | T |
| SN-FR-212 | The system shall calculate every tool result with documented deterministic rules covered by unit tests | R5 | T |
| SN-FR-213 | The system shall offer copy and device-side download/share outputs where relevant, with no server upload of tool inputs | R5 | D |
| SN-FR-214 | The system shall let Content Manager or Administrator edit tool order, description and visibility with audit, and return 404 for inactive tool slugs | R5 | T |
| SN-FR-215 | The system shall show related published courses and Library resources on a tool page only when real matches exist | R5 | T |
| SN-FR-216 | The system shall emit SEO metadata for tool pages and list active tools in the sitemap | R5 | I |
| SN-FR-217 | The system shall hide the tools hub while the `feature_tools` flag is off | R5 | T |
| SN-FR-218 | The system shall render tool pages keyboard-operably and without horizontal scroll at 320 px | R5 | T |
| SN-FR-225 | The system shall list only published free Library resources on the public Library, with no paid path | R5 | T |
| SN-FR-226 | The system shall search and filter Library resources by text, category, tag, type and academy, with pagination | R5 | T |
| SN-FR-227 | The system shall show a resource's author, source, licence, rights basis and cover on its detail page | R5 | D |
| SN-FR-228 | The system shall let staff with `library.manage` create, edit, upload, publish, archive, restore and take down resources | R5 | T |
| SN-FR-229 | The system shall block publication of a resource until licence, rights basis and staff attestation are present | R5 | T |
| SN-FR-230 | The system shall store Library files privately and return a signed URL valid for 5 minutes on an authorised access action | R5 | T |
| SN-FR-231 | The system shall increment a real download/click counter without recording visitor identity | R5 | T |
| SN-FR-232 | The system shall remove archived or taken-down resources from lists, search, related panels and sitemap, with an audit entry | R5 | T |
| SN-FR-233 | The system shall show related courses, tools and posts on a resource page only when real published matches exist | R5 | T |
| SN-FR-234 | The system shall emit SEO metadata for public Library pages and list published resources in the sitemap | R5 | I |
| SN-FR-235 | The system shall restrict Library management to staff with `library.manage` and refuse non-staff writes | R5 | T |
| SN-FR-240 | The system shall store blog posts in admin-managed content with draft, scheduled, published and archived states | R5 | T |
| SN-FR-241 | The system shall let staff with `blog.manage` create, edit and preview posts using structured text only | R5 | T |
| SN-FR-242 | The system shall keep an append-only post version history and restore an older version as a new version | R5 | T |
| SN-FR-243 | The system shall serve the public blog from stored content and preserve existing post slugs and blog URLs | R5 | T |
| SN-FR-244 | The system shall share the Library category and tag taxonomy with blog posts and show related published resources | R5 | T |
| SN-FR-245 | The system shall restrict blog management to staff with `blog.manage` and audit publish, schedule and archive actions | R5 | T |
| SN-FR-246 | The system shall render homepage sections only when real data and a live feature exist, hiding empty sections | R5 | T |
| SN-FR-247 | The system shall provide a unified search across published courses, active tools, published Library resources and published articles | R5 | T |
| SN-FR-248 | The system shall group and count search results by type and exclude drafts, inactive tools, gated lesson content and personal data | R5 | T |
| SN-FR-249 | The system shall not render testimonials unless real consented testimonial records exist | R5 | I |
| SN-FR-250 | The system shall not render a newsletter form until a real email provider and consent record exist | R5 | I |
| SN-FR-251 | The system shall show in header and mobile navigation only live destinations and no dead links | R5 | D |
| SN-FR-252 | The system shall compute displayed homepage counts and rankings from real rows at request time | R5 | T |
| SN-FR-253 | The system shall show the ecosystem tagline and updated SEO metadata on the homepage and public hub pages | R5 | I |
| SN-FR-254 | The system shall hide the popular free courses section when no published free course exists | R5 | T |

### 3.13 R6 SkillNation AI modules (SN-MOD-023, SN-MOD-024)

| ID | Requirement | Release | Verify |
|---|---|---|---|
| SN-FR-260 | The system shall provide one shared AI platform that serves the general Assistant and every specialised assistant as presets of one orchestrator | R6 | T |
| SN-FR-261 | The system shall show a public `/ai` page only while `feature_ai` is on, with no chat or provider call for visitors | R6 | T |
| SN-FR-262 | The system shall let a signed-in, email-verified account start a conversation, send a message and receive a streamed AI response with the updated credit balance | R6 | T |
| SN-FR-263 | The system shall list only the caller's conversations and allow rename and delete | R6 | T |
| SN-FR-264 | The system shall let a signed-in user select any enabled preset covering the thirteen R6 assistants | R6 | T |
| SN-FR-265 | The system shall store preset prompts as append-only staff-only versions; publish and rollback shall be audited and no API or bundle shall expose prompt text | R6 | T |
| SN-FR-266 | The system shall run, before any provider call: feature flag, authentication, email verification, age rule, input validation, rate limit, input safety and credit hold | R6 | T |
| SN-FR-267 | The system shall call the AI provider only from server code through the `AiProvider` port, with no provider key or direct provider URL in the browser | R6 | T |
| SN-FR-268 | The system shall record model, preset, prompt version, token usage, latency, provider cost in USD micros and credit charge for every run | R6 | T |
| SN-FR-269 | The system shall release the credit hold in full and charge zero credits when a run fails or is refused | R6 | T |
| SN-FR-270 | The system shall check input and output for prohibited content, block unsafe output and label every response as AI-generated | R6 | T |
| SN-FR-271 | The system shall record a minimal safety event for each blocked request or output without storing full offending text by default | R6 | T |
| SN-FR-272 | The system shall let a user rate a response and report it, and place reports in a staff review queue | R6 | T |
| SN-FR-273 | The system shall route design briefs to Design Studio rather than offering a text imitation of an editable design | R6 | T |
| SN-FR-274 | The system shall let an Administrator manage models, presets, prompt versions, limits and kill switches with audit entries | R6 | T |
| SN-FR-275 | The system shall stop provider calls before a global daily spend cap is exceeded and alert at 70% and 90% | R6 | T |
| SN-FR-276 | The system shall show quota, credit balance, wait state, stop-generation control and clear error states in the AI interface | R6 | T |
| SN-FR-277 | The system shall restrict under-18 accounts with guardian consent on record to text presets and a lower daily credit ceiling, enforced server-side | R6 | T |
| SN-FR-278 | The system shall minimise provider data, keep prompt and response bodies out of logs, and apply the retention periods in SN-FS-AI-001 §7.3 | R6 | I |
| SN-FR-279 | The system shall show support diagnostics for balance and run status without conversation content by default; any content view shall be audited | R6 | T |
| SN-FR-280 | The system shall show administrators and Finance real usage, cost, credit revenue and margin reports by day, model and preset | R6 | D |
| SN-FR-281 | The system shall define 1 AI credit as ₦1.00 of prepaid usage value with no cash value | R6 | I |
| SN-FR-282 | The system shall sell AI credit packages in NGN through the existing checkout and grant one credit lot expiring 12 months after payment in the same transaction as order fulfilment | R6 | T |
| SN-FR-283 | The system shall keep the AI credit ledger append-only with no authoritative balance column and derive the balance from entries and lots | R6 | T |
| SN-FR-284 | The system shall place a credit hold before a provider call, capture actual usage rounded up to a whole credit with a minimum of 1, and release the unused hold in one transaction | R6 | T |
| SN-FR-285 | The system shall consume credits first-expiry-first-out, expire lots at 12 months by append-only entry and show expiry notice at 30 and 7 days | R6 | T |
| SN-FR-286 | The system shall offer no transfer, withdrawal or cash-out path for AI credits | R6 | T |
| SN-FR-287 | The system shall let an Administrator issue promotional credits or adjustments only with a reason and audit entry | R6 | T |
| SN-FR-288 | The system shall show a learner's credit balance, lots, ledger and purchase receipts in the AI credits page and wallet history, never a cash balance | R6 | T |
| SN-FR-289 | The system shall keep rate card, FX and margin as audited configuration that applies to future runs only | R6 | T |
| SN-FR-290 | The system shall isolate conversations and credit records by owner with RLS, and deny anonymous or cross-account access | R6 | T |
| SN-FR-291 | The system shall make AI screens keyboard operable at 320 px without horizontal scroll | R6 | T |
| SN-FR-292 | The system shall require a signed provider data-processing addendum and prove no provider training on API inputs before `feature_ai` can be enabled | R6 | I |
| SN-FR-293 | The system shall stop all AI provider calls on the next request when `feature_ai` or a model switch is turned off, with an audit entry | R6 | T |
| SN-FR-294 | The system shall never let AI decide entitlement, refunds, grades, certificates, account status, credit grant or credit refund | R6 | I |
| SN-FR-295 | The system shall reconcile recorded runs, provider charges, credit captures and package sales in the cost and acceptance evidence | R6 | T |

### 3.14 R7 AI Design Studio (SN-MOD-025)

| ID | Requirement | Release | Verify |
|---|---|---|---|
| SN-FR-300 | The system shall gate Design Studio with `feature_studio` (off by default) and return 404 on every Studio API while it is off | R7 | T |
| SN-FR-301 | The system shall restrict Studio use to signed-in, active, email-verified accounts aged 18 or over and refuse under-18 and suspended accounts server-side | R7 | T |
| SN-FR-302 | The system shall store each design as a versioned structured design document and validate it against schema version 1 on save, generation and export | R7 | T |
| SN-FR-303 | The system shall keep an immutable version for every generation, edit, manual document change and restore, with hash and note | R7 | T |
| SN-FR-304 | The system shall render real text with approved fonts, shapes, images and layers accurately, including Arabic and right-to-left text, without rasterising editable text | R7 | T |
| SN-FR-305 | The system shall provide select, move, resize, reorder, group, lock, hide, delete, undo, redo, zoom and before/after compare on the canvas | R7 | T |
| SN-FR-306 | The system shall export a saved version to PNG, JPG or PDF at 1×, 2× or 3× scale, embedding PDF fonts and keeping text as text where the font permits | R7 | T |
| SN-FR-307 | The system shall run Mode 1 from a text brief: interpret, ask only critical missing facts, plan, generate or select assets, compose an editable document, quality-check and deliver | R7 | T |
| SN-FR-308 | The system shall run Mode 2 and produce a design report without editing the image | R7 | T |
| SN-FR-309 | The system shall run Mode 3 precision editing with Editable, Protected and Optional classifications and shall change only authorised regions | R7 | T |
| SN-FR-310 | The system shall compare before and after edits, flag unintended changes outside authorised regions and show an honest limit note for flattened images | R7 | T |
| SN-FR-311 | The system shall not change Protected elements without explicit authorisation and shall not apply Optional recommendations without confirmation | R7 | T |
| SN-FR-312 | The system shall run Mode 4 with role-tagged references (layout, colour, typography, photo, decoration) and apply each role only to its purpose | R7 | T |
| SN-FR-313 | The system shall run Mode 5 consultation without changing the image or project | R7 | T |
| SN-FR-314 | The system shall accept only PNG, JPEG and WebP uploads within size and pixel limits, verify file signatures, strip metadata and store them privately | R7 | T |
| SN-FR-315 | The system shall require a rights attestation for uploaded references and never expose one account's Studio files to another account or the public | R7 | T |
| SN-FR-316 | The system shall offer only approved self-hosted fonts with recorded licence evidence and shall not accept user font uploads in R7 | R7 | T |
| SN-FR-317 | The system shall hold credits before a billable Studio job, capture on success and release in full on failure, refusal or cancellation, using audited Studio prices | R7 | T |
| SN-FR-318 | The system shall route Studio provider calls through the shared AI platform, safety checks, spend cap and rate limits, and record provider cost, credits and margin | R7 | T |
| SN-FR-319 | The system shall stop new Studio work on the next request when `feature_studio` or `feature_ai` is turned off, with an audit entry, while owners keep read access to saved projects | R7 | T |
| SN-FR-320 | The system shall enforce Studio rate, concurrency and size limits and return 429 with `Retry-After` | R7 | T |
| SN-FR-321 | The system shall isolate Studio projects, versions, assets, exports and jobs by owner with forced RLS and audit staff access to content | R7 | T |
| SN-FR-322 | The system shall purge deleted project assets and exports within 30 days, keep exports 90 days and remove worker temporary files within 24 hours | R7 | T |
| SN-FR-323 | The system shall audit template, font, price, limit and flag changes and staff content views | R7 | T |
| SN-FR-324 | The system shall label generated designs as AI-assisted and show a quality-check report with unresolved warnings | R7 | T |
| SN-FR-325 | The system shall make Studio screens keyboard operable and labelled for assistive technology without horizontal scroll from 320 px | R7 | T |
| SN-FR-326 | The system shall never let Studio write an entitlement, refund, grade, certificate, account status or credit grant outside the credit ledger | R7 | T |

### 3.15 R8 Community and Opportunities (SN-MOD-027, SN-MOD-028)

The requirements below come from SN-CR-011 and SN-DEC-021 and are drafted in SN-FS-COM-001 and SN-FS-OPP-001.
Community is moderated interest groups only (no global feed, adults 18+ write access); Opportunities is a
staff-verified, admin-published listing board with an expiry job and no application collection.

| ID | Requirement | Release | Verify |
|---|---|---|---|
| SN-FR-330 | The system shall gate all Community routes and APIs with `feature_community` (off by default) and return 404 while it is off | R8 | T |
| SN-FR-331 | The system shall let anyone read published groups, posts and comments and require sign-in for every Community write | R8 | T |
| SN-FR-332 | The system shall allow only active, email-verified accounts aged 18 or over to post, comment, react, follow or report in Community; under-18 accounts are read-only | R8 | T |
| SN-FR-333 | The system shall limit Community content to moderated interest groups with no global post feed, cross-group listing, trending list or algorithmic ranking | R8 | T |
| SN-FR-334 | The system shall let Administrator and Content Manager roles create and edit groups and purpose categories, and only Administrator roles publish or archive groups, with every change audited | R8 | T |
| SN-FR-335 | The system shall accept text-only posts (10–5,000 characters, optional title) in a published group, allow author edit for 30 minutes and soft delete at any time, and refuse raw HTML and uploads | R8 | T |
| SN-FR-336 | The system shall accept text-only comments (1–2,000 characters) with at most one level of reply and author soft delete | R8 | T |
| SN-FR-337 | The system shall provide one Helpful reaction per account per post or comment as a toggle, with real counts and no self-reaction | R8 | T |
| SN-FR-338 | The system shall let signed-in 18+ accounts follow a published group and notify followers in-app on a new post | R8 | T |
| SN-FR-339 | The system shall record one-time acceptance of the current Community Guidelines version before the first write and require acceptance again after a version change | R8 | T |
| SN-FR-340 | The system shall let any signed-in account report a post or comment with a category and optional detail, keep one open report per account per item, and hide an item after reports from three different accounts pending review | R8 | T |
| SN-FR-341 | The system shall provide a moderation queue and audited actions (hide, remove, restore, warn, mute, ban, resolve) for `community_moderator`, Administrator and Super Administrator roles, with a required reason and no self-moderation | R8 | T |
| SN-FR-342 | The system shall send in-app notifications for replies, followed-group posts, moderation decisions, report outcomes and appeal outcomes, and shall not expose reporter identity to authors | R8 | T |
| SN-FR-343 | The system shall let an author appeal a removal or Community restriction once within 14 days to an Administrator who was not the original decision maker, with the outcome recorded and notified | R8 | T |
| SN-FR-344 | The system shall enforce server-side rate limits and duplicate checks for Community writes and return 429 with `Retry-After` | R8 | T |
| SN-FR-345 | The system shall support the `community_moderator` role with Community moderation rights only, denying finance, settings, user-role, course, Library, blog, tool and Studio writes | R8 | T |
| SN-FR-346 | The system shall enforce forced RLS on every `community.*` table with closed direct writes and guarded owner and staff functions | R8 | T |
| SN-FR-347 | The system shall apply the Community retention rules (removed content 90 days, reports and actions 24 months, anonymised posts on account deletion) | R8 | T |
| SN-FR-348 | The system shall audit every staff group, category, guideline and moderation change and provide an Administrator-only overview with real counts | R8 | T |
| SN-FR-349 | The system shall never let Community write an entitlement, grade, certificate, account status, role, credit balance or course record; Community pages shall be keyboard operable, labelled and free of horizontal scroll from 320 px | R8 | T |
| SN-FR-350 | The system shall gate all Opportunities routes and APIs with `feature_opportunities` (off by default) and return 404 while it is off | R8 | T |
| SN-FR-351 | The system shall provide a public board at `/opportunities` and detail pages at `/opportunities/[slug]` showing only published, unexpired listings with real counts and an honest empty state | R8 | T |
| SN-FR-352 | The system shall allow only Administrator and Super Administrator roles to create, verify, publish, edit, unpublish, restore or archive listings, with every change audited | R8 | T |
| SN-FR-353 | The system shall require a stored verification record (verifier, method, evidence note, date) before publishing and return a materially edited listing to review | R8 | T |
| SN-FR-354 | The system shall require an expiry timestamp in the future and at most 180 days after publishing and show expired listings without an apply link and outside the board list | R8 | T |
| SN-FR-355 | The system shall run an idempotent expiry job at least every 15 minutes that moves due listings to `expired` with an audit entry, and server-side reads shall treat a listing past `expires_at` as expired before the job runs | R8 | T |
| SN-FR-356 | The system shall accept only `https` apply links, reject URL shorteners and non-HTTP schemes, and show the external-apply trust notice before a learner leaves the site | R8 | T |
| SN-FR-357 | The system shall show a trust notice on the board and on every listing detail page (no fee to apply, SkillNation is not the employer, verify the organisation) | R8 | T |
| SN-FR-358 | The system shall provide category, type, remote and closing-soon filters using real data only, with no promoted, sponsored or recommended slots | R8 | T |
| SN-FR-359 | The system shall let signed-in accounts report a listing, keep one open report per account per listing, auto-hide after three different reporters, and notify the reporter of the outcome only | R8 | T |
| SN-FR-360 | The system shall let `community_moderator` roles review opportunity reports and hide or restore listings, while final edit or removal requires an Administrator | R8 | T |
| SN-FR-361 | The system shall record aggregate apply-link clicks with no account, email or IP stored, shown to staff only | R8 | T |
| SN-FR-362 | The system shall enforce forced RLS on every `opportunity.*` table with closed direct writes, guarded staff functions and staff-only reports and verification records | R8 | T |
| SN-FR-363 | The system shall apply the Opportunities retention rules (listings, verification records and reports 24 months; aggregates only for clicks) | R8 | T |
| SN-FR-364 | The system shall never let Opportunities write an entitlement, grade, certificate, account status, role, credit balance, order or payment record, and never collect applications, CVs or payments | R8 | T |
| SN-FR-365 | The system shall make Opportunities pages keyboard operable, labelled for assistive technology and free of horizontal scroll from 320 px | R8 | T |

---

## 4. STATE MACHINES

### 4.1 Course lifecycle

```
draft ──submit──► in_review ──approve──► approved ──publish──► published
  ▲                   │                                            │
  │                   └──reject──────────► rejected                │
  │                   └──request_changes──► draft                  │
  └──────────────────────edit─────────────────────────────────────┤
                                                                  ├──unpublish──► unpublished
                                                                  └──archive────► archived
```

Rules: only `published` courses are purchasable/enrollable; `unpublished` retains entitlements; `archived`
blocks new enrolments but preserves access for existing learners.

### 4.2 Order lifecycle

```
created ──initialise──► pending ──verified──► paid ──fulfil──► fulfilled
   │                        │                                  │
   │                        └──expire──► expired                └──refund──► refunded
   └──abandon──► abandoned
```

### 4.3 Earning lifecycle

```
pending ──settlement period──► available ──withdrawal──► withdrawn
   │                              │
   └──refund/chargeback──► reversed ◄──refund/chargeback
```

### 4.4 Withdrawal lifecycle

```
requested ──approve──► approved ──payout──► paid
    │                      │
    └──reject──► rejected   └──fail──► failed
```

### 4.5 Instructor application lifecycle

```
submitted ──review──► approved
    │            └──► rejected
    └──changes_requested──► submitted (revised)
```

---

## 5. DATA REQUIREMENTS

| ID | Requirement |
|---|---|
| SN-DB-001 | All monetary values stored as integer minor units with an ISO currency code |
| SN-DB-002 | Every table carrying user data has an owner column and RLS policy |
| SN-DB-003 | Ledger and audit tables are append-only, enforced by triggers or restricted grants |
| SN-DB-004 | Soft deletion is used for user-facing entities; hard deletion only for transient records |
| SN-DB-005 | Uniqueness enforced for: email, order reference, provider reference, certificate reference, referral attribution per referred user |
| SN-DB-006 | Foreign keys enforced with explicit delete behaviour per relationship |
| SN-DB-007 | Timestamps stored in UTC with `timestamptz` |
| SN-DB-008 | Every table has `created_at`; mutable tables have `updated_at` maintained by trigger |
| SN-DB-009 | Progress and completion records are unique per (learner, lesson) |
| SN-DB-010 | R5 tables enforce RLS with closed writes and public reads limited to active or published rows |

Full schema: [DATABASE-DESIGN](DATABASE-DESIGN.md).

---

## 6. NON-FUNCTIONAL REQUIREMENTS

| ID | Requirement | Target | Verify |
|---|---|---|---|
| SN-NFR-001 | Interaction responsiveness on 3G-class networks | First meaningful paint ≤ 4 s; lesson first frame ≤ 4 s | T |
| SN-NFR-002 | Server response for catalogue and course pages | p95 ≤ 800 ms server time | T |
| SN-NFR-003 | Public availability | 99.5% monthly | A |
| SN-NFR-004 | Launch concurrency | 500 concurrent lesson sessions without errors; server p95 ≤ 2 000 ms, client p95 ≤ 3 000 ms at 500 in flight | T |
| SN-NFR-005 | Financial/entitlement durability | RPO ≤ 15 min | T |
| SN-NFR-006 | Recovery | RTO ≤ 4 h | D |
| SN-NFR-007 | Accessibility | WCAG 2.1 AA on core flows | I/T |
| SN-NFR-008 | Responsive range | 320–1920 px | D |
| SN-NFR-009 | Browser support | Last two versions of major browsers; Android Chrome | T |
| SN-NFR-010 | Authorisation | Server-side on every request; RLS on user tables | T |
| SN-NFR-011 | Money arithmetic | Integer minor units; no floats in financial paths | I |
| SN-NFR-012 | Retention | Financial and audit records ≥ 7 years | A |
| SN-NFR-013 | Scaling headroom | 10× launch load without redesign | A |
| SN-NFR-014 | Observability | All server errors carry correlation ID | D |
| SN-NFR-015 | Email deliverability | SPF, DKIM, DMARC enforced; bounce monitoring | T |
| SN-NFR-016 | Privacy | Data minimisation; export and deletion flows per policy | I |
| SN-NFR-017 | SEO | Published courses indexable with metadata | D |
| SN-NFR-018 | Content protection | Commercial video only via short-lived signed URLs | T |
| SN-NFR-019 | Idempotency | Financial and fulfilment endpoints idempotent | T |
| SN-NFR-020 | Localisation readiness | All UI strings externalised; dates and money formatted by locale | I |

---

## 7. SECURITY REQUIREMENTS (SUMMARY)

| ID | Requirement |
|---|---|
| SN-SEC-001 | All privileged access requires an authenticated session with an explicit permission check |
| SN-SEC-002 | Service-role credentials exist only in server runtime environment variables |
| SN-SEC-003 | Payment webhooks verify signature, timestamp tolerance and idempotency key |
| SN-SEC-004 | Media and resources are served only through signed, expiring URLs |
| SN-SEC-005 | Authentication attempts are rate-limited; sessions rotate on privilege change |
| SN-SEC-006 | Administrative actions are audited with actor, action, target, before/after and correlation ID |
| SN-SEC-007 | Personal data is encrypted in transit and at rest via provider guarantees |
| SN-SEC-008 | Input is validated server-side against a schema; outputs are escaped |
| SN-SEC-009 | Errors returned to clients never disclose internal identifiers or stack traces |
| SN-SEC-010 | Dependencies are scanned for known vulnerabilities in CI |

Full set: [SECURITY-ARCHITECTURE](../06-SECURITY-AND-QA/SECURITY-ARCHITECTURE.md).

---

## 8. TRACEABILITY AND CHANGE

Every requirement maps:

- **Up** to a business need (BRD) or objective.
- **Down** to at least one test case in [TEST-CASES](../06-SECURITY-AND-QA/TEST-CASES.md).
- **Across** to a module specification in `05-FUNCTIONAL-SPECIFICATIONS/`.

The matrix is maintained in
[REQUIREMENTS-TRACEABILITY-MATRIX](../09-IMPLEMENTATION-ROADMAP/REQUIREMENTS-TRACEABILITY-MATRIX.md).

---

## 9. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Technical Lead | | |
| | Product Owner | | |
