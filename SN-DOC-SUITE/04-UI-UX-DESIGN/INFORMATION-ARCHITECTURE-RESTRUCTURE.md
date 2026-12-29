# Information Architecture Restructure — ednori Learning Website

| Field | Value |
|---|---|
| Document ID | SN-IAR-001 |
| Title | Information Architecture Restructure (YouTube / Netflix reference) |
| Version | 1.2 |
| Status | Implemented (SN-DEC-067) — awaiting stakeholder review |
| Owner | Design Lead / Technical Lead |
| Classification | Internal — Confidential |
| Date | 29 December 2026 |
| Related | SN-UIS-001, SN-DS-001, SN-WF-001, SN-DEC-066, SN-DEC-067 |

---

## 1. PURPOSE

This document restructures the learner side, the instructor portal and the admin console of ednori so the
site is easy to scan, pleasant to use, and free of repeated content. Version 1.1 adds the instructor
portal and admin console (sections 4.6, 4.7 and 5.1); the learner sections are unchanged. It takes the navigation and page-layout patterns that work well on YouTube
(web) and Netflix as the reference, audits the current learner pages, and defines the target
information architecture: a short grouped sidebar, hub tab strips that link related pages, a proper
Settings hub, grid layouts where content is a collection, and rules that remove duplicate banners,
buttons and panels across pages.

The document is owned by the UI/UX design set. Where it changes behaviour described in SN-UIS-001,
the UI Specification is revised with it (SN-UIS-001 v1.8, §2.2, §4 and §5.3).

---

## 2. REFERENCE PATTERNS

### 2.1 YouTube web

| Pattern | How YouTube does it | What ednori takes |
|---|---|---|
| Short left sidebar | A few top-level destinations (Home, Shorts, Subscriptions), then labelled sections (You, Explore, More) | The learner sidebar has 3 primary destinations, one "Discover" group and one "Portals" group |
| "You" hub | History, Playlists, Watch later and Liked videos are tabs of one page, not separate sidebar entries | My Learning is one sidebar entry; Courses, Progress, Certificates, Quiz Results, Reviews and Bookmarks are tabs of that hub |
| Action items in the top bar | Notifications live in the bell and its panel, not as a sidebar line | Notifications are removed from the sidebar; the bell keeps the unread count and links to `/notifications` |
| Settings at the bottom | Settings is pinned at the foot of the sidebar, away from content links | Settings is pinned above Logout and opens the Settings hub |
| Home is a feed, not a full copy | Home shows "Continue watching" and a few rows, not full duplicates of every library page | The dashboard keeps the continue-learning row, stats, progress summary and recent activity; the bookmarks panel and role banners move out |
| Calm home banner | One promotional strip at most, never repeated in the navigation | The sidebar "Go Premium" card is removed; the dashboard keeps one Premium banner |

### 2.2 Netflix web

| Pattern | How Netflix does it | What ednori takes |
|---|---|---|
| Few top-level links | Home, TV Shows, Movies, New & Popular, My List, Browse by Languages | Learner sidebar is not a list of every route; related routes are grouped |
| Account lives behind the profile | Profile menu holds Account, Help Centre, Sign out | The avatar menu links to Settings and Sign out; the sidebar profile card opens Settings → Profile |
| Account is a tabbed hub | Membership, Security, Devices, Profiles, Privacy, Settings are tabs of one Account page | `/settings` is a tabbed hub: General, Profile, Preferences, Security |
| Collections are grids or rows | Titles appear as cards in rows/grids, never as a plain text list | Reviews and course progress render as card grids; bookmarks, certificates and courses already use grids |
| No repeated call-to-action blocks | One primary action per section | Repeated "Write a Review", "Apply to teach" and "Go Premium" blocks are reduced to one |

---

## 3. AUDIT OF THE CURRENT LEARNER EXPERIENCE

The learner sidebar before this change listed 13 items before feature and role entries:

