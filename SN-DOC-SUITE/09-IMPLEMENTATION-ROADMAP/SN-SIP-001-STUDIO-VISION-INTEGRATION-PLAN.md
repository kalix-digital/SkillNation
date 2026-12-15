# SN-SIP-001 — Studio Vision Integration Plan

| Field | Value |
|---|---|
| Document ID | SN-SIP-001 |
| Title | Studio Vision Integration Plan |
| Version | 1.1 |
| Status | Approved — Product Owner, 18 December 2026 (change request SN-CR-011) |
| Owner | Kalix Digital Solutions |
| Classification | Internal — Confidential |
| Date | 18 December 2026 |
| Source | `SN_STUDIO_INSTRUCTION` (2,872 lines, "The Complete A–Z Plan for Building SkillNation") |
| Related | SN-PVS-001, SN-PSC-001, SN-PRD-001, SN-PLM-001, SN-SRS-001, SN-SAD-001, SN-DBD-001, SN-UIS-001, SN-PLC-001, SN-RDM-001, SN-CRL-001 |

---

## 1. PURPOSE

The Product Owner supplied `SN_STUDIO_INSTRUCTION` as the expanded vision for SkillNation: a seven-pillar
ecosystem of learning, free tools, AI assistants, an AI Design Studio, a knowledge library, communities and
opportunities. This plan positions that vision against the existing SkillNation documentation suite and the
built product, records where the two disagree, and sets a professional route to bring the new ideas into the
suite without weakening the current release, security or quality rules.

This document is a **proposal**. It changes no scope, requirement or release by itself. On approval it is
executed as change request SN-CR-011 under SN-PSC-001 §7, and the affected documents are updated to their
next versions before any new module is built.

---

## 2. WHAT THE SOURCE ASKS FOR

`SN_STUDIO_INSTRUCTION` describes the following capabilities.

| # | Capability block | Source lines (approx.) | Summary |
|---|---|---|---|
| 1 | Vision, brand, audiences | 1–120 | "Learn. Create. Calculate. Discover. Grow."; seven pillars; wider audiences from primary pupils to artisans, professionals and religious learners; mobile-first and affordable for limited connectivity |
| 2 | Public website | 120–260 | Twenty public pages (homepage hub, academies, courses, categories, free tools, AI tools, Design Studio, library, blog, opportunities, communities, instructor registration, partners, FAQ, legal, help); homepage sections for academies, courses, tools, articles, challenges, opportunities, instructors, community, testimonials and newsletter |
| 3 | SkillNation Academy | 260–460 | Academy groups above categories (Academic, Technology, Vocational, Business, Creative, Language, Islamic Education); admin-managed taxonomy; courses with resources, quizzes, assignments, reviews, progress, certificates, completion tracking and resume |
| 4 | Instructor marketplace and earnings | 460–580 | Instructor onboarding and dashboard; two earning systems: paid-course commission (source example uses 20%) and a funded, performance-based reward pool for free courses |
| 5 | SkillNation AI | 580–880 | Shared AI infrastructure; general AI Assistant; twelve specialised assistants; usage limits, credit management, monitoring and cost control |
| 6 | AI Design Studio | 880–1,180 | Flagship design application with five modes: text-only creation, existing-design analysis, precision editing, reference-based creation, consultation; structured design representation; hybrid rendering with real text; editable layers; protected regions (Editable / Protected / Optional); before/after comparison; exports; QA checks |
| 7 | Free Tools | 1,180–1,480 | Around 50 candidate tools across education, business, documents, career, technology, agriculture and practical work; start with about 20 excellent tools |
| 8 | Knowledge Library | 1,480–1,530 | Categorised, searchable, tagged free educational and practical resources with copyright respect |
| 9 | Community | 1,530–1,610 | Interest communities; posts, comments, discussions, likes, bookmarks, following, reporting, moderation and guidelines |
| 10 | Opportunities | 1,610–1,680 | Jobs, scholarships, internships, grants, competitions, fellowships and training programmes; admin/partner publishing; expiry dates and verification |
| 11 | Daily Challenges and portfolios | 1,680–1,790 | Daily learning tasks; points, badges, recognition; public learner profile and portfolio (courses, certificates, badges, designs, skills, saved resources) with opt-in sharing |
| 12 | Administration | 1,790–1,980 | Twenty-six admin modules including AI management, AI credits, Design Studio, library, community, opportunities, certificates, blog, support and reports; nine roles |
| 13 | Finance and monetisation | 1,980–2,100 | Append-only ledger extended to AI credits, reward pools/distributions, ad revenue and sponsorships; Paystack/Flutterwave evaluation; NGN-first with later currencies; eleven revenue streams |
| 14 | Technology, releases, growth | 2,100–2,872 | Modular monolith plus separate Python/image-processing services and background jobs; six engineering programmes; eight releases; QA, deployment, staged launch, success metrics and first-90-days sketch |

