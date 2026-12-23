# SkillNation — Page Inventory for UX/UI Design

This file lists every page in the SkillNation web app so a UX/UI designer can design each screen for web and mobile. Pages are grouped by area. Each entry gives the route, purpose, key content and elements, notable states, and mobile notes.

Status legend:

- **Built** — exists in the codebase today.
- **Planned (R8)** — specified but not built yet. These return 404 while their feature flag is off.

## Global shells

- **Marketing header** (≥768 px): wordmark "SkillNation", links Home / Academies / Courses / Tools / Library / Blog / AI (only live routes), "Sign Up" pill (or "Dashboard" when signed in). Below 768 px: wordmark + menu button opening a full-height sheet.
- **Learner shell** (≥1024 px): 260 px sidebar (Dashboard, My Learning, Explore, Referrals, Certificates, Profile), top bar with search, notification bell, avatar menu. Below 1024 px: bottom tab bar (Home, Learning, Explore, Profile).
- **Instructor shell**: sidebar (Overview, Courses, Students, Earnings, Withdrawals, Profile) plus "Switch to learning". Non-approved instructors see only the application status page.
- **Admin shell**: sidebar (Overview, Users, Instructors, Academies, Courses, Categories, Orders, Withdrawals, Ledger, Settings, Audit log, Reports, plus Content group Blog/Library/Tools). Dense table styling. Destructive actions need typed confirmation.

Responsive breakpoints: <480, 480–767, 768–1023, ≥1024. Catalogue is 4 cols ≥1280, 3 at 1024, 2 at 768, 1 below 480.

---

## 1. Public pages (Built)

### `/` — Home
- **Purpose:** Discovery hub.
- **Key content:** Hero with ecosystem tagline "Learn. Create. Calculate. Discover. Grow.", search box posting to `/search?q=`, "Start Learning" → `/courses`, "Teach on SkillNation" → `/teach`. Sections in order (each hidden when empty or flag off): featured academies, popular free courses by real enrolment count, popular free tools, latest articles, featured instructors, explore CTA strip.
- **States:** Per-section skeleton; failed read shows section-level retry or error boundary; empty section removed, never filled with placeholders.
- **Mobile:** Hero stacked, 42 px headline below 480, 48 px at 480–767, split above.

### `/courses` — Catalogue
- **Purpose:** Browse published courses.
- **Key content:** Search input (debounced 300 ms), category chips, price filter (All/Free/Paid), sort (Newest, Popular, Price low–high, Price high–low). Grid of course cards (thumbnail 16:9, category chip, title 2 lines, rating + lesson count, instructor avatar + name). Grid/list view toggle. "Load more" pagination. Stats row (courses, categories, instructors).
- **States:** Skeleton grid (8 cards); empty state with "Clear filters"; error retry; URL reflects filters.
- **Mobile:** Filters collapse into a sheet; 1 column below 480.

### `/courses/[slug]` — Course detail
- **Purpose:** Course information and enrolment.
- **Key content:** Hero (thumbnail with access-type badge, preview play button, duration), category chip, title, subtitle, rating, bookmark toggle, lessons/chapters/level stats, instructor card, last updated. Sticky price panel (price or "Free", access type, CTA, includes list, 7-day refund note). Tabs: Course Overview, Curriculum (accordion with lock/preview icons), Instructor, Reviews (aggregate + star distribution + published reviews). Related courses rail.
- **States:** Unpublished/404 → not-found; loading skeleton with stable layout; paid with payments off → read-only price.
- **Mobile:** Price panel first on phone so the button is never far below the title.

### `/categories` — Course categories
- **Purpose:** Category tiles.
- **Key content:** Real categories with published course counts. Search filters tiles by name. Sort and grid/list toggle in URL.
- **States:** Empty.

### `/categories/[slug]` — One category
- **Purpose:** Courses in one category.
- **Key content:** Hero with real course count and level counts. Level tabs. Course cards. Sidebar lists other real categories (no subcategories exist).
- **States:** Unknown slug → not-found.