`Dashboard`, `My Courses`, `My Progress`, `My Certificates`, `My Bookmarks`, `My Reviews`,
`My Quiz Results`, `Referral Dashboard`, `Notifications`, `Purchase History`, `My Wallet`,
`Profile Settings`, `Account Security` — plus `AI Assistant`, `Community`, `Opportunities`,
`Instructor Portal`/`Apply to teach` and `Admin Console` when they apply.

Problems found:

| # | Problem | Why it hurts | Resolution |
|---|---|---|---|
| 1 | 13+ flat sidebar items | Hard to scan; pages that belong together look unrelated; the menu scrolls on smaller screens | Grouped sidebar with 3 primary items, Discover and Portals groups |
| 2 | Related pages not linked | My Progress, Certificates, Quiz Results, Reviews and Bookmarks have no links between each other | Shared Learning tab strip on all six pages |
| 3 | No Settings hub | Profile, preferences and security are scattered across three unrelated routes (`/profile`, `/preferences`, `/account-security`), and `/preferences` shows a three-step rail that points back to `/profile` | New `/settings` hub with General, Profile, Preferences, Security tabs; old routes redirect |
| 4 | Notifications in two places | A sidebar line with a badge duplicates the top-bar bell and its unread count | Remove the sidebar line; keep the bell |
| 5 | Repeated hero banner | The same dark banner with a CTA appears on My Courses, My Progress, My Certificates, My Bookmarks and My Reviews | Keep the banner on the hub landing page (Courses); the other tabs get a compact title row with one action |
| 6 | Repeated CTAs on one page | My Reviews shows "Write a Review" three times (banner, empty state, Quick Actions); the sidebar and dashboard both show "Go Premium"; the sidebar and dashboard both show "Apply to teach" | One primary CTA per page; remove the sidebar promo, the dashboard role/apply banners, and the Quick Actions and Keep Reviewing aside cards on My Reviews |
| 7 | Lists where grids belong | My Reviews and My Courses Progress render as vertical lists inside a wide card | Reviews: two-column review card grid. Progress: two-column course progress grid |
| 8 | Dashboard duplicates library pages | Dashboard repeats a full bookmarks list and a progress panel that each have their own page | Remove the bookmarks panel from the dashboard; the two remaining panels sit in a two-column grid |
| 9 | Old routes dead-end | Moving pages without redirects would break existing links and bookmarks | Keep every existing route reachable; old settings routes redirect |
| 10 | Mobile menu is long | 13 lines plus portals push Settings and Logout far down | Shorter menu; hub tabs scroll sideways on one row |

---

## 4. TARGET INFORMATION ARCHITECTURE

### 4.1 Learner sidebar

```
[Profile card]  → /settings/profile
Home                     /dashboard
My Learning              /my-courses   (tabs: Courses, Progress, Certificates, Quiz Results, Reviews, Bookmarks)
Rewards                  /referrals    (tabs: Referrals, Wallet, Purchases)

DISCOVER
Explore Courses          /courses
AI Assistant             /ai            (only while feature_ai is on)
Community                /communities   (only while feature_community is on)
Opportunities            /opportunities (only while feature_opportunities is on)

PORTALS
Admin Console            /admin         (admins only)
Instructor Portal        /instructor    (approved instructors)
or Apply to teach        /instructor/apply (learners)

──────────────
Settings                 /settings
Logout
```

Rules:

- A hub entry is active for every page in its tab set, so the sidebar always shows where the learner is.
- The sidebar never lists a page that is already a tab of a hub.
- Disabled features do not show their entries. No placeholder or fake entry is added.
- The instructor portal keeps its own short menu (Overview, Courses, Students, Earnings, Withdrawals,
  Switch to learner) and adds Settings at the bottom.

### 4.2 Hub tab strips

A shared tab strip (`components/learner/hub-tabs.tsx`) sits at the top of each hub page. It uses
underline tabs (YouTube channel / Netflix account pattern), marks the current page with
`aria-current="page"`, and scrolls sideways on one row at phone widths.