---

## 3. WHERE SKILLNATION STANDS TODAY

What already exists in the suite and the live product (as at P8-48, 18 December 2026):

| Area | Current state |
|---|---|
| Foundation | Next.js 15 App Router, TypeScript, Postgres via Supabase with RLS, Supabase Auth and Storage, Vercel hosting, modular monolith (`identity`, `catalogue`, `enrolment`, `instructor`, `authoring`, `learning`, `media`, `moderation`, `notifications`, `orders`, `payments`, `ledger`, `reconciliation`, `withdrawals`, `refunds`, `referrals`, `certificates`, `reviews`, `bookmarks`, `cms`, `admin`, `support`, `account`) |
| Accounts and security | Registration, verification, login, reset, profile, preferences, sessions, staff roles, RLS, audit log, outbox jobs, webhooks |
| Public website | Home, all courses, categories and category pages, course detail, instructors and profiles, blog (file content), about, contact, help/FAQ, privacy, terms, refunds, teach, certificates verification, CMS-managed static pages |
| Academy core | Categories, courses, chapters, lessons (video, text/reading, audio), preview, free and paid enrolment, entitlements, lesson progress, course progress, resume, course reviews and bookmarks, certificates, optional quiz switches and quiz data tables, referrals with unlock |
| Instructor marketplace | Application and approval, dashboard, course authoring and metadata, media upload, moderation and re-review, commissions, earnings, withdrawals |
| Payments and finance | Paystack adapter, orders/checkout, signed webhooks, fulfilment, append-only ledger, balances, settlement job, withdrawals, refunds, reconciliation, admin finance screens |
| Engagement | Referral engine, reviews and helpful votes, bookmarks (courses, instructors, articles), certificates with public verification, support contact, notification centre and preferences; bookmark and review pages built to samples |
| Not yet built from initial scope | Quiz question editor/taking/grading/results page, purchase history page, wallet page, account security sample page, advertising placements (`SN-MOD-012` specified, P12-5), advanced analytics (P12-7), partially open R1 and R3 release gates |
| Docs | Full suite: foundation, product/business, engineering, UI/UX, functional specs, security/QA, DevOps, legal, roadmap, change and decision registers |

---

## 4. POSITION AGAINST THE CURRENT SUITE

### 4.1 Already covered (reuse, do not rebuild)

| Source idea | Where it already lives |
|---|---|
| Accounts, profiles, one account with several capabilities | SN-MOD-002, `identity`, ADR-003 |
| Admin console, roles, permissions, audit | SN-MOD-017, `admin`, P6, P10-6; roles extend in R5+ |
| Courses, chapters, lessons, media, quizzes, reviews, certificates, progress, resume | SN-MOD-004/005/006/007/013/014/016, P3–P5, P8-42…P8-48 |
| Instructor application, dashboard, earnings, withdrawals | SN-MOD-006/010/011, P10, P11 |
| Payments, ledger, refunds, settlement, reconciliation | SN-MOD-009/010, ADR-007/008/025, P11; Paystack selected (SN-CR-004) |
| Referrals, unlocks, preview chapters | SN-MOD-008, SN-FS-REF-001, P12-1 |
| Notifications, email outbox, preferences | SN-MOD-015, P7, outbox ADR-010 |
| CMS static pages, blog | SN-MOD-018, P10-6, `content` schema, `lib/content/posts.ts` |
| Reviews, bookmarks | SN-MOD-016 and P8-48 (`reviews`, `identity.bookmarks`) |
| Advertising (in specified R4 scope) | SN-MOD-012, SN-FS-OTH-001 §4, P12-5 |
| Multi-currency, subscriptions, corporate, mobile | Existing R5 candidates (P13) |
| Reviews, certificates, quizzes public verification | SN-MOD-013/014/016, P8-47/P8-48 |