### `/academies` — Academy hub (flag-gated)
- **Purpose:** List active academies.
- **Key content:** Active academies in position order: name, tagline, icon/accent, real counts of active categories and published courses. Responsive card grid (3/2/1 columns).
- **States:** Flag off → 404.

### `/academies/[slug]` — Academy detail (flag-gated)
- **Purpose:** One academy.
- **Key content:** Header with cover/accent, category chips, course cards in the standard grid. Only active categories and published courses.
- **States:** Invalid/unknown/inactive slug or closed flag → 404.

### `/instructors` — Instructor directory
- **Purpose:** Browse approved instructors.
- **Key content:** Filter panel lists real expertise tags with real counts. Cards show real course and learner counts from the public profile projection. Button opens the profile. No rating, student total in hundred thousands, or Follow (not available).
- **States:** Empty.

### `/instructors/[slug]` — Instructor profile
- **Purpose:** One instructor.
- **Key content:** Name, headline, biography, expertise, published courses, distinct learner count, bookmark button. No contact details, join date, Follow/Message/Share, or Reviews/Stats/Achievements tabs (not available).
- **States:** Unknown → not-found.

### `/blog` — Blog index
- **Purpose:** Published posts.
- **Key content:** Published posts newest first: title, excerpt, cover, author, date, category, tags. Search, category filter, tag filter, pagination. Featured latest post on top when available.
- **States:** Empty, no matches, error retry.

### `/blog/[slug]` — Blog post
- **Purpose:** One post.
- **Key content:** Cover, title, excerpt, author, date, category, tags, structured body, related published posts and published Library resources, bookmark button.
- **States:** Draft/scheduled/archived → 404; failed resource block hidden.

### `/library` — Knowledge Library hub (flag-gated)
- **Purpose:** Published resources.
- **Key content:** Published resources only, with search, category/tag/type/academy filters, sort (Newest, Most downloaded) and pagination. Cards show real download counts. No price or buy control.
- **States:** Empty library, no matches, download error with retry. Flag off → 404.

### `/library/[slug]` — Library resource detail (flag-gated)
- **Purpose:** One resource.
- **Key content:** Summary, description, category, tags, author, source, licence name/link, rights note, cover, access button ("Download" signed URL 5 min or "Open resource" external new tab), copy link, "Report a resource" → contact form with slug, related published courses/tools.
- **States:** Unpublished/archived/flag off → 404. No price or checkout.

### `/tools` — Free Tools hub (flag-gated)
- **Purpose:** Active tools.
- **Key content:** Active tools grouped by six categories, with client-side search and category chips. Cards link to tool pages.
- **States:** Flag off → 404; seeded tools start inactive.

### `/tools/[slug]` — Tool detail (flag-gated)
- **Purpose:** One tool.
- **Key content:** Breadcrumb, title, description, "How it works" instructions, input form, result card with planning-estimate note, related courses/resources. Calculate, reset, copy result, device-side download for file tools. No account prompt and no server upload.
- **States:** No result before input; inline field errors; missing component → 404. 320 px no horizontal scroll.

### `/search` — Unified search
- **Purpose:** Search across content.
- **Key content:** Query `q` (2–100 chars) and `type=all|courses|tools|library|articles` in URL. Search field on top; type tabs with real counts; grouped result lists when `type=all`, paginated list on one type. Result rows: title, one-line summary, type label, link; course results show category and price/free; tool results show category; library results show type and author; article results show date.
- **States:** Empty query → guidance and live category shortcuts; no matches → clear message; rate limit → wait message. No drafts/inactive/archived/gated content appears.

### `/about` — About
- **Purpose:** Company and mission.
- **Key content:** Company and mission, platform story, instructor invitation. Two shapes: Product Owner design default; when an Administrator turns on "written page" in the Pages console, renders the CMS record instead.
- **States:** Flag-driven source switch.

