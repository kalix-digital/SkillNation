# User Experience Design Document (UXDD) — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-UXDD-001 |
| Title | User Experience Design Document |
| Version | 1.1 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Product Owner / Design Lead |
| Classification | Internal — Confidential |
| Date | 15 November 2026 |
| Related | SN-PRD-001, SN-UIS-001, SN-DS-001, SN-UJ-001, SN-WF-001 |

---

## 1. PURPOSE

This document defines how SkillNation should feel and behave for its users: the experience principles, the
structure of each surface, the states each screen must handle and the usability standards the product is held to.

It is the design counterpart to the [PRD](../02-PRODUCT-AND-BUSINESS/PRD.md) and is implemented according to the
[Design System](DESIGN-SYSTEM.md).

---

## 2. EXPERIENCE PRINCIPLES

1. **Start learning in under a minute.** From landing to first lesson should need no more than three decisions.
2. **Never hide the price or the catch.** Free means free; referral requirements are stated before enrolment, not
   after.
3. **Progress is visible everywhere.** A learner always knows what to do next.
4. **Instructor effort is respected.** Every screen that asks an instructor for work explains why and what happens
   next.
5. **Money is explained plainly.** Commission, settlement and payout status are stated in words, not jargon.
6. **Mobile is the default, not the fallback.** Every screen is designed at 360 px first.
7. **Errors tell you what to do.** No dead ends and no raw error codes shown to users.
8. **Trust through specificity.** Real names, real curriculum counts, real dates.

---

## 3. CONTEXT OF USE

| Context | Implication |
|---|---|
| Mid-range Android, intermittent data | Light pages, resumable video, cached progress, optimistic UI with retry |
| Price sensitivity | Free entry points prominent; price never hidden behind a modal |
| Skepticism of online credentials | Verified instructors, visible curriculum, reviews, verifiable certificates |
| Instructors working evenings | Authoring flows save drafts automatically and never lose work |
| Administrators working quickly | Dense tables, keyboard-friendly actions, confirmation only for destructive steps |

---

## 4. SURFACE STRUCTURE

### 4.1 Public website

```
Home
├── Hero (value proposition, primary CTA, trust stats)
├── Category entry blocks (four launch categories)
├── Featured courses
├── How it works (learn / teach / earn)
└── Footer (links, policies, contact)

Catalogue (/courses)
├── Search, category, price and sort controls
├── Course grid with pagination
└── Empty state with category suggestions

Course detail (/courses/[slug])
├── Title, subtitle, rating, learner count
├── Curriculum accordion (chapters, lesson counts, durations, preview badges)
├── Instructor card
├── Price panel (sticky on desktop) with enrol/buy CTA
├── What you will learn, requirements, description
└── Reviews (from R4)

Static pages: about, contact, help, terms, privacy, refunds
```

### 4.2 Authentication

```
Register → verify email → dashboard
Login → dashboard (or intended destination)
Forgot password → email → reset → login
```

Rules: registration states the email must be verified; verification screen offers resend with a countdown;
protected routes redirect to login preserving the intended destination.

### 4.3 Learner area

```
Dashboard
├── Continue learning (most recent course, next lesson)
├── My courses (progress bars)
├── Recommended free courses
└── Certificates (R4)

Course player (/learn/[courseId]/[lessonId])
├── Video or content area
├── Curriculum drawer
├── Resources and notes
├── Mark complete / Next lesson
└── Paywall overlay when not entitled

My learning, purchases, referrals (R4), certificates (R4), profile
```

### 4.4 Instructor area (R2)

```
Instructor home
├── Application status (pending / approved / changes requested)
├── Course list with lifecycle state
├── Students and completions
└── Earnings summary (R3)

Course editor
├── Basics (title, subtitle, description, category, level, outcome list)
├── Curriculum (chapters, lessons, drag reorder)
├── Content (media upload, resource upload)
├── Pricing and access (free, free with referral, paid)
├── Review and submit
└── Autosave indicator + validation checklist

Earnings (R3): balance, per-transaction list with commission, withdrawals
```

### 4.5 Admin console

```
Overview (registrations, enrolments, completions, revenue)
Users (search, status, roles)
Instructors (applications queue, profiles, revocation)
Courses (moderation queue, publish/unpublish, categories)
Orders and payments (search, status, refunds)
Withdrawals (queue, approve/reject, payout records)
Ledger and reconciliation
Settings (commission, thresholds, price bounds, settlement, refunds, flags)
Audit log
Reports (CSV export)
```

