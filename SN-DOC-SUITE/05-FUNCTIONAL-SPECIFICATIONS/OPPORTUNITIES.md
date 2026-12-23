# Opportunities — Functional Specification

| Field | Value |
|---|---|
| Document ID | SN-FS-OPP-001 |
| Title | Opportunities (Verified Listings) |
| Module | SN-MOD-028 |
| Version | 1.0 |
| Status | Draft — Awaiting Product Owner Approval |
| Owner | Product Owner |
| Classification | Internal — Confidential |
| Date | 23 December 2026 |
| Release | R8 (P17) |
| Related | SN-CR-011, SN-DEC-021, SN-FS-COM-001, SN-LEG-006, SN-SEC-003, SN-DBD-001, SN-API-001, SN-UIS-001 |

---

## 1. PURPOSE AND SCOPE

Opportunities is a **staff-curated, verified listing board** for jobs, internships, scholarships, grants,
fellowships, competitions, volunteer roles and training offers that are useful to SkillNation learners. It does
not accept applications, collect CVs, hold money or act as an employment agency.

In scope for R8 (SN-MOD-028):

- Listing records with organisation, category, type, description, location or remote flag, eligibility,
  deadline/expiry date, external application link and verification record.
- Admin-first publishing only: Administrator roles create, verify, publish, unpublish and archive listings.
- An expiry job that moves listings past their expiry date to `expired` and removes their apply link.
- Public list, detail and filter pages, plus a report control.
- An Administrator console at `/admin/opportunities` with a report queue.

Out of scope for R8:

- No learner-submitted listings and no partner self-service publishing; approved-partner publishing comes later
  only after a separate partner-verification specification and approval (SN-DEC-037 keeps partner publishing
  later).
- No in-platform application form, CV upload, cover letter, messaging with organisations, or payment of any kind.
- No paid placement, promoted listings or advertising inside the board.
- No scraping, automatic import or syndication of third-party job feeds.
- No guarantee of employment, funding or selection; every listing shows a plain trust notice.

The feature sits behind the `feature_opportunities` setting (off by default). While the flag is off, every
Opportunities page and API answers 404.

---

## 2. ROLES AND ACCESS

| Actor | Read published, unexpired listings | Report a listing | Create, verify, publish, edit, expire |
|---|---|---|---|
| Signed-out visitor | Yes | No (sign-in prompt) | No |
| Signed-in account (any verified age) | Yes | Yes, one report per listing | No |
| `community_moderator` | Yes | Yes | No; sees opportunity reports in the same moderation queue |
| Administrator / Super Administrator | Yes | Yes | Yes |
| Content Manager, Finance, Support, generic Moderator | Yes | Yes | No |

Rules:

1. Only Administrator and Super Administrator roles publish, edit, unpublish, restore or archive a listing.
2. All writes go through guarded database functions with `admin.audit_log` entries; direct table writes are
   refused for every client role.
3. `community_moderator` handles opportunity reports (hide, restore, dismiss, request removal) but cannot edit
   listings; an Administrator makes the final edit or removal after a moderator hides a listing.

---

## 3. LISTING DATA AND STATES

| Field | Rule |
|---|---|
| Title | 5–120 characters, plain text |
| Organisation | 2–120 characters, required |
| Category | One of the staff-managed categories (seed: Jobs, Internships, Scholarships, Grants, Fellowships, Competitions, Volunteering, Training) |
| Type | One of: full_time, part_time, internship, remote, contract, scholarship, grant, fellowship, volunteer, competition, training |
| Description | Plain text / Markdown-lite, 50–8,000 characters; no raw HTML, no embedded images |
| Location | Free text (city, country) or "Remote"; at least one required |
| Eligibility | Plain text ≤ 1,000 characters (who can apply) |
| Expiry | Required `expires_at` timestamp; must be in the future at publish time and at most 180 days after publish; display shows "Deadline" when supplied by staff |
| Apply link | Required at publish; `https://` only; no URL shorteners; no `javascript:`, `data:` or non-HTTP schemes |
| Reward/pay text | Optional plain text; no promises of payment by SkillNation |
| Verification | Staff record: verifier account, method (organisation website, official announcement, direct contact, other), reference/evidence note and verification date; required before publish |
| Report count | Real open-report count shown only to staff |
| State | `draft` → `verified` → `published` → `expired` / `unpublished` → `archived` |

Rules:

- A listing cannot move to `published` unless every required field is valid and a verification record exists
  for the current content version. Editing a published listing's material fields (title, organisation, apply
  link, expiry, description) returns it to `verified` and hides it until an Administrator re-publishes it with a
  fresh verification date.