### `/contact` — Contact
- **Purpose:** Support form.
- **Key content:** Support form (name, email, subject, message) with success state and expected response time. Title/description from CMS record. `?resource=<slug>` prefills the report subject and message with the resource slug.
- **States:** Success state.

### `/help` — Help centre
- **Purpose:** Help entry point.
- **Key content:** Title/description from CMS record. Design carries its own copy and points at real answers on `/faq`. CMS body not drawn.

### `/faq` — FAQ
- **Purpose:** Frequently asked questions.
- **Key content:** Answers in `components/marketing/help/faq-content.ts`. Grouped by learning, payments, teaching, account. `q` query param filters from help centre search.

### `/teach` — Teach landing
- **Purpose:** Instructor value proposition.
- **Key content:** Commission explanation, application CTA, requirements. Sends visitor to `/instructor/apply`.

### `/privacy`, `/terms`, `/refunds` — Policy pages
- **Purpose:** Policy documents.
- **Key content:** Rendered from content records with "last updated" date. Read per request so a published edit needs no deployment.

### `/certificates/[reference]` — Public certificate verification
- **Purpose:** Verify a certificate.
- **Key content:** Learner name, course, issue date, issuer, reference, revoked state. Account and course identifiers stay in the database.
- **States:** Revoked shown.
MDEOF
echo "part1 done"
---

## 2. Auth pages (Built)

### `/login` — Sign in
- **Purpose:** Authentication.
- **Key content:** Email and password fields. Benefits cards (Access Your Courses, Track Your Progress, Achieve Your Goals). Cut-out PNG figure on the right (hidden on phone). Forgot password link.
- **States:** Invalid credentials generic message; rate-limit message with wait time.

### `/register` — Create account
- **Purpose:** Registration.
- **Key content:** Full name, email, password. Four cards: real courses, real instructors, saved progress, instructor community. Cut-out PNG figure.
- **Validation:** Name 2–80; valid email; password ≥ 8 with letter and number.
- **States:** Inline errors; success → verify screen; existing email → sign-in suggestion.

### `/verify` — Verify email
- **Purpose:** Email verification.
- **Key content:** Three states: checking token, verified, refused (used/expired/missing). Verified state congratulates. Resend with 60 s cooldown.
- **States:** Expired → resend prompt.

### `/forgot-password` — Forgot password
- **Purpose:** Request reset.
- **Key content:** One email field and reset link. Neutral success for every address (no enumeration). Cut-out PNG hidden on phone.

### `/reset-password` — Reset password
- **Purpose:** Set new password.
- **Key content:** New password twice. Token from link. Missing token refused in card with link to fresh request.

### `/account-suspended` — Account suspended
- **Purpose:** Suspended account landing.
- **Key content:** What to do and support inbox. No reason or date shown (no one signed in).

---

## 3. Learner pages (Built)

### `/dashboard` — Learner dashboard
- **Purpose:** Learning overview.
- **Key content:** "Continue learning" hero card, "My courses" grid with progress bars, "Recommended free courses". Counters, rings, donut and activity from the same read. Total learning time card (no certificate issuer yet). "My Bookmarks" lists saved courses, instructors, articles newest first with empty panel + Browse link.
- **States:** Empty → browse CTA; unverified → banner above content.

### `/my-courses` — My courses
- **Purpose:** Enrolled courses.
- **Key content:** Dark "Keep Learning" banner with "Browse More Courses". Section heading with orange cap mark. Search and filter row. Status tabs. Two columns of course cards: catalogue photo, status pill, lessons and length, progress bar, enrolled date, action button.
- **States:** Completed card ends in "Review Course" (no certificate button). No Wishlist tab (no store).

### `/my-progress` — My progress
- **Purpose:** Learning progress.
- **Key content:** Purple banner with "Keep Learning". Four counters. Overall Progress beside Learning Activity. My Courses Progress. Real lessons finished per day chart (7D/30D/90D/1Y).
- **States:** No certificate counter (no issuer). No "+1 this month" growth lines.