### 4.2 New capability — needs new specs, data and modules

| New capability | Proposed module ID | Proposed schema(s) |
|---|---|---|
| Academy hierarchy and public academies | SN-MOD-021 (extends SN-MOD-005 catalogue) | `catalogue.academies` + FK on `catalogue.categories` |
| Free Tools | SN-MOD-022 | `tools` (registry/visibility/usage optional) |
| SkillNation AI (orchestration, assistants, usage) | SN-MOD-023 | `ai` (sessions, messages, runs, usage, model/preset config) |
| AI Credits | SN-MOD-024 | `ai.credit_accounts`, `ai.credit_entries`, `ai.credit_packages` |
| AI Design Studio | SN-MOD-025 | `studio` (projects, versions, assets, layers/elements, instructions, protected_regions, exports, templates) |
| Knowledge Library | SN-MOD-026 | `library` (resource_categories, resources, tags, downloads) |
| Community | SN-MOD-027 | `community` (communities, posts, comments, reactions, follows, reports, moderation) |
| Opportunities | SN-MOD-028 | `opportunity` (opportunities, categories, verification, clicks/views, reports) |
| Daily Challenges, badges, portfolio | SN-MOD-029 | `challenges` (challenges, participations, badges, user_badges) and `portfolio` items or a shared profile projection |
| Free-course reward pool | SN-MOD-030 (with `ledger`) | `rewards` (pools, distributions, eligibility snapshots) + ledger accounts |

> Module IDs SN-MOD-021…030 are placeholders in this proposal. The change request confirms them before the SRS
> and functional specs are written. Existing module IDs do not change.

### 4.3 Conflicts and gaps that need an explicit decision

| # | Source asks for | Current position | Proposed position |
|---|---|---|---|
| C1 | Community with posts, comments, following | PRODUCT-SCOPE §4 excludes "social feed / public posting" | Lift the exclusion for **moderated interest communities** only (SN-MOD-027) with purpose categories, reporting, guidelines, moderator role and rate limits; no open global social feed. Requires approved CR and new community spec |
| C2 | AI credits and "My Wallet" | PRODUCT-SCOPE §4 excludes "platform-held wallet balances" | Treat AI credits as **prepaid usage credits**: non-cash, non-withdrawable, non-transferable, stored in an append-only credit ledger separate from money. Cash wallet stays excluded. "My Wallet" pages show real receipts/credits only. Refund/expiry policy needs owner approval |
| C3 | Paid course commission example 20% | Binding decision A4 is **25%**, configurable | Keep 25% default. The 20% in the source is an illustration and is not adopted |
| C4 | Free-course reward pool funded from ads/sponsors/grants | Not in the current financial model; paid instructor earnings are commission-based | Defer to R9. Build only after a funded-pool finance spec: ring-fenced pool, only money actually received, eligibility from real events (verified enrolments, meaningful completion, completion rate, engagement, assessments, feedback, content quality, fraud checks), ledger-backed distributions, admin review |
| C5 | Library of resources and "standalone digital product store" exclusion | PRODUCT-SCOPE §4 excludes standalone digital product sales | Library holds **free, licensed or SkillNation-authored resources** only. Paid resource sales are not part of R5 |
| C6 | Evaluate Paystack and Flutterwave | Paystack selected by SN-CR-004 | Keep Paystack. Flutterwave can be added later as a second adapter behind the payment port if business needs it |
| C7 | Python image processing and separate AI services | Current stack: Next.js modular monolith, Postgres jobs, Vercel; media in Supabase Storage | Add a separately deployed worker service only when Design Studio starts, behind the existing job/outbox pattern. Record ADR before build. Web app stays the modular monolith |
| C8 | shadcn/ui components | Existing custom design system and components | Keep the current design system and components; adopt new primitives only if a concrete need appears. No UI rewrite |
| C9 | Testimonials, newsletter, homepage counters | Existing policy: real data only; no fake testimonials, counters or forms | Homepage sections appear only with real data; testimonials require real, consented quotes; a newsletter form ships only with a real email provider and consent record |
| C10 | Primary and secondary pupils in the audience | Existing terms and privacy docs assume general users; no age policy on record | Add an age policy and child-safety review to the legal and security work before pupil-facing accounts or community posting. Public learning and tools can stay open without accounts |
| C11 | Brand tagline "Learn. Create. Calculate. Discover. Grow." | Current tagline "Learn. Create. Teach. Earn." (SN-PVS-001 §3) | Adopt the new ecosystem tagline on approval, keeping the instructor promise as a secondary message. Update brand docs and homepage together |
| C12 | New staff roles (Finance Manager, Content Manager, Community Moderator, Support Agent) | Current role model has a smaller staff set | Add the roles and their permissions in the first R5 slice; update ACCESS-CONTROL-MODEL, RLS helper functions and admin UI |

