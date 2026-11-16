# UI Specification — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-UIS-001 |
| Title | UI Specification |
| Version | 1.0 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Design Lead / Technical Lead |
| Classification | Internal — Confidential |
| Date | 15 November 2026 |
| Related | SN-UXDD-001, SN-DS-001, SN-WF-001, SN-SRS-001 |

---

## 1. PURPOSE

This document specifies the user interface at screen-and-element level: layout, required data, interactions,
validation and states. It is the bridge between the [wireframes](WIREFRAMES.md) and implementation.

Each screen entry lists: route, purpose, data required, primary action, states, and acceptance notes.

---

## 2. GLOBAL SHELL

### 2.1 Marketing header

| Element | Spec |
|---|---|
| Wordmark | "SkillNation" 22 px/800 with orange full stop; links to `/` |
| Links | Home, Categories, Courses, Blog; 15 px, muted → white on hover; hidden below 768 px |
| Primary action | Pill button "Sign Up" (or "Dashboard" when authenticated) |
| Mobile | Wordmark + menu button opening a full-height sheet with links and CTA |
| Scroll behaviour | Transparent at top; surface background + bottom border after 24 px scroll |

### 2.2 Learner shell

| Element | Spec |
|---|---|
| Sidebar (≥1024 px) | 260 px, items: Dashboard, My Learning, Explore, Referrals (R4), Certificates (R4), Profile |
| Top bar | Search (courses), notification bell with unread count, avatar menu (profile, logout) |
| Mobile | Bottom tab bar: Home, Learning, Explore, Profile; no sidebar |
| Unverified email banner | Full-width warning bar with "Verify email" action and resend cooldown |

### 2.3 Instructor shell (R2)

Sidebar: Overview, Courses, Students, Earnings (R3), Withdrawals (R3), Profile. A "Switch to learning" item returns
to the learner dashboard. Non-approved instructors see only the application status page.

### 2.4 Admin shell

Sidebar: Overview, Users, Instructors, Courses, Orders, Withdrawals, Ledger, Settings, Audit log, Reports.
A persistent environment badge ("staging") appears when not production. Dense table styling applies.

---

## 3. PUBLIC SCREENS

### 3.1 Home — `/`

| Aspect | Detail |
|---|---|
| Purpose | Value proposition, category entry, featured courses, conversion |
| Data | Featured published courses (≤ 6), active categories, aggregate stats |
| Layout | Hero split 55/45 (desktop), stacked (mobile); hero visual card with floating stat and chart cards |
| Primary action | "Start Learning" → `/courses` |
| Secondary | "Teach on SkillNation" → instructor application |
| States | Loading skeletons for featured; error banner with retry; no featured → hide section |
| Acceptance | LCP ≤ 2.5 s on mid-range Android; hero text legible at 320 px |

### 3.2 Catalogue — `/courses`

| Aspect | Detail |
|---|---|
| Data | Paginated published courses: title, thumbnail, category, price, level, rating, instructor, lesson count |
| Controls | Search input (debounced 300 ms), category chips, price filter (All / Free / Paid), sort (Newest, Popular, Price low–high, Price high–low) |
| Layout | 4-column grid ≥1280 px, 3 at 1024, 2 at 768, 1 at <480; filters collapse into a sheet on mobile |
| States | Skeleton grid (8 cards); empty state with "Clear filters"; error retry; URL reflects filters for sharing |
| Acceptance | Filter change updates results without full reload; keyboard reachable; back button restores filters |

### 3.3 Course detail — `/courses/[slug]`

| Aspect | Detail |
|---|---|
| Data | Course metadata, curriculum (chapter/lesson titles, durations, preview flags), instructor, price/access type, rating summary |
| Price panel | Sticky on desktop: price or "Free", access type, CTA, includes list (lesson count, duration, resources, certificate), guarantee/refund note |
| CTA behaviour | Free → enrol; referral-restricted → enrol with requirement notice; paid → checkout; entitled → "Continue learning" |
| Curriculum | Accordion; lessons listed with lock icons where gated; preview lessons marked "Preview" |
| States | Unpublished/404 → not-found page; loading → skeleton with stable layout |
| Acceptance | All lesson content is gated server-side; page states price before any click |