### `/my-bookmarks` — My bookmarks
- **Purpose:** Saved items.
- **Key content:** Purple banner with "Browse Courses". Four tabs with counts. Sort dropdown. Grid of saved-item cards. "Showing …" footer. Courses, instructors (approved profiles), blog articles. Orange ribbon removes bookmark.
- **States:** Empty panels.

### `/my-certificates` — My certificates
- **Purpose:** Issued certificates.
- **Key content:** Purple "My Certificates" banner with "Keep Learning". Four counters (Total, Verified, Earned, Last Awarded). Card grid. Every figure from certificates issued to this learner.

### `/my-certificates/[reference]` — Certificate details
- **Purpose:** One certificate.
- **Key content:** Full certificate, frozen facts (course, instructor, learner, issue date, reference), download and share actions, verification panel, course information, share links.

### `/my-reviews` — My reviews
- **Purpose:** Learner's reviews.
- **Key content:** Purple banner with "Write a Review". Four counters (Total Reviews, Average Rating, Helpful Reviews, Total Likes). Review list with Edit and Delete. Right column: Review Summary distribution, Quick Actions, Keep Reviewing card. "Helpful Reviews" counts reviews with at least one vote; "Total Likes" sum of votes.

### `/my-reviews/write` — Write a review
- **Purpose:** Create/edit review.
- **Key content:** Without `?course=`: lists courses the learner may review (active enrolment with live entitlement, not authored). With `?course=<id>`: rating and comment form, prefilled if a review exists.

### `/my-quiz-results` — My quiz results
- **Purpose:** Quiz attempts (placeholder).
- **Key content:** Honest state: quiz attempts stored for certificate checks, but no learner quiz-taking screen or results read yet. Route exists so sidebar does not 404.

### `/my-wallet` — My wallet
- **Purpose:** AI credits and receipts.
- **Key content:** AI credits only, never a cash balance. Credits are prepaid usage credits: not cash, not transferable, not withdrawable.

### `/preferences` — Account preferences
- **Purpose:** Profile and learning preferences.
- **Key content:** Three-step rail (Account Setup, Preferences, Complete Profile). Profile fields (display name, language, bio). Learning goal, topic slugs (live categories), email switches on `identity.account_preferences`.

### `/profile` — Profile and settings
- **Purpose:** Profile.
- **Key content:** Display name, bio, avatar, password change. Validation: length and file type limits. Saved toast; avatar preview.

### `/account-security` — Account security
- **Purpose:** Security settings.
- **Key content:** Sign-in details, password change, data export, account deactivation. Uses existing account endpoints and forms.

### `/notifications` — Notifications
- **Purpose:** In-app notifications.
- **Key content:** All in-app notifications for the signed-in learner (SN-FS-OTH-001 s7).

### `/notifications/[id]` — One notification
- **Purpose:** Notification detail.
- **Key content:** One notification of the signed-in learner; another account's id is not found.

### `/referrals` — Referrals
- **Purpose:** Referral program.
- **Key content:** Referral code and link, copy button, click/registration/qualified counts, unlocks and progress. Every figure is the database's guarded read.

### `/unlocks` — Unlocked courses
- **Purpose:** Referral unlocks.
- **Key content:** Courses a referral unlocked, and what is left on the ones it has not. Unlock earned at a threshold that later rose stays here.

### `/learn/[courseId]` — Course entry
- **Purpose:** Resolve to next lesson.
- **Key content:** Resolves to the next incomplete lesson so "Continue learning" and a bare course link always land somewhere useful.

### `/learn/[courseId]` — Course entry
- **Purpose:** Resolve to next lesson.
- **Key content:** Resolves to the next incomplete lesson so "Continue learning" and a bare course link always land somewhere useful.