---

## 5. TARGET STRUCTURE — "STUDIO VISION V2"

### 5.1 Product pillars → modules → surfaces

| Pillar | Modules | Main routes (new) |
|---|---|---|
| SkillNation Academy | Existing `catalogue`, `learning`, `instructor`, `assessment`, `certificates`, `reviews`, `bookmarks`, plus SN-MOD-021 academies | `/academies`, `/academies/[slug]`; enhanced `/categories/[slug]`; homepage hub |
| SkillNation Tools | SN-MOD-022 | `/tools`, `/tools/[slug]` |
| SkillNation AI | SN-MOD-023, SN-MOD-024 | `/ai`, `/ai/chat`, `/ai/[assistant]`, `/ai/credits`, `/admin/ai`, `/admin/ai/credits` |
| SkillNation Design Studio | SN-MOD-025 | `/studio`, `/studio/new`, `/studio/[projectId]`, `/studio/templates`, `/admin/studio` |
| SkillNation Library | SN-MOD-026 | `/library`, `/library/[slug]`, `/admin/library` |
| SkillNation Community | SN-MOD-027 | `/communities`, `/communities/[slug]`, `/communities/[slug]/posts/[postId]`, `/admin/community` |
| SkillNation Opportunities | SN-MOD-028 | `/opportunities`, `/opportunities/[slug]`, `/admin/opportunities` |
| Engagement (new) | SN-MOD-029 | `/challenges`, `/challenges/[slug]`, `/u/[handle]` (public portfolio, opt-in); `/admin/challenges` |
| Shared platform services | Existing `identity`, `notifications`, `media`, `orders`, `ledger`, `admin`, plus new credit and reward ledgers | Internal services only |

### 5.2 Homepage and navigation

The homepage becomes a single discovery hub: hero, search across courses/tools/library, then sections that render
only when real data exists — featured academies, popular free courses, AI Design Studio promotion (only when the
studio is live or flagged with a real waitlist), popular free tools, trending articles, daily challenges, latest
opportunities, featured instructors, community highlights, testimonials, newsletter (real provider only).
Header/mobile navigation gained a visible grouping for Learn, Tools, AI, Studio, Library, Community, Opportunities
without crowding the learner shell. Each pillar has its own landing page and feature flag.

### 5.3 Shared services and new foundations

