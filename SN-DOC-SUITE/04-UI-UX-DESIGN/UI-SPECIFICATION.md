# UI Specification — ednori

| Field | Value |
|---|---|
| Document ID | SN-UIS-001 |
| Title | UI Specification |
| Version | 1.8 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Design Lead / Technical Lead |
| Classification | Internal — Confidential |
| Date | 29 December 2026 |
| Related | SN-UXDD-001, SN-DS-001, SN-WF-001, SN-SRS-001, SN-FS-ACA-001, SN-FS-TOOLS-001, SN-FS-LIB-001, SN-FS-CH-001, SN-FS-AI-001, SN-FS-AIC-001 |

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
| Wordmark | "ednori" 22 px/800 with orange full stop; links to `/` |
| Links | Home, Academies, Courses, Tools, Library, Blog, AI; 15 px, muted → white on hover; hidden below 768 px. Show only live routes for enabled flags (SN-FS-CH-001 §5.1); omit Tools, Library or AI links while their flag is off |
| Primary action | Pill button "Sign Up" (or "Dashboard" when authenticated) |
| Mobile | Wordmark + menu button opening a full-height sheet with links and CTA |
| Scroll behaviour | Transparent at top; surface background + bottom border after 24 px scroll |

### 2.2 Learner shell

| Element | Spec |
|---|---|
| Sidebar (≥1024 px) | 260 px toggle drawer; grouped items (SN-IAR-001): Home, My Learning (one entry; tabs Courses, Progress, Certificates, Quiz Results, Reviews, Bookmarks), Rewards (one entry; tabs Referrals, Wallet, Purchases); Discover group (Explore Courses, plus AI, Community, Opportunities while their flags are on); Portals group (Admin Console, Instructor Portal or Apply to teach); pinned Settings and Logout. Notifications are in the bell only; no promotional block |
| Top bar | Search (courses), notification bell with unread count, avatar menu (Settings, Sign out) |
| Settings | `/settings` tabbed hub: General (`/settings`), Profile (`/settings/profile`), Preferences (`/settings/preferences`), Security (`/settings/security`); `/profile`, `/preferences` and `/account-security` redirect to the matching tab |
| Mobile | Menu toggle drawer with the same grouped items; hub tab strips scroll sideways on one row |
| Unverified email banner | Full-width warning bar with "Verify email" action and resend cooldown |

### 2.3 Instructor shell (R2)

Sidebar: Overview, Courses, Students, Earnings (R3), Withdrawals (R3), Profile. A "Switch to learning" item returns
to the learner dashboard. Non-approved instructors see only the application status page.

### 2.4 Admin shell

Sidebar: Overview, Users, Instructors, Academies, Courses, Categories, Orders, Withdrawals, Ledger, Settings, Audit log, Reports, plus the Content group (Blog, Library, Tools). R5 entries show only for roles with the matching permission.
A persistent environment badge ("staging") appears when not production. Dense table styling applies.

---

## 3. PUBLIC SCREENS

### 3.1 Home — `/`

| Aspect | Detail |
|---|---|
| Purpose | Discovery hub: learn, use free tools, find trusted resources and articles, then enrol or apply |
| Hero | Ecosystem tagline "Learn. Create. Calculate. Discover. Grow."; search box posting to `/search?q=`; primary "Start Learning" → `/courses`; secondary "Teach on ednori" → `/teach` |
| Sections (in order, each hidden when empty or flag off) | Featured academies (`/academies/[slug]`); popular free courses by real enrolment count (`/courses`); popular free tools (`/tools/[slug]`); latest articles (`/blog/[slug]`); featured instructors (`/instructors/[slug]`); explore CTA strip |
| Data | Active academies with active category and published course counts; published free courses; active tools; published posts; approved instructors with published courses |
| Not rendered in R5 | AI Design Studio, Daily Challenges, Opportunities, Community highlights, testimonials (no consented records yet), newsletter (no provider) |
| States | Per-section skeleton; failed read shows section-level retry or error boundary; empty section is removed, never filled with placeholders |
| Acceptance | Every card and count comes from a real row; no dead links; LCP ≤ 2.5 s on mid-range Android; hero text legible at 320 px |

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