- Every state change records actor, timestamp, reason where applicable and the evidence note; history is kept.
- Archived listings are hidden from public pages and kept for audit until retention purge.
- No fake or seed listings are created in production. An empty board shows an honest empty state.

---

## 4. PUBLIC PAGES AND BEHAVIOUR

| Surface | Route | Contents |
|---|---|---|
| Board | `/opportunities` | Published, unexpired listings newest first; filters for category, type, remote and closing-soon; real counts; honest empty state |
| Detail | `/opportunities/[slug]` | Full listing, organisation, location, eligibility, deadline, verification date, trust notice, "Apply on external site" button, report link |
| Admin | `/admin/opportunities` | Listings by state, create/edit form, verification panel, publish/unpublish/archive actions, report queue, audit history |

Detail-page rules:

1. The apply button is an external `https` link with `rel="noopener noreferrer nofollow"` and opens a plain
   notice page or intermediate step that states: "You are leaving SkillNation. SkillNation does not employ or
   receive payment for this opportunity. Never pay any fee to apply. Check the organisation and terms yourself."
2. A listing past its expiry date is never shown with an active apply button. Public pages show "Expired" and the
   button is removed; expired listings do not appear in the board list.
3. The trust notice is always visible on the detail page and on the board header.
4. Report control: signed-in accounts can report a listing with a category (scam or fee request, fake or
   misleading, expired, discrimination or harassment, spam, other) and optional detail (≤ 500 characters).
5. One open report per account per listing. Reports from three different accounts auto-hide the listing
   (`unpublished_pending_review`) until a moderator or Administrator reviews it.
6. A moderator's report decision can restore the listing or keep it hidden; final removal or edit needs an
   Administrator. Reporters get an outcome notice only.
7. Search and filters use real data only; no recommended or sponsored slots.

---

## 5. EXPIRY JOB AND NOTIFICATIONS

1. A scheduled database job (`opportunity.expire_due()`) runs at least every 15 minutes and is idempotent. It
   moves every published listing with `expires_at <= now()` to `expired`, records an audit row with actor
   "system", and appends no user notification by default.
2. The job also removes any cached public listing entry for expired items, so a stale apply link is not served.
3. Public pages re-check the expiry timestamp server-side on every request: a listing expired between job runs
   is already treated as expired and shows no apply button.
4. Notifications in R8: none for new listings by default (no email digest); a reporter gets the report outcome
   notice. A listing auto-hidden by reports notifies no public audience.
5. Apply-link clicks are counted as an aggregate daily number per listing, with no account, email or IP stored
   with the click (same pattern as Library download counters). Staff see click counts in the admin list.

---

## 6. MODERATION, SCAMS AND USER PROTECTION

1. Every listing is checked against SN-LEG-006 §6 before verification: no fee to apply, no "pay for training
   to get the job", no pyramid or recruitment-scheme offers, no fake organisations, no discrimination, no unpaid
   "investment" requests, no visa-guarantee claims.
2. Verification must include at least one independent source (organisation site or official announcement). A
   listing that cannot be verified is not published.
3. Report categories and the auto-hide rule in §4 protect learners when a bad listing gets through. Repeated
   reports on one organisation block new listings from that organisation until an Administrator reviews them.
4. SkillNation never receives application fees, never asks for payment for a listing or application, and never
   asks learners to send money, bank details or identity documents through SkillNation for an opportunity.
5. The trust notice and report control appear on every listing detail page.

---

## 7. DATA, RETENTION AND PRIVACY

| Data | Retention |
|---|---|
| Published, expired or archived listings | Kept 24 months after expiry or archive for audit, then purged; anonymised aggregates may remain |
| Verification records | Kept with the listing; 24 months after expiry/archive |
| Reports | 24 months; reporter identity is staff-only |
| Audit rows | Kept per the admin audit retention rule (24 months minimum; legal hold applies) |
| Apply-link aggregates | Daily aggregate counts only; no personal data |
| Reporters | Only the account ID, category, detail and time are stored |

- No CV, application data, phone number or payment data is collected by Opportunities.
- Public listing data is organisation and role information, not personal data of learners.
- The Privacy Policy names opportunities and reporting as a processing purpose (SN-LEG-002 v1.5).

---

## 8. RATE LIMITS AND ABUSE CONTROLS

| Action | Limit (per account) | Response when exceeded |
|---|---|---|
| Report a listing | 20 per UTC day | 429 with `Retry-After` |
| Public board requests from one IP | existing public read limit | 429 with `Retry-After` |