- **Identity and roles**: add the new staff roles; keep RLS enforced server-side for every new schema.
- **Media/assets**: extend the existing private media pattern and signed URL rules to studio assets and library files.
- **Ledger and credits**: money stays in `ledger` (integer minor units, append-only). AI credits use a separate
  usage-credit ledger with its own units and no cash withdrawal path. Any purchase of credits goes through the
  existing orders/payments flow and posts a money entry plus a credit grant in one idempotent transaction.
- **Jobs and AI**: reuse the Postgres outbox/scheduled worker for AI and studio jobs; add a dedicated worker for
  heavy image work only under an approved ADR. Every AI run records model, tokens/units, cost, user, status and
  error. Rate limits and credit checks happen before any provider call.
- **Feature flags**: each pillar ships dark behind a flag and opens when its acceptance gate passes.
- **Analytics**: instrument new modules with the same event discipline; use real counts only.

---

## 6. PROPOSED DELIVERY MAP

Release numbering in this plan keeps R1–R4 intact, renumbers the old unbuilt R5 growth candidates to **R10**, and
uses R5–R9 for the new pillars in the source's own priority order.

| Release | Theme | Phase | Source priority | Depends on |
|---|---|---|---|---|
| R5 | Productivity: Free Tools + Knowledge Library + academy hierarchy | **P14** | Source Release 3 | Approved CR, specs, existing identity/catalogue |
| R6 | SkillNation AI: shared AI platform, Assistant, specialised presets, AI credits | **P15** | Source Release 4 | R5 foundations (hub/flags), AI provider and cost model |
| R7 | AI Design Studio (flagship) | **P16** | Source Release 5 | R6 AI infrastructure and credits, worker ADR |
| R8 | Community and Opportunities | **P17** | Source Release 6 | Moderation roles, community policy, legal review |
| R9 | Daily Challenges, portfolios, free-course rewards | **P18** | Source Release 7 | R5–R8 engagement data, reward finance spec |
| R10 | Growth and expansion (former R5 candidates: corporate, subscriptions, mobile, multi-currency) | **P19** | Source Release 8 | R1–R9 stable |

### 6.1 Step rows (proposed)

**P14 — Productivity (R5)**
- P14-1: Change request SN-CR-011; update vision, scope, roadmap, release plan, decision register and glossary.
- P14-2: Academies hierarchy — `catalogue.academies`, category link, admin management, `/academies`, `/academies/[slug]`, tests.
- P14-3: Free-tools framework — `/tools`, registry, permissions/flags, shared layout, search, SEO metadata; calculation rules documented.
- P14-4: First 20 tools in batches of five (education, business, document, career, technology, practical), each with deterministic unit tests.
- P14-5: Knowledge Library — `library` schema, RLS, admin upload/approval, public list/detail/search/tags/preview/download, copyright policy and takedown path.
- P14-6: Homepage and navigation refresh with real-data-only sections; update sitemap, FAQ, CMS help pages.
- P14-7: Acceptance, privacy/legal review, seed-free verification on hosted.

**P15 — SkillNation AI (R6)**
- P15-1: AI architecture spec and ADR: provider choice, orchestration, prompts, safety, data processing, cost controls, credit policy.
- P15-2: `ai` schema, credit ledger, usage metering, rate limits, jobs, feature flags, RLS; admin model/preset/credit controls.
- P15-3: AI Assistant interface with conversations, history, streaming/status, quota display, report/feedback controls.
- P15-4: Specialised assistants as shared-orchestrator presets (Writing, Study, Mathematics, Business, CV, Presentation, Document, Coding, Research, Translation, Image, Design), with guardrails and routing to Studio.
- P15-5: AI credit packages in NGN through the existing checkout/orders flow; credit consumption, receipts, admin ledger view; no cash withdrawal.
- P15-6: Evaluations, abuse tests, cost dashboard, acceptance.

