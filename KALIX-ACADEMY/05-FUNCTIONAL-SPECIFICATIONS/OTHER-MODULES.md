# Functional Specification — Remaining Modules

| Field | Value |
|---|---|
| Document ID | SN-FS-OTH-001 |
| Modules | SN-MOD-001, 002, 012, 013, 014, 015, 016, 018, 019, 020 |
| Version | 1.1 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Product Owner |
| Classification | Internal — Confidential |
| Date | 15 November 2026 |
| Related | SN-SRS-001, SN-UIS-001, SN-DBD-001 |

---

## 1. PURPOSE

Specify the modules not covered by the dedicated documents: public website, authentication, advertisements,
assessment, certificates, notifications, reviews, CMS, analytics and support.

---

## 2. SN-MOD-001 — PUBLIC WEBSITE

| Aspect | Specification |
|---|---|
| Pages | Home, catalogue, course detail, instructor profile, about, contact, help, terms, privacy, refunds, certificate verification |
| Content source | CMS records for static pages; catalogue projections for courses |
| Performance | LCP ≤ 2.5 s on mid-range Android; ≤ 180 KB JS gzipped for marketing routes |
| SEO | Published course pages indexable; unpublished excluded; sitemap regenerated on publish events |
| Accessibility | WCAG 2.1 AA; keyboard-operable navigation and filters |
| Analytics | Page views and funnel events (no personal identifiers in analytics payloads) |
| Requirements | SN-FR-001…007 |

**Rules:** no gated lesson body content in public HTML or metadata; contact form rate-limited and spam-protected;
policy pages show a last-updated date sourced from the CMS record.

---

## 3. SN-MOD-002 — AUTHENTICATION

| Aspect | Specification |
|---|---|
| Registration | Name, email, password; email verification required before protected actions |
| Login | Email and password; generic error message; rate limited per account and IP |
| Sessions | HttpOnly, Secure, SameSite=Lax cookie; 30-day absolute expiry; rotation on privilege change |
| Password policy | ≥ 8 characters with a letter and a number; breached-password check where available |
| Reset | Single-use token, 60-minute expiry; neutral response to avoid account enumeration |
| Capabilities | Student by default; instructor after approval; staff roles by assignment |
| Account states | Active, suspended, deactivated; suspended/deactivated refused authentication |
| Data export | Learner can export profile, enrolments, progress and orders |
| Requirements | SN-FR-010…017 |

**Rules:** one identity per email; changing email requires re-verification; sessions revoked on password change;
no social login at launch (SN-ASM-013).

---

## 4. SN-MOD-012 — ADVERTISEMENT SYSTEM

| Aspect | Specification |
|---|---|
| Placement | Free-learning areas only: catalogue, free course detail, free lesson surroundings, help pages |
| Exclusion | Never inside a paid lesson player, checkout, certificate or admin console (SN-BR-016) |
| Configuration | Slot key, provider unit, enable flag, allowed contexts; admin-managed |
| Rendering | Reserved space to prevent layout shift; lazy-loaded below the fold |
| Privacy | No personalised advertising without consent; consent banner where legally required |
| Requirements | SN-FR-007, SN-FR-147 |

**Rules:** ad blockers must not break learning; ads never obscure player controls; revenue reporting is
provider-side with monthly reconciliation to billing.

---

## 5. SN-MOD-013 — ASSESSMENT

| Aspect | Specification |
|---|---|
| Structure | Quiz per chapter; questions typed single-choice, multiple-choice, true/false |
| Rules | Pass mark per quiz (default 70%), attempt limit configurable, best score retained |
| Required quizzes | A quiz may be required for completion; completion policy then includes it |
| Attempts | Server-graded; correct answers never sent to the client before submission |
| Feedback | Show score, pass/fail, per-question correctness and explanations after submission |
| Assignments | Out of scope for R4 launch; deferred per PRD SN-FR-039 |
| Requirements | SN-FR-038 |

**Rules:** attempts limited per learner per quiz; resets only by administrator; quiz edits after attempts create a
new version rather than mutating historical results.

---

## 6. SN-MOD-014 — CERTIFICATE SYSTEM

| Aspect | Specification |
|---|---|
| Trigger | Completion policy satisfied (all required lessons and required quizzes) |
| Issuance | Exactly one certificate per (learner, course), generated asynchronously |
| Reference | Opaque unique string (for example `SN-CERT-7K2Q-9F4M`) |
| Content | Learner name at issue time, course title snapshot, instructor name, issue date, reference |
| Document | PDF stored privately; owner downloads via signed URL |
| Public verification | Page at `/certificates/{reference}` exposing name, course, date, issuer only |
| Revocation | Administrator may revoke with reason (for example fraud); verification shows revoked status |
| Requirements | SN-FR-120…124, SN-FR-006 |