- Report creation is idempotent per account per listing: one open report; a second call updates the existing
  report only if it is still open.
- Auto-hide triggers on three distinct reporting accounts; the same account cannot count twice.
- Administrators see the reporter count and report details; the public never sees them.

---

## 9. SCREENS AND API SUMMARY

| Surface | Route | Notes |
|---|---|---|
| Board | `/opportunities` | Filters, real counts, honest empty state, trust notice |
| Detail | `/opportunities/[slug]` | Full listing, verification date, trust notice, external apply notice, report link, expired state |
| Admin | `/admin/opportunities` | Listings table by state, create/edit, verification form with required evidence, publish/unpublish/archive, report queue, audit history |

Accessibility and responsive rules: keyboard-operable filters and actions, labelled report dialog, status
announced with `role="status"`, no horizontal scroll from 320 px, contrast per SN-DS-001.

---

## 10. REQUIREMENTS

| ID | Requirement | Release | Verify |
|---|---|---|---|
| SN-FR-350 | The system shall gate all Opportunities routes and APIs with `feature_opportunities` (off by default) and return 404 while it is off | R8 | T |
| SN-FR-351 | The system shall provide a public board at `/opportunities` and detail pages at `/opportunities/[slug]` that show only published, unexpired listings with real counts and an honest empty state | R8 | T |
| SN-FR-352 | The system shall allow only Administrator and Super Administrator roles to create, verify, publish, edit, unpublish, restore or archive listings, with every change audited | R8 | T |
| SN-FR-353 | The system shall require a stored verification record (verifier, method, evidence note, date) before any listing can be published, and shall return a materially edited published listing to review | R8 | T |
| SN-FR-354 | The system shall require an expiry timestamp in the future and at most 180 days after publishing, and shall show expired listings without an apply link and outside the board list | R8 | T |
| SN-FR-355 | The system shall run an idempotent expiry job at least every 15 minutes that moves due listings to `expired` with an audit entry, and server-side reads shall treat a listing past `expires_at` as expired even before the job runs | R8 | T |
| SN-FR-356 | The system shall accept only `https` apply links, reject URL shorteners and non-HTTP schemes, and show the external-apply trust notice before a learner leaves the site | R8 | T |
| SN-FR-357 | The system shall show a trust notice on the board and on every detail page (no fee to apply, SkillNation is not the employer, verify the organisation) | R8 | T |
| SN-FR-358 | The system shall provide filters for category, type, remote and closing-soon using real data only, with no promoted, sponsored or recommended slots | R8 | T |
| SN-FR-359 | The system shall let signed-in accounts report a listing with a category and optional detail, keep one open report per account per listing, auto-hide after reports from three different accounts, and notify the reporter of the outcome only | R8 | T |
| SN-FR-360 | The system shall let `community_moderator` roles review opportunity reports and hide or restore listings, while final edit or removal requires an Administrator | R8 | T |
| SN-FR-361 | The system shall record aggregate apply-link clicks with no account, email or IP stored, and show the counts to staff only | R8 | T |
| SN-FR-362 | The system shall enforce forced RLS on every `opportunity.*` table with closed direct writes and guarded staff functions, and keep reports and verification records staff-only | R8 | T |
| SN-FR-363 | The system shall apply the retention rules in §7 (listings, verification records and reports 24 months; aggregates only for clicks) | R8 | T |
| SN-FR-364 | The system shall never let Opportunities write an entitlement, grade, certificate, account status, role, credit balance, order or payment record, and shall never collect applications, CVs or payments | R8 | T |
| SN-FR-365 | The system shall make Opportunities pages keyboard operable, labelled for assistive technology and free of horizontal scroll from 320 px | R8 | T |

---

## 11. ACCEPTANCE CRITERIA

1. A signed-out visitor can browse `/opportunities` and read a published listing with the trust notice; the
   apply control leads to the external notice and the `https` link.
2. A listing cannot be published without a verification record, a valid future expiry and a valid `https` apply
   link.
3. A listing past its expiry date shows "Expired" and no apply button, and disappears from the board list, even
   before the expiry job runs.
4. After the expiry job runs, the listing state is `expired` and an audit row with actor "system" exists.
5. Three different accounts report a listing; it is hidden pending review and a moderator or Administrator can
   restore or keep it hidden.
6. A Content Manager, Finance, Support or generic Moderator account cannot create or publish a listing.
7. No public page exposes reporter identity, verification notes or draft or archived listings.
8. The pages work with keyboard only and from 320 px with no horizontal scroll.

---

## 12. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Product Owner | | |
| | Technical Lead | | |