| Hub | Tabs (in order) | Routes |
|---|---|---|
| My Learning | Courses, Progress, Certificates, Quiz Results, Reviews, Bookmarks | `/my-courses`, `/my-progress`, `/my-certificates`, `/my-quiz-results`, `/my-reviews`, `/my-bookmarks` |
| Rewards | Referrals, Wallet, Purchases | `/referrals`, `/my-wallet`, `/dashboard/purchases` |
| Settings | General, Profile, Preferences, Security | `/settings`, `/settings/profile`, `/settings/preferences`, `/settings/security` |

### 4.3 Settings hub

`/settings` is a tabbed page under the learner shell. Each tab holds one clear job:

| Tab | Route | Content | Actions / components |
|---|---|---|---|
| General | `/settings` | Account overview (avatar initials, name, email, verification state, student ID), country and time zone, data export, deactivation | `RegionForm`, `ExportPanel`, `DeactivateForm`; danger zone at the bottom |
| Profile | `/settings/profile` | Student handle, display name, bio, language, date of birth | `StudentIdForm`, `ProfileForm`, `DateOfBirthForm` |
| Preferences | `/settings/preferences` | Learning goal, preferred topics, email switches | `PreferencesForm` (without the old three-step rail and without the Back button) |
| Security | `/settings/security` | Sign-in email and verification state, password change | `PasswordForm`; deactivation stays in General as a danger zone |

Old routes stay valid and redirect to the matching tab:

| Old route | Redirect target |
|---|---|
| `/profile` | `/settings/profile` |
| `/preferences` | `/settings/preferences` |
| `/account-security` | `/settings/security` |

The avatar menu and the marketing header link to `/settings`. `/settings` is disallowed in
`robots.txt` together with the other private routes.

### 4.4 Grid and layout rules

| Content type | Layout | Where |
|---|---|---|
| Course, bookmark, certificate cards | Responsive grid (1 / 2 / 3–4 columns) | My Courses, Bookmarks, Certificates, Dashboard courses |
| Reviews | Two-column review card grid inside the main column; summary stays in the aside | My Reviews |
| Course progress cards | Two-column card grid | Progress → My Courses Progress |
| Compact previews on Home | Two-column summary panels (progress, recent activity) | Dashboard |
| Settings forms | Single column, maximum 4xl width | Settings tabs |
| Notifications, purchases, referrals | Rows/tables (these are chronological records, not cards) | Notifications, Purchases, Referrals, Wallet activity |

### 4.5 De-duplication rules

1. One sidebar entry per destination; hub tabs carry the rest.
2. One primary CTA per page; repeated action cards are removed.
3. No promotional block in the sidebar; the dashboard keeps one Premium banner.
4. Role and "Apply to teach" links live in the sidebar Portals group, not in dashboard banners.
5. Secondary tabs do not repeat the landing page's large hero banner; they use a compact heading row.
6. A page does not reproduce another page in full; the dashboard previews, the hub pages hold the list.

---

### 4.6 Instructor portal

The instructor portal follows the same rules as the learner hubs.

```
Overview                 /instructor            (tabs: Overview, Courses, Students, Earnings, Withdrawals)
Courses                  /instructor/courses
Students                 /instructor/students
Earnings                 /instructor/earnings  (owns Withdrawals)
Switch to learner        /dashboard
──────────────
Settings                 /settings
Logout
```

- All five approved-instructor pages carry one underline tab strip (`INSTRUCTOR_TABS` in
  `components/learner/hub-tabs.tsx`).
- The Overview page keeps the hero banner and one primary action (New course). Courses, Students,
  Earnings and Withdrawals use a compact heading row with one primary action where it applies
  (New course, Withdraw). The repeated Overview / Students / Earnings / Withdrawals buttons in the
  old heroes are removed because the tab strip now carries them.