### 3.5 Academies — `/academies`, `/academies/[slug]` (R5)

| Aspect | Detail |
|---|---|
| List data | Active academies in position order: name, tagline, icon/accent, real counts of active categories and published courses |
| List layout | Responsive card grid (3 columns ≥1024 px, 2 at 768 px, 1 at <480 px); search not needed on this page |
| Detail data | Academy name, tagline, description, active categories and their published courses |
| Detail layout | Header with cover/accent, category chips, course cards in the existing 4/3/2/1 grid |
| States | Empty academy shows "No published courses yet"; inactive or unknown → 404; flag off → 404 |
| Acceptance | Category same as card links to `/categories/[slug]`; course card opens `/courses/[slug]`; counts match server rows |

### 3.6 Free Tools — `/tools`, `/tools/[slug]` (R5)

| Aspect | Detail |
|---|---|
| List data | Active tools grouped by six categories: name, summary, category label, icon |
| List controls | Search input, category chips, clear filters; cards link to tool pages |
| Detail layout | Breadcrumb; title, description, "How it works" instructions; input form; result card with planning-estimate note where relevant; related courses/resources |
| Interactions | Calculate, reset; copy result; device-side download for file tools; no account prompt and no server upload |
| States | No result before input; inline field errors; no matches → clear filters; inactive/flag off → 404 |
| Acceptance | Keyboard reachable, 320 px no horizontal scroll, inputs never leave the device; related blocks hidden when empty |

### 3.7 Knowledge Library — `/library`, `/library/[slug]` (R5)

| Aspect | Detail |
|---|---|
| List data | Published resources: title, summary, category, tags, type, author, cover, real download count |
| List controls | Search, category/tag/type/academy filters, sort (Newest, Most downloaded), pagination |
| Detail data | Summary, description, category, tags, author, source, licence name/link, rights note, cover, access button, related content |
| Actions | "Download" (signed URL, 5 minutes) or "Open resource" (external, new tab); copy link; "Report a resource" → contact form with slug |
| States | Empty library, no matches, download error with retry; unpublished/archived/flag off → 404 |
| Acceptance | No price or buy control; every metadata field shown as stored; mobile card list below 480 px |

### 3.8 Blog — `/blog`, `/blog/[slug]` (R5)

| Aspect | Detail |
|---|---|
| List data | Published posts newest first: title, excerpt, cover, author, date, category, tags |
| Controls | Search, category filter, tag filter, pagination; featured latest post on top when available |
| Detail data | Cover, title, excerpt, author, date, category, tags, structured body, related published posts and published Library resources, bookmark button |
| States | Empty, no matches, error retry; draft/scheduled/archived → 404; failed resource block is hidden |
| Acceptance | Existing slugs open; article bookmark still resolves; structured text only, no raw HTML |

### 3.9 Search — `/search` (R5)

| Aspect | Detail |
|---|---|
| Query | `q` (2–100 characters) and `type=all\|courses\|tools\|library\|articles` reflected in URL |
| Layout | Search field on top; type tabs with real counts; grouped result lists when `type=all`, paginated list on one type |
| Result rows | Title, one-line summary, type label, link; course results show category and price/free; tool results show category; library results show type and author; article results show date |
| States | Empty query → guidance and live category shortcuts; no matches → clear message; rate limit → wait message |
| Acceptance | No drafts, inactive tools, archived resources or gated lesson text appear; keyboard usable at 320 px |

---

### 3.10 ednori AI — `/ai` (R6)

| Element | Spec |
|---|---|
| Route | Public `/ai` (signed-out: description and Sign in CTA; signed-in: Assistant workspace); returns 404 while `feature_ai` is off |
| Layout | Left rail: New chat, preset picker and conversation list. Centre: conversation with message bubbles and composer. Right/compact top strip: credit balance, daily quota and Buy credits link |
| Presets | Grouped picker with icon, name and one-line purpose; disabled presets absent; Design routing opens Design Studio when R7 is live |
| Message bubbles | User and assistant clearly distinguished; assistant bubble carries the "AI-generated. Check important facts." label and feedback/report controls; code blocks have copy; no raw HTML rendering |
| Composer | Multiline text, attachment control only when the preset allows it, Send, Stop while streaming; Enter sends, Shift+Enter adds a line; disabled with explanation when no credits or while streaming |
| States | Empty conversation with starter prompts; streaming with stop control; refused with plain reason; provider error with retry; no credits with package link; rate limited with retry time; flag off → 404 |
| Mobile | 320 px: conversation list opens as a drawer; composer stays above the keyboard; no horizontal scroll |