### 3.4 Static pages

| Page | Contents |
|---|---|
| `/about` | Company and mission, platform story, instructor invitation |
| `/contact` | Support form (name, email, subject, message) with success state and expected response time |
| `/help` | FAQ grouped by learning, payments, teaching, account |
| `/terms`, `/privacy`, `/refunds` | Policy documents rendered from content records with "last updated" date |

---

## 4. AUTHENTICATION SCREENS

| Route | Fields | Validation | States |
|---|---|---|---|
| `/register` | Full name, email, password | Name 2–80; valid email; password ≥ 8 with letter and number | Inline errors; success → verify screen; existing email → sign-in suggestion |
| `/verify` | 6-digit or link token | Single use, 24 h expiry | Resend with 60 s cooldown; expired → resend prompt |
| `/login` | Email, password | Required fields | Invalid credentials generic message; rate-limit message with wait time |
| `/forgot-password` | Email | Valid email | Always shows neutral success (no account enumeration) |
| `/reset-password` | Password, confirm | Match and policy | Expired token → request new link |
| `/profile` | Display name, bio, avatar, password change | Length and file type limits | Saved toast; avatar preview |

---

## 5. LEARNER SCREENS

### 5.1 Dashboard — `/dashboard`

| Aspect | Detail |
|---|---|
| Data | Enrolments with progress, last lesson, recommendation list |
| Sections | "Continue learning" hero card, "My courses" grid with progress bars, "Recommended free courses" |
| States | Empty → browse CTA; unverified → banner above content |
| Acceptance | Progress figures match server values; next lesson always resolvable |

### 5.2 Player — `/learn/[courseId]/[lessonId]`

| Aspect | Detail |
|---|---|
| Layout | Video 16:9; curriculum drawer 320 px (desktop) / sheet (mobile); tabs for Notes, Resources, Overview |
| Controls | Play/pause, seek with buffered indicator, time, volume, speed 0.75–2×, fullscreen, next lesson |
| Data | Signed playback URL with expiry, lesson body, resources, progress, navigation IDs |
| Actions | Mark complete (auto-complete at 95% watched), next lesson, save position every 15 s |
| Paywall | Overlay with blurred lesson outline, price/requirements, CTA |
| States | Buffering, offline, URL expired (silent refresh), completion celebration (subtle, once) |
| Acceptance | Expired URL never shows a raw error; no download affordance for video |

### 5.3 Purchases, referrals, certificates

| Route | Contents |
|---|---|
| `/purchases` | Order list with reference, amount, status, receipt link |
| `/referrals` (R4) | Referral code and link, copy button, click/registration/qualified counts, unlocks and progress |
| `/certificates` (R4) | Issued certificates with verify link and download |
| `/unlocks` (R4) | Courses unlocked and remaining referrals needed |

---

## 6. CHECKOUT SCREENS (R3)

| Step | Spec |
|---|---|
| Order summary | Course, price, currency, total; no upsells |
| Provider redirect | External checkout; platform shows "Waiting for payment confirmation" with polling |
| Success | Receipt with reference, amount, method, timestamp, "Start learning" CTA |
| Failure | Reason if known, retry with same order, support link |
| Pending | Clear explanation; automatic verification retries for 10 minutes; email notification option |
| States | Unauthenticated → login preserving order intent; already entitled → redirect to player |

---

## 7. INSTRUCTOR SCREENS (R2–R3)

| Route | Purpose | Key elements |
|---|---|---|
| `/teach` | Landing and value proposition | Commission explanation, application CTA, requirements |
| `/instructor/apply` | Application form | Expertise areas (multi-select), biography, portfolio links, identity reference, consent |
| `/instructor` | Overview | Status, course counts, students, completions, earnings summary (R3) |
| `/instructor/courses` | Course list | Lifecycle pill, moderation feedback, actions (edit, submit, unpublish) |
| `/instructor/courses/[id]` | Editor | Tabs: Basics, Curriculum, Content, Pricing, Review; autosave indicator; completion checklist |
| `/instructor/students` | Enrolled learners | Per-course filter, progress summary, no personal contact details |
| `/instructor/earnings` | Earnings | Available/pending balance, transaction table with gross/commission/net, settlement date |
| `/instructor/withdrawals` | Withdrawals | Request form with minimum, bank account selector, history with states |