---

## 5. KEY SCREEN STATES

Every data-driven screen must define: loading, empty, populated, partial, error and unauthorised states.

| Screen | Empty | Error | Special |
|---|---|---|---|
| Catalogue | "No courses match these filters" + clear filters | Retry with preserved filters | Offline: cached results with banner |
| Course detail | n/a | Course unavailable message | Unpublished course → 404 |
| Dashboard | "You have not enrolled yet" + browse CTA | Retry | Unverified email → persistent banner |
| Player | n/a | "Video could not load" + retry + text fallback | Expired media URL → silent refresh, then retry |
| Checkout | n/a | "Payment could not be started" + retry + support link | Pending payment → status polling with clear messaging |
| Instructor course list | "Create your first course" | Retry | Not approved → explain approval requirement |
| Moderation queue | "Nothing awaiting review" | Retry | Already-decided item → refreshed state message |
| Withdrawals | "No withdrawals yet" + minimum requirement | Retry | Insufficient balance → shows exact shortfall |

---

## 6. CONTENT AND TONE

- Second person, active voice, short sentences.
- Nigerian English conventions; prices as `₦10,000` with no decimals for whole naira.
- Referral copy states the exact threshold and what counts as a qualified referral.
- Commission copy: "SkillNation keeps 25%. You receive ₦7,500 of ₦10,000."
- Never promise outcomes ("get a job") — promise structure and proof ("finish with a certificate you can verify").
- Error copy: what happened, why, what to do next, and how to get help.

---

## 7. USABILITY STANDARDS

| Standard | Requirement |
|---|---|
| Time to first lesson | ≤ 60 s from landing for a free course (registered user) |
| Enrolment steps | ≤ 2 confirmations for free; ≤ 4 for paid including provider checkout |
| Form fields per screen | ≤ 6 unless unavoidable |
| Tap targets | ≥ 44 × 44 px |
| Player control reachability | All primary controls within thumb reach on mobile |
| Error recovery | Every error offers a next action |
| Draft safety | Autosave at ≤ 5 s idle; explicit "saved" indicator |
| Loading feedback | Skeleton for > 300 ms; spinner for actions > 200 ms |

---

## 8. ACCESSIBILITY EXPERIENCE

- Keyboard order follows visual order; skip-to-content link on every page.
- Focus trapped in modals and returned to the trigger on close.
- Video player usable without a mouse; captions track supported.
- Form errors announced and linked; success announced politely.
- Colour-blind safe: status uses icon + text, never colour alone.

---

## 9. COPY DECK (KEY STRINGS)

| Location | Copy |
|---|---|
| Hero headline | "Investing in Knowledge and Your Future" |
| Hero support | "Learn practical skills from Nigerian instructors, or turn your own expertise into a course that earns." |
| Primary CTA | "Start Learning" |
| Secondary CTA | "Teach on SkillNation" |
| Stats | "50+ career courses" / "1M+ learners" (placeholder pending real data) |
| Category section title | "Browse Top Essential Career Courses" |
| Catalogue empty | "No courses match these filters yet. Try clearing a filter or browsing all categories." |
| Free course CTA | "Enrol free" |
| Referral requirement | "Unlock the full course by inviting {n} people who verify their email." |
| Paid CTA | "Buy for ₦{price}" |
| Instructor apply | "Apply to teach" |
| Instructor pending | "Your application is with our team. We usually respond within 3 working days." |
| Withdrawal minimum | "Minimum withdrawal is ₦5,000. You can withdraw ₦{amount}." |
| Commission disclosure | "Platform commission (25%): ₦{commission}. Your earnings: ₦{net}." |

---

## 10. DESIGN REVIEW CHECKLIST

Before a screen is considered designed:

1. Defined at 360, 768, 1024 and 1440 px.
2. Every state from Section 5 specified.
3. Every interactive element has focus, hover, active and disabled behaviour.
4. Copy reviewed for tone and specificity.
5. Loading and error paths have a next action.
6. Accessibility pass: contrast, labels, keyboard, announcements.
7. Uses only design-system tokens and components.

---

## 11. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Product Owner | | |
| | Technical Lead | | |