**Rules:** name changes do not retroactively alter issued certificates (snapshot semantics); certificates for
archived courses remain valid; re-issue only on administrative action.

---

## 7. SN-MOD-015 — NOTIFICATION SYSTEM

| Aspect | Specification |
|---|---|
| Channels | Transactional email and in-app notification records |
| Events | Verification, reset, enrolment, purchase, refund, moderation outcome, withdrawal states, unlock, certificate |
| Templates | Versioned, with variables validated before send; plain-text fallback |
| Delivery | Queued with retries and exponential backoff; dead-letter after 5 attempts |
| Preferences | Essential notices always sent; marketing and optional notices opt-in |
| Records | Delivery status, attempts, provider message ID, last error |
| Requirements | SN-FR-130…134 |

**Rules:** security-relevant notices (password changed, payout paid) are never suppressible; no sensitive data in
email subject lines; unsubscribe links on optional notices; bounce handling marks addresses invalid after repeated
hard bounces.

---

## 8. SN-MOD-016 — REVIEW SYSTEM

| Aspect | Specification |
|---|---|
| Eligibility | Active entitlement at submission time |
| Limits | One review per learner per course; editable; 1–5 rating plus optional comment (≤ 2000 chars) |
| Display | Aggregate average, count and distribution; most recent first |
| Moderation | Administrator can hide or remove with reason; author notified |
| Integrity | Instructor cannot review own course; reviews from revoked entitlements are marked "verified purchase" only historically |
| Requirements | SN-FR-110…113 |

**Rules:** no anonymous reviews; no review editing after 30 days (proposed); aggregate recalculated on state change.

---

## 9. SN-MOD-018 — CMS

| Aspect | Specification |
|---|---|
| Content types | Static pages, FAQ entries, category descriptions, site notices |
| Editing | Rich text with sanitisation; preview before publish; scheduled publish |
| Versioning | Each save creates a version; rollback available |
| Requirements | SN-FR-150 |

**Rules:** HTML sanitised on save and on render; no arbitrary scripts; published content cached with tag
invalidation.

---

## 10. SN-MOD-019 — ANALYTICS AND REPORTING

| Aspect | Specification |
|---|---|
| Operational dashboard | Registrations, enrolments, completions, paid orders, revenue, payouts by period |
| Learning metrics | Completion rate, average progress, lesson drop-off |
| Commercial metrics | Conversion rate, average order value, refund rate, commission revenue |
| Referral metrics | Clicks, registrations, qualified referrals, unlocks, fraud signals |
| Exports | CSV per report with filters recorded and actor logged |
| Privacy | Aggregated only; no behavioural profiling of individuals |
| Requirements | SN-FR-151, SN-FR-152, SN-FR-148 |

**Rules:** metrics computed from source tables or daily snapshots, never from mutable counters; report queries run
against read-optimised views; no personal data in exports beyond what the requester is authorised to see.

---

## 11. SN-MOD-020 — SUPPORT SYSTEM

| Aspect | Specification |
|---|---|
| Launch scope | Contact form routed to a shared inbox with reference ID and expected response time |
| Ticketing | Deferred (SN-FR-153) decision G3 approved deferral |
| Diagnostics | Support can look up an order or account by reference with audit trail |
| Knowledge base | Help/FAQ pages managed through the CMS |
| Requirements | SN-FR-153 (deferred) |

**Rules:** support conversations never request passwords; financial disputes escalate to finance; recurring issues
feed the technical debt and product backlog.

---

## 12. CROSS-MODULE RULES

| Rule | Statement |
|---|---|
| Data ownership | Each module exposes services; no cross-module table writes |
| Events | Modules communicate via domain events listed in the DDD model |
| Idempotency | All event handlers are idempotent |
| Auditing | Administrative paths in every module write audit entries |
| Feature flags | Risky capability (ads, referrals, certificates, payments) is flag-gated |
| Privacy | Personal data is minimised; exports and deletion respected per policy |

---

## 13. ACCEPTANCE CRITERIA (CONSOLIDATED)

1. Adverts never render inside a paid lesson player.
2. A quiz with a 70% pass mark blocks completion until passed, when configured as required.
3. A certificate is issued once, verifies publicly, and shows revoked state when revoked.
4. Emails are delivered with retries and failures are recorded and visible.
5. Reviews require an entitlement and update the aggregate rating immediately.
6. CMS edits publish without a deployment and are versioned.
7. Reports export with filters recorded and access logged.

---

## 14. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Product Owner | | |
| | Technical Lead | | |