Editor validation: submission blocked with a specific checklist (missing thumbnail, empty chapter, invalid price,
no outcomes). Every blocked item links directly to the field.

---

## 8. ADMIN SCREENS

| Route | Purpose | Key elements |
|---|---|---|
| `/admin` | Overview | KPI tiles, trend chart, recent activity, moderation queue counts |
| `/admin/users` | User management | Search, filter by status, role assignment, suspend/reactivate with reason |
| `/admin/instructors` | Applications | Queue with age, applicant summary, approve/reject/request changes (reason required) |
| `/admin/courses` | Moderation and publication | Filters by lifecycle, preview of submitted course, decision panel, publish/unpublish/archive |
| `/admin/categories` | Taxonomy | Create, rename, reorder, deactivate with course count warning |
| `/admin/orders` | Orders and payments | Search by reference/email, status, refund action, provider event timeline |
| `/admin/withdrawals` | Payouts | Queue with bank verification state, approve/reject, payout reference entry |
| `/admin/ledger` | Financials | Period selector, revenue/commission/payout totals, reconciliation variance |
| `/admin/settings` | Policy | Commission, price bounds, thresholds, settlement days, refund rules, feature flags |
| `/admin/audit` | Audit | Filter by actor, action, target, date; export |
| `/admin/reports` | Exports | Revenue, enrolments, completions, payouts (CSV) |

Rules: every destructive action requires typed confirmation; bulk actions show the affected count; no screen
exposes a service key or raw provider secret.

---

## 9. COMPONENT BEHAVIOUR DETAILS

### 9.1 Course card

```
┌──────────────────────────────┐
│ thumbnail 16:9  [Free|Price] │
│ Category chip                │
│ Title (2 lines max)          │
│ ★ 4.6 (128)  · 24 lessons    │
│ [avatar] Instructor name     │
└──────────────────────────────┘
```
Hover: lift 2 px, border brightens. Focus: ring around whole card. Entire card is one link; inner links avoided.

### 9.2 Progress bar

Track 6 px `--sn-border-strong`; fill orange gradient; label "12 of 24 lessons · 50%"; 100% shows a success tick
and a "Review course" action.

### 9.3 Price display

Whole naira as `₦10,000`; struck-through original only if a discount is applied (post-R3 feature). Free courses
show a "Free" pill in place of price.

### 9.4 Status pill

11 px uppercase, 6 px/10 px padding, 9999 px radius, tinted background at 14% opacity with full-strength text.

### 9.5 Confirmation dialogs

Title states the action and the target ("Unpublish 'UI/UX Foundations'?"); body explains the consequence; primary
button repeats the verb; cancel is secondary. Destructive primary uses danger colour only for irreversible
actions.

---

## 10. FORM VALIDATION STANDARDS

| Rule | Behaviour |
|---|---|
| Validate on blur, re-validate on change once errored | Never validate every keystroke |
| Server errors mapped to fields | `fields` map from API error |
| Summary of errors | Announced via live region; focus moves to first invalid field |
| Character counters | Shown for fields with limits (bio, description) |
| Save state | "Saving…" → "Saved" with timestamp; failed save offers retry and preserves input |

---

## 11. RESPONSIVE BEHAVIOUR SUMMARY

| Screen | <480 | 480–767 | 768–1023 | ≥1024 |
|---|---|---|---|---|
| Home hero | Stacked, 42 px headline | Stacked, 48 px | Split 50/50 | Split 55/45, 64 px |
| Catalogue | 1 column, filter sheet | 2 columns | 2–3 columns | 3–4 columns |
| Player | Video top, sheet curriculum | Video + list below | Video + drawer | Video + drawer + meta |
| Admin tables | Card list per row | Card list | Table with horizontal scroll | Full table |

---

## 12. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Product Owner | | |
| | Technical Lead | | |