**P16 — AI Design Studio (R7)**
- P16-1: Technical specification SN-DSS-001 and ADRs: structured design-document schema, renderer, worker service, assets, fonts/licences, exports, retention, protected regions, test corpus.
- P16-2: Studio shell and project management — `studio` schema, versions, assets, saved projects, credits metering, version history.
- P16-3: Renderer and editable canvas — real text, shapes, images, layers, undo/redo, zoom, before/after, export PNG/JPG/PDF; Arabic/RTL text.
- P16-4: Mode 1 text-only creation — brief interpreter → design plan → asset generation → composition on the renderer → quality check → editable delivery; clarifying questions only for missing critical facts.
- P16-5: Mode 2 existing-design analysis and Mode 5 consultation reports; no edits unless requested.
- P16-6: Mode 4 reference-based creation with role-tagged references.
- P16-7: Mode 3 precision editing — OCR, segmentation/masks, compositing, Editable/Protected/Optional regions, comparison and unintended-change flags; honest limit note for flattened images.
- P16-8: Templates, admin Studio management, QA corpus, acceptance and cost review.

**P17 — Community and Opportunities (R8)**
- P17-1: Community spec, guidelines, moderation policy, new role, legal/privacy update; lift the C1 exclusion.
- P17-2: `community` schema and RLS; posts, comments, reactions, reports, moderation queue, notifications.
- P17-3: Public community pages, composer, report flow, moderator tools, admin console.
- P17-4: Opportunities — schema, categories, verification, expiry dates and expiry job, external apply links, publishing by admin/approved partners, reporting, public pages, admin console.
- P17-5: Abuse tests, rate limits, audit, acceptance.

**P18 — Daily Challenges, Portfolios and Rewards (R9)**
- P18-1: Challenges spec and schema; authoring/scheduling; attempts with real validation; points/badges; anti-click-farming rules; notifications.
- P18-2: Opt-in public profile/portfolio — completed courses, certificates, badges, designs, skills, saved resources; privacy controls.
- P18-3: Free-course reward pool — finance spec first; ring-fenced pool, funded-only distributions, eligibility snapshots, anti-fraud, ledger and payout through existing withdrawals; admin review.
- P18-4: Metrics, analytics, acceptance.

**P19 — Growth and Expansion (R10)** — former R5 candidates and P13: corporate seats, subscriptions, native apps, multi-currency/international providers, advanced instructor promotions.

---

## 7. DOCUMENT UPDATE MATRIX (ON CR APPROVAL)