- Access (v1.2): the dashboard (Overview, Courses, Students, Earnings, Withdrawals and the course
  authoring pages) opens only for an approved instructor or the Super Administrator. Every other
  account is sent to the onboarding at `/instructor/apply`, and the instructor sidebar and tab
  strip never appear for it. The learner sidebar shows "Apply to teach" → `/instructor/apply`.
- Onboarding (v1.2): `/instructor/apply` is the single page for aspirants. It shows the application
  status, reviewer note and revision history for an existing application, and the application form
  for a new or open application. Submitting the form returns to `/instructor/apply`. The dashboard
  opens on the first visit after an administrator approves the application.

### 4.7 Admin console

The admin console keeps its role-gated destinations but groups them like the learner sidebar, so
staff do not scan one flat list of twenty links.

| Group | Destinations |
|---|---|
| (top) | Overview |
| Catalogue | Courses, Categories, Academies, Tools, Library |
| People and content | Users, Instructors, Blog, Studio, Community, Opportunities, AI, Pages |
| Finance | Orders, Withdrawals, Ledger, Referrals |
| System | Audit |

Rules:

- An empty group is not shown, and the role flags on each destination are unchanged, so a staff
  role sees exactly the pages it could open before.
- Group labels are hidden in the 64 px icon rail; every link keeps its tooltip and accessible name.
- The console shell, page headers, stat tiles, filter pills and tables stay as they are; the admin
  pages are operational tools, so they keep the shared `AdminPageHeader` banner and table layouts.
- Mobile layout at every width (v1.2): the admin shell always uses the top bar with the menu button
  and the slide-out drawer. There is no permanent desktop sidebar or icon rail. The instructor
  portal uses the learner shell, which already keeps its sidebar behind the menu toggle at every
  width.

## 5. PAGE-BY-PAGE CHANGES

### 5.1 Instructor and admin changes (v1.1)

| Page | Change |
|---|---|
| Instructor sidebar | Overview, Courses, Students, Earnings (also active on Withdrawals), Switch to learner; Settings and Logout stay pinned |
| `/instructor` (Overview) | Instructor tab strip added; hero keeps only the New course action; section links reduced to All courses |
| `/instructor/courses` | Tab strip added; hero banner replaced with a compact heading row; the Overview button removed |
| `/instructor/students` | Tab strip added; hero banner replaced with a compact heading row; the Overview button removed |
| `/instructor/earnings` | Tab strip added; hero banner replaced with a compact heading row; the Overview and Students buttons removed |
| `/instructor/withdrawals` | Tab strip added; hero banner replaced with a compact heading row; the Overview and Earnings buttons removed |
| Admin sidebar and mobile drawer | Flat twenty-item list replaced with Overview plus Catalogue, People and content, Finance and System groups; role filters unchanged |
| Admin shell (v1.2) | Mobile layout at every width: top bar with menu button and drawer; permanent desktop sidebar and icon rail removed |
| `/instructor` and the instructor dashboard (v1.2) | Approved instructors and the Super Administrator only; every other account redirects to `/instructor/apply`; instructor sidebar/tabs never show for non-approved accounts |
| `/instructor/apply` (v1.2) | Single onboarding page for aspirants: application status, reviewer note, revisions and the form; "Apply to teach" in the learner sidebar points here; submit returns here |