### 3.11 AI Design Studio — `/studio`, `/studio/new`, `/studio/[projectId]`, `/studio/templates` (R7, planned)

| Route | Purpose | Key elements |
|---|---|---|
| `/studio` | Studio home | Public honest information while `feature_studio` is on and the visitor is signed out; signed-in 18+ users see recent projects, New design, Templates and credit balance; returns 404 while the flag is off; under-18 accounts see a plain not-available message |
| `/studio/new` | New design | Mode picker (Create from text, Analyse existing, Precision edit, Reference-based, Consultation); brief or upload step; explicit rights attestation before any upload; shows which provider vision step will receive an image |
| `/studio/[projectId]` | Studio workspace | Top bar: project title, version history/restore, save state, AI-assisted label, credit balance, Export. Left: layer list with lock/hide and protection class. Centre: editable canvas with zoom, fit, rulers/guides and before/after compare. Right: properties (text, font, colour, size, position), mode panel and quality-check/diff-flag report. Modes 1, 3, 4 show clarifying questions, progress stages and cancel |
| `/studio/templates` | Templates | Published template cards by category with preview, title and Use template; honest empty state when none are published; no fake templates |

**Studio rules:** text and shapes are edited directly on the canvas and in the properties panel; locked/protected layers
refuse edits with a plain reason; Arabic text renders shaped and right-to-left and is editable; Uploads accept
PNG/JPEG/WebP only with size and type errors shown inline; every generated design carries a clear "AI-assisted"
label and unresolved quality warnings stay visible until dismissed by the user; a flattened-image edit shows the limit
note and lists diff flags before acceptance; no screen exposes a provider key, service key or worker secret; 320 px
shows the canvas with a drawer for layers and properties and no horizontal scroll.

### 3.12 Community and Opportunities — `/communities`, `/communities/[slug]`, `/communities/[slug]/posts/[postId]`, `/opportunities`, `/opportunities/[slug]` (R8, planned)

| Route | Purpose | Key elements |
|---|---|---|
| `/communities` | Group directory | Purpose category filter chips, group cards with real member and post counts, honest empty state, guidelines link, no global post feed |
| `/communities/[slug]` | Group page | Purpose, rules note, Follow toggle, composer for eligible 18+ members (guidelines acceptance inline before first post), posts newest first with Helpful reaction and Report control; under-18 accounts see a plain "Posting is for adults (18+) for now" note and no composer |
| `/communities/[slug]/posts/[postId]` | Post page | Full post, edit within 30 minutes, soft delete, comments with one-level replies, Helpful reaction, Report dialog |
| `/community-guidelines` | Guidelines page | Public plain-language summary of SN-LEG-006 with link to report |
| `/opportunities` | Opportunity board | Trust notice, filters (category, type, remote, closing soon), listing cards with organisation, location, type and deadline, honest empty state |
| `/opportunities/[slug]` | Listing detail | Title, organisation, location, eligibility, deadline, verification date, trust notice, external-apply notice and "Apply on external site" button, Report control; expired state with no apply button |
| `/admin/community` | Admin console | Groups (create/edit; publish/archive Administrator only), categories, report queue with urgent first, hide/remove/restore/warn/mute/ban/resolve actions with reason, restrictions list, guidelines versions, overview counts; `community_moderator` sees queue and actions only |
| `/admin/opportunities` | Admin console | Listings by state, create/edit, verification form with required evidence, publish/unpublish/archive, report queue, click counts, audit history |

**Community and Opportunities rules:** reports use a dialog with a category list, optional detail (≤ 500 chars) and
confirmation; reporter identity is never shown to authors; a hidden item shows the author a plain notice with the
reason and an appeal link; all write controls are hidden for signed-out, under-18, muted or banned accounts and the
server still refuses them; 320 px shows cards in one column with no horizontal scroll.