| Document | Change |
|---|---|
| `01-PROJECT-FOUNDATION/PRODUCT-VISION.md` | v2: seven pillars, new tagline, wider audiences, ecosystem statement |
| `01-PROJECT-FOUNDATION/PRODUCT-SCOPE.md` | v2: R5–R10 scope; revise excluded list (C1, C2, C5); new module data ownership rows |
| `01-PROJECT-FOUNDATION/RISK-REGISTER.md` | AI cost/safety, IP and generated-content rights, community and opportunity abuse, minors, operational load |
| `02-PRODUCT-AND-BUSINESS/PRD.md`, `SRS.md` | New module sections and requirement ranges (e.g. SN-FR-200+ per module); acceptance criteria by release |
| `02-PRODUCT-AND-BUSINESS/BUSINESS-MODEL.md` | AI credits, advertising/sponsorship, reward pool funding rules, unit economics for AI and Design Studio |
| `02-PRODUCT-AND-BUSINESS/PRODUCT-ROADMAP.md`, `09-…/RELEASE-PLAN.md` | R5–R10, renumber old R5 to R10 |
| `03-…/SAD.md`, `SDD.md` | New containers/modules (AI orchestrator, studio worker), job patterns, credit ledger, flags, asset storage |
| `03-…/DATABASE-DESIGN.md` | New schemas/tables/RLS: `catalogue.academies`, `tools`, `ai`, `studio`, `library`, `community`, `opportunity`, `challenges`, `rewards` |
| `03-…/API-SPECIFICATION.md` | New endpoint families and auth/limits |
| `03-…/ARCHITECTURE-DECISION-REGISTER.md` | AI provider/orchestration, worker deployment, credit unit and policy, generated content/licensing, moderation approach, child-safety approach |
| `04-…/UI-SPECIFICATION.md`, `DESIGN-SYSTEM.md`, `USER-JOURNEYS.md` | New public/learner/admin screens, studio workspace components, tool widgets, AI chat, badges, empty states |
| `05-FUNCTIONAL-SPECIFICATIONS/` | New: `FREE-TOOLS.md`, `AI-ASSISTANT.md`, `AI-CREDITS.md`, `AI-DESIGN-STUDIO.md`, `KNOWLEDGE-LIBRARY.md`, `COMMUNITY.md`, `OPPORTUNITIES.md`, `CHALLENGES-AND-PORTFOLIO.md`, `FREE-COURSE-REWARDS.md`; update `OTHER-MODULES.md` for ads, notifications, moderation |
| `06-…/SECURITY-ARCHITECTURE.md`, `THREAT-MODEL.md`, `ACCESS-CONTROL-MODEL.md`, `TEST-PLAN.md`, `TEST-CASES.md` | New roles/permissions; AI prompt injection and cost abuse; upload safety; community/opportunity abuse; child safety; tool calculation tests; studio golden test corpus |
| `07-…/ENVIRONMENT-STRATEGY.md`, `OBSERVABILITY.md`, `DEPLOYMENT-RUNBOOK.md` | AI keys and quotas, worker hosting, secrets, AI cost/latency monitoring, backup of studio assets |
| `08-…/PRIVACY-POLICY.md`, `TERMS-OF-SERVICE.md`, `COMPLIANCE-REGISTER.md` | AI data use, user content, community guidelines, acceptable-use policy, minors, generated-image rights, credits policy |
| `09-…/AI-EXECUTION-ROADMAP.md`, `REQUIREMENTS-TRACEABILITY-MATRIX.md` | Add P14–P19 after P13 (renumber former P13/P19 boundary as agreed); traceability rows |
| `10-…/CHANGE-REQUEST-REGISTER.md`, `DECISION-REGISTER.md`, `GLOSSARY.md` | SN-CR-011; new decisions; new terms (academy, credit, design document, protected region, etc.) |

---

## 8. RISKS AND CONTROLS

| Risk | Control |
|---|---|
| AI and image-generation cost runs ahead of revenue | Prepaid credits, hard usage limits, per-run cost metering, quotas, admin kill switch and provider spend alerts |
| Design Studio output quality, text accuracy and Arabic rendering | Structured design document + real text renderer, golden test corpus, clear "beta" labels, human review of quality checks |
| Copyright and licence exposure (fonts, reference images, generated images, library PDFs) | Licensed font set, terms for uploads, takedown path, source/rights fields, legal review before launch |
| Community/opportunity abuse, scams and moderation load | Verified roles, reporting, queue, rate limits, expiry/verification for opportunities, clear guidelines |
| Minors using the platform | Age policy and legal review first; accounts restricted until approved; no open community posting for minors |
| Scope expansion destabilises current releases | New work starts only after CR approval and never inside an open release; each pillar behind a feature flag with its own gate |
| Reward pool promises money the platform has not received | Ring-fenced pool, funded-only rule, ledger entries, finance sign-off before any distribution |
| AI provider lock-in and data protection | Provider adapter behind an internal port, data-processing review, retention controls, no sensitive personal data in prompts without basis |
| Credit policy disputes | Clear published credit rules (non-cash, non-transferable, expiry/refund policy) approved before selling credits |

---

## 9. WHAT HAPPENS NEXT

1. **Decisions are approved (18 December 2026).** The Product Owner approved all twenty recommendations; SN-CR-011
   is recorded in the change request register and SN-DEC-020…039 in the decision register.
2. **Documentation wave.** The foundation, scope, roadmap, release plan, PRD, SRS, SAD and business model carry
   the approved expansion. Module specifications, data model, API, UI, security and legal updates are written as
   the first slice of each phase (P14-1, P15-1, P16-1, P17-1, P18-1) before its build slices start.
3. **Finish the current lane.** Complete the four remaining learner sample pages (My Quiz Results, Purchase
   History, My Wallet, Account Security) and close the open R1/R3/R4 gate items. "My Wallet" shows real receipts
   and AI credits, never a cash balance.