| Page | Change |
|---|---|
| Learner shell / sidebar | New grouped sidebar; profile card opens `/settings/profile`; Settings pinned at the bottom; sidebar promo removed; unread badge no longer passed to the sidebar |
| `/dashboard` | Removed instructor/admin and "Apply to teach" banners; removed My Bookmarks panel and its read; summary panels now two columns; one Premium banner stays |
| `/my-courses` | Learning tab strip added above the existing "Keep Learning" banner (hub landing page keeps its banner) |
| `/my-progress` | Learning tab strip; hero banner replaced with a compact "Progress" heading row with Keep Learning; My Courses Progress list changed to a two-column card grid |
| `/my-certificates` | Learning tab strip; hero banner replaced with a compact "Certificates" heading row |
| `/my-quiz-results` | Learning tab strip added; heading aligned with the hub naming |
| `/my-reviews` | Learning tab strip; hero banner replaced with a compact "Reviews" heading row; reviews list changed to a two-column card grid; Quick Actions and Keep Reviewing aside cards removed; Review Summary stays |
| `/my-bookmarks` | Learning tab strip; hero banner replaced with a compact "Bookmarks" heading row |
| `/referrals`, `/my-wallet`, `/dashboard/purchases` | Rewards tab strip added; purchases loses its "Back to dashboard" link because the tabs replace it |
| `/settings`, `/settings/profile`, `/settings/preferences`, `/settings/security` | New Settings hub with shared layout and tabs |
| `/profile`, `/preferences`, `/account-security` | Redirect to the matching Settings tab |
| Avatar menu, marketing header, robots | Link to `/settings`; `/settings` disallowed for crawlers |

---

## 6. MOBILE AND ACCESSIBILITY

- The sidebar stays behind the menu toggle as before; the shorter menu keeps Settings and Logout reachable.
- Hub tab strips use `overflow-x-auto` with hidden scrollbars and never wrap; each tab keeps a 44 px touch height.
- The active tab and active sidebar entry carry `aria-current="page"`.
- Tab strips are `<nav aria-label="…">`, not ARIA tabs, because each tab is a real page navigation.
- Card grids collapse to one column below the small breakpoint; headings keep document order.
- Colour is never the only signal: the active tab also has a bottom border and stronger text colour.

---

## 7. OUT OF SCOPE

- Changing the public marketing site.
- Adding new features (two-factor authentication, active sessions, push notifications, wishlist).
- Removing existing routes; all old routes stay reachable.
- Domain names and hosted database content.

---

## 8. ACCEPTANCE CHECKS

| # | Check | Result |
|---|---|---|
| 1 | Learner sidebar shows Home, My Learning, Rewards, then Discover and Portals groups, then Settings and Logout | Implemented in `components/shells/learner-nav.tsx` |
| 2 | Each learning page shows the Learning tab strip with the current tab marked | Implemented on all six pages |
| 3 | Each rewards page shows the Rewards tab strip | Implemented on three pages |
| 4 | `/settings` and its four tabs render with the actor's real data; old settings routes redirect | Implemented; needs a signed-in browser pass |
| 5 | Reviews and course progress render as grids | Implemented |
| 6 | No repeated Premium, "Apply to teach" or "Write a Review" blocks | Implemented |
| 7 | `npx tsc --noEmit` and `npm run build` pass | See EXECUTION-LOG (29 December 2026) |
| 8 | Browser check at desktop and phone widths with the sample learner account | **Not performed** — the cloud browser was unavailable and the sample account is device-bound to another device |
| 9 | Instructor pages share the five-tab strip and use compact heading rows on secondary pages | Implemented; needs a signed-in browser pass |
| 10 | Admin sidebar is grouped and still respects every role flag | Implemented; needs a signed-in browser pass |
| 11 | Students and unapproved aspirants cannot open any instructor dashboard page or see the instructor sidebar; they land on `/instructor/apply`; only approved instructors and the Super Administrator see the dashboard | Implemented in `lib/instructor/guard.ts` and the instructor routes; needs a signed-in browser pass |
| 12 | Admin console uses the mobile drawer layout on desktop widths; instructor portal keeps the toggle-only sidebar on desktop | Implemented in `components/admin/admin-shell.tsx` and `components/shells/learner-shell.tsx`; needs a browser view at desktop width |

---

## 9. FOLLOW-UPS

1. Signed-in browser pass on desktop and phone widths: sidebar, each hub tab strip, settings forms, save flows.
2. A product decision on whether `/preferences` onboarding steps should return as a first-run checklist; they
   are not part of the settings hub now.
3. Consider collapsing the Discover group on tablet widths if more feature modules are added.