## 4. AUTHENTICATION SCREENS

| Route | Fields | Validation | States |
|---|---|---|---|
| `/register` | Full name, email, password | Name 2–80; valid email; password ≥ 8 with letter and number | Inline errors; success → verify screen; existing email → sign-in suggestion |
| `/verify` | 6-digit or link token | Single use, 24 h expiry | Resend with 60 s cooldown; expired → resend prompt |
| `/login` | Email, password | Required fields | Invalid credentials generic message; rate-limit message with wait time |
| `/forgot-password` | Email | Valid email | Always shows neutral success (no account enumeration) |
| `/reset-password` | Password, confirm | Match and policy | Expired token → request new link |
| `/settings` hub | General: account overview, country and time zone, data export, deactivation. Profile: student handle, display name, bio, language, date of birth. Preferences: learning goal, topics, email switches. Security: sign-in email, password change | Length and file type limits; profile fields validated by the existing endpoints | Saved toast; validation errors mapped to fields |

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
| `/dashboard/purchases` | Order list with reference, amount, status, receipt link (course and AI credit orders shown separately), under the Rewards tab strip |
| `/referrals` (R4) | Referral code and link, copy button, click/registration/qualified counts, unlocks and progress, under the Rewards tab strip |
| `/my-certificates` (R4) | Issued certificates with verify link and download, under the Learning tab strip |
| `/unlocks` (R4) | Courses unlocked and remaining referrals needed |
| `/ai` and `/ai/c/[id]` (R6) | AI Assistant workspace as §3.10; sidebar adds AI when the flag is on |
| `/ai/credits` (R6) | Credit balance, live lots with expiry, package cards with NGN price, Buy through checkout, own ledger table; no transfer or cash-out control |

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
| `/admin/categories` | Taxonomy | Create, rename, reorder, deactivate; assign each category to one academy; warn on course count |
| `/admin/academies` | Academy taxonomy (R5) | List with category and course counts; create, edit, reorder, deactivate; map categories; live public preview link |
| `/admin/tools` | Free Tools registry (R5) | List by category and order; edit description/related category; toggle visibility; open public tool |
| `/admin/library` | Knowledge Library (R5) | Resource list with status, category, type, rights state and download count; create/edit draft, upload file or link, publish, archive, restore, take down with reason; manage categories and tags |
| `/admin/content/blog` | Blog content (R5) | Post list with status, category, author, dates; create/edit with preview, save draft, schedule, publish, unpublish, archive, version history and rollback |
| `/admin/ai` | AI platform (R6) | Model roles with enable switch and prices; presets with limits and enable switch; prompt version editor with test record, publish and rollback; rate limits, spend cap, under-18 ceiling and kill switches; usage and cost report by day, model and preset |
| `/admin/ai/credits` | AI credits (R6) | Packages with price and credits; rate card and FX; promotional credit and adjustment form with required reason; all account ledgers; package sales, provider cost and margin report; daily cost, credit revenue and margin table with negative-margin runs flagged; Finance read-only for settings, full read of ledgers and reports |
| `/admin/ai/reports` | AI safety reports (R6) | Queue of reported responses with run id, category and note; review, action or dismiss with a note; opening conversation content is audited |
| `/admin/ai/support` | Support diagnostics (R6, P15-6 follow-up) | Read-only ticket form (account id, ticket reference, explicit content checkbox); account status, spendable and held credits, live lots, recent credit entries and recent runs; conversation content hidden unless requested and then shown with an audit note; every read is audited; Support Agent, Administrator and Super Admin only |
| `/admin/studio` | AI Design Studio (R7, planned) | `feature_studio` switch; Studio templates with create/edit/publish/archive/reorder and preview; font registry with licence evidence and enable switch; Studio prices; queue depth, failed jobs and Studio usage/cost report; Finance read-only for prices and cost; every change audited |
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
| Academy grid | 1 column | 2 columns | 2–3 columns | 3 columns |
| Tools / Library lists | 1 column, filter sheet | 2 columns | 2–3 columns | 3–4 columns |
| Tool form / result | Stacked, full-width inputs | Stacked | Two-column inputs | Two-column inputs with sticky result card |

---

## 12. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Product Owner | | |
| | Technical Lead | | |