### `/learn/[courseId]/[lessonId]` — Lesson player
- **Purpose:** Watch/play a lesson.
- **Key content:** Video 16:9; curriculum drawer 320 px (desktop) / sheet (mobile); tabs for Notes, Resources, Overview. Controls: play/pause, seek with buffered indicator, time, volume, speed 0.75–2×, fullscreen, next lesson. Signed playback URL with expiry, lesson body, resources, progress, navigation IDs. Mark complete (auto-complete at 95%), next lesson, save position every 15 s. Paywall overlay with blurred lesson outline, price/requirements, CTA.
- **States:** Buffering, offline, URL expired (silent refresh), completion celebration (subtle, once). Expired URL never shows a raw error. No download affordance for video.
- **Mobile:** Video top, sheet curriculum below 480.

### `/checkout/[reference]` — Checkout
- **Purpose:** Payment handoff and status.
- **Key content:** Amount and course, "Pay now" (provider's own page), pending state with "Check again", failed state with reason and "Retry", expired state with "Start a new order". Expiry instant. State and reason from the order's own row.
- **States:** Unauthenticated → login preserving order intent; already entitled → redirect to player.

### `/dashboard/purchases` — Purchases
- **Purpose:** Order history.
- **Key content:** Chronological orders newest first: status, amount, date, link to receipt. Course orders and AI credit orders in separate tables. Pending and failed orders listed (resume checkout).

### `/dashboard/purchases/[reference]` — Receipt
- **Purpose:** Order receipt.
- **Key content:** Reference, amount, method, timestamp, "Start learning" CTA. Refund block (eligibility, reason, window). Scoped to owner (another learner's reference → not_found).

### `/instructor/apply` — Apply to teach
- **Purpose:** Instructor application.
- **Key content:** Expertise areas (multi-select), biography, portfolio links, identity reference, consent. Status page for applicant/revoked.

### `/instructor` — Instructor overview
- **Purpose:** Instructor home.
- **Key content:** Application status (for applicant) or instructor overview (for approved): status, course counts, students, completions, earnings summary (R3).

### `/instructor/courses` — Your courses
- **Purpose:** Owned course list.
- **Key content:** Each row opens the editor. Lifecycle pill, moderation feedback, actions (edit, submit, unpublish).

### `/instructor/courses/new` — New course
- **Purpose:** Create a draft.
- **Key content:** Create an instructor-owned draft. Form fields.

### `/instructor/courses/[courseId]` — Edit course
- **Purpose:** Course editor.
- **Key content:** Tabs: Basics, Curriculum, Content, Pricing, Review. Autosave indicator. Completion checklist. Metadata stays editable while draft/unpublished/published; curriculum freezes at publication; only a draft may lose a chapter or lesson. Submission blocked with specific checklist; every blocked item links to the field.

### `/instructor/students` — Students
- **Purpose:** Enrolled learners.
- **Key content:** Per-course filter, progress summary, no personal contact details.

### `/instructor/earnings` — Earnings
- **Purpose:** Earnings overview.
- **Key content:** Available/pending balance, transaction table with gross/commission/net, settlement date. Cursor pagination.

### `/instructor/withdrawals` — Withdrawals
- **Purpose:** Payout requests.
- **Key content:** Request form with minimum, bank account selector, history with states. Balance's own derivation, saved accounts (numbers never selected), console minimum via policy read.

---

## 4. AI pages (Built, flag-gated)

### `/ai` — SkillNation AI (flag-gated)
- **Purpose:** AI assistant workspace.
- **Signed-out:** Description and Sign in CTA. Lists 13 assistants with purpose. Age note (13+, guardian consent under 18, text-only under 18). How it works. Flag off → 404.
- **Signed-in:** Left rail: New chat, preset picker, conversation list. Centre: conversation with message bubbles and composer. Top strip: credit balance, daily quota, Buy credits link. Preset picker grouped with icon, name, one-line purpose. Message bubbles: user/assistant distinguished; assistant bubble carries "AI-generated. Check important facts." label and feedback/report controls; code blocks have copy; no raw HTML. Composer: multiline, attachment control only when preset allows, Send, Stop while streaming; Enter sends, Shift+Enter adds line; disabled with explanation when no credits or while streaming.
- **States:** Empty conversation with starter prompts; streaming with stop control; refused with plain reason; provider error with retry; no credits with package link; rate limited with retry time; flag off → 404; unverified email → verify notice.
- **Mobile:** 320 px: conversation list opens as a drawer; composer stays above the keyboard; no horizontal scroll.

### `/ai/c/[id]` — AI conversation (flag-gated)
- **Purpose:** One conversation.
- **Key content:** Own conversation with messages and run status. Another account's conversation, deleted one or unknown id → 404. Messages, run status, stop, rename, delete, feedback, report.

### `/ai/credits` — AI credits (flag-gated)
- **Purpose:** Credit balance and packages.
- **Key content:** Credit balance, live lots with expiry and 30/7-day notices, active holds, caller's own append-only ledger, active packages. Buy sends package id to purchase route and lands on existing checkout page. No transfer or cash-out control; no cash value shown.

---

## 5. Design Studio pages (Built, flag-gated)

### `/studio` — Studio home (flag-gated)
- **Purpose:** Studio entry.
- **Key content:** Public honest information while flag on and visitor signed out. Signed-in 18+ see recent projects, New design, Templates, credit balance. Returns 404 while flag off. Under-18 accounts see a plain not-available message.

### `/studio/new` — New design (flag-gated)
- **Purpose:** Start a design.
- **Key content:** Mode picker (Create from text, Analyse existing, Precision edit, Reference-based, Consultation). Brief or upload step. Explicit rights attestation before any upload. Shows which provider vision step will receive an image.

### `/studio/[projectId]` — Studio workspace (flag-gated)
- **Purpose:** Edit a design.
- **Key content:** Top bar: project title, version history/restore, save state, AI-assisted label, credit balance, Export. Left: layer list with lock/hide and protection class. Centre: editable canvas with zoom, fit, rulers/guides, before/after compare. Right: properties (text, font, colour, size, position), mode panel, quality-check/diff-flag report. Modes 1, 3, 4 show clarifying questions, progress stages, cancel.
- **Rules:** Text and shapes edited directly on canvas and in properties panel; locked/protected layers refuse edits with plain reason; Arabic text renders shaped and right-to-left and is editable; uploads accept PNG/JPEG/WebP only with size/type errors inline; every generated design carries a clear "AI-assisted" label; unresolved quality warnings stay visible until dismissed; flattened-image edit shows limit note and lists diff flags before acceptance; no screen exposes a provider key, service key or worker secret; 320 px shows canvas with drawer for layers/properties, no horizontal scroll.

### `/studio/templates` — Templates (flag-gated)
- **Purpose:** Browse templates.
- **Key content:** Published template cards by category with preview, title, Use template. Honest empty state when none published. No fake templates.

---

## 6. Admin pages (Built)

### `/admin` — Admin overview
- **Purpose:** Operations overview.
- **Key content:** KPI tiles, trend chart, recent activity, moderation queue counts.

### `/admin/users` — User management
- **Purpose:** Manage users.
- **Key content:** Search, filter by status, role assignment, suspend/reactivate with reason.

### `/admin/instructors` — Instructor applications
- **Purpose:** Review applications.
- **Key content:** Queue with age, applicant summary, approve/reject/request changes (reason required).

### `/admin/courses` — Course moderation
- **Purpose:** Moderate and publish courses.
- **Key content:** Filters by lifecycle, preview of submitted course, decision panel, publish/unpublish/archive. `submitted` filter is the review queue.

### `/admin/courses/new` — New platform course
- **Purpose:** Create a platform course.
- **Key content:** Form. Chapters and lessons follow.

### `/admin/courses/[courseId]` — Edit platform course
- **Purpose:** Edit a platform course.
- **Key content:** Mirrors repository guards so the console can explain a frozen form instead of failing.

### `/admin/categories` — Categories
- **Purpose:** Taxonomy.
- **Key content:** Create, rename, reorder, deactivate. Warn on course count. Deactivation refused by UI, not by deleting rows.

### `/admin/academies` — Academies
- **Purpose:** Academy taxonomy.
- **Key content:** List with category and course counts; create, edit, reorder, deactivate; map categories; live public preview link. No delete: an academy with categories can only be deactivated.

### `/admin/tools` — Free Tools registry
- **Purpose:** Manage tools.
- **Key content:** List by category and order; edit description/related category; toggle visibility; open public tool. 20 tools seeded inactive. Public hub flag is Administrator-only. Every write audited.

### `/admin/library` — Knowledge Library
- **Purpose:** Manage library resources.
- **Key content:** Resource list with status, category, type, rights state, download count. Create/edit draft, upload file or link, publish, archive, restore, take down with reason. Manage categories and tags.

### `/admin/content/blog` — Blog content
- **Purpose:** Manage blog posts.
- **Key content:** Post list with status, category, author, dates. Create/edit with preview, save draft, schedule, publish, unpublish, archive, version history and rollback.

### `/admin/content/blog/[id]` — Edit post
- **Purpose:** Edit one post.

### `/admin/pages` — Static pages CMS
- **Purpose:** Manage static pages.
- **Key content:** Six pages the app serves, with status the public read depends on, current version, last-updated date. Editing is Administrator and Course Manager work.

### `/admin/pages/[slug]` — Edit page
- **Purpose:** Edit one static page.
- **Key content:** Whole body form (title, description, intro, sections, FAQ groups). Versions panel below, newest first. Preview renders saved draft through the same component.

### `/admin/pages/[slug]/preview` — Preview page
- **Purpose:** Preview saved draft.
- **Key content:** Saved draft drawn by the same `StaticPage` component the public pages use.

### `/admin/ai` — AI platform
- **Purpose:** AI controls.
- **Key content:** Model roles with enable switch and prices; presets with limits and enable switch; prompt version editor with test record, publish and rollback; rate limits, spend cap, under-18 ceiling and kill switches; usage and cost report by day, model and preset.

### `/admin/ai/credits` — AI credits
- **Purpose:** Credit ledgers and packages.
- **Key content:** Packages with price and credits; rate card and FX; promotional credit and adjustment form with required reason; all account ledgers; package sales, provider cost and margin report; daily cost, credit revenue and margin table with negative-margin runs flagged. Finance read-only for settings.

### `/admin/ai/reports` — AI safety reports
- **Purpose:** Reported responses.
- **Key content:** Queue of reported responses with run id, category and note; review, action or dismiss with a note. Opening conversation content is audited.

### `/admin/ai/support` — Support diagnostics
- **Purpose:** Read-only ticket diagnostics.
- **Key content:** Read-only ticket form (account id, ticket reference, explicit content checkbox). Account status, spendable and held credits, live lots, recent credit entries and recent runs. Conversation content hidden unless requested (then shown with audit note). Every read audited. Support Agent, Administrator, Super Admin only.

### `/admin/orders` — Orders
- **Purpose:** Orders by state.
- **Key content:** Search by reference/email, status filter, refund action, provider event timeline. Each reference opens detail.

### `/admin/orders/[reference]` — Order detail
- **Purpose:** One order.
- **Key content:** Order, provider event timeline, ledger set. Refund panel (finance only). All reads are staff-guarded SQL functions.

### `/admin/withdrawals` — Payouts
- **Purpose:** Payout queue.
- **Key content:** Queue with bank verification state, approve/reject, payout reference entry. Bank numbers never reach the page.

### `/admin/ledger` — Financials
- **Purpose:** Financial overview.
- **Key content:** Period selector, revenue/commission/payout totals, reconciliation variance. Finance only.

### `/admin/referrals` — Referrals review
- **Purpose:** Referral review surface.
- **Key content:** One-click disqualify and revoke. All reads are guarded database functions.

### `/admin/studio` — Design Studio (flag-gated)
- **Purpose:** Studio management.
- **Key content:** `feature_studio` switch; templates (create/edit/publish/archive/reorder) with preview; font registry with licence evidence and enable switch; Studio prices; queue depth, failed jobs, Studio usage/cost report. Finance read-only for prices and cost.

### `/admin/audit` — Audit log
- **Purpose:** Audit trail.
- **Key content:** Filter by actor, action, target, date; export. Append-only: no edit or delete affordance.

### `/admin/settings` — Policy (listed in UI spec; no route yet)
- **Purpose:** Policy and feature flags.
- **Key content:** Commission, price bounds, thresholds, settlement days, refund rules, feature flags.
- **Status:** Not built yet (no `page.tsx`).

### `/admin/reports` — Exports (listed in UI spec; no route yet)
- **Purpose:** Data exports.
- **Key content:** Revenue, enrolments, completions, payouts (CSV).
- **Status:** Not built yet (no `page.tsx`).

---

## 7. Upcoming pages (Planned, R8) — not built yet

These return 404 while their feature flag is off. They are specified in SN-FS-COM-001 and SN-FS-OPP-001 (draft, awaiting Product Owner approval and legal/child-safety review). No code, migration or hosted change exists yet.

### `/communities` — Group directory (Planned)
- **Purpose:** Browse community groups.
- **Key content:** Purpose category filter chips, group cards with real member and post counts, honest empty state, guidelines link. No global post feed.
- **Mobile:** Cards in one column, no horizontal scroll.

### `/communities/[slug]` — Group page (Planned)
- **Purpose:** One group.
- **Key content:** Purpose, rules note, Follow toggle, composer for eligible 18+ members (guidelines acceptance inline before first post), posts newest first with Helpful reaction and Report control. Under-18 accounts see a plain "Posting is for adults (18+) for now" note and no composer.

### `/communities/[slug]/posts/[postId]` — Post page (Planned)
- **Purpose:** One post.
- **Key content:** Full post, edit within 30 minutes, soft delete, comments with one-level replies, Helpful reaction, Report dialog.

### `/community-guidelines` — Guidelines page (Planned)
- **Purpose:** Public guidelines.
- **Key content:** Public plain-language summary of SN-LEG-006 with link to report.

### `/opportunities` — Opportunity board (Planned)
- **Purpose:** Browse listings.
- **Key content:** Trust notice, filters (category, type, remote, closing soon), listing cards with organisation, location, type and deadline, honest empty state.

### `/opportunities/[slug]` — Listing detail (Planned)
- **Purpose:** One listing.
- **Key content:** Title, organisation, location, eligibility, deadline, verification date, trust notice, external-apply notice and "Apply on external site" button, Report control. Expired state with no apply button.

### `/admin/community` — Community admin (Planned)
- **Purpose:** Moderate community.
- **Key content:** Groups (create/edit; publish/archive Administrator only), categories, report queue with urgent first, hide/remove/restore/warn/mute/ban/resolve actions with reason, restrictions list, guidelines versions, overview counts. `community_moderator` sees queue and actions only.

### `/admin/opportunities` — Opportunities admin (Planned)
- **Purpose:** Manage listings.
- **Key content:** Listings by state, create/edit, verification form with required evidence, publish/unpublish/archive, report queue, click counts, audit history.

---

## 8. Notes for the designer

- Every figure shown must come from a real server read. Empty states are honest: no placeholder or fake data.
- Feature flags (`feature_ai`, `feature_studio`, `feature_academies`, `feature_tools`, `feature_library`, `feature_community`, `feature_opportunities`) gate entire routes; a flag-off route returns 404.
- Under-18 accounts are read-only in Community and limited to text assistants in AI; these limits are enforced server-side.
- No screen exposes a service key or raw provider secret.
- Destructive actions require typed confirmation; bulk actions show the affected count.
- Mobile: 320 px must have no horizontal scroll; filter panels become sheets/drawers; composer stays above the keyboard on AI.
- Right-to-left Arabic text renders shaped and editable in Studio.
- All forms validate on blur, re-validate on change once errored; server errors map to fields.
- Responsive breakpoints: <480, 480–767, 768–1023, ≥1024. Catalogue grid: 4 cols ≥1280, 3 at 1024, 2 at 768, 1 below 480.