4. **Start P14-1/P14-2.** Specs and academies hierarchy first, then the tools framework and first 20 tools,
   then the Knowledge Library and the homepage hub refresh.
5. **Prepare P15/P16 groundwork.** While R5 builds, the AI architecture ADR, provider evaluation, credit policy
   and Design Studio technical specification can be drafted for review so R6 and R7 start with approved designs.

---

## 10. DECISIONS APPROVED BY THE PRODUCT OWNER — 18 DECEMBER 2026

All twenty recommendations were approved. They are recorded as SN-DEC-020…039 in the
[Decision Register](../10-PROJECT-CHANGE-AND-RELEASE-LOGS/DECISION-REGISTER.md) and SN-CR-011 in the
[Change Request Register](../10-PROJECT-CHANGE-AND-RELEASE-LOGS/CHANGE-REQUEST-REGISTER.md).

| Ref | Decision | Approved outcome |
|---|---|---|
| D-01 | Scope expansion | Approve the full plan (SN-CR-011); add all pillars as Releases 5–10; update docs before building |
| D-02 | Community | Moderated interest groups with reporting, guidelines and moderators; opt-in public portfolios, private by default; no open global feed |
| D-03 | AI credits and wallet | Prepaid usage credits only; non-cash, non-withdrawable, non-transferable; separate credit ledger; expire after 12 months with clear notice; refunds only where law requires; cash wallet balances stay excluded; My Wallet shows real receipts and credits |
| D-04 | Commission default | Keep 25% (the source's 20% is an example) |
| D-05 | Free-course rewards | Defer to Release 9; ring-fenced funded pool only; ledger-backed; real learning results and fraud checks; no promise before funding |
| D-06 | Library content | Free licensed or authored resources only; no paid resource store |
| D-07 | Payment providers | Keep Paystack only for now; Flutterwave later only if needed |
| D-08 | Technical approach | Main Next.js app; one AI platform with preset assistants; separate Python worker only for Design Studio image work after an approved design |
| D-09 | Interface kit | Keep the current design system; no shadcn/ui rewrite |
| D-10 | Brand tagline | Adopt "Learn. Create. Calculate. Discover. Grow." as the ecosystem tagline; keep "Learn. Create. Teach. Earn." for instructors |
| D-11 | Age policy | Public content and tools open without accounts; accounts 13+; guardian consent under 18; legal and child-safety review first |
| D-12 | Homepage extras | Real consented testimonials only; newsletter only with a real email provider and consent record |
| D-13 | Staff roles | Add Finance Manager, Content Manager, Community Moderator and Support Agent with their phases |
| D-14 | Build order | Tools + Library → AI → Design Studio → Community → Opportunities/Challenges → Growth; Design Studio spec discovery in parallel with R5 |
| D-15 | Academies | Add an academy level above current categories; map the current four categories; admin and public academy pages |
| D-16 | Course extras | Downloadable resources in R5; quiz taking in R4; assignments and manual grading deferred |
| D-17 | Blog and Library | Move the blog into admin content in R5, linked with the Library; shared categories and search |
| D-18 | Opportunities | Admins publish and verify first; verified partners later |
| D-19 | Design Studio output | Editable designs with real text first; structured design file, layers, real renderer, AI assets, Arabic/RTL, PNG/JPG/PDF export |
| D-20 | Revenue streams | Initially paid courses, commission, ads, AI credits and sponsorships/partnerships; no affiliate, corporate training or paid design services yet |

Other defaults recorded with this approval: Naira stays the first currency with multi-currency later; ads remain in free
areas only and never in paid lesson players; pages show real data only; public tools work without an account and store
no personal data; the AI provider and cost study start the AI phase; the AI architecture ADR is written in P15-1.

---

## 11. APPROVAL

| Name | Role | Decision | Date |
|---|---|---|---|
| Product Owner | SkillNation | Approved all twenty recommendations (SN-CR-011) | 18 December 2026 |
